import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';

import { ChatBubble } from '../src/components/ChatBubble';
import { ChatTopBar } from '../src/components/ChatTopBar';
import { CitationSheet } from '../src/components/CitationSheet';
import { MessageActionSheet } from '../src/components/MessageActionSheet';
import { ModelSwitcherSheet } from '../src/components/ModelSwitcherSheet';
import { PackPickerSheet } from '../src/components/PackPickerSheet';
import { RecentChatsSheet } from '../src/components/RecentChatsSheet';
import { ReportResponseSheet } from '../src/components/ReportResponseSheet';
import { PROFILES } from '../src/config/profiles';
import { ChatScreen } from '../src/screens/ChatScreen';
import { ElderHomeScreen } from '../src/screens/ElderHomeScreen';
import { SearchScreen } from '../src/screens/SearchScreen';
import { getPrefsStorage } from '../src/storage/mmkv';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockSetOptions = jest.fn();
let mockRouteParams = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    navigate: mockNavigate,
    back: jest.fn(),
    replace: jest.fn(),
  }),
  useNavigation: () => ({ setOptions: mockSetOptions }),
  useLocalSearchParams: () => mockRouteParams,
}));

jest.mock('@shopify/flash-list', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const FlashList = ReactLib.forwardRef(function MockFlashList(
    { data, renderItem, onScroll },
    ref,
  ) {
    ReactLib.useImperativeHandle(ref, () => ({ scrollToEnd: jest.fn() }));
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
const mockSelectModel = jest.fn();
const mockAckFirstAid = jest.fn();

const mockAppState = {
  deviceRamMb: 6144,
  installedModels: [
    {
      id: 'qwen-1.5b',
      name: 'Qwen 2.5 1.5B',
      quant: 'Q4_K_M',
      size_bytes: 1_040_000_000,
      estimated_ram_mb: 1600,
    },
    {
      id: 'llama-1b',
      name: 'Llama 3.2 1B',
      quant: 'Q4_K_M',
      size_bytes: 770_000_000,
      estimated_ram_mb: 1200,
    },
  ],
  activeModel: {
    id: 'qwen-1.5b',
    name: 'Qwen 2.5 1.5B',
    quant: 'Q4_K_M',
    size_bytes: 1_040_000_000,
    estimated_ram_mb: 1600,
  },
  selectModel: mockSelectModel,
  modelLoading: false,
  modelError: null,
  activeProfileId: 'standard',
  activeProfile: PROFILES.standard,
  activePersonaId: null,
  memoryEnabled: false,
  installedPacks: [
    {
      id: 'first-aid-emergency',
      title: 'First Aid & Emergency',
      summary: 'Offline first aid steps',
      category: 'medical',
      local_uri: 'file:///fa.sqlite',
      size_bytes: 18_000_000,
    },
    {
      id: 'student-formulas',
      title: 'Student Formulas',
      summary: 'Math & physics formulas',
      category: 'math',
      local_uri: 'file:///formulas.sqlite',
      size_bytes: 12_000_000,
    },
    {
      id: 'offline-basics',
      title: 'Offline Basics',
      summary: 'Practical checklists',
      category: 'practical',
      local_uri: 'file:///basics.sqlite',
      size_bytes: 9_000_000,
    },
  ],
  activePackId: 'first-aid-emergency',
  setActivePackId: mockSetActivePackId,
  firstAidAck: true,
  acknowledgeFirstAid: mockAckFirstAid,
  refreshDiagnostics: jest.fn(),
  generationParams: { temperature: 0.4, topP: 0.9, topK: 40, repeatPenalty: 1.1, maxTokens: 768 },
  updateGenerationParams: jest.fn(),
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

let mockThreadsList = [];
let mockMessagesList = [];
const mockListThreads = jest.fn(async () => mockThreadsList);
const mockGetThreadMessages = jest.fn(async () => mockMessagesList);
const mockSearchThreadsAndMessages = jest.fn(async () => ({
  threads: [{ id: 't1', title: 'Burn first aid' }],
  messages: [
    {
      id: 'm1',
      thread_id: 't1',
      thread_title: 'Burn first aid',
      role: 'user',
      content: 'Hot pan burn',
    },
  ],
}));

jest.mock('../src/storage/sqlite', () => ({
  addMessage: jest.fn(async () => {}),
  addMessageBranch: jest.fn(async () => {}),
  createThread: jest.fn(async (t) => t),
  deleteMessage: jest.fn(async () => {}),
  deleteMessagesAfter: jest.fn(async () => {}),
  deleteThread: jest.fn(async () => {}),
  getPersonaById: jest.fn(async () => null),
  getThreadById: jest.fn(async () => null),
  getThreadMessages: (...args) => mockGetThreadMessages(...args),
  listThreads: (...args) => mockListThreads(...args),
  listUserMemory: jest.fn(async () => []),
  renameThread: jest.fn(async () => {}),
  searchThreadsAndMessages: (...args) => mockSearchThreadsAndMessages(...args),
  setMessageParentId: jest.fn(async () => {}),
  togglePinThread: jest.fn(async () => {}),
  updateMessage: jest.fn(async () => {}),
  updateThreadActivePack: jest.fn(async () => {}),
}));

const mockSearchPack = jest.fn(async () => [
  {
    id: 'e1',
    title: 'Thermal burns — cooling',
    snippet: 'Run cool tap water over the burn for at least 20 minutes.',
    source: 'WHO',
    packId: 'first-aid-emergency',
    packTitle: 'First Aid & Emergency',
  },
]);
const mockSearchAllPacks = jest.fn(async () => [
  {
    id: 'e1',
    title: 'Thermal burns',
    snippet: 'Cool under running water',
    packId: 'first-aid-emergency',
    packTitle: 'First Aid & Emergency',
  },
]);

jest.mock('../src/services/PackSearchService', () => ({
  FIRST_AID_PACK_ID: 'first-aid-emergency',
  FIRST_AID_DISCLAIMER: 'Informational only.',
  formatRagContext: (s) => (s.length ? 'CTX' : ''),
  packSearchService: {
    searchPack: (...args) => mockSearchPack(...args),
    searchAllPacks: (...args) => mockSearchAllPacks(...args),
  },
}));

const mockGenerate = jest.fn();
jest.mock('../src/services/InferenceService', () => ({
  DEFAULT_GENERATION_PARAMS: {
    temperature: 0.4,
    topP: 0.9,
    topK: 40,
    repeatPenalty: 1.1,
    maxTokens: 768,
  },
  GENERATION_PRESETS: {},
  MAX_TOKENS_CEILING: 2048,
  inferenceService: {
    generate: (...args) => mockGenerate(...args),
    cancel: jest.fn(async () => true),
  },
}));

jest.mock('../src/services/TelemetryService', () => ({
  telemetryService: { sendBenchmark: jest.fn(async () => ({ sent: true })) },
}));

function wrap(node, { pref = 'light', profileId = 'standard' } = {}) {
  return React.createElement(
    ThemeProvider,
    { initialPreference: pref, activeProfileId: profileId },
    node,
  );
}

function collectTexts(root) {
  return root
    .findAllByType(Text)
    .map((node) =>
      Array.isArray(node.props.children) ? node.props.children.join('') : node.props.children,
    )
    .filter((v) => typeof v === 'string');
}

describe('C2 Chat & Sheets Redesign', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    mockAppState.activeProfileId = 'standard';
    mockAppState.activeProfile = PROFILES.standard;
    mockAppState.activePackId = 'first-aid-emergency';
    mockAppState.modelLoading = false;
    mockAppState.firstAidAck = true;
    mockThreadsList = [];
    mockMessagesList = [];
  });

  it('renders Light mode ChatScreen empty state, two-tier composer, context row, and clears active pack', async () => {
    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ChatScreen)));
    });

    const emptyState = tree.root.findByProps({ testID: 'chat-empty-state' });
    expect(emptyState.findByProps({ accessibilityLabel: 'MessageSquareDashed' })).toBeTruthy();
    expect(collectTexts(emptyState)).toContain('Ready, fully offline');

    // Context row shows First Aid pack chip + Emergency card link.
    const contextRow = tree.root.findByProps({ testID: 'chat-context-row' });
    expect(contextRow.findByProps({ accessibilityLabel: 'HeartPulse' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'chat-emergency-card-link' })).toBeTruthy();

    // Two-tier composer has attach (+), pack pill, voice mic, send arrow-up, and Standard chips.
    const composer = tree.root.findByProps({ testID: 'chat-composer-card' });
    expect(composer.findByProps({ accessibilityLabel: 'Plus' })).toBeTruthy();
    expect(composer.findByProps({ accessibilityLabel: 'Mic' })).toBeTruthy();
    expect(composer.findByProps({ accessibilityLabel: 'ArrowUp' })).toBeTruthy();
    expect(
      tree.root
        .findByProps({ testID: 'chat-quick-action-checklist' })
        .findByProps({ accessibilityLabel: 'ListChecks' }),
    ).toBeTruthy();
    expect(
      tree.root
        .findByProps({ testID: 'chat-quick-action-summarize' })
        .findByProps({ accessibilityLabel: 'TextQuote' }),
    ).toBeTruthy();

    // Clear active pack from context chip.
    act(() => {
      tree.root.findByProps({ testID: 'chat-context-pack-clear' }).props.onPress();
    });
    expect(mockSetActivePackId).toHaveBeenCalledWith(null);
  });

  it('renders Dark mode ChatScreen and ChatBubble without sender labels or assistant card', async () => {
    mockThreadsList = [{ id: 't1', active_pack_id: 'first-aid-emergency', updated_at: Date.now() }];
    mockMessagesList = [
      {
        id: 'u1',
        thread_id: 't1',
        role: 'user',
        content: 'My son touched a hot pan.',
        created_at: Date.now() - 2000,
      },
      {
        id: 'a1',
        thread_id: 't1',
        role: 'assistant',
        content: 'Cool the burn under running water for 20 minutes.',
        citations: [
          {
            id: 'e1',
            title: 'Thermal burns — cooling',
            snippet: 'Run cool tap water.',
            packId: 'first-aid-emergency',
            packTitle: 'First Aid & Emergency',
          },
        ],
        tokensPerSec: 14.2,
        created_at: Date.now() - 1000,
      },
    ];

    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ChatScreen), { pref: 'dark' }));
    });

    const texts = collectTexts(tree.root);
    expect(texts).not.toContain('You');
    expect(texts).not.toContain('Vedok · Offline');
    expect(tree.root.findByProps({ testID: 'chat-timestamp-u1' })).toBeTruthy();

    // User bubble uses dark primary (#6CC79E) and 18px bubble radius.
    const userBubble = tree.root.findByProps({ testID: 'chat-msg-u1' });
    expect(userBubble.props.style.backgroundColor).toBe('#6CC79E');
    expect(userBubble.props.style.borderRadius).toBe(18);

    // Assistant reply displays quiet mono meta row + Copy, RefreshCw, Flag.
    const meta = tree.root.findByProps({ testID: 'chat-msg-meta-a1' });
    expect(collectTexts(meta)[0]).toContain('From First Aid & Emergency · 1 source · 14 tok/s');

    const composer = tree.root.findByProps({ testID: 'chat-composer-card' });
    expect(composer.props.style.backgroundColor).toBe('#242421');
    expect(composer.props.style.borderRadius).toBe(20);
  });

  it('crossfades Copy to Check for 1.8s and shows blinking caret while streaming', async () => {
    jest.useFakeTimers();
    const onCopy = jest.fn();

    let streamingTree;
    await act(async () => {
      streamingTree = renderer.create(
        wrap(
          React.createElement(ChatBubble, {
            message: { id: 'a-stream', role: 'assistant', content: 'Keep cooling it, then' },
            isStreaming: true,
          }),
        ),
      );
    });
    expect(streamingTree.root.findByProps({ testID: 'chat-streaming-caret' })).toBeTruthy();
    expect(streamingTree.root.findAllByProps({ testID: 'chat-msg-meta-a-stream' })).toHaveLength(0);

    let doneTree;
    await act(async () => {
      doneTree = renderer.create(
        wrap(
          React.createElement(ChatBubble, {
            message: {
              id: 'a-done',
              role: 'assistant',
              content: 'Done text.',
              tokensPerSec: 15,
            },
            isStreaming: false,
            onCopy,
          }),
        ),
      );
    });

    const copyBtn = doneTree.root.findByProps({ testID: 'chat-msg-copy-a-done' });
    expect(copyBtn.findByProps({ accessibilityLabel: 'Copy' })).toBeTruthy();
    act(() => {
      copyBtn.props.onPress();
    });
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(
      doneTree.root
        .findByProps({ testID: 'chat-msg-copy-a-done' })
        .findByProps({ accessibilityLabel: 'Check' }),
    ).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(1850);
    });
    expect(
      doneTree.root
        .findByProps({ testID: 'chat-msg-copy-a-done' })
        .findByProps({ accessibilityLabel: 'Copy' }),
    ).toBeTruthy();
    jest.useRealTimers();
  });

  it('renders Kid Mode and Elder Mode ChatScreen + ElderHomeScreen with mode-specific icons and tokens', async () => {
    mockAppState.activeProfileId = 'kid';
    mockAppState.activeProfile = PROFILES.kid;

    let kidTree;
    await act(async () => {
      kidTree = renderer.create(wrap(React.createElement(ChatScreen), { profileId: 'kid' }));
    });
    expect(
      kidTree.root
        .findByProps({ testID: 'chat-quick-action-homework_hint' })
        .findByProps({ accessibilityLabel: 'PencilLine' }),
    ).toBeTruthy();
    expect(
      kidTree.root
        .findByProps({ testID: 'chat-quick-action-quiz_me' })
        .findByProps({ accessibilityLabel: 'CircleHelp' }),
    ).toBeTruthy();
    expect(kidTree.root.findAllByProps({ testID: 'chat-tools-btn' })).toHaveLength(0);

    mockAppState.activeProfileId = 'elder';
    mockAppState.activeProfile = PROFILES.elder;

    let elderChatTree;
    await act(async () => {
      elderChatTree = renderer.create(
        wrap(React.createElement(ChatScreen), { profileId: 'elder' }),
      );
    });
    const scamChip = elderChatTree.root.findByProps({ testID: 'chat-quick-action-scam_check' });
    const explainChip = elderChatTree.root.findByProps({
      testID: 'chat-quick-action-explain_simple',
    });
    expect(scamChip.findByProps({ accessibilityLabel: 'ShieldQuestion' })).toBeTruthy();
    expect(explainChip.findByProps({ accessibilityLabel: 'Lightbulb' })).toBeTruthy();

    let elderHomeTree;
    await act(async () => {
      elderHomeTree = renderer.create(
        wrap(React.createElement(ElderHomeScreen), { profileId: 'elder' }),
      );
    });
    expect(
      elderHomeTree.root.findByProps({ testID: 'elder-home-headline' }).props.style.color,
    ).toBe('#000000');
    expect(elderHomeTree.root.findByProps({ testID: 'elder-tile-scam' })).toBeTruthy();
  });

  it('shows streaming tok/s and Stop (Square) button during generation in ChatScreen', async () => {
    let resolveGenerate;
    mockGenerate.mockImplementationOnce(
      ({ onToken }) =>
        new Promise((resolve) => {
          onToken('Cooling ');
          resolveGenerate = resolve;
        }),
    );

    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ChatScreen)));
    });
    act(() => {
      tree.root.findByProps({ testID: 'chat-input' }).props.onChangeText('Burn steps?');
    });

    let sendPromise;
    await act(async () => {
      sendPromise = tree.root.findByProps({ testID: 'chat-send-btn' }).props.onPress();
      await Promise.resolve();
    });

    const stopBtn = tree.root.findByProps({ testID: 'chat-stop-btn' });
    expect(stopBtn.findByProps({ accessibilityLabel: 'Square' })).toBeTruthy();

    await act(async () => {
      resolveGenerate({
        text: 'Cooling water first.',
        truncated: false,
        canceled: false,
        metrics: { tokensPerSec: 16.4, ttftMs: 180, peakRamMb: null, contextLength: 4096 },
      });
      await sendPromise;
    });

    expect(tree.root.findByProps({ testID: 'chat-send-btn' })).toBeTruthy();
  });

  it('renders ChatTopBar generating status, Quick Switch, Sources, Recent Chats, ReportResponseSheet, and SearchScreen', async () => {
    // ChatTopBar generating state
    let topTree;
    act(() => {
      topTree = renderer.create(
        wrap(
          React.createElement(ChatTopBar, {
            activeProfile: PROFILES.standard,
            activeModel: mockAppState.activeModel,
            modelLoading: false,
            isGenerating: true,
          }),
        ),
      );
    });
    expect(topTree.root.findByProps({ testID: 'chat-topbar-status' }).props.children).toBe(
      'Generating offline…',
    );

    // Quick Switch (ModelSwitcherSheet with Models + Life Packs)
    const onSelectPack = jest.fn();
    let quickTree;
    act(() => {
      quickTree = renderer.create(
        wrap(
          React.createElement(ModelSwitcherSheet, {
            visible: true,
            installedModels: mockAppState.installedModels,
            activeModelId: 'qwen-1.5b',
            installedPacks: mockAppState.installedPacks,
            activePackId: 'first-aid-emergency',
            onSelectModel: mockSelectModel,
            onSelectPack,
            onOpenModels: jest.fn(),
            onClose: jest.fn(),
          }),
        ),
      );
    });
    expect(quickTree.root.findByProps({ testID: 'quick-switch-models-group' })).toBeTruthy();
    expect(quickTree.root.findByProps({ testID: 'quick-switch-packs-group' })).toBeTruthy();
    act(() => {
      quickTree.root.findByProps({ testID: 'quick-switch-pack-student-formulas' }).props.onPress();
    });
    expect(onSelectPack).toHaveBeenCalledWith('student-formulas');

    // PackPickerSheet
    let packPickerTree;
    act(() => {
      packPickerTree = renderer.create(
        wrap(
          React.createElement(PackPickerSheet, {
            visible: true,
            installedPacks: mockAppState.installedPacks,
            activePackId: 'first-aid-emergency',
            onSelectPack,
            onBrowsePacks: jest.fn(),
            onClose: jest.fn(),
          }),
        ),
      );
    });
    expect(
      packPickerTree.root.findByProps({ testID: 'pack-picker-item-first-aid-emergency' }),
    ).toBeTruthy();

    // Sources Sheet (multi-passage CitationSheet)
    let sourcesTree;
    act(() => {
      sourcesTree = renderer.create(
        wrap(
          React.createElement(CitationSheet, {
            visible: true,
            citations: [
              {
                id: 'e1',
                title: 'Thermal burns',
                snippet: 'Cool water',
                packId: 'first-aid-emergency',
                packTitle: 'First Aid & Emergency',
              },
              {
                id: 'e2',
                title: 'Dressing',
                snippet: 'Cling film',
                packId: 'first-aid-emergency',
                packTitle: 'First Aid & Emergency',
              },
            ],
            onOpenEntry: jest.fn(),
            onClose: jest.fn(),
          }),
        ),
      );
    });
    expect(sourcesTree.root.findByProps({ testID: 'citation-passage-1' })).toBeTruthy();
    expect(sourcesTree.root.findByProps({ testID: 'citation-passage-2' })).toBeTruthy();

    // ReportResponseSheet + MessageActionSheet wiring
    const onReport = jest.fn();
    let actionTree;
    act(() => {
      actionTree = renderer.create(
        wrap(
          React.createElement(MessageActionSheet, {
            visible: true,
            message: { id: 'a1', role: 'assistant', content: 'Answer' },
            onCopy: jest.fn(),
            onReport,
            onClose: jest.fn(),
          }),
        ),
      );
    });
    act(() => {
      actionTree.root.findByProps({ testID: 'msg-action-report' }).props.onPress();
    });
    expect(onReport).toHaveBeenCalledTimes(1);

    const onReportSubmit = jest.fn();
    let reportTree;
    act(() => {
      reportTree = renderer.create(
        wrap(
          React.createElement(ReportResponseSheet, {
            visible: true,
            message: { id: 'a1', role: 'assistant', model_id: 'qwen-1.5b' },
            activePackId: 'first-aid-emergency',
            onSubmit: onReportSubmit,
            onClose: jest.fn(),
          }),
        ),
      );
    });
    act(() => {
      reportTree.root.findByProps({ testID: 'report-reason-unsafe' }).props.onPress();
      reportTree.root
        .findByProps({ testID: 'report-note-input' })
        .props.onChangeText('Missing call 112 warning');
    });
    act(() => {
      reportTree.root.findByProps({ testID: 'report-save-btn' }).props.onPress();
    });
    expect(onReportSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        messageId: 'a1',
        reason: 'unsafe',
        note: 'Missing call 112 warning',
      }),
    );
    const savedRaw = getPrefsStorage().getString('response_reports_json');
    expect(savedRaw).toContain('Missing call 112 warning');

    // RecentChatsSheet
    mockThreadsList = [
      {
        id: 't-recent',
        title: 'Hot pan burn',
        active_pack_id: 'first-aid-emergency',
        updated_at: Date.now(),
      },
    ];
    let recentTree;
    await act(async () => {
      recentTree = renderer.create(
        wrap(
          React.createElement(RecentChatsSheet, {
            visible: true,
            activeThreadId: 't-recent',
            onClose: jest.fn(),
          }),
        ),
      );
    });
    expect(recentTree.root.findByProps({ testID: 'recent-chats-thread-t-recent' })).toBeTruthy();

    // SearchScreen
    jest.useFakeTimers();
    let searchTree;
    await act(async () => {
      searchTree = renderer.create(wrap(React.createElement(SearchScreen)));
    });
    act(() => {
      searchTree.root.findByProps({ testID: 'global-search-input' }).props.onChangeText('burn');
    });
    await act(async () => {
      jest.advanceTimersByTime(220);
      await Promise.resolve();
    });
    expect(searchTree.root.findByProps({ testID: 'search-section-threads' })).toBeTruthy();
    expect(searchTree.root.findByProps({ testID: 'search-section-messages' })).toBeTruthy();
    expect(searchTree.root.findByProps({ testID: 'search-section-packs' })).toBeTruthy();
    expect(Clipboard.setStringAsync).toBeDefined();
    jest.useRealTimers();
  });

  it('enables keyboard avoidance on ChatScreen and AppSheet for Android edge-to-edge', async () => {
    const { AppSheet } = require('../src/components/AppSheet');
    let sheetTree;
    await act(async () => {
      sheetTree = renderer.create(
        wrap(
          React.createElement(
            AppSheet,
            { visible: true, title: 'Chat Modal', onClose: jest.fn(), testID: 'kb-sheet' },
            null,
          ),
        ),
      );
    });
    const sheetKav = sheetTree.root.findByProps({ testID: 'kb-sheet-keyboard-avoiding-view' });
    expect(sheetKav.props.behavior).toBe('padding');
    expect(sheetKav.props.keyboardVerticalOffset).toBe(0);

    let chatTree;
    await act(async () => {
      chatTree = renderer.create(wrap(React.createElement(ChatScreen)));
    });
    const chatKav = chatTree.root.findByProps({ testID: 'chat-keyboard-avoiding-view' });
    expect(chatKav.props.behavior).toBe('padding');
  });
});
