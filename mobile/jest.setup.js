// Minimal Jest mocks for native modules absent in Node/jsdom.
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: jest.fn(() => null),
  requireNativeModule: jest.fn(() => ({})),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { apiBaseUrl: 'https://api.vedok.app' } } },
}));

jest.mock('expo-device', () => ({
  totalMemory: 6 * 1024 * 1024 * 1024,
}));

jest.mock('expo-file-system', () => ({
  Paths: {
    document: { uri: 'file:///mock-documents' },
    availableDiskSpace: 10 * 1024 * 1024 * 1024,
  },
  Directory: jest.fn().mockImplementation((uri) => ({
    uri,
    exists: true,
    create: jest.fn(),
  })),
  File: jest.fn().mockImplementation((uri) => ({
    uri,
    exists: false,
    delete: jest.fn(),
    move: jest.fn(),
  })),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///mock-documents/',
  getFreeDiskStorageAsync: jest.fn(async () => 10 * 1024 * 1024 * 1024),
  createDownloadResumable: jest.fn(),
}));

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key);
    }),
    __store: store,
  };
});

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(async (n) => {
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) out[i] = (i * 17 + 42) & 0xff;
    return out;
  }),
}));

jest.mock('react-native-mmkv', () => ({
  createMMKV: jest.fn(() => {
    const map = new Map();
    return {
      getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
      getString: (k) => (map.has(k) ? map.get(k) : undefined),
      set: (k, v) => map.set(k, v),
      remove: (k) => map.delete(k),
      __map: map,
    };
  }),
}));

jest.mock('llama.rn', () => ({
  initLlama: jest.fn(),
}));
