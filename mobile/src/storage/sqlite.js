import * as SQLite from 'expo-sqlite';

export const APP_DB_NAME = 'vedok.db';
export const SCHEMA_VERSION = 3;

const BASE_PRAGMAS_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
`;

const MIGRATION_V1_SQL = `
CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY NOT NULL,
  profile_id TEXT NOT NULL,
  title TEXT NOT NULL,
  active_pack_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY NOT NULL,
  thread_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(thread_id) REFERENCES threads(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_thread_created
  ON messages(thread_id, created_at);

CREATE TABLE IF NOT EXISTS installed_models (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  family TEXT NOT NULL,
  quant TEXT NOT NULL,
  kv_cache_quant TEXT NOT NULL DEFAULT 'q8_0',
  context_length INTEGER NOT NULL,
  size_bytes INTEGER NOT NULL,
  estimated_ram_mb INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  local_uri TEXT NOT NULL,
  license TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  installed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS life_packs (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  category TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  local_uri TEXT NOT NULL,
  license TEXT NOT NULL,
  installed_at INTEGER NOT NULL
);
`;

const DOWNLOAD_QUEUE_SQL = `
CREATE TABLE IF NOT EXISTS download_queue (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('model', 'pack')),
  entry_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('queued', 'downloading', 'paused', 'verifying', 'completed', 'failed', 'canceled')),
  url TEXT NOT NULL,
  tmp_uri TEXT NOT NULL,
  final_uri TEXT NOT NULL,
  expected_sha256 TEXT NOT NULL,
  bytes_written INTEGER NOT NULL DEFAULT 0,
  total_bytes INTEGER NOT NULL DEFAULT 0,
  resume_data TEXT,
  set_active INTEGER NOT NULL DEFAULT 1,
  error_message TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_download_queue_status_updated
  ON download_queue(status, updated_at DESC);
`;

const CHAT_FTS_SQL = `
CREATE VIRTUAL TABLE IF NOT EXISTS chat_fts USING fts5(
  entity_type UNINDEXED,
  entity_id UNINDEXED,
  thread_id UNINDEXED,
  title,
  body
);
`;

const MIGRATION_V3_SQL = `
CREATE TABLE IF NOT EXISTS personas (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  system_prompt TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'sparkles',
  default_pack_id TEXT,
  is_builtin INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_memory (
  id TEXT PRIMARY KEY NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'preference',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
`;

let appDbPromise = null;
let ftsEnabled = false;

export function escapeLikePattern(raw) {
  return String(raw || '').replace(/[\\%_]/g, '\\$&');
}

function buildFtsQuery(rawQuery) {
  const tokens = String(rawQuery || '')
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-zA-Z0-9\u00C0-\u024F\u0900-\u097F_-]/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

function parseCitations(raw) {
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function serializeCitations(citations) {
  if (!Array.isArray(citations) || citations.length === 0) return null;
  return JSON.stringify(citations);
}

function normalizeMessageRow(row) {
  if (!row) return row;
  return {
    ...row,
    citations: parseCitations(row.citations_json),
    truncated: Boolean(row.truncated),
    parent_msg_id: row.parent_msg_id ?? null,
  };
}

async function getTableColumns(db, tableName) {
  if (typeof db.getAllAsync !== 'function') return new Set();
  const rows = await db.getAllAsync(`PRAGMA table_info(${tableName});`);
  return new Set((rows || []).map((r) => r.name));
}

async function addColumnIfMissing(db, tableName, columns, columnName, definitionSql) {
  if (!columns.has(columnName)) {
    await db.execAsync(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definitionSql};`);
  }
}

async function initChatFts(db) {
  try {
    await db.execAsync(CHAT_FTS_SQL);
    ftsEnabled = true;
    const countRow = await db.getFirstAsync('SELECT COUNT(*) AS cnt FROM chat_fts;');
    if (!countRow || Number(countRow.cnt) === 0) {
      await db.runAsync(
        `INSERT INTO chat_fts (entity_type, entity_id, thread_id, title, body)
         SELECT 'thread', id, id, title, '' FROM threads;`,
      );
      await db.runAsync(
        `INSERT INTO chat_fts (entity_type, entity_id, thread_id, title, body)
         SELECT 'message', m.id, m.thread_id, COALESCE(t.title, ''), m.content
         FROM messages m
         LEFT JOIN threads t ON t.id = m.thread_id;`,
      );
    }
    return true;
  } catch {
    ftsEnabled = false;
    return false;
  }
}

export async function runMigrations(db) {
  await db.execAsync(BASE_PRAGMAS_SQL);

  const versionRow =
    typeof db.getFirstAsync === 'function' ? await db.getFirstAsync('PRAGMA user_version;') : null;
  let version = Number(versionRow?.user_version ?? 0);
  let ranV2 = false;

  if (version < 1) {
    await db.execAsync(MIGRATION_V1_SQL);
    await db.execAsync('PRAGMA user_version = 1;');
    version = 1;
  }

  if (version < 2) {
    const threadCols = await getTableColumns(db, 'threads');
    await addColumnIfMissing(db, 'threads', threadCols, 'pinned', 'INTEGER NOT NULL DEFAULT 0');
    await addColumnIfMissing(db, 'threads', threadCols, 'archived', 'INTEGER NOT NULL DEFAULT 0');

    const msgCols = await getTableColumns(db, 'messages');
    await addColumnIfMissing(db, 'messages', msgCols, 'citations_json', 'TEXT');
    await addColumnIfMissing(db, 'messages', msgCols, 'truncated', 'INTEGER NOT NULL DEFAULT 0');
    await addColumnIfMissing(db, 'messages', msgCols, 'model_id', 'TEXT');

    await db.execAsync(
      'CREATE INDEX IF NOT EXISTS idx_threads_pinned_updated ON threads(pinned DESC, updated_at DESC);',
    );
    await db.execAsync(DOWNLOAD_QUEUE_SQL);
    await initChatFts(db);
    await db.execAsync('PRAGMA user_version = 2;');
    version = 2;
    ranV2 = true;
  }

  if (version < 3) {
    const msgCols = await getTableColumns(db, 'messages');
    await addColumnIfMissing(db, 'messages', msgCols, 'parent_msg_id', 'TEXT');
    await db.execAsync(
      'CREATE INDEX IF NOT EXISTS idx_messages_thread_parent ON messages(thread_id, parent_msg_id, created_at);',
    );
    await db.execAsync(MIGRATION_V3_SQL);
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
    version = SCHEMA_VERSION;
  }

  await db.execAsync(DOWNLOAD_QUEUE_SQL);
  await db.execAsync(MIGRATION_V3_SQL);
  if (!ranV2) {
    try {
      await db.getFirstAsync('SELECT 1 FROM chat_fts LIMIT 1;');
      ftsEnabled = true;
    } catch {
      ftsEnabled = await initChatFts(db);
    }
  }
  return { version, ftsEnabled };
}

export async function runInTransaction(db, work) {
  if (typeof db.withTransactionAsync === 'function') {
    return db.withTransactionAsync(work);
  }
  return work();
}

export function isChatFtsEnabled() {
  return ftsEnabled;
}

export function setChatFtsEnabledForTests(enabled) {
  ftsEnabled = Boolean(enabled);
}

async function syncThreadFts(db, threadId, title) {
  if (!ftsEnabled) return;
  try {
    await db.runAsync('DELETE FROM chat_fts WHERE entity_type = ? AND entity_id = ?;', [
      'thread',
      threadId,
    ]);
    await db.runAsync(
      'INSERT INTO chat_fts (entity_type, entity_id, thread_id, title, body) VALUES (?, ?, ?, ?, ?);',
      ['thread', threadId, threadId, title || '', ''],
    );
  } catch {
    ftsEnabled = false;
  }
}

async function syncMessageFts(db, { id, threadId, title = '', content = '' }) {
  if (!ftsEnabled) return;
  try {
    await db.runAsync('DELETE FROM chat_fts WHERE entity_type = ? AND entity_id = ?;', [
      'message',
      id,
    ]);
    await db.runAsync(
      'INSERT INTO chat_fts (entity_type, entity_id, thread_id, title, body) VALUES (?, ?, ?, ?, ?);',
      ['message', id, threadId, title || '', content || ''],
    );
  } catch {
    ftsEnabled = false;
  }
}

async function removeThreadFts(db, threadId) {
  if (!ftsEnabled) return;
  try {
    await db.runAsync('DELETE FROM chat_fts WHERE thread_id = ?;', [threadId]);
  } catch {
    ftsEnabled = false;
  }
}

async function removeMessageFts(db, messageId) {
  if (!ftsEnabled) return;
  try {
    await db.runAsync('DELETE FROM chat_fts WHERE entity_type = ? AND entity_id = ?;', [
      'message',
      messageId,
    ]);
  } catch {
    ftsEnabled = false;
  }
}

export async function getAppDb() {
  if (!appDbPromise) {
    appDbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(APP_DB_NAME);
      await runMigrations(db);
      return db;
    })();
  }
  return appDbPromise;
}

export function setAppDbForTests(db) {
  appDbPromise = db ? Promise.resolve(db) : null;
  if (!db) {
    ftsEnabled = false;
  }
}

export function splitSqliteUri(uri) {
  if (typeof uri !== 'string' || uri.trim().length === 0) {
    throw new Error('openPackReadOnly requires a valid SQLite file URI.');
  }
  const normalized = uri.replace(/\/+$/, '');
  const idx = normalized.lastIndexOf('/');
  if (idx === -1) {
    return { databaseName: normalized, directory: undefined };
  }
  return {
    directory: normalized.slice(0, idx),
    databaseName: normalized.slice(idx + 1),
  };
}

/**
 * Open a downloaded Life Pack database strictly read-only.
 * expo-sqlite exposes no readOnly flag in SQLiteOpenOptions, so we immediately
 * enforce PRAGMA query_only = ON on a dedicated connection.
 */
export async function openPackReadOnly(uri) {
  const { databaseName, directory } = splitSqliteUri(uri);
  if (!databaseName.endsWith('.sqlite') && !databaseName.endsWith('.db')) {
    throw new Error('Life Pack database must be a .sqlite or .db file.');
  }
  const db = await SQLite.openDatabaseAsync(databaseName, { useNewConnection: true }, directory);
  await db.execAsync('PRAGMA query_only = ON;');
  await db.execAsync('PRAGMA busy_timeout = 5000;');
  return db;
}

export async function upsertInstalledModel(model, localUri, { setActive = true } = {}) {
  const db = await getAppDb();
  const now = Date.now();
  await runInTransaction(db, async () => {
    if (setActive) {
      await db.runAsync('UPDATE installed_models SET is_active = 0;');
    }
    await db.runAsync(
      `INSERT INTO installed_models (
        id, name, family, quant, kv_cache_quant, context_length,
        size_bytes, estimated_ram_mb, sha256, local_uri, license, is_active, installed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        family = excluded.family,
        quant = excluded.quant,
        kv_cache_quant = excluded.kv_cache_quant,
        context_length = excluded.context_length,
        size_bytes = excluded.size_bytes,
        estimated_ram_mb = excluded.estimated_ram_mb,
        sha256 = excluded.sha256,
        local_uri = excluded.local_uri,
        license = excluded.license,
        is_active = excluded.is_active,
        installed_at = excluded.installed_at;`,
      [
        model.id,
        model.name,
        model.family || 'unknown',
        model.quant,
        model.kv_cache_quant || 'q8_0',
        model.context_length || 4096,
        model.size_bytes,
        model.estimated_ram_mb,
        model.sha256,
        localUri,
        model.license || 'unknown',
        setActive ? 1 : 0,
        now,
      ],
    );
  });
}

export async function listInstalledModels() {
  const db = await getAppDb();
  return db.getAllAsync(
    'SELECT * FROM installed_models ORDER BY is_active DESC, installed_at DESC;',
  );
}

export async function getActiveInstalledModel() {
  const db = await getAppDb();
  const row = await db.getFirstAsync(
    'SELECT * FROM installed_models ORDER BY is_active DESC, installed_at DESC LIMIT 1;',
  );
  return row || null;
}

export async function setActiveInstalledModel(modelId) {
  const db = await getAppDb();
  await runInTransaction(db, async () => {
    await db.runAsync('UPDATE installed_models SET is_active = 0;');
    await db.runAsync('UPDATE installed_models SET is_active = 1 WHERE id = ?;', [modelId]);
  });
}

export async function getInstalledModelById(modelId) {
  const db = await getAppDb();
  const row = await db.getFirstAsync('SELECT * FROM installed_models WHERE id = ? LIMIT 1;', [
    modelId,
  ]);
  return row || null;
}

export async function deleteInstalledModel(modelId) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM installed_models WHERE id = ?;', [modelId]);
}

export async function electFallbackActiveModel() {
  const db = await getAppDb();
  return runInTransaction(db, async () => {
    const next = await db.getFirstAsync(
      'SELECT * FROM installed_models ORDER BY is_active DESC, installed_at DESC LIMIT 1;',
    );
    if (!next) return null;
    await db.runAsync('UPDATE installed_models SET is_active = 0;');
    await db.runAsync('UPDATE installed_models SET is_active = 1 WHERE id = ?;', [next.id]);
    return { ...next, is_active: 1 };
  });
}

export async function upsertLifePack(pack, localUri) {
  const db = await getAppDb();
  await db.runAsync(
    `INSERT INTO life_packs (
      id, title, summary, category, size_bytes, sha256, local_uri, license, installed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      summary = excluded.summary,
      category = excluded.category,
      size_bytes = excluded.size_bytes,
      sha256 = excluded.sha256,
      local_uri = excluded.local_uri,
      license = excluded.license,
      installed_at = excluded.installed_at;`,
    [
      pack.id,
      pack.title,
      pack.summary || '',
      pack.category || 'general',
      pack.size_bytes,
      pack.sha256,
      localUri,
      pack.license || 'unknown',
      Date.now(),
    ],
  );
}

export async function listLifePacks() {
  const db = await getAppDb();
  return db.getAllAsync('SELECT * FROM life_packs ORDER BY title ASC;');
}

export async function getLifePackById(packId) {
  const db = await getAppDb();
  const row = await db.getFirstAsync('SELECT * FROM life_packs WHERE id = ? LIMIT 1;', [packId]);
  return row || null;
}

export async function clearActivePackFromThreads(packId) {
  const db = await getAppDb();
  await db.runAsync('UPDATE threads SET active_pack_id = NULL WHERE active_pack_id = ?;', [packId]);
}

export async function deleteLifePack(packId) {
  const db = await getAppDb();
  await runInTransaction(db, async () => {
    await db.runAsync('UPDATE threads SET active_pack_id = NULL WHERE active_pack_id = ?;', [
      packId,
    ]);
    await db.runAsync('DELETE FROM life_packs WHERE id = ?;', [packId]);
  });
}

export async function createThread({
  id,
  profileId = 'standard',
  title = 'New Chat',
  activePackId = null,
  pinned = false,
  archived = false,
}) {
  const db = await getAppDb();
  const now = Date.now();
  const safeTitle = String(title || 'New Chat').slice(0, 80);
  const pinnedInt = pinned ? 1 : 0;
  const archivedInt = archived ? 1 : 0;

  await runInTransaction(db, async () => {
    await db.runAsync(
      'INSERT INTO threads (id, profile_id, title, active_pack_id, pinned, archived, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
      [id, profileId, safeTitle, activePackId, pinnedInt, archivedInt, now, now],
    );
    await syncThreadFts(db, id, safeTitle);
  });

  return {
    id,
    profile_id: profileId,
    title: safeTitle,
    active_pack_id: activePackId,
    pinned: pinnedInt,
    archived: archivedInt,
    created_at: now,
    updated_at: now,
  };
}

export async function getThreadById(threadId) {
  const db = await getAppDb();
  const row = await db.getFirstAsync('SELECT * FROM threads WHERE id = ? LIMIT 1;', [threadId]);
  return row || null;
}

export async function listThreads(profileId = null, { includeArchived = false } = {}) {
  const db = await getAppDb();
  const clauses = [];
  const params = [];
  if (profileId) {
    clauses.push('profile_id = ?');
    params.push(profileId);
  }
  if (!includeArchived) {
    clauses.push('archived = 0');
  }
  const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
  return db.getAllAsync(
    `SELECT * FROM threads${where} ORDER BY pinned DESC, updated_at DESC;`,
    params,
  );
}

export async function renameThread(threadId, title) {
  const db = await getAppDb();
  const safeTitle = String(title || '')
    .trim()
    .slice(0, 80);
  if (!safeTitle) {
    throw new Error('Thread title cannot be empty.');
  }
  const now = Date.now();
  await runInTransaction(db, async () => {
    await db.runAsync('UPDATE threads SET title = ?, updated_at = ? WHERE id = ?;', [
      safeTitle,
      now,
      threadId,
    ]);
    await syncThreadFts(db, threadId, safeTitle);
    if (ftsEnabled) {
      try {
        await db.runAsync(
          'UPDATE chat_fts SET title = ? WHERE entity_type = ? AND thread_id = ?;',
          [safeTitle, 'message', threadId],
        );
      } catch {
        ftsEnabled = false;
      }
    }
  });
  return { id: threadId, title: safeTitle, updated_at: now };
}

export async function togglePinThread(threadId, pinnedOverride = undefined) {
  const db = await getAppDb();
  const now = Date.now();
  let nextPinned = 0;
  await runInTransaction(db, async () => {
    if (typeof pinnedOverride === 'boolean' || typeof pinnedOverride === 'number') {
      nextPinned = pinnedOverride ? 1 : 0;
    } else {
      const existing = await db.getFirstAsync('SELECT pinned FROM threads WHERE id = ? LIMIT 1;', [
        threadId,
      ]);
      nextPinned = existing?.pinned ? 0 : 1;
    }
    await db.runAsync('UPDATE threads SET pinned = ?, updated_at = ? WHERE id = ?;', [
      nextPinned,
      now,
      threadId,
    ]);
  });
  return { id: threadId, pinned: nextPinned, updated_at: now };
}

export async function archiveThread(threadId, archived = true) {
  const db = await getAppDb();
  const archivedInt = archived ? 1 : 0;
  const now = Date.now();
  await db.runAsync('UPDATE threads SET archived = ?, updated_at = ? WHERE id = ?;', [
    archivedInt,
    now,
    threadId,
  ]);
  return { id: threadId, archived: archivedInt, updated_at: now };
}

export async function updateThreadActivePack(threadId, activePackId = null) {
  const db = await getAppDb();
  await db.runAsync('UPDATE threads SET active_pack_id = ?, updated_at = ? WHERE id = ?;', [
    activePackId || null,
    Date.now(),
    threadId,
  ]);
}

export async function getThreadMessages(threadId) {
  const db = await getAppDb();
  const rows = await db.getAllAsync(
    'SELECT * FROM messages WHERE thread_id = ? ORDER BY created_at ASC;',
    [threadId],
  );
  return (rows || []).map(normalizeMessageRow);
}

export async function addMessage({
  id,
  threadId,
  role,
  content,
  createdAt = Date.now(),
  citations = null,
  citationsJson = null,
  truncated = false,
  modelId = null,
  parentMsgId = null,
}) {
  const db = await getAppDb();
  const serializedCitations =
    typeof citationsJson === 'string' ? citationsJson : serializeCitations(citations);
  const truncatedInt = truncated ? 1 : 0;
  const safeParentId = parentMsgId ?? null;

  await runInTransaction(db, async () => {
    await db.runAsync(
      `INSERT INTO messages (
        id, thread_id, role, content, created_at, citations_json, truncated, model_id, parent_msg_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        threadId,
        role,
        content,
        createdAt,
        serializedCitations,
        truncatedInt,
        modelId,
        safeParentId,
      ],
    );
    await db.runAsync('UPDATE threads SET updated_at = ? WHERE id = ?;', [createdAt, threadId]);
    await syncMessageFts(db, { id, threadId, content });
  });
}

export async function getMessageById(messageId) {
  const db = await getAppDb();
  const row = await db.getFirstAsync('SELECT * FROM messages WHERE id = ? LIMIT 1;', [messageId]);
  return row ? normalizeMessageRow(row) : null;
}

export async function setMessageParentId(messageId, parentMsgId) {
  const db = await getAppDb();
  await db.runAsync('UPDATE messages SET parent_msg_id = ? WHERE id = ?;', [
    parentMsgId ?? null,
    messageId,
  ]);
}

export async function getMessageBranches(threadId, parentMsgId = null) {
  const db = await getAppDb();
  const rows =
    parentMsgId === null || parentMsgId === undefined
      ? await db.getAllAsync(
          'SELECT * FROM messages WHERE thread_id = ? AND parent_msg_id IS NULL ORDER BY created_at ASC;',
          [threadId],
        )
      : await db.getAllAsync(
          'SELECT * FROM messages WHERE thread_id = ? AND parent_msg_id = ? ORDER BY created_at ASC;',
          [threadId, parentMsgId],
        );
  return (rows || []).map(normalizeMessageRow);
}

export async function getSiblingMessages(messageId) {
  const target = await getMessageById(messageId);
  if (!target) return [];
  if (!target.parent_msg_id) return [target];
  return getMessageBranches(target.thread_id, target.parent_msg_id);
}

export async function addMessageBranch({
  id,
  threadId,
  parentMsgId,
  role = 'assistant',
  content,
  createdAt = Date.now(),
  citations = null,
  citationsJson = null,
  truncated = false,
  modelId = null,
}) {
  if (!parentMsgId) {
    throw new Error('addMessageBranch requires a parentMsgId.');
  }
  await addMessage({
    id,
    threadId,
    role,
    content,
    createdAt,
    citations,
    citationsJson,
    truncated,
    modelId,
    parentMsgId,
  });
  return {
    id,
    thread_id: threadId,
    parent_msg_id: parentMsgId,
    role,
    content,
    created_at: createdAt,
    citations: Array.isArray(citations) ? citations : parseCitations(citationsJson),
    truncated: Boolean(truncated),
    model_id: modelId,
  };
}

export async function listPersonas() {
  const db = await getAppDb();
  const rows = await db.getAllAsync(
    'SELECT * FROM personas ORDER BY is_builtin DESC, updated_at DESC;',
  );
  return (rows || []).map((row) => ({ ...row, is_builtin: Boolean(row.is_builtin) }));
}

export async function getPersonaById(personaId) {
  const db = await getAppDb();
  const row = await db.getFirstAsync('SELECT * FROM personas WHERE id = ? LIMIT 1;', [personaId]);
  return row ? { ...row, is_builtin: Boolean(row.is_builtin) } : null;
}

export async function upsertPersona(persona) {
  const db = await getAppDb();
  const now = Date.now();
  const record = {
    id: String(persona.id),
    name: String(persona.name || 'Untitled Persona')
      .trim()
      .slice(0, 60),
    description: String(persona.description || '')
      .trim()
      .slice(0, 200),
    system_prompt: String(persona.system_prompt ?? persona.systemPrompt ?? '').slice(0, 2000),
    icon: String(persona.icon || 'sparkles').slice(0, 32),
    default_pack_id: persona.default_pack_id ?? persona.defaultPackId ?? null,
    is_builtin: persona.is_builtin || persona.isBuiltin ? 1 : 0,
    created_at: persona.created_at || now,
    updated_at: now,
  };
  await db.runAsync(
    `INSERT INTO personas (
      id, name, description, system_prompt, icon, default_pack_id, is_builtin, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      system_prompt = excluded.system_prompt,
      icon = excluded.icon,
      default_pack_id = excluded.default_pack_id,
      updated_at = excluded.updated_at;`,
    [
      record.id,
      record.name,
      record.description,
      record.system_prompt,
      record.icon,
      record.default_pack_id,
      record.is_builtin,
      record.created_at,
      record.updated_at,
    ],
  );
  return { ...record, is_builtin: Boolean(record.is_builtin) };
}

export async function deletePersona(personaId) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM personas WHERE id = ? AND is_builtin = 0;', [personaId]);
}

export async function listUserMemory({ enabledOnly = false } = {}) {
  const db = await getAppDb();
  const where = enabledOnly ? ' WHERE enabled = 1' : '';
  const rows = await db.getAllAsync(`SELECT * FROM user_memory${where} ORDER BY updated_at DESC;`);
  return (rows || []).map((row) => ({ ...row, enabled: Boolean(row.enabled) }));
}

export async function upsertUserMemory(entry) {
  const db = await getAppDb();
  const now = Date.now();
  const record = {
    id: String(entry.id),
    content: String(entry.content || '')
      .trim()
      .slice(0, 500),
    category: String(entry.category || 'preference').slice(0, 32),
    enabled: entry.enabled === false || entry.enabled === 0 ? 0 : 1,
    created_at: entry.created_at || now,
    updated_at: now,
  };
  if (!record.content) {
    throw new Error('Memory entry content cannot be empty.');
  }
  await db.runAsync(
    `INSERT INTO user_memory (
      id, content, category, enabled, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      content = excluded.content,
      category = excluded.category,
      enabled = excluded.enabled,
      updated_at = excluded.updated_at;`,
    [
      record.id,
      record.content,
      record.category,
      record.enabled,
      record.created_at,
      record.updated_at,
    ],
  );
  return { ...record, enabled: Boolean(record.enabled) };
}

export async function toggleUserMemory(memoryId, enabled) {
  const db = await getAppDb();
  const enabledInt = enabled ? 1 : 0;
  const now = Date.now();
  await db.runAsync('UPDATE user_memory SET enabled = ?, updated_at = ? WHERE id = ?;', [
    enabledInt,
    now,
    memoryId,
  ]);
  return { id: memoryId, enabled: Boolean(enabledInt), updated_at: now };
}

export async function deleteUserMemory(memoryId) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM user_memory WHERE id = ?;', [memoryId]);
}

export async function clearUserMemory() {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM user_memory;');
}

export async function exportDatabaseSnapshot() {
  const db = await getAppDb();
  const [threads, messages, personas, userMemory] = await Promise.all([
    db.getAllAsync('SELECT * FROM threads ORDER BY updated_at ASC;'),
    db.getAllAsync('SELECT * FROM messages ORDER BY created_at ASC;'),
    db.getAllAsync('SELECT * FROM personas ORDER BY updated_at ASC;'),
    db.getAllAsync('SELECT * FROM user_memory ORDER BY updated_at ASC;'),
  ]);
  return {
    schema_version: SCHEMA_VERSION,
    exported_at: Date.now(),
    threads: threads || [],
    messages: messages || [],
    personas: personas || [],
    user_memory: userMemory || [],
  };
}

export async function importDatabaseSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') {
    throw new Error('Invalid backup snapshot.');
  }
  const db = await getAppDb();
  const threads = Array.isArray(snapshot.threads) ? snapshot.threads : [];
  const messages = Array.isArray(snapshot.messages) ? snapshot.messages : [];
  const personas = Array.isArray(snapshot.personas) ? snapshot.personas : [];
  const userMemory = Array.isArray(snapshot.user_memory) ? snapshot.user_memory : [];
  const now = Date.now();

  await runInTransaction(db, async () => {
    for (const t of threads) {
      if (!t?.id) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO threads (
          id, profile_id, title, active_pack_id, pinned, archived, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          String(t.id),
          String(t.profile_id || 'standard'),
          String(t.title || 'Restored Chat').slice(0, 80),
          t.active_pack_id ?? null,
          t.pinned ? 1 : 0,
          t.archived ? 1 : 0,
          Number(t.created_at || now),
          Number(t.updated_at || now),
        ],
      );
      await syncThreadFts(db, String(t.id), String(t.title || 'Restored Chat').slice(0, 80));
    }

    for (const m of messages) {
      if (!m?.id || !m?.thread_id) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO messages (
          id, thread_id, role, content, created_at, citations_json, truncated, model_id, parent_msg_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          String(m.id),
          String(m.thread_id),
          ['user', 'assistant', 'system'].includes(m.role) ? m.role : 'assistant',
          String(m.content || ''),
          Number(m.created_at || now),
          typeof m.citations_json === 'string' ? m.citations_json : null,
          m.truncated ? 1 : 0,
          m.model_id ?? null,
          m.parent_msg_id ?? null,
        ],
      );
      await syncMessageFts(db, {
        id: String(m.id),
        threadId: String(m.thread_id),
        content: String(m.content || ''),
      });
    }

    for (const p of personas) {
      if (!p?.id) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO personas (
          id, name, description, system_prompt, icon, default_pack_id, is_builtin, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          String(p.id),
          String(p.name || 'Persona').slice(0, 60),
          String(p.description || '').slice(0, 200),
          String(p.system_prompt || '').slice(0, 2000),
          String(p.icon || 'sparkles').slice(0, 32),
          p.default_pack_id ?? null,
          p.is_builtin ? 1 : 0,
          Number(p.created_at || now),
          Number(p.updated_at || now),
        ],
      );
    }

    for (const u of userMemory) {
      if (!u?.id || !u?.content) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO user_memory (
          id, content, category, enabled, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?);`,
        [
          String(u.id),
          String(u.content).slice(0, 500),
          String(u.category || 'preference').slice(0, 32),
          u.enabled === false || u.enabled === 0 ? 0 : 1,
          Number(u.created_at || now),
          Number(u.updated_at || now),
        ],
      );
    }
  });

  return {
    threads: threads.length,
    messages: messages.length,
    personas: personas.length,
    user_memory: userMemory.length,
  };
}

export async function updateMessage(
  messageId,
  { content, citations = undefined, truncated = undefined, modelId = undefined },
) {
  const db = await getAppDb();
  const sets = [];
  const params = [];
  if (content !== undefined) {
    sets.push('content = ?');
    params.push(content);
  }
  if (citations !== undefined) {
    sets.push('citations_json = ?');
    params.push(serializeCitations(citations));
  }
  if (truncated !== undefined) {
    sets.push('truncated = ?');
    params.push(truncated ? 1 : 0);
  }
  if (modelId !== undefined) {
    sets.push('model_id = ?');
    params.push(modelId);
  }
  if (sets.length === 0) return;

  params.push(messageId);
  await runInTransaction(db, async () => {
    await db.runAsync(`UPDATE messages SET ${sets.join(', ')} WHERE id = ?;`, params);
    if (content !== undefined && ftsEnabled) {
      const existing = await db.getFirstAsync(
        'SELECT thread_id FROM messages WHERE id = ? LIMIT 1;',
        [messageId],
      );
      if (existing) {
        await syncMessageFts(db, { id: messageId, threadId: existing.thread_id, content });
      }
    }
  });
}

export async function deleteMessage(messageId) {
  const db = await getAppDb();
  await runInTransaction(db, async () => {
    await db.runAsync('DELETE FROM messages WHERE id = ?;', [messageId]);
    await removeMessageFts(db, messageId);
  });
}

export async function deleteMessagesAfter(threadId, createdAt) {
  const db = await getAppDb();
  await runInTransaction(db, async () => {
    if (ftsEnabled) {
      const stale = await db.getAllAsync(
        'SELECT id FROM messages WHERE thread_id = ? AND created_at > ?;',
        [threadId, createdAt],
      );
      for (const row of stale || []) {
        await removeMessageFts(db, row.id);
      }
    }
    await db.runAsync('DELETE FROM messages WHERE thread_id = ? AND created_at > ?;', [
      threadId,
      createdAt,
    ]);
  });
}

export async function deleteThread(threadId) {
  const db = await getAppDb();
  await runInTransaction(db, async () => {
    await db.runAsync('DELETE FROM messages WHERE thread_id = ?;', [threadId]);
    await db.runAsync('DELETE FROM threads WHERE id = ?;', [threadId]);
    await removeThreadFts(db, threadId);
  });
}

export async function clearAllThreads() {
  const db = await getAppDb();
  await runInTransaction(db, async () => {
    await db.runAsync('DELETE FROM messages;');
    await db.runAsync('DELETE FROM threads;');
    if (ftsEnabled) {
      try {
        await db.runAsync('DELETE FROM chat_fts;');
      } catch {
        ftsEnabled = false;
      }
    }
  });
}

export async function searchThreadsAndMessages(
  rawQuery,
  { limit = 25, profileId = null, includeArchived = false } = {},
) {
  const query = String(rawQuery || '').trim();
  if (!query) return { threads: [], messages: [] };
  const db = await getAppDb();
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100));

  if (ftsEnabled) {
    const ftsQuery = buildFtsQuery(query);
    if (ftsQuery) {
      try {
        const archiveClause = includeArchived ? '' : ' AND t.archived = 0';
        const profileClause = profileId ? ' AND t.profile_id = ?' : '';
        const threadParams = [ftsQuery];
        const msgParams = [ftsQuery];
        if (profileId) {
          threadParams.push(profileId);
          msgParams.push(profileId);
        }
        threadParams.push(safeLimit);
        msgParams.push(safeLimit);

        const [threads, messages] = await Promise.all([
          db.getAllAsync(
            `SELECT t.* FROM chat_fts f
             JOIN threads t ON t.id = f.entity_id
             WHERE f.entity_type = 'thread' AND chat_fts MATCH ?${archiveClause}${profileClause}
             ORDER BY t.pinned DESC, t.updated_at DESC
             LIMIT ?;`,
            threadParams,
          ),
          db.getAllAsync(
            `SELECT m.*, t.title AS thread_title FROM chat_fts f
             JOIN messages m ON m.id = f.entity_id
             JOIN threads t ON t.id = m.thread_id
             WHERE f.entity_type = 'message' AND chat_fts MATCH ?${archiveClause}${profileClause}
             ORDER BY m.created_at DESC
             LIMIT ?;`,
            msgParams,
          ),
        ]);
        return {
          threads: threads || [],
          messages: (messages || []).map(normalizeMessageRow),
        };
      } catch {
        ftsEnabled = false;
      }
    }
  }

  const pattern = `%${escapeLikePattern(query)}%`;
  const archiveClause = includeArchived ? '' : ' AND archived = 0';
  const archiveJoinClause = includeArchived ? '' : ' AND t.archived = 0';
  const profileClause = profileId ? ' AND profile_id = ?' : '';
  const profileJoinClause = profileId ? ' AND t.profile_id = ?' : '';

  const threadParams = [pattern];
  const msgParams = [pattern];
  if (profileId) {
    threadParams.push(profileId);
    msgParams.push(profileId);
  }
  threadParams.push(safeLimit);
  msgParams.push(safeLimit);

  const [threads, messages] = await Promise.all([
    db.getAllAsync(
      `SELECT * FROM threads WHERE title LIKE ? ESCAPE '\\'${archiveClause}${profileClause}
       ORDER BY pinned DESC, updated_at DESC LIMIT ?;`,
      threadParams,
    ),
    db.getAllAsync(
      `SELECT m.*, t.title AS thread_title FROM messages m
       JOIN threads t ON t.id = m.thread_id
       WHERE m.content LIKE ? ESCAPE '\\'${archiveJoinClause}${profileJoinClause}
       ORDER BY m.created_at DESC LIMIT ?;`,
      msgParams,
    ),
  ]);

  return {
    threads: threads || [],
    messages: (messages || []).map(normalizeMessageRow),
  };
}

export async function upsertDownloadTask(task) {
  const db = await getAppDb();
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO download_queue (
      id, kind, entry_json, status, url, tmp_uri, final_uri, expected_sha256,
      bytes_written, total_bytes, resume_data, set_active, error_message, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      kind = excluded.kind,
      entry_json = excluded.entry_json,
      status = excluded.status,
      url = excluded.url,
      tmp_uri = excluded.tmp_uri,
      final_uri = excluded.final_uri,
      expected_sha256 = excluded.expected_sha256,
      bytes_written = excluded.bytes_written,
      total_bytes = excluded.total_bytes,
      resume_data = excluded.resume_data,
      set_active = excluded.set_active,
      error_message = excluded.error_message,
      updated_at = excluded.updated_at;`,
    [
      task.id,
      task.kind || 'model',
      typeof task.entry_json === 'string' ? task.entry_json : JSON.stringify(task.entry || {}),
      task.status || 'queued',
      task.url,
      task.tmp_uri,
      task.final_uri,
      task.expected_sha256,
      Number(task.bytes_written || 0),
      Number(task.total_bytes || 0),
      task.resume_data ?? null,
      task.set_active === false ? 0 : 1,
      task.error_message ?? null,
      task.created_at || now,
      now,
    ],
  );
}

export async function getDownloadTask(id) {
  const db = await getAppDb();
  const row = await db.getFirstAsync('SELECT * FROM download_queue WHERE id = ? LIMIT 1;', [id]);
  return row || null;
}

export async function listDownloadTasks(statuses = null) {
  const db = await getAppDb();
  if (Array.isArray(statuses) && statuses.length > 0) {
    const placeholders = statuses.map(() => '?').join(', ');
    return db.getAllAsync(
      `SELECT * FROM download_queue WHERE status IN (${placeholders}) ORDER BY updated_at DESC;`,
      statuses,
    );
  }
  return db.getAllAsync('SELECT * FROM download_queue ORDER BY updated_at DESC;');
}

export async function updateDownloadTask(id, patch = {}) {
  const db = await getAppDb();
  const sets = ['updated_at = ?'];
  const params = [Date.now()];
  const allowMap = {
    status: 'status',
    bytes_written: 'bytes_written',
    total_bytes: 'total_bytes',
    resume_data: 'resume_data',
    error_message: 'error_message',
  };
  Object.keys(allowMap).forEach((key) => {
    if (patch[key] !== undefined) {
      sets.push(`${allowMap[key]} = ?`);
      params.push(patch[key]);
    }
  });
  params.push(id);
  await db.runAsync(`UPDATE download_queue SET ${sets.join(', ')} WHERE id = ?;`, params);
}

export async function deleteDownloadTask(id) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM download_queue WHERE id = ?;', [id]);
}
