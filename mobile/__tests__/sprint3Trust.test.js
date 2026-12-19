import {
  addMessage,
  addMessageBranch,
  deletePersona,
  deleteUserMemory,
  getMessageBranches,
  getSiblingMessages,
  listPersonas,
  listUserMemory,
  runMigrations,
  SCHEMA_VERSION,
  setAppDbForTests,
  setMessageParentId,
  toggleUserMemory,
  upsertPersona,
  upsertUserMemory,
} from '../src/storage/sqlite';
import { PROFILE_IDS, resolveInitialRoute } from '../src/config/profiles';
import { buildThemeValue, clampFontScale, resolveThemeMode } from '../src/theme/ThemeProvider';
import {
  clearEnvelopeMemoryFallbackForTests,
  readCachedEnvelopeFile,
  writeCachedEnvelopeFile,
} from '../src/storage/envelopeCache';
import { PREF_KEYS, setPrefsStorageForTests } from '../src/storage/mmkv';
import { decryptBackupEnvelope, encryptBackupSnapshot } from '../src/services/BackupService';
import { analyzeScamHeuristic } from '../src/utils/scamHeuristic';
import { buildEffectiveRagContext, shouldPersistChat } from '../src/utils/chatHelpers';
import { extractCodeArtifacts } from '../src/components/ArtifactReaderModal';
import { getBiometricAvailability, promptAppUnlock } from '../src/utils/appLock';
import * as LocalAuthentication from 'expo-local-authentication';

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

function makeMemoryStorage() {
  const map = new Map();
  return {
    map,
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
  };
}

describe('Sprint 3 Trust, Foundation & Family UX', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setAppDbForTests(null);
    clearEnvelopeMemoryFallbackForTests();
  });

  it('migrates SQLite cleanly v0 -> v3 with parent_msg_id, personas, and user_memory', async () => {
    const execLog = [];
    const db = createMockDb({
      execAsync: jest.fn(async (sql) => {
        execLog.push(sql);
      }),
      getFirstAsync: jest.fn(async (sql) => {
        if (sql.includes('PRAGMA user_version')) return { user_version: 0 };
        if (sql.includes('COUNT(*)')) return { cnt: 0 };
        return null;
      }),
      getAllAsync: jest.fn(async () => [{ name: 'id' }]),
    });

    const res = await runMigrations(db);
    expect(SCHEMA_VERSION).toBe(3);
    expect(res.version).toBe(3);
    expect(execLog.some((s) => s.includes('ADD COLUMN parent_msg_id'))).toBe(true);
    expect(execLog.some((s) => s.includes('idx_messages_thread_parent'))).toBe(true);
    expect(execLog.some((s) => s.includes('CREATE TABLE IF NOT EXISTS personas'))).toBe(true);
    expect(execLog.some((s) => s.includes('CREATE TABLE IF NOT EXISTS user_memory'))).toBe(true);
    expect(execLog.some((s) => s.includes('PRAGMA user_version = 3'))).toBe(true);
  });

  it('supports branch read/insert helpers, personas CRUD, and user_memory CRUD', async () => {
    const branchRows = [
      { id: 'a1', thread_id: 't1', parent_msg_id: 'u1', role: 'assistant', content: 'Draft 1' },
      { id: 'a2', thread_id: 't1', parent_msg_id: 'u1', role: 'assistant', content: 'Draft 2' },
    ];
    const db = createMockDb({
      getFirstAsync: jest.fn(async (sql) => {
        if (sql.includes('FROM messages WHERE id = ?')) return branchRows[0];
        return null;
      }),
      getAllAsync: jest.fn(async (sql) => {
        if (sql.includes('FROM messages WHERE thread_id = ?')) return branchRows;
        if (sql.includes('FROM personas')) return [{ id: 'p1', name: 'Tutor', is_builtin: 0 }];
        if (sql.includes('FROM user_memory'))
          return [{ id: 'm1', content: 'Metric units', category: 'preference', enabled: 1 }];
        return [];
      }),
    });
    setAppDbForTests(db);

    await addMessage({
      id: 'a1',
      threadId: 't1',
      role: 'assistant',
      content: 'Draft 1',
      parentMsgId: 'u1',
    });
    await setMessageParentId('a1', 'u1');
    const added = await addMessageBranch({
      id: 'a2',
      threadId: 't1',
      parentMsgId: 'u1',
      content: 'Draft 2',
    });
    expect(added.parent_msg_id).toBe('u1');
    expect(await getMessageBranches('t1', 'u1')).toHaveLength(2);
    expect(await getSiblingMessages('a1')).toHaveLength(2);

    await expect(
      addMessageBranch({ id: 'bad', threadId: 't1', parentMsgId: null, content: 'x' }),
    ).rejects.toThrow(/parentMsgId/i);

    const p = await upsertPersona({ id: 'p1', name: 'Tutor', system_prompt: 'Be concise.' });
    expect(p.is_builtin).toBe(false);
    expect(await listPersonas()).toHaveLength(1);
    await deletePersona('p1');

    const mem = await upsertUserMemory({ id: 'm1', content: 'Metric units' });
    expect(mem.enabled).toBe(true);
    expect(await listUserMemory({ enabledOnly: true })).toHaveLength(1);
    expect((await toggleUserMemory('m1', false)).enabled).toBe(false);
    await deleteUserMemory('m1');
  });

  it('routes Elder profile to /elder when a model is installed and /onboarding otherwise', () => {
    expect(
      resolveInitialRoute({ installedModelsCount: 0, activeProfileId: PROFILE_IDS.ELDER }),
    ).toBe('/onboarding');
    expect(
      resolveInitialRoute({ installedModelsCount: 1, activeProfileId: PROFILE_IDS.ELDER }),
    ).toBe('/elder');
    expect(
      resolveInitialRoute({ installedModelsCount: 1, activeProfileId: PROFILE_IDS.STANDARD }),
    ).toBe('/chat');
  });

  it('clamps decoupled font scale (0.9x-1.6x) and applies highContrastEnabled override', () => {
    expect(clampFontScale(0.5)).toBe(0.9);
    expect(clampFontScale(2.4)).toBe(1.6);
    expect(clampFontScale(1.234)).toBe(1.23);
    expect(clampFontScale(null)).toBeNull();

    const mode = resolveThemeMode({
      themePreference: 'light',
      activeProfileId: 'standard',
      systemScheme: 'light',
      highContrastEnabled: true,
    });
    expect(mode).toBe('elderHighContrast');

    const theme = buildThemeValue({
      themeMode: 'light',
      activeProfileId: 'standard',
      width: 390,
      height: 844,
      themePreference: 'light',
      setThemePreference: () => {},
      fontScaleOverride: 1.5,
    });
    expect(theme.fontScale).toBe(1.5);
    expect(theme.typography.body.fontSize).toBeCloseTo(24, 1);
  });

  it('migrates cached catalog envelope out of MMKV into envelopeCache', () => {
    const mmkv = makeMemoryStorage();
    setPrefsStorageForTests(mmkv);
    const sample = { payload: { models: [{ id: 'demo' }] } };
    mmkv.set(PREF_KEYS.CACHED_MANIFEST_JSON, JSON.stringify(sample));

    const migrated = readCachedEnvelopeFile(PREF_KEYS.CACHED_MANIFEST_JSON);
    expect(migrated).toEqual(sample);
    expect(mmkv.getString(PREF_KEYS.CACHED_MANIFEST_JSON)).toBeUndefined();

    writeCachedEnvelopeFile(PREF_KEYS.CACHED_PACKS_JSON, { payload: { packs: [{ id: 'p1' }] } });
    expect(readCachedEnvelopeFile(PREF_KEYS.CACHED_PACKS_JSON)).toEqual({
      payload: { packs: [{ id: 'p1' }] },
    });
  });

  it('enforces Incognito non-persistence and excludes saved memory during Incognito', () => {
    expect(shouldPersistChat({ incognito: true })).toBe(false);
    expect(shouldPersistChat({ incognito: false })).toBe(true);

    const normalCtx = buildEffectiveRagContext({
      ragContext: 'First aid excerpt',
      persona: { name: 'Coach', system_prompt: 'Use bullets.' },
      memories: [{ content: 'Prefer Celsius', category: 'preference', enabled: true }],
      memoryEnabled: true,
      incognito: false,
    });
    expect(normalCtx).toContain('Active persona (Coach)');
    expect(normalCtx).toContain('Prefer Celsius');
    expect(normalCtx).toContain('First aid excerpt');

    const incogCtx = buildEffectiveRagContext({
      ragContext: 'Excerpt',
      persona: { name: 'Coach', system_prompt: 'Use bullets.' },
      memories: [{ content: 'Secret note', category: 'profile', enabled: true }],
      memoryEnabled: true,
      incognito: true,
    });
    expect(incogCtx).not.toContain('Secret note');
    expect(incogCtx).toContain('Active persona (Coach)');
  });

  it('encrypts and decrypts backup envelopes with Encrypt-then-MAC and detects tampering', async () => {
    const snap = {
      schema_version: 3,
      threads: [{ id: 't1', title: 'Offline Notes' }],
      messages: [{ id: 'm1', thread_id: 't1', role: 'user', content: 'Hello offline' }],
      personas: [],
      user_memory: [],
    };
    const encrypted = await encryptBackupSnapshot(snap, 'secret-pass');
    expect(encrypted.encrypted).toBe(true);
    expect(encrypted.data_b64).not.toContain('Offline Notes');

    const restored = decryptBackupEnvelope(encrypted, 'secret-pass');
    expect(restored.messages[0].content).toBe('Hello offline');

    expect(() => decryptBackupEnvelope(encrypted, 'wrong-pass')).toThrow(/passphrase/i);
    const tampered = { ...encrypted, data_b64: encrypted.data_b64.slice(0, -2) + 'AA' };
    expect(() => decryptBackupEnvelope(tampered, 'secret-pass')).toThrow(/modified|passphrase/i);
  });

  it('detects scam patterns offline and extracts code artifacts', () => {
    expect(analyzeScamHeuristic('').level).toBe('none');
    expect(
      analyzeScamHeuristic(
        'URGENT! Your bank KYC account blocked. Share OTP immediately at http://bit.ly/fake',
      ).level,
    ).toBe('high');
    expect(analyzeScamHeuristic('Your parcel held — call customs immediately').level).toBe(
      'caution',
    );
    expect(analyzeScamHeuristic('Are we meeting at 5pm for tea?').level).toBe('low');

    const blocks = extractCodeArtifacts('Intro\n```js\nconst x = 1;\n```\nEnd');
    expect(blocks).toEqual([{ language: 'js', code: 'const x = 1;\n' }]);
  });

  it('checks biometric availability and unlocks gracefully via expo-local-authentication', async () => {
    const avail = await getBiometricAvailability();
    expect(avail.available).toBe(true);
    const okRes = await promptAppUnlock();
    expect(okRes).toEqual({ ok: true, reason: null });

    LocalAuthentication.isEnrolledAsync.mockResolvedValueOnce(false);
    const unavailRes = await promptAppUnlock();
    expect(unavailRes).toEqual({ ok: false, reason: 'unavailable' });
  });
});
