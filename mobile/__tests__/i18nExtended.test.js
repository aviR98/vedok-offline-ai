import fs from 'fs';
import path from 'path';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import renderer, { act } from 'react-test-renderer';

import { ChatTopBar } from '../src/components/ChatTopBar';
import { LANGUAGES, LOCALES, setLanguage, t } from '../src/i18n';
import { FeaturesHubScreen } from '../src/screens/FeaturesHubScreen';
import { ModelsScreen } from '../src/screens/ModelsScreen';
import { PrivacyTrustScreen } from '../src/screens/PrivacyTrustScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import { setPrefsStorageForTests } from '../src/storage/mmkv';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockSetOptions = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useNavigation: () => ({ setOptions: mockSetOptions }),
}));

const mockAppState = {
  deviceRamMb: 6144,
  installedModels: [
    {
      id: 'm1',
      name: 'Qwen 2.5 1.5B',
      quant: 'Q4_K_M',
      size_bytes: 1_040_000_000,
      estimated_ram_mb: 1600,
    },
  ],
  activeModel: {
    id: 'm1',
    name: 'Qwen 2.5 1.5B',
    quant: 'Q4_K_M',
    size_bytes: 1_040_000_000,
    estimated_ram_mb: 1600,
  },
  installedPacks: [],
  activeProfileId: 'standard',
  activeProfile: { id: 'standard', label: 'Standard', shortLabel: 'Standard' },
  modelLoading: false,
  telemetryOptIn: false,
  themePreference: 'light',
  backupExclusionStatus: { ok: true, failedKinds: [] },
  appLockEnabled: false,
  selectModel: jest.fn(),
  deleteArtifact: jest.fn(async () => ({ ok: true })),
  refreshLocalState: jest.fn(async () => {}),
  updateTelemetryOptIn: jest.fn(),
  updateThemePreference: jest.fn(),
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

jest.mock('../src/services/CatalogService', () => ({
  fetchSignedManifestWithStatus: jest.fn(async () => ({
    envelope: { payload: { models: [] } },
    status: 'fresh',
    fetchedAt: Date.now(),
  })),
  fetchSignedPacksWithStatus: jest.fn(async () => ({
    envelope: { payload: { packs: [] } },
    status: 'fresh',
    fetchedAt: Date.now(),
  })),
  getCachedManifestWithStatus: jest.fn(() => ({
    envelope: { payload: { models: [] } },
    status: 'fresh',
    fetchedAt: Date.now(),
  })),
  getCachedPacksWithStatus: jest.fn(() => ({
    envelope: { payload: { packs: [] } },
    status: 'fresh',
    fetchedAt: Date.now(),
  })),
  formatCatalogAge: jest.fn(() => 'just now'),
}));

jest.mock('../src/services/ModelDownloader', () => ({
  modelDownloader: {
    downloadArtifact: jest.fn(async () => ({ canceled: false })),
    cancelDownload: jest.fn(async () => true),
    resumeDownload: jest.fn(async () => {}),
    listDownloads: jest.fn(() => []),
  },
}));

jest.mock('../src/utils/crowdTelemetry', () => ({
  fetchTelemetrySummary: jest.fn(async () => ({ status: 'ok', buckets: [] })),
  pickModelCrowdMetrics: jest.fn(() => null),
}));

jest.mock('../src/services/TelemetryService', () => ({
  telemetryService: {
    getSentLog: jest.fn(() => []),
    clearSentLog: jest.fn(),
  },
}));

jest.mock('../src/storage/sqlite', () => ({
  clearAllThreads: jest.fn(async () => {}),
}));

jest.mock('../src/utils/securePin', () => ({
  getPinStatus: jest.fn(async () => ({ state: 'empty', remainingMs: 0 })),
  setKidPin: jest.fn(async () => {}),
  verifyKidPin: jest.fn(async () => ({ ok: true })),
  clearKidPin: jest.fn(async () => ({ ok: true })),
}));

function createMemoryStorage() {
  const map = new Map();
  return {
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, String(v)),
    delete: (k) => map.delete(k),
  };
}

function wrap(node) {
  return React.createElement(
    SafeAreaProvider,
    {
      initialMetrics: {
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      },
    },
    React.createElement(ThemeProvider, { initialPreference: 'light' }, node),
  );
}

function collectTexts(root) {
  return root
    .findAllByType(Text)
    .map((node) => {
      const c = node.props.children;
      return Array.isArray(c) ? c.join('') : c;
    })
    .filter((v) => typeof v === 'string');
}

const REQUIRED_ENGLISH_KEYS = {
  'chat.offlineStatus': 'Offline · On this phone',
  'chat.loadingModel': 'Loading model',
  'library.title': 'Library',
  'library.modelsTab': 'Models',
  'library.packsTab': 'Life Packs',
  'library.onThisPhone': 'On this phone',
  'library.available': 'Available',
  'settings.title': 'Settings',
  'settings.appearance': 'Appearance',
  'settings.family': 'Family',
  'settings.privacy': 'Privacy',
  'settings.storage': 'Storage',
  'settings.languages': 'Language',
  'compliance.legalPrivacyTitle': 'Legal & privacy',
  'tools.title': 'Offline Tools',
  'tools.subtitle': 'Everything runs on this phone',
};

const M3_ROUTES = [
  { testID: 'tools-row-syllabus-tracker', route: '/syllabus-tracker' },
  { testID: 'tools-row-exam-prep', route: '/exam-prep' },
  { testID: 'tools-row-exam-mock-quiz', route: '/exam-mock-quiz' },
  { testID: 'tools-row-exam-results', route: '/exam-results' },
  { testID: 'tools-row-flashcards', route: '/flashcards' },
  { testID: 'tools-row-bedtime-stories', route: '/bedtime-stories' },
  { testID: 'tools-row-story-reader', route: '/story-reader' },
  { testID: 'tools-row-attendance-import', route: '/attendance-import' },
  { testID: 'tools-row-attendance-tracker', route: '/attendance-tracker' },
  { testID: 'tools-row-form-builder', route: '/form-generator' },
  { testID: 'tools-row-form-preview', route: '/form-preview' },
  { testID: 'tools-row-everyday-professions', route: '/profession-tools' },
  { testID: 'tools-row-farmer-companion', route: '/farmer-companion' },
  { testID: 'tools-row-elder-medicine', route: '/elder-medicine' },
  { testID: 'tools-row-shopkeeper-sheet', route: '/shopkeeper-sheet' },
];

describe('Extended offline i18n & 15 M3 route wiring', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPrefsStorageForTests(createMemoryStorage());
    setLanguage('en');
  });

  it('provides all Chat/Library/Settings/Compliance/Tools keys in all 11 locales with exact English defaults', () => {
    expect(LANGUAGES).toHaveLength(11);

    for (const [key, expectedEn] of Object.entries(REQUIRED_ENGLISH_KEYS)) {
      expect(t(key, {}, 'en')).toBe(expectedEn);

      for (const { code } of LANGUAGES) {
        const value = t(key, {}, code);
        expect(typeof value).toBe('string');
        expect(value.length).toBeGreaterThan(0);
        expect(value).not.toBe(key);
        expect(LOCALES[code]).toBeTruthy();
      }
    }

    const localesDir = path.join(path.dirname(require.resolve('../src/i18n')), 'locales');
    for (const { code } of LANGUAGES) {
      if (code === 'en') continue;
      const source = fs.readFileSync(path.join(localesDir, `${code}.js`), 'utf8');
      const stringLines = source.split('\n').filter((line) => /:\s*['"]/.test(line));
      expect(stringLines.length).toBeGreaterThanOrEqual(45);
      for (const line of stringLines) {
        expect(line).toContain('// needs native review');
      }
    }
  });

  it('wires useTranslation() across ChatTopBar, ModelsScreen, SettingsScreen, PrivacyTrustScreen, and FeaturesHubScreen', async () => {
    setLanguage('hi');

    let chatBarTree;
    let modelsTree;
    let settingsTree;
    let privacyTree;
    let hubTree;

    await act(async () => {
      chatBarTree = renderer.create(wrap(React.createElement(ChatTopBar, { modelLoading: false })));
      modelsTree = renderer.create(wrap(React.createElement(ModelsScreen)));
      settingsTree = renderer.create(wrap(React.createElement(SettingsScreen)));
      privacyTree = renderer.create(wrap(React.createElement(PrivacyTrustScreen)));
      hubTree = renderer.create(wrap(React.createElement(FeaturesHubScreen)));
    });

    expect(collectTexts(chatBarTree.root)).toContain(t('chat.offlineStatus', {}, 'hi'));
    expect(collectTexts(modelsTree.root)).toContain(t('library.title', {}, 'hi'));
    expect(collectTexts(modelsTree.root)).toContain(t('library.onThisPhone', {}, 'hi'));
    expect(collectTexts(settingsTree.root)).toContain(t('settings.title', {}, 'hi'));
    expect(collectTexts(settingsTree.root)).toContain(t('compliance.legalPrivacyTitle', {}, 'hi'));
    expect(collectTexts(privacyTree.root)).toContain(t('compliance.policiesData', {}, 'hi'));
    expect(collectTexts(hubTree.root)).toContain(t('tools.title', {}, 'hi'));
    expect(collectTexts(hubTree.root)).toContain(t('tools.subtitle', {}, 'hi'));

    act(() => {
      chatBarTree.unmount();
      modelsTree.unmount();
      settingsTree.unmount();
      privacyTree.unmount();
      hubTree.unmount();
    });
  });

  it('routes all 15 M3 tool rows in FeaturesHubScreen directly to live routes and registers them in _layout.js', async () => {
    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(FeaturesHubScreen)));
    });

    for (const item of M3_ROUTES) {
      mockPush.mockClear();
      act(() => {
        tree.root.findByProps({ testID: item.testID }).props.onPress();
      });
      expect(mockPush).toHaveBeenCalledWith(item.route);
    }

    expect(tree.root.findByProps({ testID: 'tools-status-toast' }).props.visible).toBe(false);

    const layoutSource = fs.readFileSync(require.resolve('../app/_layout'), 'utf8');
    for (const item of M3_ROUTES) {
      const screenName = item.route.slice(1);
      expect(layoutSource).toContain(`name="${screenName}"`);
    }

    act(() => {
      tree.unmount();
    });
  });
});
