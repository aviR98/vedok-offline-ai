import React from 'react';
import { AccessibilityInfo } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { ChatBubble } from '../src/components/ChatBubble';
import { CitationSheet } from '../src/components/CitationSheet';
import { MessageActionSheet } from '../src/components/MessageActionSheet';
import { ModelSwitcherSheet } from '../src/components/ModelSwitcherSheet';
import { ThreadDrawer } from '../src/components/ThreadDrawer';
import { ModelDetailScreen } from '../src/screens/ModelDetailScreen';
import { PackDetailScreen } from '../src/screens/PackDetailScreen';
import { PackReaderScreen } from '../src/screens/PackReaderScreen';
import { SearchScreen } from '../src/screens/SearchScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';
import { groupThreadsByDate } from '../src/utils/threadGrouping';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockParams = { id: 'm1', packId: 'fa', entryId: undefined };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate, back: mockBack, replace: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

const mockSelectModel = jest.fn();
const mockSetActivePackId = jest.fn();
const mockAppState = {
  deviceRamMb: 6144,
  activeProfileId: 'standard',
  activeProfile: { id: 'standard', shortLabel: 'Standard' },
  installedModels: [
    {
      id: 'm1',
      name: 'Llama 1B',
      quant: 'Q4_K_M',
      size_bytes: 700_000_000,
      estimated_ram_mb: 1200,
    },
  ],
  activeModel: { id: 'm1', name: 'Llama 1B', quant: 'Q4_K_M', estimated_ram_mb: 1200 },
  installedPacks: [
    {
      id: 'fa',
      title: 'First Aid',
      summary: 'Emergency reference',
      local_uri: 'file:///fa.sqlite',
      size_bytes: 18_000_000,
    },
  ],
  firstAidAck: true,
  acknowledgeFirstAid: jest.fn(),
  selectModel: mockSelectModel,
  setActivePackId: mockSetActivePackId,
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

const mockListThreads = jest.fn(async () => [
  { id: 't-pin', title: 'Pinned Note', pinned: 1, updated_at: Date.now() - 20 * 86400000 },
  { id: 't-today', title: 'Today Chat', pinned: 0, updated_at: Date.now() },
]);
const mockRenameThread = jest.fn(async () => {});
const mockTogglePinThread = jest.fn(async () => {});
const mockDeleteThread = jest.fn(async () => {});
const mockSearchThreadsAndMessages = jest.fn(async () => ({
  threads: [{ id: 't1', title: 'CPR Guide' }],
  messages: [
    {
      id: 'msg1',
      thread_id: 't1',
      thread_title: 'CPR Guide',
      role: 'assistant',
      content: 'Push hard',
    },
  ],
}));

jest.mock('../src/storage/sqlite', () => ({
  listThreads: (...args) => mockListThreads(...args),
  renameThread: (...args) => mockRenameThread(...args),
  togglePinThread: (...args) => mockTogglePinThread(...args),
  deleteThread: (...args) => mockDeleteThread(...args),
  searchThreadsAndMessages: (...args) => mockSearchThreadsAndMessages(...args),
}));

jest.mock('../src/services/CatalogService', () => ({
  getCachedManifest: () => ({
    payload: {
      models: [
        {
          id: 'm1',
          name: 'Llama 1B',
          quant: 'Q4_K_M',
          size_bytes: 700_000_000,
          estimated_ram_mb: 1200,
          license: 'Llama-3.2',
          context_length: 4096,
          sha256: 'abcdef1234567890abcdef1234567890',
        },
      ],
    },
  }),
  getCachedPacks: () => ({
    payload: {
      packs: [
        {
          id: 'fa',
          title: 'First Aid',
          summary: 'Emergency reference',
          size_bytes: 18_000_000,
          license: 'CC-BY-4.0',
          recommended_model_id: 'm1',
          sha256: '1234567890abcdef',
        },
      ],
    },
  }),
}));

const mockBrowseEntries = jest.fn(async () => ({
  entries: [
    {
      id: 'e1',
      title: 'Burns',
      snippet: 'Cool with water',
      body: 'Cool with running water for 20 minutes.',
      source: 'WHO',
    },
  ],
  total: 1,
  hasMore: false,
}));
const mockGetEntryById = jest.fn(async () => ({
  id: 'e1',
  title: 'Burns',
  snippet: 'Cool with water',
  body: 'Cool with running water for 20 minutes.',
  source: 'WHO',
}));
const mockSearchAllPacks = jest.fn(async () => [
  { id: 'e1', title: 'Burns', snippet: 'Cool with water', packId: 'fa', packTitle: 'First Aid' },
]);

jest.mock('../src/services/PackSearchService', () => ({
  FIRST_AID_PACK_ID: 'first-aid-emergency',
  FIRST_AID_DISCLAIMER: 'Informational only.',
  packSearchService: {
    browseEntries: (...args) => mockBrowseEntries(...args),
    getEntryById: (...args) => mockGetEntryById(...args),
    searchAllPacks: (...args) => mockSearchAllPacks(...args),
  },
}));

const mockFetchTelemetrySummary = jest.fn(async () => ({
  status: 'ok',
  buckets: [
    {
      model_id: 'm1',
      quant: 'Q4_K_M',
      ram_bucket: '4-6gb',
      sample_count: 12,
      median_tokens_per_sec: 14.2,
      median_ttft_ms: 420,
    },
  ],
  minSamples: 5,
}));

jest.mock('../src/utils/crowdTelemetry', () => {
  const actual = jest.requireActual('../src/utils/crowdTelemetry');
  return {
    ...actual,
    fetchTelemetrySummary: (...args) => mockFetchTelemetrySummary(...args),
  };
});

function wrap(node) {
  return React.createElement(ThemeProvider, { initialPreference: 'light' }, node);
}

describe('Sprint 2 Mobile Shell (FDE-M08/M09/M10)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams.id = 'm1';
    mockParams.packId = 'fa';
    mockParams.entryId = undefined;
  });

  it('groups threads into Pinned, Today, Yesterday, 7 Days, and Older buckets', () => {
    const now = new Date(2026, 11, 20, 12, 0, 0).getTime();
    const day = 86_400_000;
    const sections = groupThreadsByDate(
      [
        { id: '1', pinned: 1, updated_at: now - 30 * day },
        { id: '2', pinned: 0, updated_at: now - 60_000 },
        { id: '3', pinned: 0, updated_at: now - day },
        { id: '4', pinned: 0, updated_at: now - 4 * day },
        { id: '5', pinned: 0, updated_at: now - 14 * day },
      ],
      now,
    );
    expect(sections.map((s) => s.title)).toEqual([
      'Pinned',
      'Today',
      'Yesterday',
      '7 Days',
      'Older',
    ]);
  });

  it('renders ChatBubble citations, truncated Continue button, and reduced-motion thinking state', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const onPressCitation = jest.fn();
    const onContinue = jest.fn();
    const onOpenActions = jest.fn();

    let thinkingTree;
    await act(async () => {
      thinkingTree = renderer.create(
        wrap(
          React.createElement(ChatBubble, {
            message: { id: 'a1', role: 'assistant', content: '' },
            isStreaming: true,
          }),
        ),
      );
    });
    expect(thinkingTree.root.findByProps({ testID: 'chat-thinking-indicator' })).toBeTruthy();

    let bubbleTree;
    await act(async () => {
      bubbleTree = renderer.create(
        wrap(
          React.createElement(ChatBubble, {
            message: {
              id: 'a2',
              role: 'assistant',
              content: 'Cool burns gently.',
              truncated: true,
              citations_json: JSON.stringify([
                {
                  id: 'e1',
                  title: 'Burns',
                  snippet: 'Cool water',
                  packId: 'fa',
                  packTitle: 'First Aid',
                },
              ]),
            },
            onOpenActions,
            onPressCitation,
            onContinue,
          }),
        ),
      );
    });

    act(() => {
      bubbleTree.root.findByProps({ testID: 'citation-chip-a2-1' }).props.onPress();
      bubbleTree.root.findByProps({ testID: 'chat-continue-a2' }).props.onPress();
      bubbleTree.root.findByProps({ testID: 'chat-msg-actions-a2' }).props.onPress();
    });
    expect(onPressCitation).toHaveBeenCalledTimes(1);
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onOpenActions).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('renders CitationSheet, ModelSwitcherSheet, and MessageActionSheet actions', () => {
    const onOpenEntry = jest.fn();
    const onSelectModel = jest.fn();
    const onCopy = jest.fn();
    const onToggleSpeak = jest.fn();
    const onContinue = jest.fn();
    const onClose = jest.fn();

    let cTree;
    act(() => {
      cTree = renderer.create(
        wrap(
          React.createElement(CitationSheet, {
            visible: true,
            citation: {
              id: 'e1',
              title: 'Burns',
              snippet: 'Water',
              packId: 'fa',
              packTitle: 'First Aid',
            },
            index: 0,
            onOpenEntry,
            onClose,
          }),
        ),
      );
    });
    act(() => {
      cTree.root.findByProps({ testID: 'citation-open-reader-btn' }).props.onPress();
    });
    expect(onOpenEntry).toHaveBeenCalled();

    let mTree;
    act(() => {
      mTree = renderer.create(
        wrap(
          React.createElement(ModelSwitcherSheet, {
            visible: true,
            installedModels: mockAppState.installedModels,
            activeModelId: 'm1',
            onSelectModel,
            onClose,
          }),
        ),
      );
    });
    act(() => {
      mTree.root.findByProps({ testID: 'model-switcher-item-m1' }).props.onPress();
    });
    expect(onSelectModel).toHaveBeenCalledWith('m1');

    let aTree;
    act(() => {
      aTree = renderer.create(
        wrap(
          React.createElement(MessageActionSheet, {
            visible: true,
            message: { id: 'a2', role: 'assistant', content: 'Hi', truncated: true },
            onCopy,
            onToggleSpeak,
            onContinue,
            onClose,
          }),
        ),
      );
    });
    act(() => {
      aTree.root.findByProps({ testID: 'msg-action-copy' }).props.onPress();
      aTree.root.findByProps({ testID: 'msg-action-tts' }).props.onPress();
      aTree.root.findByProps({ testID: 'msg-action-continue' }).props.onPress();
    });
    expect(onCopy).toHaveBeenCalled();
    expect(onToggleSpeak).toHaveBeenCalled();
    expect(onContinue).toHaveBeenCalled();
  });

  it('loads grouped ThreadDrawer threads and supports rename/pin actions', async () => {
    const closeDrawer = jest.fn();
    let tree;
    await act(async () => {
      tree = renderer.create(
        wrap(React.createElement(ThreadDrawer, { navigation: { closeDrawer } })),
      );
    });
    expect(tree.root.findByProps({ testID: 'drawer-section-pinned' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'drawer-section-today' })).toBeTruthy();

    act(() => {
      tree.root.findByProps({ testID: 'drawer-thread-menu-t-today' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'thread-pin-toggle-btn' }).props.onPress();
    });
    expect(mockTogglePinThread).toHaveBeenCalledWith('t-today');

    act(() => {
      tree.root.findByProps({ testID: 'drawer-thread-menu-t-today' }).props.onPress();
    });
    act(() => {
      tree.root.findByProps({ testID: 'thread-rename-input' }).props.onChangeText('New Title');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'thread-rename-save-btn' }).props.onPress();
    });
    expect(mockRenameThread).toHaveBeenCalledWith('t-today', 'New Title');
  });

  it('searches threads, messages, and packs in SearchScreen', async () => {
    jest.useFakeTimers();
    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(SearchScreen)));
    });
    act(() => {
      tree.root.findByProps({ testID: 'global-search-input' }).props.onChangeText('burn');
    });
    await act(async () => {
      jest.advanceTimersByTime(220);
      await Promise.resolve();
    });
    expect(mockSearchThreadsAndMessages).toHaveBeenCalled();
    expect(mockSearchAllPacks).toHaveBeenCalled();
    expect(tree.root.findByProps({ testID: 'search-section-threads' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'search-section-messages' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'search-section-packs' })).toBeTruthy();
    jest.useRealTimers();
  });

  it('renders ModelDetailScreen crowd metrics and PackDetail/PackReader offline', async () => {
    let modelTree;
    await act(async () => {
      modelTree = renderer.create(wrap(React.createElement(ModelDetailScreen)));
    });
    expect(modelTree.root.findByProps({ testID: 'model-detail-crowd-tps' }).props.children).toBe(
      '14.2 tok/s',
    );
    expect(modelTree.root.findByProps({ testID: 'model-detail-crowd-ttft' }).props.children).toBe(
      '420 ms',
    );

    mockParams.id = 'fa';
    let packTree;
    await act(async () => {
      packTree = renderer.create(wrap(React.createElement(PackDetailScreen)));
    });
    act(() => {
      packTree.root.findByProps({ testID: 'pack-detail-browse-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/packs/reader', params: { packId: 'fa' } });

    jest.useFakeTimers();
    let readerTree;
    await act(async () => {
      readerTree = renderer.create(wrap(React.createElement(PackReaderScreen)));
    });
    await act(async () => {
      jest.advanceTimersByTime(200);
      await Promise.resolve();
    });
    act(() => {
      readerTree.root.findByProps({ testID: 'pack-reader-item-e1' }).props.onPress();
    });
    expect(
      readerTree.root.findByProps({ testID: 'pack-reader-article-title' }).props.children,
    ).toBe('Burns');
    jest.useRealTimers();
  });

  it('shows graceful fallback on ModelDetailScreen when crowd telemetry is offline', async () => {
    mockFetchTelemetrySummary.mockResolvedValueOnce({
      status: 'offline',
      buckets: [],
      minSamples: 5,
    });
    let modelTree;
    await act(async () => {
      modelTree = renderer.create(wrap(React.createElement(ModelDetailScreen)));
    });
    expect(modelTree.root.findByProps({ testID: 'model-detail-crowd-fallback' })).toBeTruthy();
  });
});
