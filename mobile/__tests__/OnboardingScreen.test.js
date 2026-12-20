import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { setLanguage } from '../src/i18n';
import { OnboardingScreen } from '../src/screens/OnboardingScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockUpdateTelemetryOptIn = jest.fn();
const mockFetchStatus = jest.fn();
const mockGetCachedStatus = jest.fn(() => ({
  envelope: null,
  status: 'invalid_sig',
  fetchedAt: null,
  reason: 'No cached catalog.',
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    deviceRamMb: 6144,
    activeProfileId: 'standard',
    telemetryOptIn: false,
    updateTelemetryOptIn: mockUpdateTelemetryOptIn,
    refreshLocalState: jest.fn(async () => ({ models: [], packs: [], current: null })),
    ensureActiveModelLoaded: jest.fn(),
  }),
}));

jest.mock('../src/services/CatalogService', () => ({
  fetchSignedManifestWithStatus: (...args) => mockFetchStatus(...args),
  getCachedManifestWithStatus: (...args) => mockGetCachedStatus(...args),
  formatCatalogAge: () => '2 days ago',
}));

function renderOnboarding() {
  return React.createElement(
    ThemeProvider,
    { initialPreference: 'light' },
    React.createElement(OnboardingScreen),
  );
}

describe('OnboardingScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setLanguage('en');
  });

  it('auto-fetches catalog and renders quiet header, language picker, recommended radio list, privacy row, and footer', async () => {
    mockFetchStatus.mockResolvedValueOnce({
      envelope: {
        payload: {
          models: [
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
          ],
        },
      },
      status: 'fresh',
      fetchedAt: Date.now(),
      reason: null,
    });

    let tree;
    await act(async () => {
      tree = renderer.create(renderOnboarding());
    });

    expect(mockFetchStatus).toHaveBeenCalledTimes(1);
    expect(tree.root.findByProps({ testID: 'onboarding-brand-header' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-language-picker' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-ram-line' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-models-list' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-model-fast' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-model-smart' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-telemetry-switch' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-download-btn' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-browse-models-btn' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-sig-note' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-model-smart' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'onboarding-download-btn' }).props.title).toContain(
      'Qwen 2.5 1.5B',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-browse-models-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/library');
  });
});
