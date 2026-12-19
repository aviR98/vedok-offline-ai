import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as DocumentPicker from 'expo-document-picker';
import * as Speech from 'expo-speech';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { AttachmentSheet } from '../src/components/AttachmentSheet';
import { BranchSwitcher } from '../src/components/BranchSwitcher';
import { VoiceModal } from '../src/components/VoiceModal';
import { ByomImportScreen } from '../src/screens/ByomImportScreen';
import {
  MAX_ATTACHMENT_CHARS,
  formatAttachmentContext,
  hasVisionMmproj,
  processDocumentAttachment,
  processImageAttachment,
} from '../src/services/AttachmentService';
import {
  estimateByomRamMb,
  evaluateByomImport,
  importLocalGguf,
  validateGgufSelection,
} from '../src/services/ByomService';
import { buildBranchView, getBranchIndex, stepBranch } from '../src/utils/branchTree';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockRefreshLocalState = jest.fn(async () => {});
const mockSelectModel = jest.fn(async () => {});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

jest.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    deviceRamMb: 4096,
    refreshLocalState: mockRefreshLocalState,
    selectModel: mockSelectModel,
  }),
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

function findOptionalByTestId(tree, testID) {
  try {
    return tree.root.findByProps({ testID });
  } catch {
    return null;
  }
}

const VALID_SHA = 'a'.repeat(64);
const WRONG_SHA = 'b'.repeat(64);
const GIB = 1024 * 1024 * 1024;
const MIB = 1024 * 1024;

describe('branchTree helpers & BranchSwitcher (#10)', () => {
  const baseMessages = [
    { id: 'u1', role: 'user', content: 'Hi', parent_msg_id: null, created_at: 100 },
    { id: 'a1', role: 'assistant', content: 'Draft 1', parent_msg_id: 'u1', created_at: 101 },
    { id: 'a2', role: 'assistant', content: 'Draft 2', parent_msg_id: 'u1', created_at: 105 },
    { id: 'u2', role: 'user', content: 'Next?', parent_msg_id: null, created_at: 110 },
  ];

  it('defaults to latest branch and switches via selectedBranches map', () => {
    const initial = buildBranchView(baseMessages);
    expect(initial.visibleMessages.map((m) => m.id)).toEqual(['u1', 'a2', 'u2']);
    expect(initial.siblingsByMessageId.a1.map((m) => m.id)).toEqual(['a1', 'a2']);
    expect(initial.siblingsByMessageId.a2.map((m) => m.id)).toEqual(['a1', 'a2']);

    const switched = buildBranchView(baseMessages, { u1: 'a1' });
    expect(switched.visibleMessages.map((m) => m.id)).toEqual(['u1', 'a1', 'u2']);
    expect(getBranchIndex(switched.siblingsByMessageId.a1, 'a1')).toBe(0);
    expect(stepBranch(switched.siblingsByMessageId.a1, 'a1', 1)?.branch.id).toBe('a2');
    expect(stepBranch(switched.siblingsByMessageId.a1, 'a1', -1)).toBeNull();
  });

  it('BranchSwitcher renders null for single branch and cycles multi-branch replies', async () => {
    const single = await renderWrapped(
      React.createElement(BranchSwitcher, {
        branches: [baseMessages[1]],
        activeMessageId: 'a1',
        onSelectBranch: jest.fn(),
      }),
    );
    expect(findOptionalByTestId(single, 'branch-switcher')).toBeNull();

    const onSelectBranch = jest.fn();
    const tree = await renderWrapped(
      React.createElement(BranchSwitcher, {
        branches: [baseMessages[1], baseMessages[2]],
        activeMessageId: 'a2',
        onSelectBranch,
      }),
    );
    const label = tree.root.findByProps({ testID: 'branch-switcher-label' });
    expect(label.props.children.join('')).toBe('2 / 2');
    expect(
      tree.root.findByProps({ testID: 'branch-switcher-next' }).props.accessibilityState.disabled,
    ).toBe(true);

    await act(async () => {
      tree.root.findByProps({ testID: 'branch-switcher-prev' }).props.onPress();
    });
    expect(onSelectBranch).toHaveBeenCalledWith(baseMessages[1], 0);
  });
});

describe('ByomService & ByomImportScreen (#18)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    DocumentPicker.getDocumentAsync.mockReset();
  });

  it('validates .gguf extension and rejects non-gguf files', () => {
    expect(validateGgufSelection({ uri: 'file:///a.bin', name: 'a.bin', size: 2048 }).ok).toBe(
      false,
    );
    expect(validateGgufSelection({ uri: 'file:///m.gguf', name: 'm.gguf', size: 0 }).ok).toBe(
      false,
    );
    expect(validateGgufSelection({ uri: 'file:///m.gguf', name: 'm.gguf', size: 2048 }).ok).toBe(
      true,
    );
  });

  it('enforces unverified warning gate, SHA-256 format, and RAM guard', () => {
    const unconfirmed = evaluateByomImport({
      sizeBytes: 600 * MIB,
      freeDiskBytes: 8 * GIB,
      deviceRamMb: 4096,
      unverifiedAccepted: false,
    });
    expect(unconfirmed.ok).toBe(false);
    expect(unconfirmed.errorCode).toBe('UNVERIFIED_GATE_REQUIRED');

    const badHash = evaluateByomImport({
      sizeBytes: 600 * MIB,
      freeDiskBytes: 8 * GIB,
      deviceRamMb: 4096,
      unverifiedAccepted: true,
      expectedSha256: 'not-a-hex-digest',
    });
    expect(badHash.ok).toBe(false);
    expect(badHash.errorCode).toBe('INVALID_SHA256_FORMAT');

    const ramBlocked = evaluateByomImport({
      sizeBytes: 2500 * MIB,
      freeDiskBytes: 12 * GIB,
      deviceRamMb: 4096,
      unverifiedAccepted: true,
    });
    expect(ramBlocked.ok).toBe(false);
    expect(ramBlocked.errorCode).toBe('RAM_BLOCKED');

    expect(estimateByomRamMb({ sizeBytes: 1000 * MIB, contextLength: 4096 })).toBeGreaterThan(1200);
  });

  it('importLocalGguf enforces RAM warn confirm, deletes on SHA mismatch, and saves on valid import', async () => {
    const deleteIfExists = jest.fn(async () => {});
    const saveModel = jest.fn(async () => {});
    const excludeFromBackup = jest.fn(async () => true);
    const baseDeps = {
      getFreeDiskBytes: async () => 10 * GIB,
      getDeviceRamMb: () => 4096,
      ensureDir: async () => {},
      copyFile: async () => {},
      deleteIfExists,
      excludeFromBackup,
      saveModel,
      nowFn: () => 123456,
    };

    await expect(
      importLocalGguf({
        asset: { uri: 'file:///big.gguf', name: 'big.gguf', size: 1500 * MIB },
        unverifiedAccepted: true,
        estimatedRamMb: 2200,
        deps: { ...baseDeps, sha256: async () => VALID_SHA },
      }),
    ).rejects.toMatchObject({ code: 'RAM_WARN_CONFIRM_REQUIRED' });

    await expect(
      importLocalGguf({
        asset: { uri: 'file:///ok.gguf', name: 'ok.gguf', size: 500 * MIB },
        unverifiedAccepted: true,
        expectedSha256: WRONG_SHA,
        deps: { ...baseDeps, sha256: async () => VALID_SHA },
      }),
    ).rejects.toMatchObject({ code: 'SHA256_MISMATCH' });
    expect(deleteIfExists).toHaveBeenCalledTimes(1);
    expect(saveModel).not.toHaveBeenCalled();

    const res = await importLocalGguf({
      asset: { uri: 'file:///ok.gguf', name: 'ok.gguf', size: 500 * MIB },
      displayName: 'Local Test',
      unverifiedAccepted: true,
      expectedSha256: VALID_SHA,
      deps: { ...baseDeps, sha256: async () => VALID_SHA },
    });
    expect(res.verifiedAgainstExpected).toBe(true);
    expect(res.model.license).toBe('unverified-third-party');
    expect(saveModel).toHaveBeenCalledTimes(1);
    expect(excludeFromBackup).toHaveBeenCalledTimes(2);
  });

  it('ByomImportScreen blocks import until unverified checkbox is accepted and rejects non-.gguf', async () => {
    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///bad.safetensors', name: 'bad.safetensors', size: 1000 }],
    });
    const tree = await renderWrapped(React.createElement(ByomImportScreen));
    expect(tree.root.findByProps({ testID: 'byom-unverified-banner' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'byom-import-btn' }).props.disabled).toBe(true);

    await act(async () => {
      await tree.root.findByProps({ testID: 'byom-pick-file-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'byom-error' }).props.children).toContain('.gguf');

    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///tiny.gguf', name: 'tiny.gguf', size: 400 * MIB }],
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'byom-pick-file-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'byom-selected-file' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'byom-import-btn' }).props.disabled).toBe(true);

    await act(async () => {
      tree.root.findByProps({ testID: 'byom-unverified-checkbox' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'byom-import-btn' }).props.disabled).toBe(false);
  });
});

describe('AttachmentService & AttachmentSheet (#8)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    DocumentPicker.getDocumentAsync.mockReset();
  });

  it('processes .txt/.md with truncation, .pdf notice, and image mmproj check', async () => {
    const longText = 'x'.repeat(MAX_ATTACHMENT_CHARS + 50);
    const txt = await processDocumentAttachment(
      { uri: 'file:///note.txt', name: 'note.txt', size: longText.length },
      { readText: async () => longText },
    );
    expect(txt.truncated).toBe(true);
    expect(txt.extractedText).toHaveLength(MAX_ATTACHMENT_CHARS);
    expect(formatAttachmentContext(txt)).toContain('[Attached local file: note.txt]');

    const pdf = await processDocumentAttachment({
      uri: 'file:///doc.pdf',
      name: 'doc.pdf',
      mimeType: 'application/pdf',
      size: 1024,
    });
    expect(pdf.kind).toBe('pdf');
    expect(pdf.notice).toContain('native parser');

    expect(hasVisionMmproj(null)).toBe(false);
    expect(hasVisionMmproj({ id: 'vlm', supports_vision: true })).toBe(true);

    const imgNoVision = processImageAttachment(
      { uri: 'file:///scam.png', name: 'scam.png', size: 2048 },
      { id: 'text-only' },
    );
    expect(imgNoVision.visionSupported).toBe(false);
    expect(imgNoVision.notice).toContain('mmproj');

    const imgWithVision = processImageAttachment(
      { uri: 'file:///scam.png', name: 'scam.png', size: 2048 },
      { id: 'vlm', mmproj_uri: 'file:///mmproj.gguf' },
    );
    expect(imgWithVision.visionSupported).toBe(true);
  });

  it('AttachmentSheet shows mmproj notice and attaches selected image reference', async () => {
    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///sms.png', name: 'sms.png', size: 4096 }],
    });
    const onAttach = jest.fn();
    const onClose = jest.fn();
    const tree = await renderWrapped(
      React.createElement(AttachmentSheet, {
        visible: true,
        activeModel: { id: 'qwen-1.5b' },
        onAttach,
        onClose,
      }),
    );
    expect(tree.root.findByProps({ testID: 'attachment-sheet-mmproj-notice' })).toBeTruthy();

    await act(async () => {
      await tree.root.findByProps({ testID: 'attachment-sheet-pick-image' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'attachment-sheet-preview' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-confirm' }).props.onPress();
    });
    expect(onAttach).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'image', name: 'sms.png', visionSupported: false }),
    );
    expect(onClose).toHaveBeenCalled();
  });
});

describe('VoiceModal (#9)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    DocumentPicker.getDocumentAsync.mockReset();
  });

  it('speaks text via expo-speech and shows graceful fallback when offline STT unavailable', async () => {
    const onInsertText = jest.fn();
    const onClose = jest.fn();
    const tree = await renderWrapped(
      React.createElement(VoiceModal, {
        visible: true,
        initialText: 'Stay calm and verify the caller.',
        sttAvailable: false,
        onInsertText,
        onClose,
      }),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-modal-rate-fast' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'voice-modal-play-tts' }).props.onPress();
    });
    expect(Speech.speak).toHaveBeenCalledWith(
      'Stay calm and verify the caller.',
      expect.objectContaining({ rate: 1.2 }),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-modal-tab-stt' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'voice-modal-stt-fallback' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'voice-modal-stt-toggle' }).props.disabled).toBe(true);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'voice-modal-text-input' })
        .props.onChangeText('Is this bank text real?');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'voice-modal-insert' }).props.onPress();
    });
    expect(onInsertText).toHaveBeenCalledWith('Is this bank text real?');
    expect(onClose).toHaveBeenCalled();
  });
});
