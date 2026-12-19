import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as DocumentPicker from 'expo-document-picker';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { ChatScreen } from '../src/screens/ChatScreen';
import { ModelsScreen } from '../src/screens/ModelsScreen';
import { ByomImportScreen } from '../src/screens/ByomImportScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockSetOptions = jest.fn();
let mockRouteParams = {};

const mockCreateThread = jest.fn(async (t) => t);
const mockAddMessage = jest.fn(async () => {});
const mockAddMessageBranch = jest.fn(async () => ({}));
const mockSetMessageParentId = jest.fn(async () => {});
const mockDeleteMessage = jest.fn(async () => {});
const mockUpdateMessage = jest.fn(async () => {});
const mockGetThreadById = jest.fn(async () => null);
const mockGetThreadMessages = jest.fn(async () => []);
const mockListThreads = jest.fn(async () => []);
const mockSendBenchmark = jest.fn(async () => {});
const mockGenerate = jest.fn(async () => ({
  text: 'Fresh draft',
  truncated: false,
  canceled: false,
  metrics: { tokensPerSec: 12, ttftMs: 120, peakRamMb: null, contextLength: 4096 },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useNavigation: () => ({ setOptions: mockSetOptions }),
  useLocalSearchParams: () => mockRouteParams,
}));

jest.mock('@shopify/flash-list', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  return {
    FlashList: ({ data = [], renderItem, keyExtractor }) =>
      ReactLib.createElement(
        View,
        { testID: 'flash-list' },
        data.map((item, idx) =>
          ReactLib.createElement(
            View,
            { key: keyExtractor ? keyExtractor(item, idx) : String(idx) },
            renderItem({ item, index: idx }),
          ),
        ),
      ),
  };
});

jest.mock('../src/storage/sqlite', () => ({
  addMessage: (...args) => mockAddMessage(...args),
  addMessageBranch: (...args) => mockAddMessageBranch(...args),
  createThread: (...args) => mockCreateThread(...args),
  deleteMessage: (...args) => mockDeleteMessage(...args),
  deleteMessagesAfter: jest.fn(async () => {}),
  getPersonaById: jest.fn(async () => null),
  getThreadById: (...args) => mockGetThreadById(...args),
  getThreadMessages: (...args) => mockGetThreadMessages(...args),
  listThreads: (...args) => mockListThreads(...args),
  listUserMemory: jest.fn(async () => []),
  setMessageParentId: (...args) => mockSetMessageParentId(...args),
  updateMessage: (...args) => mockUpdateMessage(...args),
  updateThreadActivePack: jest.fn(async () => {}),
}));

jest.mock('../src/services/InferenceService', () => {
  const actual = jest.requireActual('../src/services/InferenceService');
  return {
    ...actual,
    inferenceService: {
      generate: (...args) => mockGenerate(...args),
      cancel: jest.fn(async () => true),
      getGenerationParams: () => actual.DEFAULT_GENERATION_PARAMS,
      setGenerationParams: (p) => p,
    },
  };
});

jest.mock('../src/services/TelemetryService', () => ({
  telemetryService: {
    sendBenchmark: (...args) => mockSendBenchmark(...args),
  },
}));

jest.mock('../src/services/CatalogService', () => ({
  fetchSignedManifestWithStatus: jest.fn(async () => ({ envelope: null, status: 'invalid_sig' })),
  fetchSignedPacksWithStatus: jest.fn(async () => ({ envelope: null, status: 'invalid_sig' })),
  formatCatalogAge: () => '1 day ago',
  getCachedManifestWithStatus: jest.fn(() => ({ envelope: null, status: 'invalid_sig' })),
  getCachedPacksWithStatus: jest.fn(() => ({ envelope: null, status: 'invalid_sig' })),
}));

jest.mock('../src/utils/crowdTelemetry', () => ({
  fetchTelemetrySummary: jest.fn(async () => ({ status: 'empty', buckets: [] })),
  pickModelCrowdMetrics: () => null,
}));

const MOCK_APP_STATE = {
  installedModels: [{ id: 'm1', name: 'Qwen 1.5B', quant: 'Q4_K_M', size_bytes: 500_000_000 }],
  activeModel: { id: 'm1', name: 'Qwen 1.5B', quant: 'Q4_K_M', size_bytes: 500_000_000 },
  selectModel: jest.fn(async () => {}),
  modelLoading: false,
  modelError: null,
  activeProfileId: 'standard',
  activeProfile: {
    id: 'standard',
    shortLabel: 'Standard',
    description: 'Balanced offline assistant.',
    quickActions: [],
  },
  activePersonaId: null,
  memoryEnabled: true,
  installedPacks: [],
  activePackId: null,
  setActivePackId: jest.fn(),
  firstAidAck: true,
  acknowledgeFirstAid: jest.fn(),
  deviceRamMb: 4096,
  refreshDiagnostics: jest.fn(),
  refreshLocalState: jest.fn(async () => {}),
  deleteArtifact: jest.fn(async () => ({})),
  generationParams: null,
  updateGenerationParams: jest.fn(),
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => MOCK_APP_STATE,
}));

async function renderWrapped(element) {
  let tree;
  await act(async () => {
    tree = renderer.create(
      React.createElement(ThemeProvider, { initialPreference: 'light' }, element),
    );
  });
  return tree;
}

describe('Sprint 3 Power & Multimodal integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    DocumentPicker.getDocumentAsync.mockReset();
    mockRouteParams = {};
  });

  it('skips SQLite persistence and telemetry when ChatScreen runs in Incognito mode', async () => {
    mockRouteParams = { incognito: '1' };
    const tree = await renderWrapped(React.createElement(ChatScreen));

    expect(tree.root.findByProps({ testID: 'chat-incognito-banner' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'chat-input' }).props.onChangeText('Private question');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'chat-send-btn' }).props.onPress();
    });

    expect(mockGenerate).toHaveBeenCalledTimes(1);
    expect(mockCreateThread).not.toHaveBeenCalled();
    expect(mockAddMessage).not.toHaveBeenCalled();
    expect(mockAddMessageBranch).not.toHaveBeenCalled();
    expect(mockSendBenchmark).not.toHaveBeenCalled();
  });

  it('renders BranchSwitcher for multi-branch replies, switches drafts, and opens VoiceModal on deep link', async () => {
    mockRouteParams = { threadId: 't1', openVoice: '1' };
    mockGetThreadById.mockResolvedValueOnce({ id: 't1', profile_id: 'standard', title: 'Branch' });
    mockGetThreadMessages.mockResolvedValueOnce([
      {
        id: 'u1',
        thread_id: 't1',
        role: 'user',
        content: 'Explain rain',
        parent_msg_id: null,
        created_at: 10,
      },
      {
        id: 'a1',
        thread_id: 't1',
        role: 'assistant',
        content: 'Short answer.',
        parent_msg_id: 'u1',
        created_at: 11,
      },
      {
        id: 'a2',
        thread_id: 't1',
        role: 'assistant',
        content: 'Longer answer.',
        parent_msg_id: 'u1',
        created_at: 15,
      },
    ]);

    const tree = await renderWrapped(React.createElement(ChatScreen));
    expect(tree.root.findByProps({ testID: 'voice-modal' }).props.visible).toBe(true);
    expect(tree.root.findByProps({ testID: 'branch-switcher-label' }).props.children.join('')).toBe(
      '2 / 2',
    );
    expect(tree.root.findByProps({ testID: 'chat-msg-a2' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'branch-switcher-prev' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'branch-switcher-label' }).props.children.join('')).toBe(
      '1 / 2',
    );
    expect(tree.root.findByProps({ testID: 'chat-msg-a1' })).toBeTruthy();
  });

  it('opens AttachmentSheet from composer and preserves original branch on regenerate', async () => {
    mockRouteParams = { threadId: 't2' };
    mockGetThreadById.mockResolvedValueOnce({ id: 't2', profile_id: 'standard', title: 'Legacy' });
    mockGetThreadMessages.mockResolvedValueOnce([
      {
        id: 'u1',
        thread_id: 't2',
        role: 'user',
        content: 'Hello',
        parent_msg_id: null,
        created_at: 10,
      },
      {
        id: 'a1',
        thread_id: 't2',
        role: 'assistant',
        content: 'First reply',
        parent_msg_id: null,
        created_at: 11,
      },
    ]);

    const tree = await renderWrapped(React.createElement(ChatScreen));
    await act(async () => {
      tree.root.findByProps({ testID: 'chat-attach-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'attachment-sheet' }).props.visible).toBe(true);

    const actionSheet = tree.root.findByProps({ testID: 'chat-msg-actions-a1' });
    await act(async () => {
      actionSheet.props.onPress();
    });
    const regenBtn = tree.root.findByProps({ testID: 'msg-action-regenerate' });
    await act(async () => {
      await regenBtn.props.onPress();
    });

    expect(mockDeleteMessage).not.toHaveBeenCalled();
    expect(mockSetMessageParentId).toHaveBeenCalledWith('a1', 'u1');
    expect(mockAddMessageBranch).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: 't2', parentMsgId: 'u1', role: 'assistant' }),
    );
  });

  it('wires BYOM import route button in ModelsScreen and blocks oversized GGUF in ByomImportScreen', async () => {
    const modelsTree = await renderWrapped(React.createElement(ModelsScreen));
    await act(async () => {
      modelsTree.root.findByProps({ testID: 'models-open-byom-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/models/import');

    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///huge.gguf', name: 'huge.gguf', size: 2800 * 1024 * 1024 }],
    });
    const byomTree = await renderWrapped(React.createElement(ByomImportScreen));
    await act(async () => {
      await byomTree.root.findByProps({ testID: 'byom-pick-file-btn' }).props.onPress();
    });
    await act(async () => {
      byomTree.root.findByProps({ testID: 'byom-unverified-checkbox' }).props.onPress();
    });
    expect(byomTree.root.findByProps({ testID: 'byom-guard-badge' })).toBeTruthy();
    expect(byomTree.root.findByProps({ testID: 'byom-import-btn' }).props.disabled).toBe(true);
  });
});
