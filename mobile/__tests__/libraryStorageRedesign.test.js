import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { DownloadManagerSheet } from '../src/components/DownloadManagerSheet';
import { NetworkDiskGateSheet } from '../src/components/NetworkDiskGateSheet';
import { ModelDetailScreen } from '../src/screens/ModelDetailScreen';
import { ModelsScreen } from '../src/screens/ModelsScreen';
import { PackDetailScreen } from '../src/screens/PackDetailScreen';
import { PackReaderScreen } from '../src/screens/PackReaderScreen';
import { StorageScreen } from '../src/screens/StorageScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockParams = { id: 'm1', packId: 'first-aid-emergency', entryId: undefined };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate, back: mockBack, replace: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

const mockSelectModel = jest.fn();
const mockDeleteArtifact = jest.fn(async () => ({
  ok: true,
  freedBytes: 770_000_000,
  fallbackModel: null,
}));
const mockRefreshLocalState = jest.fn(async () => {});
const mockSetActivePackId = jest.fn();
const mockAcknowledgeFirstAid = jest.fn();

const defaultInstalledModels = [
  {
    id: 'm1',
    name: 'Qwen 2.5 1.5B Instruct',
    quant: 'Q4_K_M',
    size_bytes: 1_040_000_000,
    estimated_ram_mb: 1900,
    local_uri: 'file:///models/m1.gguf',
    sha256: 'aaaa'.repeat(16),
    source_label: 'Verified catalog',
  },
  {
    id: 'byom-custom-1',
    name: 'Community Llama 1B',
    quant: 'Q4_K_M',
    size_bytes: 770_000_000,
    estimated_ram_mb: 1400,
    local_uri: 'file:///models/byom-custom-1.gguf',
    sha256: 'bbbb'.repeat(16),
    family: 'byom',
    license: 'unverified-third-party',
  },
];

const defaultInstalledPacks = [
  {
    id: 'first-aid-emergency',
    title: 'First Aid & Emergency',
    summary: 'CPR, bleeding, burns, choking and triage basics.',
    local_uri: 'file:///packs/first-aid-emergency.sqlite',
    size_bytes: 17_600_000,
    sha256: 'cccc'.repeat(16),
  },
];

const mockAppState = {
  deviceRamMb: 5632,
  installedModels: defaultInstalledModels,
  activeModel: defaultInstalledModels[0],
  installedPacks: defaultInstalledPacks,
  activeProfileId: 'standard',
  firstAidAck: true,
  acknowledgeFirstAid: mockAcknowledgeFirstAid,
  selectModel: mockSelectModel,
  deleteArtifact: mockDeleteArtifact,
  refreshLocalState: mockRefreshLocalState,
  setActivePackId: mockSetActivePackId,
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

const mockCatalogModels = [
  defaultInstalledModels[0],
  {
    id: 'gemma-3-1b',
    name: 'Gemma 3 1B IT',
    quant: 'Q4_K_M',
    size_bytes: 778_000_000,
    estimated_ram_mb: 1500,
  },
  {
    id: 'qwen-3b',
    name: 'Qwen 2.5 3B Instruct',
    quant: 'Q4_K_M',
    size_bytes: 1_960_000_000,
    estimated_ram_mb: 3200,
  },
  {
    id: 'phi-3-5',
    name: 'Phi-3.5 Mini Instruct',
    quant: 'Q4_K_M',
    size_bytes: 2_230_000_000,
    estimated_ram_mb: 3600,
  },
];

const mockCatalogPacks = [
  defaultInstalledPacks[0],
  {
    id: 'student-formulas',
    title: 'Student Formulas',
    summary: 'Algebra, calculus, physics, chemistry and statistics.',
    size_bytes: 11_700_000,
    license: 'CC-BY-4.0',
    recommended_model_id: 'm1',
  },
  {
    id: 'offline-basics',
    title: 'Offline Basics',
    summary: 'Water purification, home repair and travel phrasebooks.',
    size_bytes: 9_000_000,
    license: 'CC-BY-4.0',
  },
];

jest.mock('../src/services/CatalogService', () => ({
  formatCatalogAge: () => '1h ago',
  getCachedManifest: () => ({
    payload: { models: mockCatalogModels },
  }),
  getCachedManifestWithStatus: () => ({
    status: 'fresh',
    fetchedAt: Date.now(),
    envelope: { payload: { models: mockCatalogModels } },
  }),
  getCachedPacks: () => ({
    payload: { packs: mockCatalogPacks },
  }),
  getCachedPacksWithStatus: () => ({
    status: 'fresh',
    fetchedAt: Date.now(),
    envelope: { payload: { packs: mockCatalogPacks } },
  }),
  fetchSignedManifestWithStatus: jest.fn(async () => ({
    status: 'fresh',
    fetchedAt: Date.now(),
    envelope: { payload: { models: mockCatalogModels } },
  })),
  fetchSignedPacksWithStatus: jest.fn(async () => ({
    status: 'fresh',
    fetchedAt: Date.now(),
    envelope: { payload: { packs: mockCatalogPacks } },
  })),
}));

const mockDownloadArtifact = jest.fn();
const mockCancelDownload = jest.fn(async () => true);
jest.mock('../src/services/ModelDownloader', () => {
  const actual = jest.requireActual('../src/services/ModelDownloader');
  return {
    ...actual,
    modelDownloader: {
      downloadArtifact: (...args) => mockDownloadArtifact(...args),
      cancelDownload: (...args) => mockCancelDownload(...args),
      getQueue: jest.fn(async () => []),
      subscribe: jest.fn(() => () => {}),
      resumeDownload: jest.fn(async () => {}),
      pauseDownload: jest.fn(async () => {}),
      removeQueueItem: jest.fn(async () => {}),
    },
  };
});

const mockGetStorageBreakdown = jest.fn();
const mockVerifyArtifactIntegrity = jest.fn();
const mockSweepOrphanTempFiles = jest.fn();

jest.mock('../src/services/StorageManager', () => ({
  storageManager: {
    getStorageBreakdown: (...args) => mockGetStorageBreakdown(...args),
    verifyArtifactIntegrity: (...args) => mockVerifyArtifactIntegrity(...args),
    sweepOrphanTempFiles: (...args) => mockSweepOrphanTempFiles(...args),
  },
}));

jest.mock('../src/services/PackSearchService', () => ({
  FIRST_AID_PACK_ID: 'first-aid-emergency',
  FIRST_AID_DISCLAIMER: 'Informational only.',
  packSearchService: {
    browseEntries: jest.fn(async () => ({
      entries: [{ id: 'e1', title: 'Cool Burn', snippet: 'Cool running water', body: '20 min' }],
      total: 1,
      hasMore: false,
    })),
    getEntryById: jest.fn(async () => null),
  },
}));

jest.mock('../src/utils/crowdTelemetry', () => {
  const actual = jest.requireActual('../src/utils/crowdTelemetry');
  return {
    ...actual,
    fetchTelemetrySummary: jest.fn(async () => ({
      status: 'ok',
      buckets: [
        {
          model_id: 'm1',
          quant: 'Q4_K_M',
          sample_count: 12,
          median_tokens_per_sec: 14.5,
          median_ttft_ms: 310,
        },
      ],
      minSamples: 5,
    })),
  };
});

function wrap(node, { preference = 'light', profileId = 'standard' } = {}) {
  return React.createElement(
    ThemeProvider,
    { initialPreference: preference, activeProfileId: profileId },
    node,
  );
}

function collectText(tree) {
  return tree.root
    .findAllByType(Text)
    .map((n) => {
      const c = n.props.children;
      return Array.isArray(c) ? c.join('') : String(c ?? '');
    })
    .join(' | ');
}

describe('C3 Library & Storage redesign', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppState.installedModels = defaultInstalledModels;
    mockAppState.activeModel = defaultInstalledModels[0];
    mockAppState.installedPacks = defaultInstalledPacks;
    mockAppState.activeProfileId = 'standard';

    mockGetStorageBreakdown.mockResolvedValue({
      models: [
        { ...defaultInstalledModels[0], kind: 'model', diskBytes: 1_040_000_000 },
        { ...defaultInstalledModels[1], kind: 'model', diskBytes: 770_000_000 },
      ],
      packs: [{ ...defaultInstalledPacks[0], kind: 'pack', diskBytes: 17_600_000 }],
      orphans: [
        {
          uri: 'file:///models/orphan1.tmp',
          name: 'orphan1.tmp',
          size: 150_000_000,
          kind: 'model',
        },
        {
          uri: 'file:///models/orphan2.tmp',
          name: 'orphan2.tmp',
          size: 162_000_000,
          kind: 'model',
        },
      ],
      modelsBytes: 1_810_000_000,
      packsBytes: 17_600_000,
      orphanBytes: 312_000_000,
      totalUsedBytes: 2_139_600_000,
      freeDiskBytes: 41_200_000_000,
    });
    mockVerifyArtifactIntegrity.mockResolvedValue({
      id: 'm1',
      ok: true,
      status: 'verified',
      error: null,
    });
    mockSweepOrphanTempFiles.mockResolvedValue({
      deletedCount: 2,
      freedBytes: 312_000_000,
      errors: [],
    });
  });

  it('renders ModelsScreen Library with installed sources, fit badges, BYOM entry, delete confirmation, and Life Packs segment', async () => {
    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ModelsScreen)));
    });

    const text = collectText(tree);
    expect(text).toContain('Library');
    expect(text).toContain('memory');
    expect(text).toContain('free on this phone');
    expect(text).toContain('In use');
    expect(text).toContain('Verified catalog');
    expect(text).toContain('Community URL');
    expect(text).toContain('Fits well');
    expect(text).toContain('May slow your phone');
    expect(text).toContain('Too large for this phone');
    expect(text).toContain('Download from URL / Import .gguf');

    // Blocked model download button is disabled.
    expect(tree.root.findByProps({ testID: 'download-model-phi-3-5' }).props.disabled).toBe(true);

    // Top-right Storage icon navigates to /storage; BYOM row navigates to /models/import.
    act(() => {
      tree.root.findByProps({ testID: 'models-open-storage-btn' }).props.onPress();
      tree.root.findByProps({ testID: 'models-open-byom-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/storage');
    expect(mockPush).toHaveBeenCalledWith('/models/import');

    // Delete secondary installed model opens confirm AppSheet with "Remove <model>?".
    act(() => {
      tree.root.findByProps({ testID: 'delete-model-byom-custom-1' }).props.onPress();
    });
    const sheet = tree.root.findByProps({ testID: 'delete-artifact-sheet' });
    expect(sheet.props.visible).toBe(true);
    expect(sheet.props.title).toBe('Remove Community Llama 1B?');

    await act(async () => {
      await tree.root.findByProps({ testID: 'delete-artifact-confirm' }).props.onPress();
    });
    expect(mockDeleteArtifact).toHaveBeenCalledWith({ id: 'byom-custom-1', kind: 'model' });

    // Switch SegmentedControl to Life Packs segment.
    act(() => {
      tree.root.findByProps({ testID: 'library-segment-control-tab-packs' }).props.onPress();
    });
    const packsText = collectText(tree);
    expect(packsText).toContain('First Aid & Emergency');
    expect(packsText).toContain('Student Formulas');
    expect(packsText).toContain('Offline Basics');
    expect(packsText).toContain('Installed');
    expect(packsText).toContain('Every download is signature-checked');
    expect(
      tree.root.findByProps({ testID: 'pack-installed-badge-first-aid-emergency' }),
    ).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'download-pack-student-formulas' })).toBeTruthy();

    act(() => {
      tree.unmount();
    });
  });

  it('shows live download progress bar and Square stop button during model download', async () => {
    let resolveDownload;
    mockDownloadArtifact.mockImplementationOnce(
      ({ onProgress }) =>
        new Promise((resolve) => {
          onProgress?.({ ratio: 0.53, bytesWritten: 412_000_000, totalBytes: 778_000_000 });
          resolveDownload = resolve;
        }),
    );

    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ModelsScreen)));
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'download-model-gemma-3-1b' }).props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'download-progress-bar-gemma-3-1b' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'download-progress-text-gemma-3-1b' })).toBeTruthy();

    await act(async () => {
      await tree.root.findByProps({ testID: 'stop-download-gemma-3-1b' }).props.onPress();
    });
    expect(mockCancelDownload).toHaveBeenCalledWith('gemma-3-1b');

    await act(async () => {
      resolveDownload?.({ canceled: true });
    });

    act(() => {
      tree.unmount();
    });
  });

  it('renders StorageScreen usage bar, file Trash2 actions, mismatch Download again, Check all files, and orphan cleanup', async () => {
    mockVerifyArtifactIntegrity
      .mockResolvedValueOnce({ id: 'm1', ok: true, status: 'verified', error: null })
      .mockResolvedValueOnce({
        id: 'byom-custom-1',
        ok: false,
        status: 'mismatch',
        error: 'SHA-256 digest mismatch.',
      })
      .mockResolvedValueOnce({
        id: 'first-aid-emergency',
        ok: true,
        status: 'verified',
        error: null,
      });

    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(StorageScreen)));
    });

    const initialText = collectText(tree);
    expect(initialText).toContain('used by Vedok');
    expect(initialText).toContain('Models');
    expect(initialText).toContain('Packs');
    expect(initialText).toContain('Free');
    expect(initialText).toContain('Not checked');
    expect(initialText).toContain('Check all files');
    expect(initialText).toContain('Clean up unfinished downloads');
    expect(initialText).toContain('2 files');
    expect(tree.root.findByProps({ testID: 'storage-usage-bar' })).toBeTruthy();

    // Every installed file row has a Trash2 delete button, including active model.
    expect(tree.root.findByProps({ testID: 'storage-delete-m1' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'storage-delete-byom-custom-1' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'storage-delete-first-aid-emergency' })).toBeTruthy();

    // Run Check all files -> verified + mismatch ("Doesn't match" + "Download again").
    await act(async () => {
      await tree.root.findByProps({ testID: 'storage-verify-all-btn' }).props.onPress();
    });

    const checkedText = collectText(tree);
    expect(checkedText).toContain('Verified');
    expect(checkedText).toContain("Doesn't match");
    expect(checkedText).toContain('Download again');

    act(() => {
      tree.root.findByProps({ testID: 'storage-redownload-byom-custom-1' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/library');

    // Clean up unfinished downloads.
    await act(async () => {
      await tree.root.findByProps({ testID: 'storage-clear-orphans-btn' }).props.onPress();
    });
    expect(mockSweepOrphanTempFiles).toHaveBeenCalledTimes(1);

    // Delete file via confirm sheet.
    act(() => {
      tree.root.findByProps({ testID: 'storage-delete-byom-custom-1' }).props.onPress();
    });
    const deleteSheet = tree.root.findByProps({ testID: 'storage-delete-sheet' });
    expect(deleteSheet.props.visible).toBe(true);
    expect(deleteSheet.props.title).toBe('Remove Community Llama 1B?');
    await act(async () => {
      await tree.root.findByProps({ testID: 'storage-delete-confirm' }).props.onPress();
    });
    expect(mockDeleteArtifact).toHaveBeenCalledWith({ id: 'byom-custom-1', kind: 'model' });

    act(() => {
      tree.unmount();
    });
  });

  it('renders cleanly across Dark, Elder, and Kid modes as well as restyled detail/reader/sheets', async () => {
    for (const cfg of [
      { preference: 'dark', profileId: 'standard' },
      { preference: 'light', profileId: 'elder' },
      { preference: 'light', profileId: 'kid' },
    ]) {
      let modelsTree;
      let storageTree;
      await act(async () => {
        modelsTree = renderer.create(wrap(React.createElement(ModelsScreen), cfg));
        storageTree = renderer.create(wrap(React.createElement(StorageScreen), cfg));
      });
      expect(collectText(modelsTree)).toContain('Library');
      expect(collectText(storageTree)).toContain('used by Vedok');
      act(() => {
        modelsTree.unmount();
        storageTree.unmount();
      });
    }

    jest.useFakeTimers();
    mockParams.id = 'm1';
    let detailTree;
    await act(async () => {
      detailTree = renderer.create(wrap(React.createElement(ModelDetailScreen)));
    });
    expect(collectText(detailTree)).toContain('Verified catalog');

    mockParams.id = 'first-aid-emergency';
    let packTree;
    let readerTree;
    let dmTree;
    let gateTree;
    await act(async () => {
      packTree = renderer.create(wrap(React.createElement(PackDetailScreen)));
      readerTree = renderer.create(wrap(React.createElement(PackReaderScreen)));
      dmTree = renderer.create(
        wrap(React.createElement(DownloadManagerSheet, { visible: true, onClose: jest.fn() })),
      );
      gateTree = renderer.create(
        wrap(
          React.createElement(NetworkDiskGateSheet, {
            visible: true,
            entry: { id: 'gemma-3-1b', name: 'Gemma 3 1B IT', size_bytes: 778_000_000 },
            freeDiskBytes: 10_000_000_000,
            networkState: { isConnected: true, type: 'CELLULAR' },
            onConfirm: jest.fn(),
            onClose: jest.fn(),
          }),
        ),
      );
    });
    await act(async () => {
      jest.advanceTimersByTime(200);
      await Promise.resolve();
    });

    expect(packTree.root.findByProps({ testID: 'pack-detail-title' })).toBeTruthy();
    expect(readerTree.root.findByProps({ testID: 'pack-reader-search' })).toBeTruthy();
    expect(dmTree.root.findByProps({ testID: 'download-manager-empty' })).toBeTruthy();
    expect(gateTree.root.findByProps({ testID: 'network-gate-confirm-btn' })).toBeTruthy();

    act(() => {
      detailTree.unmount();
      packTree.unmount();
      readerTree.unmount();
      dmTree.unmount();
      gateTree.unmount();
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });
});
