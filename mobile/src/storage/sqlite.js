import * as SQLite from 'expo-sqlite';

export const APP_DB_NAME = 'vedok.db';

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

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

let appDbPromise = null;

export async function getAppDb() {
  if (!appDbPromise) {
    appDbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(APP_DB_NAME);
      await db.execAsync(SCHEMA_SQL);
      return db;
    })();
  }
  return appDbPromise;
}

export function setAppDbForTests(db) {
  appDbPromise = db ? Promise.resolve(db) : null;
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
  return db;
}

export async function upsertInstalledModel(model, localUri, { setActive = true } = {}) {
  const db = await getAppDb();
  const now = Date.now();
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
  await db.runAsync('UPDATE installed_models SET is_active = 0;');
  await db.runAsync('UPDATE installed_models SET is_active = 1 WHERE id = ?;', [modelId]);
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
  const next = await db.getFirstAsync(
    'SELECT * FROM installed_models ORDER BY is_active DESC, installed_at DESC LIMIT 1;',
  );
  if (!next) return null;
  await db.runAsync('UPDATE installed_models SET is_active = 0;');
  await db.runAsync('UPDATE installed_models SET is_active = 1 WHERE id = ?;', [next.id]);
  return { ...next, is_active: 1 };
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
  await db.runAsync('UPDATE threads SET active_pack_id = NULL WHERE active_pack_id = ?;', [packId]);
  await db.runAsync('DELETE FROM life_packs WHERE id = ?;', [packId]);
}

export async function createThread({
  id,
  profileId = 'standard',
  title = 'New Chat',
  activePackId = null,
}) {
  const db = await getAppDb();
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO threads (id, profile_id, title, active_pack_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?);',
    [id, profileId, title.slice(0, 80), activePackId, now, now],
  );
  return {
    id,
    profile_id: profileId,
    title: title.slice(0, 80),
    active_pack_id: activePackId,
    created_at: now,
    updated_at: now,
  };
}

export async function listThreads(profileId = null) {
  const db = await getAppDb();
  if (profileId) {
    return db.getAllAsync('SELECT * FROM threads WHERE profile_id = ? ORDER BY updated_at DESC;', [
      profileId,
    ]);
  }
  return db.getAllAsync('SELECT * FROM threads ORDER BY updated_at DESC;');
}

export async function getThreadMessages(threadId) {
  const db = await getAppDb();
  return db.getAllAsync('SELECT * FROM messages WHERE thread_id = ? ORDER BY created_at ASC;', [
    threadId,
  ]);
}

export async function addMessage({ id, threadId, role, content, createdAt = Date.now() }) {
  const db = await getAppDb();
  await db.runAsync(
    'INSERT INTO messages (id, thread_id, role, content, created_at) VALUES (?, ?, ?, ?, ?);',
    [id, threadId, role, content, createdAt],
  );
  await db.runAsync('UPDATE threads SET updated_at = ? WHERE id = ?;', [createdAt, threadId]);
}

export async function deleteThread(threadId) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM messages WHERE thread_id = ?;', [threadId]);
  await db.runAsync('DELETE FROM threads WHERE id = ?;', [threadId]);
}

export async function clearAllThreads() {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM messages;');
  await db.runAsync('DELETE FROM threads;');
}
