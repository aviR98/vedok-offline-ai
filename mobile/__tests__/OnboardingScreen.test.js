import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { OnboardingScreen } from '../src/screens/OnboardingScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockSwitchProfile = jest.fn(async () => ({ ok: true }));
const mockFetchStatus = jest.fn();
const mockGetCachedStatus = jest.fn(() => ({
  envelope: null,
  status: 'invalid_sig',
  fetchedAt: null,
  reason: 'No cached catalog.',
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    deviceRamMb: 6144,
    activeProfileId: 'standard',
    switchProfile: mockSwitchProfile,
    telemetryOptIn: false,
    updateTelemetryOptIn: jest.fn(),
    refreshLocalState: jest.fn(async () => ({ models: [], packs: [], current: null })),
    ensureActiveModelLoaded: jest.fn(),
  }),
}));

jest.mock('../src/services/CatalogService', () => ({
  fetchSignedManifestWithStatus: (...args) => mockFetchStatus(...args),
  getCachedManifestWithStatus: (...args) => mockGetCachedStatus(...args),
  fetchSignedPacksWithStatus: jest.fn(async () => ({
    envelope: { payload: { packs: [] } },
    status: 'fresh',
    fetchedAt: Date.now(),
    reason: null,
  })),
  getCachedPacksWithStatus: jest.fn(() => ({
    envelope: null,
    status: 'invalid_sig',
    fetchedAt: null,
    reason: 'No cached packs.',
  })),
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
  });

  it('auto-fetches catalog, shows Welcome Carousel, Profile Picker, and stale offline badge', async () => {
    mockFetchStatus.mockResolvedValueOnce({
      envelope: {
        payload: {
          models: [
            {
              id: 'm1',
              name: 'Fast 1B',
              size_bytes: 500_000_000,
              estimated_ram_mb: 1200,
              status: 'active',
              min_app_version: '1.0.0',
            },
          ],
        },
      },
      status: 'stale_offline',
      fetchedAt: Date.now() - 2 * 86_400_000,
      reason: 'Offline',
    });

    let tree;
    await act(async () => {
      tree = renderer.create(renderOnboarding());
    });

    expect(mockFetchStatus).toHaveBeenCalledTimes(1);
    expect(tree.root.findByProps({ testID: 'onboarding-welcome-carousel' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-profile-picker' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-starter-packs' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-stale-banner' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-ram-banner' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'onboarding-explore-chat-btn' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'onboarding-carousel-next' }).props.onPress();
      await tree.root.findByProps({ testID: 'onboarding-profile-elder' }).props.onPress();
    });
    expect(mockSwitchProfile).toHaveBeenCalledWith('elder');
  });
});
