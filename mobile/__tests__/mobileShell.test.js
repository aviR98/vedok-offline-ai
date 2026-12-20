import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import renderer, { act } from 'react-test-renderer';

import TabsLayout from '../app/(tabs)/_layout';
import ChatAliasRoute from '../app/chat';
import IndexGate from '../app/index';
import ModelsAliasRoute from '../app/models';
import SettingsAliasRoute from '../app/settings';
import { ChatBubble } from '../src/components/ChatBubble';
import { ChatTopBar } from '../src/components/ChatTopBar';
import { CitationSheet } from '../src/components/CitationSheet';
import { MessageActionSheet } from '../src/components/MessageActionSheet';
import { ModelSwitcherSheet } from '../src/components/ModelSwitcherSheet';
import { RecentChatsSheet } from '../src/components/RecentChatsSheet';
import { ModelDetailScreen } from '../src/screens/ModelDetailScreen';
import { PackDetailScreen } from '../src/screens/PackDetailScreen';
import { PackReaderScreen } from '../src/screens/PackReaderScreen';
import { SearchScreen } from '../src/screens/SearchScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';
import { groupThreadsByDate } from '../src/utils/threadGrouping';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockParams = { id: 'm1', packId: 'fa', entryId: undefined };

const capturedTabs = {
  screenOptions: null,
  screens: {},
};

jest.mock('expo-router', () => {
  const ReactLib = require('react');
  const { View: RNView, Text: RNText } = require('react-native');

  function MockTabs({ screenOptions, children }) {
    capturedTabs.screenOptions = screenOptions;
    capturedTabs.screens = {};
    ReactLib.Children.forEach(children, (child) => {
      if (child && child.props && child.props.name) {
        capturedTabs.screens[child.props.name] = {
          options: child.props.options,
          listeners: child.props.listeners,
        };
      }
    });
    return ReactLib.createElement(
      RNView,
      { testID: 'mock-tabs' },
      Object.entries(capturedTabs.screens).map(([name, cfg]) => {
        const headerNode = cfg.options?.header?.();
        const iconNode = cfg.options?.tabBarIcon?.({
          focused: name === 'chat',
          color: '#1D6A4F',
          size: 24,
        });
        return ReactLib.createElement(
          RNView,
          { key: name, testID: cfg.options?.tabBarButtonTestID || `tab-${name}` },
          headerNode,
          iconNode,
          ReactLib.createElement(RNText, null, cfg.options?.tabBarLabel || name),
        );
      }),
    );
  }
  MockTabs.Screen = function MockTabScreen() {
    return null;
  };

  function MockStack({ children }) {
    return ReactLib.createElement(RNView, { testID: 'mock-stack' }, children);
  }
  MockStack.Screen = function MockStackScreen() {
    return null;
  };

  function MockRedirect({ href }) {
    return ReactLib.createElement(RNView, { testID: 'mock-redirect', href });
  }

  return {
    Tabs: MockTabs,
    Stack: MockStack,
    Redirect: MockRedirect,
    useRouter: () => ({
      push: mockPush,
      navigate: mockNavigate,
      back: mockBack,
      replace: mockReplace,
    }),
    useLocalSearchParams: () => mockParams,
  };
});

const mockSelectModel = jest.fn();
const mockSetActivePackId = jest.fn();
const mockAppState = {
  bootReady: true,
  deviceRamMb: 6144,
  activeProfileId: 'standard',
  activeProfile: { id: 'standard', label: 'Standard', shortLabel: 'Standard' },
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
  modelLoading: false,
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
  switchProfile: jest.fn(async () => ({ ok: true })),
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

const mockGetPinStatus = jest.fn(async () => ({
  state: 'configured',
  configured: true,
  corrupt: false,
  locked: false,
  remainingMs: 0,
  failedAttempts: 0,
}));
const mockVerifyKidPin = jest.fn(async (pin) =>
  pin === '1234'
    ? { ok: true, reason: null, remainingMs: 0, attemptsLeft: 5 }
    : { ok: false, reason: 'mismatch', remainingMs: 0, attemptsLeft: 4 },
);

jest.mock('../src/utils/securePin', () => ({
  getPinStatus: (...args) => mockGetPinStatus(...args),
  verifyKidPin: (...args) => mockVerifyKidPin(...args),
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

const SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function wrap(node, profileId = 'standard') {
  return React.createElement(
    SafeAreaProvider,
    { initialMetrics: SAFE_METRICS },
    React.createElement(
      ThemeProvider,
      { initialPreference: 'light', activeProfileId: profileId },
      node,
    ),
  );
}

describe('B3 Navigation Shell & Mobile Shell (FDE-M08/M09/M10)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppState.bootReady = true;
    mockAppState.activeProfileId = 'standard';
    mockAppState.activeProfile = { id: 'standard', label: 'Standard', shortLabel: 'Standard' };
    mockAppState.modelLoading = false;
    mockAppState.installedModels = [
      {
        id: 'm1',
        name: 'Llama 1B',
        quant: 'Q4_K_M',
        size_bytes: 700_000_000,
        estimated_ram_mb: 1200,
      },
    ];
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

  it('renders 4-tab bottom bar with Tools tab, 12px tab-label, 24pt/28pt icons, surface bg, and hairline border', () => {
    let tree;
    act(() => {
      tree = renderer.create(wrap(React.createElement(TabsLayout)));
    });

    expect(Object.keys(capturedTabs.screens)).toEqual(['chat', 'tools', 'library', 'settings']);
    expect(capturedTabs.screens.tools.options.href).toBeUndefined();
    expect(capturedTabs.screenOptions.tabBarLabelStyle).toMatchObject({
      fontSize: 12,
      lineHeight: 13,
      fontWeight: '500',
    });
    expect(capturedTabs.screenOptions.tabBarStyle).toMatchObject({
      backgroundColor: '#FFFFFF',
      borderTopColor: '#E4E1D9',
      borderTopWidth: 1,
    });
    expect(capturedTabs.screenOptions.tabBarActiveBackgroundColor).toBeUndefined();

    const chatIcon = tree.root
      .findByProps({ testID: 'tab-chat' })
      .findByProps({ accessibilityLabel: 'MessageSquare' });
    expect(chatIcon.props.size).toBe(24);
    expect(tree.root.findAllByProps({ testID: 'tab-library-lock-badge' })).toHaveLength(0);

    // Elder mode scales tab icons to 28pt.
    mockAppState.activeProfileId = 'elder';
    mockAppState.activeProfile = { id: 'elder', label: 'Elder Mode', shortLabel: 'Elder' };
    let elderTree;
    act(() => {
      elderTree = renderer.create(wrap(React.createElement(TabsLayout), 'elder'));
    });
    const elderIcon = elderTree.root
      .findByProps({ testID: 'tab-chat' })
      .findByProps({ accessibilityLabel: 'MessageSquare' });
    expect(elderIcon.props.size).toBe(28);
    expect(capturedTabs.screens.tools.options.href).toBeUndefined();

    // Tapping profile avatar in ChatTopBar opens ProfileSwitcherSheet.
    expect(tree.root.findByProps({ testID: 'profile-switcher-sheet' }).props.visible).toBe(false);
    act(() => {
      tree.root.findByProps({ testID: 'chat-profile-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'profile-switcher-sheet' }).props.visible).toBe(true);
  });

  it('gates Library and Settings tabs with LockKeyhole badge and PinModal in Kid Mode (T4)', async () => {
    mockAppState.activeProfileId = 'kid';
    mockAppState.activeProfile = { id: 'kid', label: 'Kid Mode', shortLabel: 'Kid' };

    let tree;
    act(() => {
      tree = renderer.create(wrap(React.createElement(TabsLayout), 'kid'));
    });

    const libraryBadge = tree.root.findByProps({ testID: 'tab-library-lock-badge' });
    const settingsBadge = tree.root.findByProps({ testID: 'tab-settings-lock-badge' });
    expect(libraryBadge.findByProps({ accessibilityLabel: 'LockKeyhole' }).props.size).toBe(12);
    expect(settingsBadge.findByProps({ accessibilityLabel: 'LockKeyhole' }).props.size).toBe(12);
    expect(capturedTabs.screens.tools.options.href).toBeNull();

    const preventDefault = jest.fn();
    await act(async () => {
      capturedTabs.screens.library.listeners.tabPress({ preventDefault });
      await Promise.resolve();
    });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(mockGetPinStatus).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByProps({ testID: 'pin-modal-sheet', visible: true })).toHaveLength(1);

    // Enter wrong PIN first -> stays on sheet, does not navigate.
    act(() => {
      tree.root.findByProps({ testID: 'pin-key-9' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-9' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-9' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-9' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'pin-modal-submit' }).props.onPress();
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    // Enter valid PIN -> dismisses PinModal first, then navigates to /(tabs)/library.
    act(() => {
      tree.root.findByProps({ testID: 'pin-key-delete' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-delete' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-delete' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-delete' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-1' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-2' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-3' }).props.onPress();
      tree.root.findByProps({ testID: 'pin-key-4' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'pin-modal-submit' }).props.onPress();
    });
    expect(tree.root.findAllByProps({ testID: 'pin-modal-sheet', visible: true })).toHaveLength(0);
    expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/library');
  });

  it('renders ChatTopBar with initial-only avatar, Offline · On this phone status, and actions', () => {
    const onPressProfile = jest.fn();
    const onPressModel = jest.fn();
    const onPressNewChat = jest.fn();
    const onPressRecentChats = jest.fn();

    let tree;
    act(() => {
      tree = renderer.create(
        wrap(
          React.createElement(ChatTopBar, {
            activeProfile: { id: 'kid', label: 'Kid Mode', shortLabel: 'Kid' },
            activeModel: { id: 'm1', name: 'Qwen 2.5 1.5B' },
            modelLoading: false,
            onPressProfile,
            onPressModel,
            onPressNewChat,
            onPressRecentChats,
          }),
        ),
      );
    });

    expect(tree.root.findByProps({ testID: 'chat-profile-initial' }).props.children).toBe('K');
    const allTexts = tree.root.findAllByType(Text).map((n) => n.props.children);
    expect(allTexts).not.toContain('Kid Mode');
    expect(tree.root.findByProps({ testID: 'chat-topbar-model-name' }).props.children).toBe(
      'Qwen 2.5 1.5B',
    );
    expect(tree.root.findByProps({ testID: 'chat-topbar-status' }).props.children).toBe(
      'Offline · On this phone',
    );

    act(() => {
      tree.root.findByProps({ testID: 'chat-profile-btn' }).props.onPress();
      tree.root.findByProps({ testID: 'chat-model-pill' }).props.onPress();
      tree.root.findByProps({ testID: 'chat-nav-new' }).props.onPress();
      tree.root.findByProps({ testID: 'chat-nav-recent' }).props.onPress();
    });
    expect(onPressProfile).toHaveBeenCalledTimes(1);
    expect(onPressModel).toHaveBeenCalledTimes(1);
    expect(onPressNewChat).toHaveBeenCalledTimes(1);
    expect(onPressRecentChats).toHaveBeenCalledTimes(1);

    // Loading state renders warm-up line (A4).
    let loadingTree;
    act(() => {
      loadingTree = renderer.create(
        wrap(
          React.createElement(ChatTopBar, {
            activeProfile: { id: 'standard', shortLabel: 'Standard' },
            activeModel: { id: 'm1', name: 'Qwen 2.5 1.5B' },
            modelLoading: true,
          }),
        ),
      );
    });
    expect(loadingTree.root.findByProps({ testID: 'chat-topbar-warmup-line' })).toBeTruthy();
    expect(loadingTree.root.findByProps({ testID: 'chat-topbar-status' }).props.children).toBe(
      'Loading Qwen 2.5 1.5B…',
    );
  });

  it('loads grouped RecentChatsSheet threads and supports rename/pin/search/new-chat', async () => {
    const onClose = jest.fn();
    let tree;
    await act(async () => {
      tree = renderer.create(
        wrap(React.createElement(RecentChatsSheet, { visible: true, onClose })),
      );
    });

    expect(tree.root.findByProps({ testID: 'recent-chats-section-pinned' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'recent-chats-section-today' })).toBeTruthy();

    act(() => {
      tree.root.findByProps({ testID: 'recent-chats-thread-menu-t-today' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'thread-pin-toggle-btn' }).props.onPress();
    });
    expect(mockTogglePinThread).toHaveBeenCalledWith('t-today');

    act(() => {
      tree.root.findByProps({ testID: 'recent-chats-thread-menu-t-today' }).props.onPress();
    });
    act(() => {
      tree.root.findByProps({ testID: 'thread-rename-input' }).props.onChangeText('New Title');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'thread-rename-save-btn' }).props.onPress();
    });
    expect(mockRenameThread).toHaveBeenCalledWith('t-today', 'New Title');

    act(() => {
      tree.root.findByProps({ testID: 'recent-chats-thread-t-today' }).props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/(tabs)/chat',
      params: { threadId: 't-today' },
    });

    act(() => {
      tree.root.findByProps({ testID: 'recent-chats-search-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/search');
  });

  it('renders T5 warmup screen without spinner/green box and redirects route aliases cleanly', () => {
    mockAppState.bootReady = false;
    let warmupTree;
    act(() => {
      warmupTree = renderer.create(wrap(React.createElement(IndexGate)));
    });
    const screen = warmupTree.root.findByProps({ testID: 'warmup-screen' });
    expect(screen.findByProps({ accessibilityLabel: 'BookOpen' })).toBeTruthy();
    expect(screen.findByProps({ accessibilityLabel: 'WifiOff' })).toBeTruthy();
    const texts = screen.findAllByType(Text).map((n) => n.props.children);
    expect(texts).toContain('Vedok');
    expect(texts).toContain('On this phone');
    expect(screen.findAllByProps({ animating: true })).toHaveLength(0);

    mockAppState.bootReady = true;
    let readyTree;
    act(() => {
      readyTree = renderer.create(wrap(React.createElement(IndexGate)));
    });
    expect(readyTree.root.findByProps({ testID: 'mock-redirect' }).props.href).toBe('/(tabs)/chat');

    mockParams.threadId = 't-42';
    let chatAliasTree;
    let modelsAliasTree;
    let settingsAliasTree;
    act(() => {
      chatAliasTree = renderer.create(wrap(React.createElement(ChatAliasRoute)));
      modelsAliasTree = renderer.create(wrap(React.createElement(ModelsAliasRoute)));
      settingsAliasTree = renderer.create(wrap(React.createElement(SettingsAliasRoute)));
    });
    expect(chatAliasTree.root.findByProps({ testID: 'mock-redirect' }).props.href).toEqual({
      pathname: '/(tabs)/chat',
      params: expect.objectContaining({ threadId: 't-42' }),
    });
    expect(modelsAliasTree.root.findByProps({ testID: 'mock-redirect' }).props.href).toBe(
      '/(tabs)/library',
    );
    expect(settingsAliasTree.root.findByProps({ testID: 'mock-redirect' }).props.href).toBe(
      '/(tabs)/settings',
    );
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
