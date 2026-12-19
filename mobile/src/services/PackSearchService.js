import { openPackReadOnly } from '../storage/sqlite';

export const FIRST_AID_PACK_ID = 'first-aid-emergency';
export const FIRST_AID_DISCLAIMER =
  'First Aid & Emergency pack is for offline informational reference only. It is not medical advice and does not replace professional care. Call local emergency services immediately in a life-threatening emergency.';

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

export class PackSearchService {
  constructor(deps = {}) {
    this.openReadOnly = deps.openReadOnly || openPackReadOnly;
  }

  async searchPack({ pack, query, topK = 3 }) {
    if (!pack?.local_uri || !query || typeof query !== 'string') {
      return [];
    }
    const safeLimit = Math.max(1, Math.min(Math.round(topK), 6));
    const ftsQuery = sanitizeFtsQuery(query);
    if (!ftsQuery) return [];

    let db = null;
    try {
      db = await this.openReadOnly(pack.local_uri);
      let rows = [];
      try {
        rows = await db.getAllAsync(
          `SELECT id, title, body, source FROM entries_fts
           WHERE entries_fts MATCH ?
           ORDER BY bm25(entries_fts)
           LIMIT ?;`,
          [ftsQuery, safeLimit],
        );
      } catch {
        const keyword = `%${query.trim().slice(0, 64)}%`;
        rows = await db.getAllAsync(
          `SELECT id, title, body, source FROM entries
           WHERE title LIKE ? OR body LIKE ?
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
      if (db && typeof db.closeAsync === 'function') {
        await db.closeAsync();
      }
    }
  }
}

export const packSearchService = new PackSearchService();
