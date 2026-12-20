import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as OcrKit from 'expo-ocr-kit';
import * as PdfTextExtract from 'expo-pdf-text-extract';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { AttachmentSheet } from '../src/components/AttachmentSheet';
import { ScanOcrScreen } from '../src/screens/ScanOcrScreen';
import {
  MAX_ATTACHMENT_CHARS,
  MAX_RECENT_DOCUMENTS,
  clearRecentDocuments,
  consumePendingDocumentHandoff,
  formatAttachmentContext,
  getRecentDocuments,
  processDocumentAttachment,
  processOcrTextAttachment,
  saveRecentDocument,
  selectRelevantPages,
} from '../src/services/AttachmentService';
import { captureAndRecognizePage, pickImageAndRecognizePage } from '../src/services/OcrService';
import { setPrefsStorageForTests } from '../src/storage/mmkv';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
    __map: map,
  };
}

async function renderWrapped(element) {
  let tree;
  await act(async () => {
    tree = renderer.create(
      React.createElement(ThemeProvider, { initialPreference: 'light' }, element),
    );
  });
  return tree;
}

describe('M2 Document/PDF extraction & AttachmentService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPrefsStorageForTests(makeMemoryStorage());
    clearRecentDocuments();
    consumePendingDocumentHandoff();
    PdfTextExtract.isAvailable.mockReturnValue(true);
    PdfTextExtract.isPasswordProtected.mockResolvedValue(false);
    PdfTextExtract.getPageCount.mockResolvedValue(0);
    PdfTextExtract.extractTextFromPage.mockResolvedValue('');
  });

  it('extracts per-page PDF text up to safe cap and marks [Page N]', async () => {
    PdfTextExtract.getPageCount.mockResolvedValueOnce(3);
    PdfTextExtract.extractTextFromPage
      .mockResolvedValueOnce('Chapter 1: Cell membranes control transport.')
      .mockResolvedValueOnce('Chapter 2: Osmosis moves water across membranes.')
      .mockResolvedValueOnce('Chapter 3: Mitochondria generate ATP.');

    const pdf = await processDocumentAttachment({
      uri: 'file:///biology.pdf',
      name: 'Biology_Ch1.pdf',
      mimeType: 'application/pdf',
      size: 24000,
    });

    expect(pdf.kind).toBe('pdf');
    expect(pdf.pageCount).toBe(3);
    expect(pdf.pages).toHaveLength(3);
    expect(pdf.pages[1]).toEqual({
      pageNumber: 2,
      text: 'Chapter 2: Osmosis moves water across membranes.',
    });
    expect(pdf.extractedText).toContain('[Page 1]');
    expect(pdf.extractedText).toContain('[Page 3]');
    expect(pdf.truncated).toBe(false);
  });

  it('handles capped PDF page counts, password-protected PDFs, and scanned PDFs safely', async () => {
    PdfTextExtract.getPageCount.mockResolvedValueOnce(50);
    PdfTextExtract.extractTextFromPage.mockImplementation(
      async (_uri, pageNumber) => `Page ${pageNumber} content`,
    );

    const capped = await processDocumentAttachment(
      { uri: 'file:///big.pdf', name: 'Big.pdf', size: 1024 },
      { maxPdfPages: 5 },
    );
    expect(capped.pageCount).toBe(50);
    expect(capped.pages).toHaveLength(5);
    expect(capped.truncated).toBe(true);

    PdfTextExtract.isPasswordProtected.mockResolvedValueOnce(true);
    const locked = await processDocumentAttachment({
      uri: 'file:///locked.pdf',
      name: 'Locked.pdf',
      size: 1024,
    });
    expect(locked.passwordProtected).toBe(true);
    expect(locked.extractedText).toBe('');
    expect(locked.notice).toContain('password-protected');

    PdfTextExtract.isPasswordProtected.mockResolvedValueOnce(false);
    PdfTextExtract.getPageCount.mockResolvedValueOnce(2);
    PdfTextExtract.extractTextFromPage.mockResolvedValue('');
    const scanned = await processDocumentAttachment({
      uri: 'file:///scanned.pdf',
      name: 'Scanned.pdf',
      size: 1024,
    });
    expect(scanned.scannedPdf).toBe(true);
    expect(scanned.notice).toContain('OCR');
  });

  it('supports .csv attachments and respects MAX_ATTACHMENT_CHARS', async () => {
    const csv = await processDocumentAttachment(
      { uri: 'file:///attendance.csv', name: 'attendance.csv', size: 256 },
      { readText: async () => 'Student,Present\nAsha,Yes\nRavi,No' },
    );
    expect(csv.kind).toBe('csv');
    expect(csv.pages).toHaveLength(1);
    expect(csv.extractedText).toContain('Asha,Yes');

    const huge = await processDocumentAttachment(
      { uri: 'file:///big.csv', name: 'big.csv', size: 50000 },
      { readText: async () => 'a'.repeat(MAX_ATTACHMENT_CHARS + 100) },
    );
    expect(huge.truncated).toBe(true);
    expect(huge.extractedText).toHaveLength(MAX_ATTACHMENT_CHARS);
  });

  it('selectRelevantPages ranks matching pages and formatAttachmentContext handles Student & Pro modes', () => {
    const doc = {
      kind: 'pdf',
      name: 'Water_Filter_Manual.pdf',
      pageCount: 5,
      pages: [
        { pageNumber: 1, text: 'Table of contents and safety warnings.' },
        { pageNumber: 2, text: 'Installation steps for kitchen tap adapter.' },
        { pageNumber: 3, text: 'Filter cartridge replacement every 6 months and flushing steps.' },
        { pageNumber: 4, text: 'Warranty coverage and serial registration.' },
        { pageNumber: 5, text: 'Troubleshooting low water pressure and cartridge clogs.' },
      ],
    };

    const hits = selectRelevantPages(doc, 'cartridge replacement flushing', 2);
    expect(hits).toHaveLength(2);
    expect(hits[0].pageNumber).toBe(3);
    expect(hits[0].snippet.toLowerCase()).toContain('cartridge');

    const studentCtx = formatAttachmentContext(doc, {
      mode: 'student',
      query: 'cartridge replacement',
    });
    expect(studentCtx).toContain('Student Q&A');
    expect(studentCtx).toContain('[Page 3]');

    const proCtx = formatAttachmentContext(doc, {
      mode: 'pro',
      query: 'warranty coverage',
    });
    expect(proCtx).toContain('Professional Overview');
    expect(proCtx).toContain('[Page 4]');
  });

  it('persists recent documents in MMKV with deduplication and cap', () => {
    for (let i = 1; i <= MAX_RECENT_DOCUMENTS + 2; i += 1) {
      saveRecentDocument({
        uri: `file:///doc-${i}.pdf`,
        name: `Doc_${i}.pdf`,
        kind: 'pdf',
        pageCount: i,
        mode: i % 2 === 0 ? 'pro' : 'student',
      });
    }
    const list = getRecentDocuments();
    expect(list).toHaveLength(MAX_RECENT_DOCUMENTS);
    expect(list[0].name).toBe(`Doc_${MAX_RECENT_DOCUMENTS + 2}.pdf`);

    saveRecentDocument({
      uri: 'file:///doc-3.pdf',
      name: 'Doc_3.pdf',
      kind: 'pdf',
      pageCount: 3,
      mode: 'student',
    });
    const deduped = getRecentDocuments();
    expect(deduped).toHaveLength(MAX_RECENT_DOCUMENTS);
    expect(deduped[0].name).toBe('Doc_3.pdf');
  });

  it('formats OCR attachments cleanly with processOcrTextAttachment', () => {
    const ocrDoc = processOcrTextAttachment({
      name: 'Scanned_Bio.txt',
      pages: [
        { pageNumber: 1, text: 'Nucleophilic substitution SN1 vs SN2.' },
        { pageNumber: 2, text: 'Polar protic solvents stabilize carbocations.' },
      ],
      pageCount: 2,
      mode: 'student',
    });
    expect(ocrDoc.kind).toBe('ocr');
    expect(ocrDoc.pageCount).toBe(2);
    expect(ocrDoc.extractedText).toContain('[Page 1]');
    expect(ocrDoc.extractedText).toContain('[Page 2]');
  });
});

describe('M2 OcrService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ImagePicker.requestCameraPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
    });
    ImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
    });
  });

  it('captures page and runs offline OCR returning uri, text, blocks, pageNumber', async () => {
    ImagePicker.launchCameraAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///scan-1.jpg' }],
    });
    OcrKit.recognizeText.mockResolvedValueOnce({
      text: 'Chapter 4: Cellular Respiration',
      blocks: [
        {
          text: 'Chapter 4: Cellular Respiration',
          boundingBox: { x: 0, y: 0, width: 10, height: 10 },
        },
      ],
    });

    const result = await captureAndRecognizePage({ pageNumber: 2 });
    expect(result).toEqual({
      uri: 'file:///scan-1.jpg',
      text: 'Chapter 4: Cellular Respiration',
      blocks: [
        {
          text: 'Chapter 4: Cellular Respiration',
          boundingBox: { x: 0, y: 0, width: 10, height: 10 },
        },
      ],
      pageNumber: 2,
    });
  });

  it('returns null on cancel and clean offline errors for denied permissions or empty text', async () => {
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: true, assets: null });
    expect(await pickImageAndRecognizePage()).toBeNull();

    ImagePicker.requestCameraPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      status: 'denied',
    });
    await expect(captureAndRecognizePage()).rejects.toThrow(/Camera permission/);

    ImagePicker.launchCameraAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///blank.jpg' }],
    });
    OcrKit.recognizeText.mockResolvedValueOnce({ text: '   ', blocks: [] });
    await expect(captureAndRecognizePage()).rejects.toThrow(/No printed text found/);
  });
});

describe('M2 AttachmentSheet & ScanOcrScreen UI', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPrefsStorageForTests(makeMemoryStorage());
    clearRecentDocuments();
    consumePendingDocumentHandoff();
  });

  it('AttachmentSheet supports document mode selection, paste note, recent docs, and scan-ocr trigger', async () => {
    saveRecentDocument({
      uri: 'file:///Cell_Biology_Ch4.pdf',
      name: 'Cell_Biology_Ch4.pdf',
      kind: 'pdf',
      pageCount: 12,
      mode: 'student',
      extractedText: 'Mitosis overview',
      pages: [{ pageNumber: 1, text: 'Mitosis overview' }],
    });

    const onAttach = jest.fn();
    const onSelectMode = jest.fn();
    const onOpenScanOcr = jest.fn();
    const onClose = jest.fn();

    const tree = await renderWrapped(
      React.createElement(AttachmentSheet, {
        visible: true,
        documentMode: 'standard',
        onSelectMode,
        onOpenScanOcr,
        onAttach,
        onClose,
      }),
    );

    expect(tree.root.findByProps({ testID: 'attachment-sheet-recent-0' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'attachment-sheet-privacy-footer' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-mode-pro' }).props.onPress();
    });
    expect(onSelectMode).toHaveBeenCalledWith('pro');

    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-paste-note' }).props.onPress();
    });
    await act(async () => {
      tree.root
        .findByProps({ testID: 'attachment-sheet-paste-input' })
        .props.onChangeText('Quarterly audit summary notes.');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-paste-apply' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-confirm' }).props.onPress();
    });

    expect(onAttach).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'note',
        mode: 'pro',
        extractedText: 'Quarterly audit summary notes.',
      }),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-scan-ocr' }).props.onPress();
    });
    expect(onOpenScanOcr).toHaveBeenCalled();
  });

  it('AttachmentSheet attaches PDF via DocumentPicker and navigates to /scan-ocr when no callback', async () => {
    PdfTextExtract.isAvailable.mockReturnValue(true);
    PdfTextExtract.getPageCount.mockResolvedValueOnce(1);
    PdfTextExtract.extractTextFromPage.mockResolvedValueOnce('Offline PDF paragraph');
    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///guide.pdf', name: 'guide.pdf', size: 2048 }],
    });

    const onAttach = jest.fn();
    const onClose = jest.fn();
    const tree = await renderWrapped(
      React.createElement(AttachmentSheet, {
        visible: true,
        onAttach,
        onClose,
      }),
    );

    await act(async () => {
      await tree.root.findByProps({ testID: 'attachment-sheet-pick-doc' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-confirm' }).props.onPress();
    });
    expect(onAttach).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'pdf', name: 'guide.pdf', pageCount: 1 }),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'attachment-sheet-scan-ocr' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/scan-ocr');
  });

  it('ScanOcrScreen captures multi-page scans, retakes a page, and hands off to Chat', async () => {
    ImagePicker.launchCameraAsync
      .mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///p1.jpg' }] })
      .mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///p2.jpg' }] })
      .mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///p1-retake.jpg' }] });
    OcrKit.recognizeText
      .mockResolvedValueOnce({ text: 'First page raw text', blocks: [{ text: 'First' }] })
      .mockResolvedValueOnce({ text: 'Second page text', blocks: [{ text: 'Second' }] })
      .mockResolvedValueOnce({ text: 'First page clear text', blocks: [{ text: 'First' }] });

    const tree = await renderWrapped(React.createElement(ScanOcrScreen));
    expect(tree.root.findByProps({ testID: 'scan-ocr-empty' })).toBeTruthy();

    await act(async () => {
      await tree.root.findByProps({ testID: 'scan-ocr-capture-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'scan-ocr-page-count' }).props.children).toBe('1 page');

    await act(async () => {
      await tree.root.findByProps({ testID: 'scan-ocr-add-page-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'scan-ocr-page-count' }).props.children).toBe('2 pages');

    await act(async () => {
      await tree.root.findByProps({ testID: 'scan-ocr-retake-1' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'scan-ocr-page-text-1' }).props.children).toBe(
      'First page clear text',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'scan-ocr-mode-exam' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'scan-ocr-index-btn' }).props.onPress();
    });

    const handoff = consumePendingDocumentHandoff();
    expect(handoff).toBeTruthy();
    expect(handoff.kind).toBe('ocr');
    expect(handoff.pageCount).toBe(2);
    expect(handoff.destinationMode).toBe('exam');
    expect(handoff.extractedText).toContain('First page clear text');
    expect(handoff.extractedText).toContain('Second page text');
    expect(mockReplace).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/(tabs)/chat',
        params: expect.objectContaining({ documentMode: 'student' }),
      }),
    );
  });
});
