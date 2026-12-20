import React from 'react';
import { Switch, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import renderer, { act } from 'react-test-renderer';

import LanguagesRoute from '../app/languages';
import { ProfileSwitcherSheet } from '../src/components/ProfileSwitcherSheet';
import { resetAllPrefs, setPrefsStorageForTests } from '../src/storage/mmkv';
import { PALETTES } from '../src/theme/colors';
import { ThemeProvider } from '../src/theme/ThemeProvider';
import { getLanguage, setLanguage, t } from '../src/i18n';
import { AccessibilityScreen } from '../src/screens/AccessibilityScreen';
import { BackupScreen } from '../src/screens/BackupScreen';
import { DeviceHealthScreen } from '../src/screens/DeviceHealthScreen';
import { DiagnosticsScreen } from '../src/screens/DiagnosticsScreen';
import { LanguagesScreen } from '../src/screens/LanguagesScreen';
import { MemoryScreen } from '../src/screens/MemoryScreen';
import { PersonasScreen } from '../src/screens/PersonasScreen';
import { ProfilesScreen } from '../src/screens/ProfilesScreen';
import { ScamCheckScreen } from '../src/screens/ScamCheckScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import { TemplatesScreen } from '../src/screens/TemplatesScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => {
  const ReactLib = require('react');
  const { View: RNView } = require('react-native');
  function MockStack({ children }) {
    return ReactLib.createElement(RNView, null, children);
  }
  MockStack.Screen = function MockStackScreen() {
    return null;
  };
  return {
    Stack: MockStack,
    useRouter: () => ({
      push: mockPush,
      back: mockBack,
      replace: mockReplace,
      canGoBack: mockCanGoBack,
    }),
    useLocalSearchParams: () => ({}),
  };
});

const mockClearAllThreads = jest.fn(async () => {});
jest.mock('../src/storage/sqlite', () => ({
  clearAllThreads: (...args) => mockClearAllThreads(...args),
  listUserMemory: jest.fn(async () => [
    { id: 'mem-1', content: 'Use metric units', category: 'preference', enabled: 1 },
  ]),
  upsertUserMemory: jest.fn(async () => {}),
  toggleUserMemory: jest.fn(async () => {}),
  deleteUserMemory: jest.fn(async () => {}),
  clearUserMemory: jest.fn(async () => {}),
  listPersonas: jest.fn(async () => [
    {
      id: 'p-1',
      name: 'Field Guide',
      description: 'Concise helper',
      system_prompt: 'Be concise.',
      is_builtin: 0,
    },
  ]),
  upsertPersona: jest.fn(async () => {}),
  deletePersona: jest.fn(async () => {}),
}));

const mockGetPinStatus = jest.fn();
const mockSetKidPin = jest.fn();
const mockVerifyKidPin = jest.fn();
const mockClearKidPin = jest.fn();
jest.mock('../src/utils/securePin', () => ({
  getPinStatus: (...args) => mockGetPinStatus(...args),
  setKidPin: (...args) => mockSetKidPin(...args),
  verifyKidPin: (...args) => mockVerifyKidPin(...args),
  clearKidPin: (...args) => mockClearKidPin(...args),
}));

const mockSwitchProfile = jest.fn();
const mockUpdateThemePreference = jest.fn();
const mockUpdateTelemetryOptIn = jest.fn();
const mockUpdateFontScaleOverride = jest.fn();
const mockUpdateHighContrastPref = jest.fn();
const mockUpdateMemoryEnabled = jest.fn();
const mockUpdateActivePersonaId = jest.fn();
const mockRefreshDiagnostics = jest.fn();

const defaultAppState = {
  deviceRamMb: 6144,
  activeProfileId: 'standard',
  activeProfile: { id: 'standard', label: 'Standard', shortLabel: 'Standard' },
  switchProfile: mockSwitchProfile,
  telemetryOptIn: false,
  updateTelemetryOptIn: mockUpdateTelemetryOptIn,
  themePreference: 'system',
  updateThemePreference: mockUpdateThemePreference,
  backupExclusionStatus: { ok: true, failedKinds: [] },
  installedModels: [{ id: 'm1', name: 'Qwen 2.5 1.5B', size_bytes: 1_040_000_000 }],
  installedPacks: [{ id: 'fa', title: 'First Aid', size_bytes: 17_600_000 }],
  activeModel: { id: 'm1', name: 'Qwen 2.5 1.5B' },
  fontScaleOverride: null,
  updateFontScaleOverride: mockUpdateFontScaleOverride,
  highContrastPref: false,
  updateHighContrastPref: mockUpdateHighContrastPref,
  lastBackupAt: null,
  refreshLastBackupAt: jest.fn(),
  diagnostics: {
    modelId: 'm1',
    quant: 'Q4_K_M',
    kvCacheQuant: 'q8_0',
    loadTimeMs: 320,
    lastTtftMs: 140,
    lastTokensPerSec: 16.4,
    lastPeakRamMb: 1850,
    contextLength: 4096,
    canceledCount: 0,
  },
  refreshDiagnostics: mockRefreshDiagnostics,
  memoryEnabled: true,
  updateMemoryEnabled: mockUpdateMemoryEnabled,
  activePersonaId: null,
  updateActivePersonaId: mockUpdateActivePersonaId,
};

let mockCurrentAppState = { ...defaultAppState };

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockCurrentAppState,
}));

function createMemMmkv() {
  const map = new Map();
  return {
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
  };
}

const mountedTrees = [];

function renderWithProviders(node, { preference = 'light', profileId = 'standard' } = {}) {
  const tree = renderer.create(
    React.createElement(
      SafeAreaProvider,
      {
        initialMetrics: {
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 44, left: 0, right: 0, bottom: 34 },
        },
      },
      React.createElement(
        ThemeProvider,
        { initialPreference: preference, activeProfileId: profileId },
        node,
      ),
    ),
  );
  mountedTrees.push(tree);
  return tree;
}

function flattenText(tree) {
  return tree.root
    .findAllByType(Text)
    .map((n) => (Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children))
    .filter((v) => typeof v === 'string');
}

describe('C4 Profile Switcher, Parent PIN, Settings, Languages & Restyled Screens', () => {
  afterEach(() => {
    while (mountedTrees.length > 0) {
      const tree = mountedTrees.pop();
      act(() => {
        tree.unmount();
      });
    }
    jest.useRealTimers();
  });

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    setPrefsStorageForTests(createMemMmkv());
    resetAllPrefs();
    setLanguage('en');
    mockCurrentAppState = { ...defaultAppState };
    mockGetPinStatus.mockResolvedValue({
      state: 'empty',
      configured: false,
      corrupt: false,
      locked: false,
      remainingMs: 0,
      failedAttempts: 0,
    });
    mockSwitchProfile.mockResolvedValue({ ok: true });
    mockSetKidPin.mockResolvedValue(true);
    mockVerifyKidPin.mockResolvedValue({ ok: true, remainingMs: 0, attemptsLeft: 5 });
    mockClearKidPin.mockResolvedValue({ ok: true, remainingMs: 0, attemptsLeft: 5 });
  });

  describe('ProfileSwitcherSheet & ProfilesScreen', () => {
    it('renders 3 profiles with Elder 22pt Aa preview, Kid lock, and footer', async () => {
      const onClose = jest.fn();
      let tree;
      await act(async () => {
        tree = renderWithProviders(
          React.createElement(ProfileSwitcherSheet, { visible: true, onClose }),
        );
      });

      const texts = flattenText(tree);
      expect(texts).toContain("Who's using Vedok?");
      expect(texts).toContain('Standard');
      expect(texts).toContain('Elder Mode');
      expect(texts).toContain('Kid Mode');
      expect(texts).toContain('Aa');
      expect(texts).toContain('Leaving Kid Mode needs the parent PIN.');

      const aaNode = tree.root.findByProps({ testID: 'profile-switcher-elder-aa' });
      expect(aaNode.props.style.fontSize).toBe(22);

      await act(async () => {
        await tree.root.findByProps({ testID: 'profile-select-elder' }).props.onPress();
      });
      expect(mockSwitchProfile).toHaveBeenCalledWith('elder');
      expect(onClose).toHaveBeenCalled();
    });

    it('gates Kid Mode setup when no PIN exists and verifies PIN + lockout when exiting Kid Mode', async () => {
      const onClose = jest.fn();
      let tree;
      await act(async () => {
        tree = renderWithProviders(
          React.createElement(ProfileSwitcherSheet, { visible: true, onClose }),
        );
      });

      await act(async () => {
        await tree.root.findByProps({ testID: 'profile-select-kid' }).props.onPress();
      });
      expect(tree.root.findByProps({ testID: 'pin-modal-title' }).props.children).toBe(
        'Set Parent PIN',
      );

      for (const d of ['1', '3', '5', '7']) {
        act(() => {
          tree.root.findByProps({ testID: `pin-key-${d}` }).props.onPress();
        });
      }
      await act(async () => {
        await tree.root.findByProps({ testID: 'pin-modal-submit' }).props.onPress();
      });
      expect(mockSetKidPin).toHaveBeenCalledWith('1357');
      expect(mockSwitchProfile).toHaveBeenCalledWith('kid');

      mockCurrentAppState = { ...defaultAppState, activeProfileId: 'kid' };
      mockGetPinStatus.mockResolvedValue({
        state: 'configured',
        configured: true,
        corrupt: false,
        locked: true,
        remainingMs: 180_000,
        failedAttempts: 5,
      });

      let kidTree;
      await act(async () => {
        kidTree = renderWithProviders(
          React.createElement(ProfileSwitcherSheet, { visible: true, onClose }),
          { profileId: 'kid' },
        );
      });

      await act(async () => {
        await kidTree.root.findByProps({ testID: 'profile-select-standard' }).props.onPress();
      });
      expect(kidTree.root.findByProps({ testID: 'pin-modal-title' }).props.children).toBe(
        'Enter parent PIN',
      );
      expect(kidTree.root.findByProps({ testID: 'pin-modal-lockout' })).toBeTruthy();
    });

    it('renders ProfilesScreen across Light, Dark, and Elder modes and switches profile', async () => {
      let tree;
      await act(async () => {
        tree = renderWithProviders(React.createElement(ProfilesScreen), { preference: 'dark' });
      });
      expect(tree.root.findByProps({ testID: 'profile-card-elder' })).toBeTruthy();

      await act(async () => {
        await tree.root.findByProps({ testID: 'profile-select-elder' }).props.onPress();
      });
      expect(mockSwitchProfile).toHaveBeenCalledWith('elder');
      expect(tree.root.findByProps({ testID: 'profiles-notice' })).toBeTruthy();
    });
  });

  describe('SettingsScreen', () => {
    it('renders Field-Guide sections, theme SegmentedControl, backup warning, and 5x diagnostics tap', async () => {
      mockCurrentAppState = {
        ...defaultAppState,
        backupExclusionStatus: { ok: false, failedKinds: ['model'] },
      };

      let tree;
      await act(async () => {
        tree = renderWithProviders(React.createElement(SettingsScreen));
      });

      expect(tree.root.findByProps({ testID: 'settings-title' }).props.children).toBe('Settings');
      expect(tree.root.findByProps({ testID: 'settings-theme-segmented' })).toBeTruthy();
      expect(tree.root.findByProps({ testID: 'settings-backup-warning' })).toBeTruthy();

      const darkTab = tree.root
        .findAllByProps({ testID: 'settings-theme-segmented-tab-dark' })
        .find((p) => p.props.accessibilityRole === 'tab');
      act(() => {
        darkTab.props.onPress();
      });
      expect(mockUpdateThemePreference).toHaveBeenCalledWith('dark');

      const sw = tree.root.findByProps({ testID: 'settings-telemetry-switch' });
      act(() => {
        sw.props.onValueChange(true);
      });
      expect(mockUpdateTelemetryOptIn).toHaveBeenCalledWith(true);

      await act(async () => {
        tree.root.findByProps({ testID: 'settings-language-row' }).props.onPress();
      });
      expect(mockPush).toHaveBeenCalledWith('/languages');

      const complianceRoutes = [
        ['settings-open-trust-btn', '/privacy-trust'],
        ['settings-open-limits-btn', '/limits-capabilities'],
        ['settings-open-devmsg-btn', '/developer-message'],
        ['settings-open-support-btn', '/support-request'],
        ['settings-open-about-btn', '/about'],
      ];
      for (const [id, route] of complianceRoutes) {
        mockPush.mockClear();
        act(() => {
          tree.root.findByProps({ testID: id }).props.onPress();
        });
        expect(mockPush).toHaveBeenCalledWith(route);
      }

      mockPush.mockClear();
      for (let i = 0; i < 5; i += 1) {
        act(() => {
          tree.root.findByProps({ testID: 'settings-version-tap' }).props.onPress();
        });
      }
      expect(mockPush).toHaveBeenCalledWith('/diagnostics');
    });

    it('shows Elder Mode theme note instead of SegmentedControl and gates Storage in Kid Mode', async () => {
      mockCurrentAppState = {
        ...defaultAppState,
        activeProfileId: 'elder',
        activeProfile: { id: 'elder', label: 'Elder Mode' },
      };

      let elderTree;
      await act(async () => {
        elderTree = renderWithProviders(React.createElement(SettingsScreen), {
          profileId: 'elder',
        });
      });
      expect(elderTree.root.findByProps({ testID: 'settings-elder-theme-note' })).toBeTruthy();
      expect(elderTree.root.findAllByProps({ testID: 'settings-theme-segmented' })).toHaveLength(0);

      mockCurrentAppState = {
        ...defaultAppState,
        activeProfileId: 'kid',
        activeProfile: { id: 'kid', label: 'Kid Mode' },
      };
      mockGetPinStatus.mockResolvedValue({
        state: 'configured',
        configured: true,
        corrupt: false,
        locked: false,
        remainingMs: 0,
        failedAttempts: 0,
      });

      let kidTree;
      await act(async () => {
        kidTree = renderWithProviders(React.createElement(SettingsScreen), { profileId: 'kid' });
      });
      await act(async () => {
        await kidTree.root.findByProps({ testID: 'settings-open-storage-btn' }).props.onPress();
      });
      expect(kidTree.root.findByProps({ testID: 'pin-modal-title' }).props.children).toBe(
        'Verify Parent PIN',
      );
    });

    it('confirms Clear chat history via AppSheet and calls clearAllThreads', async () => {
      let tree;
      await act(async () => {
        tree = renderWithProviders(React.createElement(SettingsScreen));
      });

      await act(async () => {
        await tree.root.findByProps({ testID: 'settings-clear-history-btn' }).props.onPress();
      });
      expect(tree.root.findByProps({ testID: 'settings-clear-confirm-sheet' })).toBeTruthy();

      await act(async () => {
        await tree.root.findByProps({ testID: 'settings-clear-confirm-btn' }).props.onPress();
      });
      expect(mockClearAllThreads).toHaveBeenCalledTimes(1);
    });
  });

  describe('LanguagesScreen & /languages route', () => {
    it('renders all 11 bundled i18n languages, filters by search, and switches instantly', async () => {
      let tree;
      await act(async () => {
        tree = renderWithProviders(React.createElement(LanguagesRoute));
      });

      expect(tree.root.findByProps({ testID: 'languages-count-badge' }).props.children).toBe(
        '11 i18n',
      );
      expect(tree.root.findByProps({ testID: 'languages-active-badge' }).props.children).toBe(
        'English active',
      );
      expect(tree.root.findByProps({ testID: 'languages-coming-later' })).toBeTruthy();

      const codes = ['en', 'hi', 'bn', 'ta', 'mr', 'te', 'kn', 'es', 'fr', 'ar', 'sw'];
      for (const code of codes) {
        expect(tree.root.findByProps({ testID: `language-row-${code}` })).toBeTruthy();
      }

      const knRow = tree.root
        .findAllByProps({ testID: 'language-row-kn' })
        .find((n) => typeof n.props.onPress === 'function');
      act(() => {
        knRow.props.onPress();
      });
      expect(getLanguage()).toBe('kn');
      expect(tree.root.findByProps({ testID: 'languages-active-badge' }).props.children).toBe(
        t('languages.activeSuffix', { name: 'Kannada' }),
      );

      const input = tree.root.findByProps({ testID: 'languages-search-input' });
      act(() => {
        input.props.onChangeText('arabic');
      });
      expect(tree.root.findByProps({ testID: 'language-row-ar' })).toBeTruthy();
      expect(tree.root.findAllByProps({ testID: 'language-row-hi' })).toHaveLength(0);

      act(() => {
        input.props.onChangeText('klingon');
      });
      expect(tree.root.findByProps({ testID: 'languages-no-match' })).toBeTruthy();
    });
  });

  describe('Restyled Sprint 3 screens across Light / Dark / Elder modes', () => {
    it('renders Accessibility, Backup, DeviceHealth, Memory, Personas, ScamCheck, Templates, and Diagnostics cleanly', async () => {
      const screens = [
        [AccessibilityScreen, 'light', 'standard'],
        [BackupScreen, 'dark', 'standard'],
        [DeviceHealthScreen, 'light', 'elder'],
        [MemoryScreen, 'dark', 'standard'],
        [PersonasScreen, 'light', 'standard'],
        [ScamCheckScreen, 'light', 'elder'],
        [TemplatesScreen, 'dark', 'standard'],
        [DiagnosticsScreen, 'light', 'standard'],
      ];

      for (const [Component, preference, profileId] of screens) {
        let tree;
        await act(async () => {
          tree = renderWithProviders(React.createElement(Component), { preference, profileId });
        });
        expect(tree.toJSON()).toBeTruthy();
      }

      let diagTree;
      await act(async () => {
        diagTree = renderWithProviders(React.createElement(DiagnosticsScreen), {
          preference: 'dark',
        });
      });
      expect(diagTree.root.findByProps({ testID: 'diagnostics-title' }).props.children).toBe(
        'FDE Diagnostics',
      );
      expect(diagTree.root.findByProps({ testID: 'diagnostics-table' })).toBeTruthy();

      let darkLangTree;
      await act(async () => {
        darkLangTree = renderWithProviders(React.createElement(LanguagesScreen), {
          preference: 'dark',
        });
      });
      const rootView = darkLangTree.root
        .findAllByType(View)
        .find((v) => v.props.style && v.props.style.backgroundColor === PALETTES.dark.background);
      expect(rootView).toBeTruthy();

      let a11yTree;
      await act(async () => {
        a11yTree = renderWithProviders(React.createElement(AccessibilityScreen));
      });
      const sw = a11yTree.root.findByType(Switch);
      act(() => {
        sw.props.onValueChange(true);
      });
      expect(mockUpdateHighContrastPref).toHaveBeenCalledWith(true);
    });
  });
});
