import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

import { CitationSheet } from '../src/components/CitationSheet';
import { PROFILES } from '../src/config/profiles';
import { ChatScreen } from '../src/screens/ChatScreen';
import { FeaturesHubScreen } from '../src/screens/FeaturesHubScreen';
import {
  consumePendingDocumentHandoff,
  setPendingDocumentHandoff,
} from '../src/services/AttachmentService';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockSetOptions = jest.fn();
let mockRouteParams = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
    navigate: jest.fn(),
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
  ],
  activeModel: {
    id: 'qwen-1.5b',
    name: 'Qwen 2.5 1.5B',
    quant: 'Q4_K_M',
    size_bytes: 1_040_000_000,
    estimated_ram_mb: 1600,
  },
  selectModel: jest.fn(),
  modelLoading: false,
  modelError: null,
  activeProfileId: 'standard',
  activeProfile: PROFILES.standard,
  activePersonaId: null,
  memoryEnabled: false,
  installedPacks: [],
  activePackId: null,
  setActivePackId: jest.fn(),
  firstAidAck: true,
  acknowledgeFirstAid: jest.fn(),
  refreshDiagnostics: jest.fn(),
  generationParams: { temperature: 0.4, topP: 0.9, topK: 40, repeatPenalty: 1.1, maxTokens: 768 },
  updateGenerationParams: jest.fn(),
};

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState,
}));

const mockAddMessage = jest.fn(async () => {});
jest.mock('../src/storage/sqlite', () => ({
  addMessage: (...args) => mockAddMessage(...args),
  addMessageBranch: jest.fn(async () => {}),
  createThread: jest.fn(async (t) => t),
  deleteMessage: jest.fn(async () => {}),
  deleteMessagesAfter: jest.fn(async () => {}),
  getPersonaById: jest.fn(async () => null),
  getThreadById: jest.fn(async () => null),
  getThreadMessages: jest.fn(async () => []),
  listThreads: jest.fn(async () => []),
  listUserMemory: jest.fn(async () => []),
  setMessageParentId: jest.fn(async () => {}),
  updateMessage: jest.fn(async () => {}),
  updateThreadActivePack: jest.fn(async () => {}),
}));

const mockGenerate = jest.fn(async () => ({
  text: 'Backflush every 20 liters using clean water (p. 3).',
  truncated: false,
  canceled: false,
  metrics: { ttftMs: 180, tokensPerSec: 14.0, peakRamMb: null, contextLength: 4096 },
}));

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

function wrap(node) {
  return React.createElement(ThemeProvider, { initialPreference: 'light' }, node);
}

function collectTexts(root) {
  return root
    .findAllByType(Text)
    .map((node) =>
      Array.isArray(node.props.children) ? node.props.children.join('') : node.props.children,
    )
    .filter((v) => typeof v === 'string');
}

function findOptional(root, testID) {
  try {
    return root.findByProps({ testID });
  } catch {
    return null;
  }
}

describe('M2 FeaturesHubScreen, Chat Document Q&A / Pro Overview & CitationSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    consumePendingDocumentHandoff();
  });

  it('renders FeaturesHubScreen, filters audience groups, routes M2 tools, and shows calm toast for M3 items', async () => {
    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(FeaturesHubScreen)));
    });

    expect(mockSetOptions).toHaveBeenCalledWith({ headerShown: false });
    const texts = collectTexts(tree.root);
    expect(texts).toContain('Offline Tools');
    expect(texts).toContain('Everything runs on this phone');

    // Top bar navigation
    act(() => {
      tree.root.findByProps({ testID: 'tools-info-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/limits-capabilities');

    act(() => {
      tree.root.findByProps({ testID: 'tools-back-btn' }).props.onPress();
    });
    expect(mockBack).toHaveBeenCalledTimes(1);

    // Filter to Study
    act(() => {
      tree.root.findByProps({ testID: 'tools-filter-study' }).props.onPress();
    });
    expect(findOptional(tree.root, 'tools-group-study')).toBeTruthy();
    expect(findOptional(tree.root, 'tools-group-family')).toBeNull();
    expect(findOptional(tree.root, 'tools-group-work')).toBeNull();
    expect(findOptional(tree.root, 'tools-group-safety')).toBeNull();

    // Route M2 study flows
    act(() => {
      tree.root.findByProps({ testID: 'tools-row-scan-ocr' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/scan-ocr');

    act(() => {
      tree.root.findByProps({ testID: 'tools-row-student-pdf-qa' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(tabs)/chat',
      params: {
        docMode: 'student',
        prefill: 'Give me study questions and answers from this PDF.',
      },
    });

    // M3 item shows calm toast without crashing
    act(() => {
      tree.root.findByProps({ testID: 'tools-row-exam-prep' }).props.onPress();
    });
    const toast = findOptional(tree.root, 'tools-status-toast');
    expect(toast).toBeTruthy();
    expect(collectTexts(toast).join(' ')).toContain('Coming in next update');

    // Reset filter to All and check Family, Work, Field & Care routes
    act(() => {
      tree.root.findByProps({ testID: 'tools-filter-all' }).props.onPress();
    });
    act(() => {
      tree.root.findByProps({ testID: 'tools-row-kid-elder-mode' }).props.onPress();
      tree.root.findByProps({ testID: 'tools-row-scam-check' }).props.onPress();
      tree.root.findByProps({ testID: 'tools-row-pro-doc-overview' }).props.onPress();
      tree.root.findByProps({ testID: 'tools-row-templates' }).props.onPress();
      tree.root.findByProps({ testID: 'tools-row-voice-input' }).props.onPress();
    });

    expect(mockPush).toHaveBeenCalledWith('/elder');
    expect(mockPush).toHaveBeenCalledWith('/scam-check');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(tabs)/chat',
      params: {
        docMode: 'pro',
        prefill: 'Give me a complete overview with key points.',
      },
    });
    expect(mockPush).toHaveBeenCalledWith('/templates');
    expect(mockPush).toHaveBeenCalledWith('/voice-input');

    act(() => {
      tree.unmount();
    });
  });

  it('navigates from single All tools chip to /tools and wires AttachmentSheet onOpenScanOcr', async () => {
    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ChatScreen)));
    });

    const toolsHostNodes = tree.root.findAll(
      (node) => typeof node.type === 'string' && node.props?.testID === 'chat-tools-btn',
    );
    expect(toolsHostNodes).toHaveLength(1);
    const toolsBtn = tree.root.find(
      (node) =>
        node.props?.testID === 'chat-tools-btn' && typeof node.props?.onPress === 'function',
    );
    act(() => {
      toolsBtn.props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/tools');

    act(() => {
      tree.root.findByProps({ testID: 'chat-attach-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'attachment-sheet' }).props.visible).toBe(true);

    act(() => {
      tree.root.findByProps({ testID: 'attachment-sheet-scan-ocr' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/scan-ocr');
    expect(tree.root.findByProps({ testID: 'attachment-sheet' }).props.visible).toBe(false);

    act(() => {
      tree.unmount();
    });
  });

  it('auto-attaches pending handoff doc in Student Q&A mode, grounds prompt, attaches page citations, and opens CitationSheet', async () => {
    setPendingDocumentHandoff({
      kind: 'pdf',
      name: 'Cell_Biology_Ch4.pdf',
      uri: 'file:///Cell_Biology_Ch4.pdf',
      sizeBytes: 1_400_000,
      pageCount: 12,
      mode: 'student',
      pages: [
        { pageNumber: 2, text: 'Mitochondria produce ATP via oxidative phosphorylation.' },
        { pageNumber: 5, text: 'Active transport requires ATP across membranes.' },
      ],
      extractedText: '[Page 2]\nMitochondria produce ATP.',
    });

    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ChatScreen)));
    });

    // Context strip + badge + composer Student Q&A chips
    expect(findOptional(tree.root, 'chat-doc-context-strip')).toBeTruthy();
    expect(collectTexts(tree.root.findByProps({ testID: 'chat-doc-mode-badge' }))).toContain(
      '12p · Student Q&A',
    );
    expect(findOptional(tree.root, 'chat-doc-action-more-qa')).toBeTruthy();
    expect(findOptional(tree.root, 'chat-doc-action-quiz-me')).toBeTruthy();

    // Tap Quiz me chip to populate input, then override with specific query and send
    act(() => {
      tree.root.findByProps({ testID: 'chat-doc-action-quiz-me' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'chat-input' }).props.value).toContain('Quiz me');

    act(() => {
      tree.root
        .findByProps({ testID: 'chat-input' })
        .props.onChangeText('Role of mitochondria ATP?');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'chat-send-btn' }).props.onPress();
    });

    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        userMessage: expect.stringContaining('Document Mode: Student Q&A'),
      }),
    );
    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        userMessage: expect.stringContaining('[Page 2]'),
      }),
    );

    expect(mockAddMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'assistant',
        citations: expect.arrayContaining([
          expect.objectContaining({
            kind: 'document',
            documentName: 'Cell_Biology_Ch4.pdf',
            pageNumber: 2,
            title: 'p. 2 · Cell_Biology_Ch4.pdf',
          }),
        ]),
      }),
    );

    // Click rendered page citation chip to open CitationSheet
    const citationChips = tree.root.findAll(
      (n) => typeof n.props?.testID === 'string' && n.props.testID.startsWith('citation-chip-'),
    );
    expect(citationChips.length).toBeGreaterThan(0);

    act(() => {
      citationChips[0].props.onPress();
    });
    const sheet = tree.root.findByProps({ testID: 'citation-sheet' });
    expect(sheet.props.visible).toBe(true);
    expect(collectTexts(sheet)).toContain('p. 2 · Cell_Biology_Ch4.pdf');
    expect(collectTexts(sheet)).toContain('Extracted locally on this phone · zero upload');

    // Detach document clears strip
    act(() => {
      tree.root.findByProps({ testID: 'chat-doc-detach-btn' }).props.onPress();
    });
    expect(findOptional(tree.root, 'chat-doc-context-strip')).toBeNull();

    act(() => {
      tree.unmount();
    });
  });

  it('supports Pro Overview document mode with Action items and Risks & owners chips', async () => {
    setPendingDocumentHandoff({
      kind: 'pdf',
      name: 'Q4_Field_Audit_Report.pdf',
      uri: 'file:///Q4_Field_Audit_Report.pdf',
      sizeBytes: 2_100_000,
      pageCount: 18,
      mode: 'pro',
      pages: [
        { pageNumber: 4, text: 'Regional field operations met 94.2% uptime SLA.' },
        { pageNumber: 9, text: 'Four backup generators overdue for maintenance.' },
      ],
    });

    let tree;
    await act(async () => {
      tree = renderer.create(wrap(React.createElement(ChatScreen)));
    });

    expect(collectTexts(tree.root.findByProps({ testID: 'chat-doc-mode-badge' }))).toContain(
      '18p · Pro Overview',
    );
    expect(findOptional(tree.root, 'chat-doc-action-action-items')).toBeTruthy();
    expect(findOptional(tree.root, 'chat-doc-action-risks')).toBeTruthy();

    act(() => {
      tree.root.findByProps({ testID: 'chat-doc-action-risks' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'chat-send-btn' }).props.onPress();
    });

    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        userMessage: expect.stringContaining('Document Mode: Professional Overview'),
      }),
    );

    // Switching mode cycles Pro -> Standard -> Student
    act(() => {
      tree.root.findByProps({ testID: 'chat-doc-mode-btn' }).props.onPress();
    });
    expect(collectTexts(tree.root.findByProps({ testID: 'chat-doc-mode-badge' }))).toContain(
      '18p · Local',
    );

    act(() => {
      tree.unmount();
    });
  });

  it('renders CitationSheet cleanly for PDF page citations and mixed Life Pack citations', () => {
    const onOpenEntry = jest.fn();
    let docTree;
    act(() => {
      docTree = renderer.create(
        wrap(
          React.createElement(CitationSheet, {
            visible: true,
            citations: [
              {
                id: 'doc-p3',
                kind: 'document',
                documentName: 'Water_Filter_Manual.pdf',
                pageNumber: 3,
                snippet: 'Backflush after every 20 liters with clean water.',
              },
            ],
            onClose: jest.fn(),
          }),
        ),
      );
    });

    const docTexts = collectTexts(docTree.root);
    expect(docTexts).toContain('Water_Filter_Manual.pdf · 1 page');
    expect(docTexts).toContain('p. 3 · Water_Filter_Manual.pdf');
    expect(docTexts).toContain('p. 3');
    expect(docTexts).toContain('Extracted locally on this phone · zero upload');
    expect(findOptional(docTree.root, 'citation-open-reader-btn')).toBeNull();

    // Mixed citations: Document page + Life Pack entry
    let mixedTree;
    act(() => {
      mixedTree = renderer.create(
        wrap(
          React.createElement(CitationSheet, {
            visible: true,
            citations: [
              {
                id: 'doc-p3',
                kind: 'document',
                documentName: 'Water_Filter_Manual.pdf',
                pageNumber: 3,
                snippet: 'Backflush after every 20 liters.',
              },
              {
                id: 'e1',
                title: 'Safe Water Boiling',
                snippet: 'Bring water to a rolling boil for 1 minute.',
                section: '2.1',
                packId: 'first-aid-emergency',
                packTitle: 'First Aid & Emergency',
              },
            ],
            onOpenEntry,
            onClose: jest.fn(),
          }),
        ),
      );
    });

    const mixedTexts = collectTexts(mixedTree.root);
    expect(mixedTexts).toContain('p. 3 · Water_Filter_Manual.pdf');
    expect(mixedTexts).toContain('Safe Water Boiling');
    expect(mixedTexts).toContain('§ 2.1');
    act(() => {
      mixedTree.root.findByProps({ testID: 'citation-open-reader-btn' }).props.onPress();
    });
    expect(onOpenEntry).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }));
  });
});
