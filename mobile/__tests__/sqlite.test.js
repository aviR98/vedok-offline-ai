import * as SQLite from 'expo-sqlite';
import {
  addMessage,
  archiveThread,
  createThread,
  deleteDownloadTask,
  deleteMessage,
  deleteThread,
  escapeLikePattern,
  getDownloadTask,
  getThreadMessages,
  isChatFtsEnabled,
  listDownloadTasks,
  openPackReadOnly,
  renameThread,
  runMigrations,
  SCHEMA_VERSION,
  searchThreadsAndMessages,
  setAppDbForTests,
  setChatFtsEnabledForTests,
  splitSqliteUri,
  togglePinThread,
  updateDownloadTask,
  updateMessage,
  upsertDownloadTask,
} from '../src/storage/sqlite';

function createMockDb(overrides = {}) {
  return {
    execAsync: jest.fn(async () => {}),
    runAsync: jest.fn(async () => {}),
    getAllAsync: jest.fn(async () => []),
    getFirstAsync: jest.fn(async () => null),
    withTransactionAsync: jest.fn(async (fn) => fn()),
    ...overrides,
  };
}

describe('sqlite storage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setAppDbForTests(null);
  });

  it('splits file URIs into directory and database name', () => {
    expect(splitSqliteUri('file:///docs/packs/first-aid.sqlite')).toEqual({
      directory: 'file:///docs/packs',
      databaseName: 'first-aid.sqlite',
    });
  });

  it('enforces PRAGMA query_only = ON and busy_timeout in openPackReadOnly', async () => {
    const execAsync = jest.fn(async () => {});
    SQLite.openDatabaseAsync.mockResolvedValueOnce({ execAsync });
    await openPackReadOnly('file:///docs/packs/first-aid.sqlite');
    expect(SQLite.openDatabaseAsync).toHaveBeenCalledWith(
      'first-aid.sqlite',
      { useNewConnection: true },
      'file:///docs/packs',
    );
    expect(execAsync).toHaveBeenCalledWith('PRAGMA query_only = ON;');
    expect(execAsync).toHaveBeenCalledWith('PRAGMA busy_timeout = 5000;');
  });

  it('rejects non-sqlite extensions in openPackReadOnly', async () => {
    await expect(openPackReadOnly('file:///docs/packs/bad.txt')).rejects.toThrow(/sqlite/i);
  });

  it('runs PRAGMA user_version migrations v0 -> v2 with busy_timeout and Sprint 2 columns', async () => {
    const execLog = [];
    const mockDb = createMockDb({
      execAsync: jest.fn(async (sql) => {
        execLog.push(sql);
      }),
      getFirstAsync: jest.fn(async (sql) => {
        if (sql.includes('PRAGMA user_version')) return { user_version: 0 };
        if (sql.includes('COUNT(*)')) return { cnt: 0 };
        return null;
      }),
      getAllAsync: jest.fn(async () => [{ name: 'id' }, { name: 'title' }]),
    });

    const res = await runMigrations(mockDb);
    expect(res).toEqual({ version: SCHEMA_VERSION, ftsEnabled: true });
    expect(execLog.some((s) => s.includes('PRAGMA busy_timeout = 5000'))).toBe(true);
    expect(execLog.some((s) => s.includes('ALTER TABLE threads ADD COLUMN pinned'))).toBe(true);
    expect(execLog.some((s) => s.includes('ALTER TABLE threads ADD COLUMN archived'))).toBe(true);
    expect(execLog.some((s) => s.includes('ALTER TABLE messages ADD COLUMN citations_json'))).toBe(
      true,
    );
    expect(execLog.some((s) => s.includes('ALTER TABLE messages ADD COLUMN truncated'))).toBe(true);
    expect(execLog.some((s) => s.includes('ALTER TABLE messages ADD COLUMN model_id'))).toBe(true);
    expect(execLog.some((s) => s.includes('CREATE TABLE IF NOT EXISTS download_queue'))).toBe(true);
    expect(execLog.some((s) => s.includes(`PRAGMA user_version = ${SCHEMA_VERSION}`))).toBe(true);
  });

  it('falls back gracefully when FTS5 is unavailable during migration and search', async () => {
    const mockDb = createMockDb({
      execAsync: jest.fn(async (sql) => {
        if (sql.includes('USING fts5')) throw new Error('no such module: fts5');
      }),
      getFirstAsync: jest.fn(async () => ({ user_version: 1 })),
      getAllAsync: jest.fn(async (sql) => {
        if (sql.includes('PRAGMA table_info')) return [];
        if (sql.includes('FROM threads WHERE title LIKE')) {
          return [{ id: 't1', title: '100% safe_guide', pinned: 0, archived: 0 }];
        }
        return [];
      }),
    });

    const mig = await runMigrations(mockDb);
    expect(mig.ftsEnabled).toBe(false);
    expect(isChatFtsEnabled()).toBe(false);

    setAppDbForTests(mockDb);
    const hits = await searchThreadsAndMessages('100% safe_guide');
    expect(hits.threads).toHaveLength(1);
    const threadQueryCall = mockDb.getAllAsync.mock.calls.find(([sql]) =>
      sql.includes('FROM threads WHERE title LIKE'),
    );
    expect(threadQueryCall[0]).toContain("ESCAPE '\\'");
    expect(threadQueryCall[1][0]).toBe('%100\\% safe\\_guide%');
    expect(escapeLikePattern('a%_\\b')).toBe('a\\%\\_\\\\b');
  });

  it('uses withTransactionAsync on addMessage and persists citations, truncated, and model_id', async () => {
    const mockDb = createMockDb({
      getAllAsync: jest.fn(async () => [
        {
          id: 'm1',
          role: 'assistant',
          content: 'Check pulse',
          citations_json: JSON.stringify([{ id: 'c1', title: 'CPR' }]),
          truncated: 1,
          model_id: 'demo-1b',
        },
      ]),
    });
    setAppDbForTests(mockDb);
    setChatFtsEnabledForTests(true);

    const thread = await createThread({ id: 't1', profileId: 'standard', title: 'First Aid' });
    expect(thread.pinned).toBe(0);
    expect(thread.archived).toBe(0);

    await addMessage({
      id: 'm1',
      threadId: 't1',
      role: 'assistant',
      content: 'Check pulse',
      createdAt: 100,
      citations: [{ id: 'c1', title: 'CPR' }],
      truncated: true,
      modelId: 'demo-1b',
    });

    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(2);
    const msgs = await getThreadMessages('t1');
    expect(msgs[0].citations).toEqual([{ id: 'c1', title: 'CPR' }]);
    expect(msgs[0].truncated).toBe(true);
    expect(msgs[0].model_id).toBe('demo-1b');

    await renameThread('t1', 'Emergency Steps');
    const pinRes = await togglePinThread('t1');
    expect(pinRes.pinned).toBe(1);
    const archRes = await archiveThread('t1', true);
    expect(archRes.archived).toBe(1);

    await updateMessage('m1', { content: 'Updated', truncated: false });
    await deleteMessage('m1');
    await deleteThread('t1');
    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(7);
  });

  it('supports download_queue CRUD operations', async () => {
    const row = { id: 'm1', kind: 'model', status: 'paused', resume_data: 'tok123' };
    const mockDb = createMockDb({
      getFirstAsync: jest.fn(async () => row),
      getAllAsync: jest.fn(async () => [row]),
    });
    setAppDbForTests(mockDb);

    await upsertDownloadTask({
      id: 'm1',
      kind: 'model',
      entry: { id: 'm1' },
      status: 'paused',
      url: 'https://models.vedok.app/m1.gguf',
      tmp_uri: 'file:///models/m1.tmp',
      final_uri: 'file:///models/m1.gguf',
      expected_sha256: 'a'.repeat(64),
      resume_data: 'tok123',
    });
    expect(await getDownloadTask('m1')).toEqual(row);
    expect(await listDownloadTasks(['paused'])).toEqual([row]);
    await updateDownloadTask('m1', { status: 'downloading', bytes_written: 100 });
    await deleteDownloadTask('m1');
    expect(mockDb.runAsync).toHaveBeenCalledTimes(3);
  });
});
