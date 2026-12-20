import React from 'react';
import { Modal, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import * as Clipboard from 'expo-clipboard';
import * as LegacyFS from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';

import LimitsCapabilitiesRoute from '../app/limits-capabilities';
import DeveloperMessageRoute from '../app/developer-message';
import SupportRequestRoute from '../app/support-request';
import {
  DisclaimerBanner,
  EmergencyQuickCardSheet,
  FirstAidGateSheet,
} from '../src/components/DisclaimerBanner';
import { AboutScreen } from '../src/screens/AboutScreen';
import { DeveloperMessageScreen } from '../src/screens/DeveloperMessageScreen';
import { LimitsCapabilitiesScreen } from '../src/screens/LimitsCapabilitiesScreen';
import { PrivacyTrustScreen } from '../src/screens/PrivacyTrustScreen';
import { RecoveryScreen } from '../src/screens/RecoveryScreen';
import { buildSupportSummary, SupportRequestScreen } from '../src/screens/SupportRequestScreen';
import { telemetryService } from '../src/services/TelemetryService';
import { clearCrashEntries, recordCrashEntry } from '../src/utils/crashLog';
import { PALETTES } from '../src/theme/colors';
import { ThemeProvider } from '../src/theme/ThemeProvider';
import { PIN_STORE_KEY, setKidPin } from '../src/utils/securePin';

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: jest.fn(),
    navigate: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
}));

const mockAppState = {
  activeProfileId: 'standard',
  activeModel: { id: 'qwen-1.5b', name: 'Qwen 2.5 1.5B Instruct' },
  diagnostics: { contextLength: 4096 },
  deviceRamMb: 5632,
  telemetryOptIn: false,
  appLockEnabled: false,
  backupExclusionStatus: { ok: true, failedKinds: [] },
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

function wrapTheme(node, { preference = 'light', profileId = 'standard' } = {}) {
  return React.createElement(
    ThemeProvider,
    { initialPreference: preference, activeProfileId: profileId },
    node,
  );
}

function flattenStyle(styleProp) {
  if (!styleProp) return {};
  if (Array.isArray(styleProp)) {
    return Object.assign({}, ...styleProp.map(flattenStyle));
  }
  return typeof styleProp === 'object' ? styleProp : {};
}

function collectText(root) {
  return root
    .findAllByType(Text)
    .map((n) => n.props.children)
    .flat()
    .filter((x) => typeof x === 'string' || typeof x === 'number')
    .join(' ');
}

const mountedTrees = [];

function renderTree(node) {
  let tree;
  act(() => {
    tree = renderer.create(node);
  });
  mountedTrees.push(tree);
  return tree;
}

describe('C5 Compliance Redesign (Sheets, Legal, Limits, Developer, Support, About, Recovery)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await SecureStore.deleteItemAsync(PIN_STORE_KEY);
    mockAppState.activeProfileId = 'standard';
    mockAppState.telemetryOptIn = false;
    mockAppState.backupExclusionStatus = { ok: true, failedKinds: [] };
    telemetryService.clearSentLog();
  });

  afterEach(() => {
    while (mountedTrees.length > 0) {
      const t = mountedTrees.pop();
      act(() => {
        t.unmount();
      });
    }
  });

  it('renders EmergencyQuickCardSheet with Call 112/911 22pt mono digits, numbered wait steps, and Elder 72pt height', () => {
    const onClose = jest.fn();
    const tree = renderTree(
      wrapTheme(React.createElement(EmergencyQuickCardSheet, { visible: true, onClose })),
    );

    const card = tree.root.findByProps({ testID: 'emergency-quick-card' });
    const text = collectText(card);
    expect(text).toContain('Emergency quick card');
    expect(text).toContain('While you wait');
    expect(text).toContain('1. Check they are breathing.');
    expect(text).toContain("4. Don't give food or drink.");
    expect(text).toContain('From First Aid & Emergency');

    const call112 = tree.root.findByProps({ testID: 'emergency-call-112' });
    const call911 = tree.root.findByProps({ testID: 'emergency-call-911' });
    expect(flattenStyle(call112.props.style({ pressed: false })).backgroundColor).toBe(
      PALETTES.light.danger,
    );
    expect(flattenStyle(call112.props.style({ pressed: false })).minHeight).toBe(64);
    expect(flattenStyle(call911.props.style({ pressed: false })).minHeight).toBe(64);

    const digits112 = call112.findAllByType(Text).find((t) => t.props.children === '112');
    expect(flattenStyle(digits112.props.style).fontSize).toBe(22);
    expect(flattenStyle(digits112.props.style).fontVariant).toEqual(['tabular-nums']);

    act(() => {
      tree.root.findByProps({ testID: 'emergency-quick-card-close' }).props.onPress();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const elderTree = renderTree(
      wrapTheme(React.createElement(EmergencyQuickCardSheet, { visible: true, onClose }), {
        profileId: 'elder',
      }),
    );
    const elderCall112 = elderTree.root.findByProps({ testID: 'emergency-call-112' });
    expect(flattenStyle(elderCall112.props.style({ pressed: false })).minHeight).toBe(72);
  });

  it('enforces non-dismissible FirstAidGateSheet (no close button, no handle, backdrop disabled, onRequestClose noop)', () => {
    const onAcknowledge = jest.fn();
    const tree = renderTree(
      wrapTheme(
        React.createElement(FirstAidGateSheet, {
          visible: true,
          onAcknowledge,
        }),
      ),
    );

    expect(tree.root.findAllByProps({ testID: 'first-aid-gate-close' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'first-aid-gate-handle' })).toHaveLength(0);

    const backdrop = tree.root.findByProps({ testID: 'first-aid-gate-backdrop' });
    expect(backdrop.props.disabled).toBe(true);
    expect(backdrop.props.onPress).toBeUndefined();

    const modal = tree.root.findByType(Modal);
    act(() => {
      modal.props.onRequestClose();
    });
    expect(onAcknowledge).not.toHaveBeenCalled();

    expect(tree.root.findByProps({ testID: 'first-aid-gate-call-112' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'first-aid-gate-call-911' })).toBeTruthy();

    act(() => {
      tree.root.findByProps({ testID: 'first-aid-gate-ack-btn' }).props.onPress();
    });
    expect(onAcknowledge).toHaveBeenCalledTimes(1);
  });

  it('keeps DisclaimerBanner compatible across unacknowledged and acknowledged states', () => {
    const onAck = jest.fn();
    const tree = renderTree(
      wrapTheme(
        React.createElement(DisclaimerBanner, {
          text: 'Offline first aid notice.',
          acknowledged: false,
          onAcknowledge: onAck,
        }),
      ),
    );
    expect(tree.root.findByProps({ testID: 'disclaimer-banner-full' })).toBeTruthy();
    act(() => {
      tree.root.findByProps({ testID: 'disclaimer-ack-btn' }).props.onPress();
    });
    expect(onAck).toHaveBeenCalledTimes(1);
  });

  it('gates PrivacyTrustScreen policy links behind PinModal in Kid Mode and allows navigation', async () => {
    await setKidPin('1234');
    mockAppState.activeProfileId = 'kid';

    const tree = renderTree(
      wrapTheme(React.createElement(PrivacyTrustScreen), { profileId: 'kid' }),
    );

    expect(tree.root.findByProps({ testID: 'legal-kid-pin-hint' })).toBeTruthy();

    const privacySheetBefore = tree.root.findByProps({ testID: 'legal-privacy-sheet' });
    expect(privacySheetBefore.props.visible).toBe(false);

    await act(async () => {
      await tree.root.findByProps({ testID: 'legal-privacy-policy-row' }).props.onPress();
    });

    const pinSheet = tree.root.findByProps({ testID: 'pin-modal-sheet' });
    expect(pinSheet.props.visible).toBe(true);

    // Wrong PIN keeps policy sheet closed and shows error
    await act(async () => {
      for (const digit of ['9', '9', '9', '9']) {
        tree.root.findByProps({ testID: `pin-key-${digit}` }).props.onPress();
      }
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'pin-modal-submit' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'pin-modal-error' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'legal-privacy-sheet' }).props.visible).toBe(false);

    // Wait out 300ms wrong-PIN reset timer cleanly
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });

    // Correct PIN unlocks and opens Privacy Policy sheet
    await act(async () => {
      for (const digit of ['1', '2', '3', '4']) {
        tree.root.findByProps({ testID: `pin-key-${digit}` }).props.onPress();
      }
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'pin-modal-submit' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'pin-modal-sheet' }).props.visible).toBe(false);
    expect(tree.root.findByProps({ testID: 'legal-privacy-sheet' }).props.visible).toBe(true);

    // Links to Limits / Developer / Support
    act(() => {
      tree.root.findByProps({ testID: 'legal-limits-row' }).props.onPress();
      tree.root.findByProps({ testID: 'legal-developer-row' }).props.onPress();
      tree.root.findByProps({ testID: 'legal-support-row' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/limits-capabilities');
    expect(mockPush).toHaveBeenCalledWith('/developer-message');
    expect(mockPush).toHaveBeenCalledWith('/support-request');
  });

  it('renders LimitsCapabilitiesScreen and DeveloperMessageScreen across Light, Dark, and Elder modes', () => {
    for (const [preference, profileId] of [
      ['light', 'standard'],
      ['dark', 'standard'],
      ['elderHighContrast', 'elder'],
    ]) {
      const limitsTree = renderTree(
        wrapTheme(React.createElement(LimitsCapabilitiesRoute), { preference, profileId }),
      );
      expect(limitsTree.root.findByProps({ testID: 'limits-model-name' }).props.children).toBe(
        'Qwen 2.5 1.5B',
      );
      expect(limitsTree.root.findByProps({ testID: 'limits-network-usage' }).props.children).toBe(
        '0% used',
      );

      const devTree = renderTree(
        wrapTheme(React.createElement(DeveloperMessageRoute), { preference, profileId }),
      );
      expect(devTree.root.findByProps({ testID: 'developer-message-version' })).toBeTruthy();
      expect(devTree.root.findByProps({ testID: 'roadmap-regional-packs' })).toBeTruthy();
    }

    const limitsOnly = renderTree(wrapTheme(React.createElement(LimitsCapabilitiesScreen)));
    act(() => {
      limitsOnly.root.findByProps({ testID: 'limits-support-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/support-request');

    const devOnly = renderTree(wrapTheme(React.createElement(DeveloperMessageScreen)));
    act(() => {
      devOnly.root.findByProps({ testID: 'developer-write-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/support-request');
  });

  it('SupportRequestScreen copies/exports offline diagnostic drafts without network calls and gates Kid Mode', async () => {
    const fetchSpy = jest.fn();
    const prevFetch = global.fetch;
    global.fetch = fetchSpy;

    try {
      clearCrashEntries();
      recordCrashEntry({
        module: 'Library / Downloads',
        name: 'Error',
        code: 'ERR_FILE_NOT_FOUND',
        stack: 'Error: secret prompt\n    at moveFile (/Users/dev/ModelDownloader.js:160:7)',
      });
      const draft = buildSupportSummary({
        topic: 'Model speed',
        screenModule: 'OCR / PDF',
        subject: 'Slow PDF summary',
        details: 'Took 12s on 90 pages',
        suggestions: 'Show page progress bar',
        includeSpecs: true,
        includeCrashTrace: true,
        crashEntry: {
          module: 'OCR / PDF',
          name: 'Error',
          code: 'ERR_FILE_NOT_FOUND',
          timestamp: '2026-12-20T09:00:00Z',
          stack: '    at moveFile (<home>/ModelDownloader.js:160:7)',
        },
        modelName: 'Qwen 2.5 1.5B Instruct',
        contextLength: 4096,
        deviceRamMb: 5632,
      });
      expect(draft).toContain('Topic: Model speed');
      expect(draft).toContain('Screen / Module: OCR / PDF');
      expect(draft).toContain('Suggestions: Show page progress bar');
      expect(draft).toContain('ERR_FILE_NOT_FOUND');
      expect(draft).toContain('Qwen 2.5 1.5B Instruct');

      const tree = renderTree(wrapTheme(React.createElement(SupportRequestRoute)));

      act(() => {
        tree.root.findByProps({ testID: 'support-topic-model-speed' }).props.onPress();
        tree.root.findByProps({ testID: 'support-module-offline-voice' }).props.onPress();
        tree.root.findByProps({ testID: 'support-subject-input' }).props.onChangeText('Slow PDF');
        tree.root
          .findByProps({ testID: 'support-details-input' })
          .props.onChangeText('Took 12s offline');
        tree.root
          .findByProps({ testID: 'support-suggestions-input' })
          .props.onChangeText('Add retry button');
      });

      expect(tree.root.findByProps({ testID: 'support-stack-preview' })).toBeTruthy();

      await act(async () => {
        await tree.root.findByProps({ testID: 'support-copy-btn' }).props.onPress();
      });
      expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
        expect.stringContaining('Screen / Module: Offline Voice'),
      );
      expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
        expect.stringContaining('Suggestions: Add retry button'),
      );
      expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
        expect.not.stringContaining('secret prompt'),
      );
      expect(tree.root.findByProps({ testID: 'support-draft-status' })).toBeTruthy();

      await act(async () => {
        await tree.root.findByProps({ testID: 'support-export-btn' }).props.onPress();
      });
      expect(LegacyFS.writeAsStringAsync).toHaveBeenCalledWith(
        expect.stringContaining('vedok-support-draft.txt'),
        expect.stringContaining('Slow PDF'),
      );
      expect(Sharing.shareAsync).toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();

      // Kid Mode PIN gate on SupportRequestScreen github action (zero network before PIN)
      await setKidPin('1234');
      mockAppState.activeProfileId = 'kid';
      const kidTree = renderTree(
        wrapTheme(React.createElement(SupportRequestScreen), { profileId: 'kid' }),
      );
      await act(async () => {
        await kidTree.root.findByProps({ testID: 'support-github-btn' }).props.onPress();
      });
      expect(kidTree.root.findByProps({ testID: 'pin-modal-sheet' }).props.visible).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();

      // Direct GitHub submission via backend POST /v1/issues/report
      global.fetch = jest.fn(async () => ({
        ok: true,
        status: 201,
        json: async () => ({
          status: 'created',
          issue_number: 77,
          issue_url: 'https://github.com/aviR98/vedok-offline-ai/issues/77',
        }),
      }));
      await act(async () => {
        await tree.root.findByProps({ testID: 'support-github-btn' }).props.onPress();
      });
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/v1/issues/report'),
        expect.objectContaining({ method: 'POST' }),
      );
      expect(tree.root.findByProps({ testID: 'support-issue-created-banner' })).toBeTruthy();
      clearCrashEntries();
    } finally {
      global.fetch = prevFetch;
    }
  });

  it('renders restyled AboutScreen and standalone RecoveryScreen across modes', () => {
    const aboutTree = renderTree(
      wrapTheme(React.createElement(AboutScreen), { preference: 'dark' }),
    );
    act(() => {
      aboutTree.root.findByProps({ testID: 'about-legal-row' }).props.onPress();
      aboutTree.root.findByProps({ testID: 'about-limits-row' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/privacy-trust');
    expect(mockPush).toHaveBeenCalledWith('/limits-capabilities');

    const recoveryTree = renderTree(
      React.createElement(RecoveryScreen, {
        error: Object.assign(new Error('oom'), { code: 'MODEL_OOM' }),
        activeModelName: 'Qwen 2.5 1.5B',
        contextLength: 4096,
        onRetry: jest.fn(),
      }),
    );
    expect(recoveryTree.root.findByProps({ testID: 'recovery-screen' })).toBeTruthy();
    expect(recoveryTree.root.findByProps({ testID: 'recovery-error-code' }).props.children).toBe(
      'MODEL_OOM',
    );
  });
});
