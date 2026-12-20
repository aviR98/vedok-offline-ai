import fs from 'fs';
import path from 'path';
import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { getLanguage, LANGUAGES, setLanguage, t, useTranslation } from '../src/i18n';
import { OnboardingScreen } from '../src/screens/OnboardingScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockUpdateTelemetryOptIn = jest.fn();
const mockRefreshLocalState = jest.fn(async () => ({ models: [], packs: [], current: null }));
const mockEnsureActiveModelLoaded = jest.fn();
const mockFetchStatus = jest.fn();
const mockGetCachedStatus = jest.fn(() => ({
  envelope: null,
  status: 'invalid_sig',
  fetchedAt: null,
  reason: 'No cached catalog.',
}));
const mockDownloadModel = jest.fn();
const mockCancelDownload = jest.fn(async () => true);

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    deviceRamMb: 5632,
    activeProfileId: 'standard',
    telemetryOptIn: false,
    updateTelemetryOptIn: mockUpdateTelemetryOptIn,
    refreshLocalState: mockRefreshLocalState,
    ensureActiveModelLoaded: mockEnsureActiveModelLoaded,
  }),
}));

jest.mock('../src/services/CatalogService', () => ({
  fetchSignedManifestWithStatus: (...args) => mockFetchStatus(...args),
  getCachedManifestWithStatus: (...args) => mockGetCachedStatus(...args),
  formatCatalogAge: () => '2 days ago',
}));

jest.mock('../src/services/ModelDownloader', () => ({
  modelDownloader: {
    downloadModel: (...args) => mockDownloadModel(...args),
    cancelDownload: (...args) => mockCancelDownload(...args),
  },
}));

const SAMPLE_MODELS = [
  {
    id: 'llama-3.2-1b',
    name: 'Llama 3.2 1B Instruct',
    size_bytes: 770_000_000,
    estimated_ram_mb: 1400,
    status: 'active',
    min_app_version: '1.0.0',
  },
  {
    id: 'qwen-2.5-1.5b',
    name: 'Qwen 2.5 1.5B Instruct',
    size_bytes: 1_040_000_000,
    estimated_ram_mb: 1900,
    status: 'active',
    min_app_version: '1.0.0',
  },
];

function collectText(tree) {
  return tree.root
    .findAllByType(Text)
    .map((node) => {
      const children = node.props.children;
      return Array.isArray(children) ? children.join('') : String(children ?? '');
    })
    .join(' ');
}

function renderOnboarding({ preference = 'light', activeProfileId = 'standard' } = {}) {
  return React.createElement(
    ThemeProvider,
    { initialPreference: preference, activeProfileId },
    React.createElement(OnboardingScreen),
  );
}

describe('Bundled 11-language i18n module', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setLanguage('en');
  });

  it('bundles all 11 languages offline with RTL flag only on ar', () => {
    const expectedCodes = ['en', 'hi', 'bn', 'ta', 'mr', 'te', 'kn', 'es', 'fr', 'ar', 'sw'];
    expect(LANGUAGES.map((item) => item.code)).toEqual(expectedCodes);

    for (const item of LANGUAGES) {
      expect(item.isRtl).toBe(item.code === 'ar');
      setLanguage(item.code);
      expect(getLanguage()).toBe(item.code);
      const title = t('onboarding.heroTitle');
      expect(typeof title).toBe('string');
      expect(title.length).toBeGreaterThan(0);
    }
  });

  it('annotates every non-English string with // needs native review', () => {
    const localesDir = path.join(path.dirname(require.resolve('../src/i18n')), 'locales');
    const nonEnglishCodes = ['hi', 'bn', 'ta', 'mr', 'te', 'kn', 'es', 'fr', 'ar', 'sw'];

    for (const code of nonEnglishCodes) {
      const source = fs.readFileSync(path.join(localesDir, `${code}.js`), 'utf8');
      const lines = source.split('\n');
      const stringEntries = lines.filter((line) => /:\s*['"]/.test(line));
      expect(stringEntries.length).toBeGreaterThan(10);
      for (const line of stringEntries) {
        expect(line).toContain('// needs native review');
      }
    }
  });

  it('switches immediately between Kannada, Hindi, and Arabic RTL in useTranslation', () => {
    let latestHook = null;
    function Probe() {
      latestHook = useTranslation();
      return React.createElement(
        Text,
        { testID: 'probe-title' },
        latestHook.t('onboarding.heroTitle'),
      );
    }

    let tree;
    act(() => {
      tree = renderer.create(React.createElement(Probe));
    });
    expect(latestHook.language).toBe('en');
    expect(latestHook.isRtl).toBe(false);

    act(() => {
      setLanguage('kn');
    });
    expect(latestHook.language).toBe('kn');
    expect(latestHook.isRtl).toBe(false);
    expect(tree.root.findByProps({ testID: 'probe-title' }).props.children).toBe(
      'ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿಯೇ ಉಳಿಯುವ ಖಾಸಗಿ AI',
    );

    act(() => {
      setLanguage('hi');
    });
    expect(latestHook.language).toBe('hi');
    expect(latestHook.isRtl).toBe(false);
    expect(tree.root.findByProps({ testID: 'probe-title' }).props.children).toBe(
      'आपके फ़ोन पर रहने वाला निजी AI',
    );

    act(() => {
      setLanguage('ar');
    });
    expect(latestHook.language).toBe('ar');
    expect(latestHook.isRtl).toBe(true);
    expect(tree.root.findByProps({ testID: 'probe-title' }).props.children).toBe(
      'ذكاء اصطناعي خاص يبقى على هاتفك',
    );
  });
});

describe('OnboardingScreen Stitch redesign and states', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setLanguage('en');
    mockFetchStatus.mockResolvedValue({
      envelope: { payload: { models: SAMPLE_MODELS } },
      status: 'fresh',
      fetchedAt: Date.now(),
      reason: null,
    });
  });

  it('switches to Kannada and Hindi instantaneously offline via language picker', async () => {
    let tree;
    await act(async () => {
      tree = renderer.create(renderOnboarding({ preference: 'light' }));
    });

    expect(tree.root.findByProps({ testID: 'onboarding-hero-title' }).props.children).toBe(
      'Private AI that stays on your phone',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-language-picker' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'onboarding-language-sheet' }).props.visible).toBe(true);

    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-lang-kn' }).props.onPress();
    });
    expect(getLanguage()).toBe('kn');
    expect(tree.root.findByProps({ testID: 'onboarding-hero-title' }).props.children).toBe(
      'ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿಯೇ ಉಳಿಯುವ ಖಾಸಗಿ AI',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-language-picker' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-lang-hi' }).props.onPress();
    });
    expect(getLanguage()).toBe('hi');
    expect(tree.root.findByProps({ testID: 'onboarding-hero-title' }).props.children).toBe(
      'आपके फ़ोन पर रहने वाला निजी AI',
    );
  });

  it('renders Light, Dark, Elder (1.35x / 56pt / elderHighContrast), and Kid modes', async () => {
    let darkTree;
    await act(async () => {
      darkTree = renderer.create(renderOnboarding({ preference: 'dark' }));
    });
    const darkFooter = darkTree.root.findByProps({ testID: 'onboarding-footer' });
    expect(darkFooter.props.style.backgroundColor).toBe('#121211');

    let elderTree;
    await act(async () => {
      elderTree = renderer.create(
        renderOnboarding({ preference: 'light', activeProfileId: 'elder' }),
      );
    });
    const elderHero = elderTree.root.findByProps({ testID: 'onboarding-hero-title' });
    const elderHeroStyle = Array.isArray(elderHero.props.style)
      ? Object.assign({}, ...elderHero.props.style.filter(Boolean))
      : elderHero.props.style;
    expect(elderHeroStyle.color).toBe('#000000');
    expect(elderHeroStyle.fontSize).toBeCloseTo(40.5, 1);

    const elderDownloadBtn = elderTree.root.findByProps({ testID: 'onboarding-download-btn' });
    expect(elderDownloadBtn.props.style.minHeight).toBe(56);

    let kidTree;
    await act(async () => {
      kidTree = renderer.create(renderOnboarding({ preference: 'light', activeProfileId: 'kid' }));
    });
    expect(collectText(kidTree)).toContain('Private AI that stays on your phone');
  });

  it('shows downloading state with 4pt progress bar, mono MB count, and Cancel download button', async () => {
    let resolveDownload;
    mockDownloadModel.mockImplementation(
      (_model, opts) =>
        new Promise((resolve) => {
          resolveDownload = resolve;
          opts.onProgress({
            bytesWritten: 323_000_000,
            totalBytes: 770_000_000,
            ratio: 0.42,
            etaSeconds: 60,
          });
        }),
    );

    let tree;
    await act(async () => {
      tree = renderer.create(renderOnboarding());
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-download-btn' }).props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'onboarding-progress-track' })).toBeTruthy();
    const progressText = tree.root.findByProps({ testID: 'onboarding-download-progress-text' });
    expect(progressText.props.children).toContain('308.0 MB');
    expect(progressText.props.children).toContain('734.3 MB');
    expect(progressText.props.children).toContain('1 min');

    const cancelBtn = tree.root.findByProps({ testID: 'onboarding-cancel-download-btn' });
    expect(cancelBtn).toBeTruthy();

    await act(async () => {
      await cancelBtn.props.onPress();
      resolveDownload({ canceled: true });
    });
    expect(mockCancelDownload).toHaveBeenCalledWith('llama-3.2-1b');
    expect(tree.root.findByProps({ testID: 'onboarding-download-btn' })).toBeTruthy();
  });

  it('shows no-connection state with WifiOff and Try again recovery', async () => {
    mockFetchStatus.mockRejectedValueOnce(new Error('Network unavailable'));

    let tree;
    await act(async () => {
      tree = renderer.create(renderOnboarding());
    });

    expect(tree.root.findByProps({ testID: 'onboarding-no-connection' })).toBeTruthy();
    expect(collectText(tree)).toContain('Connect once to get started');

    mockFetchStatus.mockResolvedValueOnce({
      envelope: { payload: { models: SAMPLE_MODELS } },
      status: 'fresh',
      fetchedAt: Date.now(),
      reason: null,
    });

    await act(async () => {
      await tree.root.findByProps({ testID: 'onboarding-try-again-btn' }).props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'onboarding-models-list' })).toBeTruthy();
  });
});
