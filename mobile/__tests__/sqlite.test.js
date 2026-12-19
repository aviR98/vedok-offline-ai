import * as SQLite from 'expo-sqlite';
import {
  addMessage,
  createThread,
  getThreadMessages,
  openPackReadOnly,
  setAppDbForTests,
  splitSqliteUri,
} from '../src/storage/sqlite';

describe('sqlite storage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('splits file URIs into directory and database name', () => {
    expect(splitSqliteUri('file:///docs/packs/first-aid.sqlite')).toEqual({
      directory: 'file:///docs/packs',
      databaseName: 'first-aid.sqlite',
    });
  });

  it('enforces PRAGMA query_only = ON in openPackReadOnly', async () => {
    const execAsync = jest.fn(async () => {});
    SQLite.openDatabaseAsync.mockResolvedValueOnce({ execAsync });
    await openPackReadOnly('file:///docs/packs/first-aid.sqlite');
    expect(SQLite.openDatabaseAsync).toHaveBeenCalledWith(
      'first-aid.sqlite',
      { useNewConnection: true },
      'file:///docs/packs',
    );
    expect(execAsync).toHaveBeenCalledWith('PRAGMA query_only = ON;');
  });

  it('rejects non-sqlite extensions in openPackReadOnly', async () => {
    await expect(openPackReadOnly('file:///docs/packs/bad.txt')).rejects.toThrow(/sqlite/i);
  });

  it('supports thread and message persistence queries', async () => {
    const mockDb = {
      runAsync: jest.fn(async () => {}),
      getAllAsync: jest.fn(async () => [{ id: 'm1', role: 'user', content: 'hi' }]),
    };
    setAppDbForTests(mockDb);
    const thread = await createThread({ id: 't1', profileId: 'standard', title: 'Test' });
    expect(thread.id).toBe('t1');
    await addMessage({ id: 'm1', threadId: 't1', role: 'user', content: 'hi', createdAt: 100 });
    const msgs = await getThreadMessages('t1');
    expect(msgs).toHaveLength(1);
    expect(mockDb.runAsync).toHaveBeenCalledTimes(3);
    setAppDbForTests(null);
  });
});
