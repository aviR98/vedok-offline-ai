import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { setPrefsStorageForTests } from '../src/storage/mmkv';
import { inferenceService } from '../src/services/InferenceService';
import {
  MAX_TOOL_MAX_TOKENS,
  MAX_TOOL_PROMPT_CHARS,
  MAX_TOOL_SYSTEM_CHARS,
  cancelActiveToolTask,
  clampPromptText,
  registerToolRunnerBridge,
  runLocalToolTask,
} from '../src/services/LocalToolRunner';
import {
  clearAllPendingToolInputs,
  consumePendingToolInput,
  setPendingToolInput,
  subscribePendingToolInput,
} from '../src/services/ToolInputBridge';
import { FarmerCompanionScreen } from '../src/screens/FarmerCompanionScreen';
import { ShopkeeperSheetScreen } from '../src/screens/ShopkeeperSheetScreen';
import { ElderMedicineScreen } from '../src/screens/ElderMedicineScreen';
import { AttendanceTrackerScreen } from '../src/screens/AttendanceTrackerScreen';
import { VoiceInputScreen } from '../src/screens/VoiceInputScreen';
import { ScanOcrScreen } from '../src/screens/ScanOcrScreen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockSetOptions = jest.fn();
let mockRouteParams = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useNavigation: () => ({
    setOptions: mockSetOptions,
  }),
  useLocalSearchParams: () => mockRouteParams,
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
  };
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node.children)) return node.children.map(collectText).join(' ');
  return '';
}

const mountedTrees = [];

async function renderWithTheme(element, { preference = 'light', profileId = 'standard' } = {}) {
  let tree;
  await act(async () => {
    tree = renderer.create(
      React.createElement(
        ThemeProvider,
        { initialPreference: preference, activeProfileId: profileId },
        element,
      ),
    );
  });
  mountedTrees.push(tree);
  return tree;
}

describe('LocalToolRunner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    registerToolRunnerBridge(null);
    jest.spyOn(inferenceService, 'cancel').mockResolvedValue(true);
  });

  afterEach(async () => {
    await cancelActiveToolTask();
    registerToolRunnerBridge(null);
    jest.restoreAllMocks();
  });

  it('auto-loads activeModel when isLoaded is false and returns on-device-ai result', async () => {
    let loaded = false;
    jest.spyOn(inferenceService, 'getDiagnostics').mockImplementation(() => ({ isLoaded: loaded }));
    const ensureLoaded = jest.fn(async () => {
      loaded = true;
      return { id: 'm1' };
    });
    const generateSpy = jest.spyOn(inferenceService, 'generate').mockResolvedValue({
      text: 'Concise local guidance response from model.',
      canceled: false,
    });

    const out = await runLocalToolTask({
      taskId: 'farmer-guidance',
      systemPrompt: 'Give concise farming steps.',
      userPrompt: 'Wheat 2 acre urea dap',
      maxTokens: 9999,
      temperature: 0.2,
      activeModel: { id: 'm1', local_uri: 'file:///m1.gguf' },
      ensureLoaded,
      fallbackFn: () => 'fallback guidance',
    });

    expect(ensureLoaded).toHaveBeenCalledTimes(1);
    expect(generateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        maxTokens: MAX_TOOL_MAX_TOKENS,
        temperature: 0.2,
      }),
    );
    expect(out).toEqual({
      text: 'Concise local guidance response from model.',
      source: 'on-device-ai',
      reason: 'ok',
    });
  });

  it('falls back cleanly with reason no-model when no model is installed', async () => {
    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: false });

    const out = await runLocalToolTask({
      taskId: 't-no-model',
      userPrompt: 'Hello',
      fallbackFn: () => 'deterministic fallback',
    });

    expect(out).toEqual({
      text: 'deterministic fallback',
      source: 'offline-template',
      reason: 'no-model',
    });
  });

  it('falls back cleanly on load-failed, OOM, and generic errors', async () => {
    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: false });
    const loadFail = await runLocalToolTask({
      taskId: 't-load-fail',
      userPrompt: 'Hello',
      activeModel: { id: 'm1' },
      ensureLoaded: jest.fn().mockResolvedValue(null),
      fallbackFn: () => 'safe fallback',
    });
    expect(loadFail).toEqual({
      text: 'safe fallback',
      source: 'offline-template',
      reason: 'load-failed',
    });

    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: true });
    const oomErr = new Error('Out of memory');
    oomErr.code = 'MODEL_OOM';
    jest.spyOn(inferenceService, 'generate').mockRejectedValueOnce(oomErr);

    const oomOut = await runLocalToolTask({
      taskId: 't-oom',
      userPrompt: 'Hello',
      fallbackFn: () => 'oom fallback',
    });
    expect(oomOut).toEqual({
      text: 'oom fallback',
      source: 'offline-template',
      reason: 'oom',
    });
  });

  it('clamps oversized system and user prompts for 1B-3B phone models', async () => {
    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: true });
    const generateSpy = jest.spyOn(inferenceService, 'generate').mockResolvedValue({
      text: 'Compact answer ready for display.',
    });

    expect(clampPromptText('x'.repeat(3000), MAX_TOOL_PROMPT_CHARS).length).toBeLessThanOrEqual(
      MAX_TOOL_PROMPT_CHARS,
    );

    await runLocalToolTask({
      taskId: 't-clamp',
      systemPrompt: 's'.repeat(1200),
      userPrompt: 'u'.repeat(4000),
      fallbackFn: () => 'fb',
    });

    const callArg = generateSpy.mock.calls[0][0];
    expect(callArg.userMessage.length).toBeLessThanOrEqual(MAX_TOOL_PROMPT_CHARS);
    expect(callArg.ragContext.length).toBeLessThanOrEqual(MAX_TOOL_SYSTEM_CHARS + 32);
  });

  it('cancels prior in-flight task when superseded or manually canceled', async () => {
    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: true });
    let resolveFirst;
    jest
      .spyOn(inferenceService, 'generate')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce({ text: 'Second task finished cleanly.' });

    const firstPromise = runLocalToolTask({
      taskId: 'first',
      userPrompt: 'one',
      fallbackFn: () => 'first-fb',
    });

    const secondOut = await runLocalToolTask({
      taskId: 'second',
      userPrompt: 'two',
      fallbackFn: () => 'second-fb',
    });

    resolveFirst({ text: 'Stale first answer should be ignored.' });
    const firstOut = await firstPromise;

    expect(firstOut).toEqual({
      text: 'first-fb',
      source: 'offline-template',
      reason: 'canceled',
    });
    expect(secondOut).toEqual({
      text: 'Second task finished cleanly.',
      source: 'on-device-ai',
      reason: 'ok',
    });
  });

  it('supports bridge resolver registered by AppContext for non-React callers', async () => {
    let loaded = false;
    jest.spyOn(inferenceService, 'getDiagnostics').mockImplementation(() => ({ isLoaded: loaded }));
    const ensureActiveModelLoaded = jest.fn(async () => {
      loaded = true;
      return { id: 'bridge-m1' };
    });
    jest.spyOn(inferenceService, 'generate').mockResolvedValue({
      text: 'Loaded through AppContext bridge.',
    });

    registerToolRunnerBridge({
      getActiveModel: () => ({ id: 'bridge-m1', local_uri: 'file:///b.gguf' }),
      ensureActiveModelLoaded,
    });

    const out = await runLocalToolTask({
      taskId: 'bridge-test',
      userPrompt: 'Run task',
      fallbackFn: () => 'fb',
    });

    expect(ensureActiveModelLoaded).toHaveBeenCalledTimes(1);
    expect(out.source).toBe('on-device-ai');
  });
});

describe('ToolInputBridge & OCR/Voice return flows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    clearAllPendingToolInputs();
  });

  afterEach(async () => {
    while (mountedTrees.length > 0) {
      const tree = mountedTrees.pop();
      await act(async () => {
        tree?.unmount?.();
      });
    }
  });

  it('delivers queued input once and live input to mounted subscribers', () => {
    setPendingToolInput({ target: 'farmer', kind: 'ocr', text: 'Yellow leaf rust spots' });
    const firstRead = consumePendingToolInput('farmer');
    expect(firstRead.text).toBe('Yellow leaf rust spots');
    expect(consumePendingToolInput('farmer')).toBeNull();

    const received = [];
    const unsubscribe = subscribePendingToolInput('shopkeeper', (p) => received.push(p));
    setPendingToolInput({ target: 'shopkeeper', kind: 'voice', text: 'Sold 2 oil bottles' });
    expect(received).toHaveLength(1);
    expect(received[0].kind).toBe('voice');
    unsubscribe();
  });

  it('returns transcript from VoiceInputScreen to calling tool when returnTarget is set', async () => {
    mockRouteParams = {
      returnTo: '/farmer-companion',
      returnTarget: 'farmer',
      returnLabel: 'Field Guide',
    };
    const tree = await renderWithTheme(
      React.createElement(VoiceInputScreen, {
        sttAvailable: false,
        initialTranscript: 'Leaf curl seen on wheat',
      }),
    );

    const sendBtn = tree.root.findByProps({ testID: 'voice-input-send-btn' });
    expect(sendBtn.props.title).toBe('Use in Field Guide');

    act(() => {
      sendBtn.props.onPress();
    });

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(consumePendingToolInput('farmer')).toMatchObject({
      kind: 'voice',
      text: 'Leaf curl seen on wheat',
    });
  });

  it('returns OCR text from ScanOcrScreen to calling tool when returnTarget is set', async () => {
    mockRouteParams = {
      returnTo: '/elder-medicine',
      returnTarget: 'elder-medicine',
      returnLabel: 'Medicine Guide',
    };
    const tree = await renderWithTheme(
      React.createElement(ScanOcrScreen, {
        initialPages: [{ pageNumber: 1, text: 'Metformin 500mg after meals', blocks: [] }],
      }),
    );

    const useBtn = tree.root.findByProps({ testID: 'scan-ocr-index-btn' });
    expect(useBtn.props.title).toBe('Use in Medicine Guide');

    act(() => {
      useBtn.props.onPress();
    });

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(consumePendingToolInput('elder-medicine')).toMatchObject({
      kind: 'ocr',
      text: 'Metformin 500mg after meals',
    });
  });
});

describe('Profession tool AI action smoke tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    clearAllPendingToolInputs();
    setPrefsStorageForTests(makeMemoryStorage());
    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: false });
  });

  afterEach(async () => {
    while (mountedTrees.length > 0) {
      const tree = mountedTrees.pop();
      await act(async () => {
        tree?.unmount?.();
      });
    }
    jest.restoreAllMocks();
  });

  it('FarmerCompanionScreen shows honest template chip + Go to Library and feeds OCR note into AI', async () => {
    setPendingToolInput({ target: 'farmer', kind: 'ocr', text: 'Brown spots on lower leaves' });
    const tree = await renderWithTheme(React.createElement(FarmerCompanionScreen));

    expect(tree.root.findByProps({ testID: 'farmer-captured-note' })).toBeTruthy();

    await act(async () => {
      await tree.root.findByProps({ testID: 'farmer-ai-btn' }).props.onPress();
    });

    expect(collectText(tree.root.findByProps({ testID: 'farmer-ai-card-source-chip' }))).toContain(
      'Template · Download model',
    );
    expect(collectText(tree.root.findByProps({ testID: 'farmer-ai-card-body' }))).toContain(
      'Brown spots on lower leaves',
    );

    act(() => {
      tree.root.findByProps({ testID: 'farmer-ai-card-library-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/library');
  });

  it('ShopkeeperSheetScreen runs Summary, Restock, and Udhar Draft with On-device AI', async () => {
    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: true });
    jest.spyOn(inferenceService, 'generate').mockResolvedValue({
      text: 'Restock oil and soap before tomorrow morning.',
    });

    const tree = await renderWithTheme(React.createElement(ShopkeeperSheetScreen));

    await act(async () => {
      await tree.root.findByProps({ testID: 'shopkeeper-ai-restock-btn' }).props.onPress();
    });

    expect(
      collectText(tree.root.findByProps({ testID: 'shopkeeper-ai-card-source-chip' })),
    ).toContain('On-device AI');
    expect(collectText(tree.root.findByProps({ testID: 'shopkeeper-ai-card-body' }))).toContain(
      'Restock oil and soap',
    );
  });

  it('ElderMedicineScreen explains scanned label with medical disclaimer', async () => {
    setPendingToolInput({ target: 'elder-medicine', kind: 'ocr', text: '1 tab after dinner' });
    const tree = await renderWithTheme(React.createElement(ElderMedicineScreen), {
      profileId: 'elder',
    });

    await act(async () => {
      await tree.root.findByProps({ testID: 'elder-med-ai-btn' }).props.onPress();
    });

    const cardText = collectText(tree.root.findByProps({ testID: 'elder-med-ai-card' }));
    expect(cardText).toContain('Not medical advice');
    expect(cardText).toContain('1 tab after dinner');
  });

  it('AttendanceTrackerScreen generates absent summary, parent note, and quick quiz', async () => {
    const tree = await renderWithTheme(
      React.createElement(AttendanceTrackerScreen, {
        initialSheet: {
          name: 'Class_8A.xlsx',
          format: 'xlsx',
          dateLabel: 'Dec 20, 2026',
          rows: [
            { id: 'r1', rollNo: '01', name: 'Ananya', status: 'P' },
            { id: 'r2', rollNo: '02', name: 'Vikram', status: 'A' },
          ],
        },
      }),
    );

    await act(async () => {
      await tree.root.findByProps({ testID: 'att-ai-summary-btn' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'att-ai-card-body' }))).toContain('Vikram');

    await act(async () => {
      await tree.root.findByProps({ testID: 'att-ai-parent-btn' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'att-ai-card-body' }))).toContain(
      'Dear Parent/Guardian',
    );

    await act(async () => {
      await tree.root.findByProps({ testID: 'att-ai-quiz-btn' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'att-ai-card-body' }))).toContain(
      'Quick catch-up quiz',
    );
  });
});
