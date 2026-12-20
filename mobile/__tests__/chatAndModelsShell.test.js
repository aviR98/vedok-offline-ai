import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';

import { ChatScreen } from '../src/screens/ChatScreen';
import { ModelsScreen } from '../src/screens/ModelsScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockPush = jest.fn();
const mockSetOptions = jest.fn();
const mockSearchParams = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  useNavigation: () => ({ setOptions: mockSetOptions }),
  useLocalSearchParams: () => mockSearchParams,
}));

jest.mock('@shopify/flash-list', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const FlashList = ReactLib.forwardRef(function MockFlashList(
    { data, renderItem, onScroll },
    ref,
  ) {
    ReactLib.useImperativeHandle(ref, () => ({
      scrollToEnd: jest.fn(),
    }));
    return ReactLib.createElement(
      View,
      { testID: 'mock-flash-list', onScroll },
      (data || []).map((item, index) =>
        ReactLib.createElement(View, { key: item.id || index }, renderItem({ item, index })),
      ),
    );
  });
  return { FlashList };
});

const mockSetActivePackId = jest.fn();
const mockAppState = {
  deviceRamMb: 6144,
  installedModels: [
    {
      id: 'm1',
      name: 'Llama 1B',
      quant: 'Q4_K_M',
      size_bytes: 700_000_000,
      estimated_ram_mb: 1200,
    },
  ],
  activeModel: {
    id: 'm1',
    name: 'Llama 1B',
    quant: 'Q4_K_M',
    size_bytes: 700_000_000,
    estimated_ram_mb: 1200,
  },
  selectModel: jest.fn(),
  modelLoading: false,
  modelError: null,
  activeProfileId: 'standard',
  activeProfile: {
    id: 'standard',
    shortLabel: 'Standard',
    description: 'General offline assistant',
    quickActions: [{ id: 'qa1', label: 'Summarize', prompt: 'Summarize this' }],
  },
  installedPacks: [
    {
      id: 'fa',
      title: 'First Aid',
      summary: 'Emergency ref',
      local_uri: 'file:///fa.sqlite',
      size_bytes: 18_000_000,
    },
  ],
  activePackId: 'fa',
  setActivePackId: mockSetActivePackId,
  firstAidAck: true,
  acknowledgeFirstAid: jest.fn(),
  refreshLocalState: jest.fn(async () => {}),
  deleteArtifact: jest.fn(async () => ({ ok: true })),
  refreshDiagnostics: jest.fn(),
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

const mockAddMessage = jest.fn(async () => {});
const mockUpdateThreadActivePack = jest.fn(async () => {});
const mockDeleteMessage = jest.fn(async () => {});
const mockListThreads = jest.fn(async () => [
  { id: 't1', title: 'Existing', active_pack_id: 'fa', updated_at: Date.now() },
]);
const mockGetThreadMessages = jest.fn(async () => [
  { id: 'u1', thread_id: 't1', role: 'user', content: 'Burns?', created_at: 1000 },
  {
    id: 'a1',
    thread_id: 't1',
    role: 'assistant',
    content: 'Cool with water.',
    citations: [
      { id: 'e1', title: 'Burns', snippet: 'Run water', packId: 'fa', packTitle: 'First Aid' },
    ],
    truncated: true,
    created_at: 1001,
  },
]);

jest.mock('../src/storage/sqlite', () => ({
  addMessage: (...args) => mockAddMessage(...args),
  createThread: jest.fn(async (t) => t),
  deleteMessage: (...args) => mockDeleteMessage(...args),
  deleteMessagesAfter: jest.fn(async () => {}),
  getThreadById: jest.fn(async () => null),
  getThreadMessages: (...args) => mockGetThreadMessages(...args),
  listThreads: (...args) => mockListThreads(...args),
  updateMessage: jest.fn(async () => {}),
  updateThreadActivePack: (...args) => mockUpdateThreadActivePack(...args),
  openPackReadOnly: jest.fn(),
}));

const mockSendBenchmark = jest.fn(async () => ({ sent: true }));
jest.mock('../src/services/TelemetryService', () => ({
  telemetryService: {
    sendBenchmark: (...args) => mockSendBenchmark(...args),
  },
}));

const mockGenerate = jest.fn(async () => ({
  text: 'Continued safely.',
  truncated: false,
  canceled: false,
  metrics: { ttftMs: 250, tokensPerSec: 12.5, peakRamMb: null, contextLength: 4096 },
}));
jest.mock('../src/services/InferenceService', () => ({
  DEFAULT_GENERATION_PARAMS: {
    temperature: 0.4,
    topP: 0.9,
    topK: 40,
    repeatPenalty: 1.1,
    maxTokens: 768,
  },
  GENERATION_PRESETS: {
    balanced: {
      id: 'balanced',
      label: 'Balanced',
      description: 'Default',
      temperature: 0.4,
      topP: 0.9,
      topK: 40,
      repeatPenalty: 1.1,
      maxTokens: 768,
    },
  },
  MAX_TOKENS_CEILING: 2048,
  inferenceService: {
    generate: (...args) => mockGenerate(...args),
    cancel: jest.fn(async () => true),
    getGenerationParams: () => ({
      temperature: 0.4,
      topP: 0.9,
      topK: 40,
      repeatPenalty: 1.1,
      maxTokens: 768,
    }),
    setGenerationParams: (p) => p,
  },
}));

const mockSearchPack = jest.fn(async () => [
  {
    id: 'e1',
    title: 'Burns',
    snippet: 'Run water',
    source: 'WHO',
    packId: 'fa',
    packTitle: 'First Aid',
  },
]);
jest.mock('../src/services/PackSearchService', () => ({
  FIRST_AID_PACK_ID: 'first-aid-emergency',
  FIRST_AID_DISCLAIMER: 'Informational only.',
  formatRagContext: (s) => (s.length ? 'CTX' : ''),
  packSearchService: {
    searchPack: (...args) => mockSearchPack(...args),
  },
}));

jest.mock('../src/services/CatalogService', () => ({
  formatCatalogAge: () => '2 days ago',
  getCachedManifestWithStatus: () => ({
    status: 'stale_offline',
    fetchedAt: Date.now() - 2 * 86400000,
    envelope: {
      payload: {
        models: [
          {
            id: 'm1',
            name: 'Llama 1B',
            quant: 'Q4_K_M',
            size_bytes: 700_000_000,
            estimated_ram_mb: 1200,
          },
          {
            id: 'm2',
            name: 'Qwen 3B',
            quant: 'Q4_K_M',
            size_bytes: 1_900_000_000,
            estimated_ram_mb: 2400,
          },
        ],
      },
    },
  }),
  getCachedPacksWithStatus: () => ({
    status: 'fresh',
    fetchedAt: Date.now(),
    envelope: {
      payload: {
        packs: [
          {
            id: 'fa',
            title: 'First Aid',
            summary: 'Emergency ref',
            size_bytes: 18_000_000,
            license: 'CC-BY-4.0',
            recommended_model_id: 'm1',
          },
        ],
      },
    },
  }),
  fetchSignedManifestWithStatus: jest.fn(),
  fetchSignedPacksWithStatus: jest.fn(),
}));

const mockDownloadArtifact = jest.fn();
jest.mock('../src/services/ModelDownloader', () => ({
  modelDownloader: {
    downloadArtifact: (...args) => mockDownloadArtifact(...args),
    getQueue: jest.fn(async () => []),
    subscribe: jest.fn(() => () => {}),
    resumeDownload: jest.fn(async () => {}),
    pauseDownload: jest.fn(async () => {}),
    cancelDownload: jest.fn(async () => {}),
    removeQueueItem: jest.fn(async () => {}),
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
          sample_count: 10,
          median_tokens_per_sec: 15.0,
          median_ttft_ms: 300,
        },
      ],
      minSamples: 5,
    })),
  };
});

function wrap(node) {
  return React.createElement(ThemeProvider, { initialPreference: 'light' }, node);
}

describe('ChatScreen & ModelsScreen Sprint 2 flows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('configures single drawer header, restores active_pack_id, shows jump-to-bottom, and persists citations', async () => {
    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ChatScreen)));
    });

    expect(mockSetOptions).toHaveBeenCalled();
    expect(mockSetActivePackId).toHaveBeenCalledWith('fa');

    // Manual scroll up triggers floating jump-to-bottom button.
    const list = tree.root.findByProps({ testID: 'mock-flash-list' });
    act(() => {
      list.props.onScroll({
        nativeEvent: {
          contentSize: { height: 1200 },
          layoutMeasurement: { height: 400 },
          contentOffset: { y: 100 },
        },
      });
    });
    expect(tree.root.findByProps({ testID: 'chat-jump-bottom-btn' })).toBeTruthy();

    // Open message actions on assistant message and copy/speak.
    act(() => {
      tree.root.findByProps({ testID: 'chat-msg-actions-a1' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'msg-action-copy' }).props.onPress();
    });
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('Cool with water.');

    act(() => {
      tree.root.findByProps({ testID: 'chat-msg-actions-a1' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'msg-action-tts' }).props.onPress();
    });
    expect(Speech.speak).toHaveBeenCalled();

    // Send a new turn and verify citations array persisted + telemetry sent when not canceled.
    act(() => {
      tree.root.findByProps({ testID: 'chat-input' }).props.onChangeText('How treat burn?');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'chat-send-btn' }).props.onPress();
    });
    expect(mockAddMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'assistant',
        citations: expect.arrayContaining([expect.objectContaining({ id: 'e1' })]),
      }),
    );
    expect(mockSendBenchmark).toHaveBeenCalledTimes(1);

    // Canceled generation skips telemetry.
    mockSendBenchmark.mockClear();
    mockGenerate.mockResolvedValueOnce({
      text: 'Partial',
      truncated: false,
      canceled: true,
      metrics: { ttftMs: 100, tokensPerSec: 10, peakRamMb: null, contextLength: 4096 },
    });
    act(() => {
      tree.root.findByProps({ testID: 'chat-input' }).props.onChangeText('Stop mid-way');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'chat-send-btn' }).props.onPress();
    });
    expect(mockSendBenchmark).not.toHaveBeenCalled();
  });

  it('renders ModelsScreen stale badge, crowd metrics, detail/reader links, and Download/Gate sheets', async () => {
    const err = new Error('Cellular confirm required');
    err.code = 'CELLULAR_CONFIRM_REQUIRED';
    err.network = { isConnected: true, type: 'CELLULAR' };
    err.guard = { ram: { status: 'allow' }, disk: { allowed: true, requiredBytes: 2_500_000_000 } };
    mockDownloadArtifact.mockRejectedValueOnce(err);

    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ModelsScreen)));
    });

    expect(tree.root.findByProps({ testID: 'models-stale-badge' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'model-crowd-m1' })).toBeTruthy();

    act(() => {
      tree.root.findByProps({ testID: 'model-detail-link-m1' }).props.onPress();
      tree.root.findByProps({ testID: 'models-open-downloads-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/models/m1');
    expect(tree.root.findByProps({ testID: 'download-manager-sheet' })).toBeTruthy();

    // Triggering Download on m2 opens NetworkDiskGateSheet when cellular confirmation required.
    await act(async () => {
      await tree.root.findByProps({ testID: 'download-model-m2' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'network-disk-gate-sheet' })).toBeTruthy();

    // Switch to Life Packs segment and open offline pack reader.
    act(() => {
      tree.root.findByProps({ testID: 'library-segment-control-tab-packs' }).props.onPress();
    });
    act(() => {
      tree.root.findByProps({ testID: 'pack-browse-btn-fa' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/packs/reader', params: { packId: 'fa' } });

    act(() => {
      tree.unmount();
    });
  });
});
