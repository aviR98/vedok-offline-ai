import { openPackReadOnly } from '../storage/sqlite';

export const FIRST_AID_PACK_ID = 'first-aid-emergency';
export const FIRST_AID_DISCLAIMER =
  'First Aid & Emergency pack is for offline informational reference only. It is not medical advice and does not replace professional care. Call local emergency services immediately in a life-threatening emergency.';

export function escapeLikePattern(raw) {
  return String(raw || '').replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function sanitizeFtsQuery(rawQuery) {
  if (typeof rawQuery !== 'string') return '';
  const tokens = rawQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 8);
  return tokens.join(' OR ');
}

export function formatRagContext(snippets) {
  if (!Array.isArray(snippets) || snippets.length === 0) return '';
  const lines = snippets.map(
    (s, idx) => `[Source ${idx + 1}: ${s.title}]\n${String(s.snippet || '').slice(0, 480)}`,
  );
  return `Use the following verified offline reference snippets when relevant. Do not invent facts outside them.\n\n${lines.join('\n\n')}`;
}

function mapRow(row, pack, snippetLen = 480) {
  return {
    id: String(row.id),
    title: row.title || 'Untitled',
    snippet: String(row.body || '').slice(0, snippetLen),
    body: String(row.body || ''),
    source: row.source || pack.title || pack.id,
    packId: pack.id,
    packTitle: pack.title || pack.id,
  };
}

async function safeCloseDb(db) {
  if (db && typeof db.closeAsync === 'function') {
    try {
      await db.closeAsync();
    } catch {
      // Ignore close errors on read-only handles to preserve original result/error.
    }
  }
}

export class PackSearchService {
  constructor(deps = {}) {
    this.openReadOnly = deps.openReadOnly || openPackReadOnly;
  }

  async searchPack({ pack, query, topK = 3 }) {
    if (!pack?.local_uri || !query || typeof query !== 'string') {
      return [];
    }
    const safeLimit = Math.max(1, Math.min(Math.round(topK), 12));
    const trimmed = query.trim();
    if (!trimmed) return [];
    const ftsQuery = sanitizeFtsQuery(trimmed);

    let db = null;
    try {
      db = await this.openReadOnly(pack.local_uri);
      let rows = [];
      let usedFts = false;
      if (ftsQuery) {
        try {
          rows = await db.getAllAsync(
            `SELECT e.id, e.title, e.body, e.category
             FROM entries_fts
             JOIN entries e ON e.id = entries_fts.rowid
             WHERE entries_fts MATCH ?
             ORDER BY bm25(entries_fts)
             LIMIT ?;`,
            [ftsQuery, safeLimit],
          );
          usedFts = true;
        } catch {
          usedFts = false;
        }
      }
      if (!usedFts) {
        const keyword = `%${escapeLikePattern(trimmed.slice(0, 64))}%`;
        rows = await db.getAllAsync(
          `SELECT id, title, body, category FROM entries
           WHERE title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\'
           LIMIT ?;`,
          [keyword, keyword, safeLimit],
        );
      }

      return rows.map((row) => ({
        id: row.id,
        title: row.title || 'Untitled',
        snippet: String(row.body || '').slice(0, 480),
        source: row.source || pack.title || pack.id,
        packId: pack.id,
        packTitle: pack.title || pack.id,
      }));
    } finally {
      await safeCloseDb(db);
    }
  }

  async browseEntries({ pack, query = '', offset = 0, limit = 30 }) {
    if (!pack?.local_uri) {
      return { entries: [], total: 0, hasMore: false };
    }
    const safeLimit = Math.max(1, Math.min(Math.round(limit), 100));
    const safeOffset = Math.max(0, Math.round(offset));
    const trimmed = typeof query === 'string' ? query.trim() : '';

    let db = null;
    try {
      db = await this.openReadOnly(pack.local_uri);
      let rows = [];
      if (trimmed) {
        const ftsQuery = sanitizeFtsQuery(trimmed);
        let usedFts = false;
        if (ftsQuery) {
          try {
            rows = await db.getAllAsync(
              `SELECT e.id, e.title, e.body, e.category
               FROM entries_fts
               JOIN entries e ON e.id = entries_fts.rowid
               WHERE entries_fts MATCH ?
               ORDER BY bm25(entries_fts)
               LIMIT ? OFFSET ?;`,
              [ftsQuery, safeLimit + 1, safeOffset],
            );
            usedFts = true;
          } catch {
            usedFts = false;
          }
        }
        if (!usedFts) {
          const keyword = `%${escapeLikePattern(trimmed.slice(0, 64))}%`;
          rows = await db.getAllAsync(
            `SELECT id, title, body, category FROM entries
             WHERE title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\'
             ORDER BY title ASC
             LIMIT ? OFFSET ?;`,
            [keyword, keyword, safeLimit + 1, safeOffset],
          );
        }
      } else {
        rows = await db.getAllAsync(
          `SELECT id, title, body, category FROM entries
           ORDER BY title ASC
           LIMIT ? OFFSET ?;`,
          [safeLimit + 1, safeOffset],
        );
      }

      const hasMore = rows.length > safeLimit;
      const sliced = hasMore ? rows.slice(0, safeLimit) : rows;
      return {
        entries: sliced.map((row) => mapRow(row, pack, 220)),
        total: safeOffset + sliced.length,
        hasMore,
      };
    } finally {
      await safeCloseDb(db);
    }
  }

  async getEntryById({ pack, entryId }) {
    if (!pack?.local_uri || entryId === null || entryId === undefined) {
      return null;
    }
    const idStr = String(entryId).trim();
    if (!idStr) return null;

    let db = null;
    try {
      db = await this.openReadOnly(pack.local_uri);
      const rows = await db.getAllAsync(
        `SELECT id, title, body, category FROM entries WHERE id = ? LIMIT 1;`,
        [idStr],
      );
      if (!rows || rows.length === 0) return null;
      return mapRow(rows[0], pack, 480);
    } finally {
      await safeCloseDb(db);
    }
  }

  async searchAllPacks({ packs, query, topK = 3 }) {
    if (!Array.isArray(packs) || packs.length === 0 || !query || typeof query !== 'string') {
      return [];
    }
    const results = [];
    for (const pack of packs) {
      if (!pack?.local_uri) continue;
      try {
        const hits = await this.searchPack({ pack, query, topK });
        results.push(...hits);
      } catch {
        // Skip unreadable packs without aborting global search.
      }
    }
    return results;
  }
}

export const packSearchService = new PackSearchService();
