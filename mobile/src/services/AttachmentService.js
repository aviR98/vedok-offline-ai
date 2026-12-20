import { File } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import * as PdfTextExtract from 'expo-pdf-text-extract';

import { getPrefsStorage } from '../storage/mmkv';

export const MAX_TEXT_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENT_CHARS = 8000;
export const MAX_PDF_EXTRACT_PAGES = 30;
export const MAX_RECENT_DOCUMENTS = 5;

const RECENT_DOCS_KEY = 'recent_documents_json';
const fallbackStorageMap = new Map();
let pendingDocumentHandoff = null;

export const TEXT_DOC_TYPES = Object.freeze([
  'text/plain',
  'text/markdown',
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/pdf',
]);
export const IMAGE_DOC_TYPES = Object.freeze(['image/*']);

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'are',
  'but',
  'not',
  'you',
  'all',
  'can',
  'had',
  'her',
  'was',
  'one',
  'our',
  'out',
  'has',
  'his',
  'how',
  'its',
  'may',
  'new',
  'now',
  'old',
  'see',
  'two',
  'way',
  'who',
  'did',
  'get',
  'let',
  'put',
  'say',
  'she',
  'too',
  'use',
  'what',
  'when',
  'where',
  'which',
  'why',
  'with',
  'from',
  'this',
  'that',
  'they',
  'have',
  'will',
  'your',
  'about',
  'into',
  'than',
  'then',
  'them',
  'these',
  'some',
]);

export function getAttachmentExtension(nameOrUri) {
  const clean = String(nameOrUri || '')
    .split('?')[0]
    .toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot) : '';
}

export function hasVisionMmproj(activeModel) {
  if (!activeModel || typeof activeModel !== 'object') return false;
  if (activeModel.supports_vision === true || activeModel.has_mmproj === true) return true;
  if (typeof activeModel.mmproj_uri === 'string' && activeModel.mmproj_uri.length > 0) return true;
  return false;
}

async function defaultReadText(uri) {
  const file = new File(uri);
  if (typeof file.text === 'function') {
    return file.text();
  }
  if (typeof LegacyFS.readAsStringAsync === 'function') {
    return LegacyFS.readAsStringAsync(uri);
  }
  throw new Error('Unable to read local file text on this device.');
}

function readStorageString(key) {
  try {
    const storage = getPrefsStorage();
    if (storage && typeof storage.getString === 'function') {
      return storage.getString(key);
    }
  } catch {
    // Fall back to in-memory map if MMKV is unavailable.
  }
  return fallbackStorageMap.get(key);
}

function writeStorageString(key, value) {
  fallbackStorageMap.set(key, value);
  try {
    const storage = getPrefsStorage();
    if (storage && typeof storage.set === 'function') {
      storage.set(key, value);
    }
  } catch {
    // Keep in-memory fallback only.
  }
}

function removeStorageKey(key) {
  fallbackStorageMap.delete(key);
  try {
    const storage = getPrefsStorage();
    if (storage && typeof storage.remove === 'function') {
      storage.remove(key);
    }
  } catch {
    // Ignore storage removal errors.
  }
}

function buildConcatenatedPages(pages, maxChars = MAX_ATTACHMENT_CHARS) {
  if (!Array.isArray(pages) || pages.length === 0) {
    return { extractedText: '', truncated: false };
  }
  const chunks = [];
  let totalLen = 0;
  let truncated = false;

  for (const page of pages) {
    const pageText = String(page?.text || '').trim();
    if (!pageText) continue;
    const block = `[Page ${page.pageNumber}]\n${pageText}`;
    const separator = chunks.length > 0 ? '\n\n' : '';
    if (totalLen + separator.length + block.length > maxChars) {
      const remaining = maxChars - totalLen - separator.length;
      if (remaining > 20) {
        chunks.push(`${separator}${block.slice(0, remaining)}`);
      }
      truncated = true;
      break;
    }
    chunks.push(`${separator}${block}`);
    totalLen += separator.length + block.length;
  }

  return {
    extractedText: chunks.join(''),
    truncated,
  };
}

function isPasswordError(err) {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'PASSWORD_REQUIRED' ||
    code === 'INCORRECT_PASSWORD' ||
    msg.includes('password') ||
    msg.includes('encrypted')
  );
}

export async function processDocumentAttachment(
  asset,
  {
    readText = defaultReadText,
    pdfExtractor = PdfTextExtract,
    maxPdfPages = MAX_PDF_EXTRACT_PAGES,
  } = {},
) {
  if (!asset || !asset.uri) {
    throw new Error('No document selected.');
  }
  const name = String(asset.name || asset.uri.split('/').pop() || 'document');
  const ext = getAttachmentExtension(name);
  const mime = String(asset.mimeType || '').toLowerCase();
  const sizeBytes = Number(asset.size || 0);

  if (ext === '.pdf' || mime === 'application/pdf') {
    if (sizeBytes > MAX_PDF_ATTACHMENT_BYTES) {
      throw new Error('PDF exceeds 10 MB offline attachment limit.');
    }

    const available =
      typeof pdfExtractor?.isAvailable === 'function' ? pdfExtractor.isAvailable() : false;
    if (!available) {
      return {
        kind: 'pdf',
        name,
        uri: asset.uri,
        sizeBytes,
        pageCount: 0,
        pages: [],
        extractedText: '',
        truncated: false,
        notice:
          'PDF saved locally for reference. On-device PDF text extraction requires a native parser not bundled in this build; paste key paragraphs below if you want the model to analyze them.',
      };
    }

    try {
      if (typeof pdfExtractor.isPasswordProtected === 'function') {
        const locked = await pdfExtractor.isPasswordProtected(asset.uri);
        if (locked) {
          return {
            kind: 'pdf',
            name,
            uri: asset.uri,
            sizeBytes,
            pageCount: 0,
            pages: [],
            extractedText: '',
            truncated: false,
            passwordProtected: true,
            notice:
              'This PDF is password-protected and cannot be read automatically. Unlock it or scan pages with OCR.',
          };
        }
      }

      const rawPageCount =
        typeof pdfExtractor.getPageCount === 'function'
          ? await pdfExtractor.getPageCount(asset.uri)
          : 0;
      const pageCount = Math.max(0, Number(rawPageCount) || 0);

      if (pageCount <= 0 || typeof pdfExtractor.extractTextFromPage !== 'function') {
        return {
          kind: 'pdf',
          name,
          uri: asset.uri,
          sizeBytes,
          pageCount,
          pages: [],
          extractedText: '',
          truncated: false,
          notice:
            'PDF saved locally for reference. On-device PDF text extraction requires a native parser or readable text layer; scan pages with OCR or paste key paragraphs below.',
        };
      }

      const safeCap = Math.max(1, Math.min(pageCount, maxPdfPages));
      const pages = [];
      for (let pageNumber = 1; pageNumber <= safeCap; pageNumber += 1) {
        const rawPageText = await pdfExtractor.extractTextFromPage(asset.uri, pageNumber);
        const cleaned = String(rawPageText || '').trim();
        if (cleaned.length > 0) {
          pages.push({ pageNumber, text: cleaned });
        }
      }

      if (pages.length === 0) {
        return {
          kind: 'pdf',
          name,
          uri: asset.uri,
          sizeBytes,
          pageCount,
          pages: [],
          extractedText: '',
          truncated: false,
          scannedPdf: true,
          notice:
            'No selectable text found in this PDF (it may be a scanned image PDF). Use Scan Page & OCR to extract text offline.',
        };
      }

      const { extractedText, truncated: textTruncated } = buildConcatenatedPages(
        pages,
        MAX_ATTACHMENT_CHARS,
      );
      const pageCapped = pageCount > safeCap;
      const truncated = textTruncated || pageCapped;

      let notice = `Extracted ${pages.length} ${pages.length === 1 ? 'page' : 'pages'} locally. Zero data leaves this device.`;
      if (pageCapped) {
        notice = `Extracted first ${safeCap} of ${pageCount} pages locally (capped for offline context).`;
      } else if (textTruncated) {
        notice = `Extracted ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}, trimmed to ${MAX_ATTACHMENT_CHARS} characters for offline context.`;
      }

      return {
        kind: 'pdf',
        name,
        uri: asset.uri,
        sizeBytes,
        pageCount,
        pages,
        extractedText,
        truncated,
        notice,
      };
    } catch (err) {
      if (isPasswordError(err)) {
        return {
          kind: 'pdf',
          name,
          uri: asset.uri,
          sizeBytes,
          pageCount: 0,
          pages: [],
          extractedText: '',
          truncated: false,
          passwordProtected: true,
          notice:
            'This PDF is password-protected and cannot be read automatically. Unlock it or scan pages with OCR.',
        };
      }
      return {
        kind: 'pdf',
        name,
        uri: asset.uri,
        sizeBytes,
        pageCount: 0,
        pages: [],
        extractedText: '',
        truncated: false,
        notice:
          'PDF saved locally for reference. Unable to extract text automatically; scan pages with OCR or paste key paragraphs below.',
      };
    }
  }

  const isCsv =
    ext === '.csv' ||
    mime === 'text/csv' ||
    mime === 'text/comma-separated-values' ||
    mime === 'application/csv';
  const isText =
    isCsv || ext === '.txt' || ext === '.md' || mime === 'text/plain' || mime === 'text/markdown';
  if (!isText) {
    throw new Error('Supported documents: .txt, .md, .csv, and .pdf files.');
  }
  if (sizeBytes > MAX_TEXT_ATTACHMENT_BYTES) {
    throw new Error('Text, Markdown, or CSV file exceeds 2 MB offline limit.');
  }

  const raw = await readText(asset.uri);
  const text = String(raw || '');
  const truncated = text.length > MAX_ATTACHMENT_CHARS;
  const extractedText = truncated ? text.slice(0, MAX_ATTACHMENT_CHARS) : text;
  const kind = isCsv ? 'csv' : ext === '.md' ? 'markdown' : 'text';

  return {
    kind,
    name,
    uri: asset.uri,
    sizeBytes: sizeBytes || text.length,
    pageCount: 1,
    pages: extractedText ? [{ pageNumber: 1, text: extractedText }] : [],
    extractedText,
    truncated,
    notice: truncated
      ? `Trimmed to first ${MAX_ATTACHMENT_CHARS} characters to fit offline context.`
      : 'Loaded locally. Zero data leaves this device.',
  };
}

export function processPastedTextAttachment(
  rawText,
  { name = 'Pasted_Note.txt', mode = 'standard' } = {},
) {
  const text = String(rawText || '').trim();
  if (!text) {
    throw new Error('Paste or enter some text first.');
  }
  const truncated = text.length > MAX_ATTACHMENT_CHARS;
  const extractedText = truncated ? text.slice(0, MAX_ATTACHMENT_CHARS) : text;
  return {
    kind: 'note',
    name,
    uri: `note://local/${Date.now()}`,
    sizeBytes: text.length,
    pageCount: 1,
    pages: [{ pageNumber: 1, text: extractedText }],
    extractedText,
    truncated,
    mode,
    notice: truncated
      ? `Trimmed to first ${MAX_ATTACHMENT_CHARS} characters to fit offline context.`
      : 'Loaded locally. Zero data leaves this device.',
  };
}

export function processOcrTextAttachment({
  name = 'Scanned_Pages.txt',
  text = '',
  pages = null,
  pageCount = null,
  mode = 'student',
} = {}) {
  const normalizedPages =
    Array.isArray(pages) && pages.length > 0
      ? pages
          .map((p, index) => ({
            pageNumber: Number(p?.pageNumber) || index + 1,
            text: String(p?.text || '').trim(),
          }))
          .filter((p) => p.text.length > 0)
      : [];

  let extractedText = '';
  let truncated = false;
  let finalPages = normalizedPages;

  if (finalPages.length > 0) {
    const built = buildConcatenatedPages(finalPages, MAX_ATTACHMENT_CHARS);
    extractedText = built.extractedText;
    truncated = built.truncated;
  } else {
    const clean = String(text || '').trim();
    if (!clean) {
      throw new Error('No OCR text to attach.');
    }
    truncated = clean.length > MAX_ATTACHMENT_CHARS;
    extractedText = truncated ? clean.slice(0, MAX_ATTACHMENT_CHARS) : clean;
    finalPages = [{ pageNumber: 1, text: extractedText }];
  }

  const resolvedPageCount = Number(pageCount) || finalPages.length || 1;
  return {
    kind: 'ocr',
    name: String(name || 'Scanned_Pages.txt'),
    uri: `ocr://local/${Date.now()}`,
    sizeBytes: extractedText.length,
    pageCount: resolvedPageCount,
    pages: finalPages,
    extractedText,
    truncated,
    mode: mode || 'student',
    notice: `Recognized ${resolvedPageCount} ${resolvedPageCount === 1 ? 'page' : 'pages'} offline. Zero data leaves this device.`,
  };
}

export function processImageAttachment(asset, activeModel = null) {
  if (!asset || !asset.uri) {
    throw new Error('No image selected.');
  }
  const name = String(asset.name || asset.uri.split('/').pop() || 'image');
  const sizeBytes = Number(asset.size || 0);
  if (sizeBytes > MAX_IMAGE_ATTACHMENT_BYTES) {
    throw new Error('Image exceeds 10 MB offline attachment limit.');
  }
  const visionSupported = hasVisionMmproj(activeModel);
  return {
    kind: 'image',
    name,
    uri: asset.uri,
    sizeBytes,
    extractedText: '',
    truncated: false,
    visionSupported,
    notice: visionSupported
      ? 'Vision projector detected. Image queued for local scam/content analysis.'
      : 'Vision projector (mmproj) is not loaded on the active model. For scam checks, paste any suspicious text from the screenshot below.',
  };
}

function tokenizeQuery(query) {
  const words = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return [...new Set(words)];
}

function buildSnippet(text, terms) {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (!terms.length || clean.length <= 180) {
    return clean.length > 180 ? `${clean.slice(0, 177)}...` : clean;
  }
  const lower = clean.toLowerCase();
  let bestIdx = -1;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx >= 0 && (bestIdx < 0 || idx < bestIdx)) {
      bestIdx = idx;
    }
  }
  if (bestIdx < 0) {
    return `${clean.slice(0, 177)}...`;
  }
  const start = Math.max(0, bestIdx - 48);
  const end = Math.min(clean.length, start + 180);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < clean.length ? '...' : '';
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

export function selectRelevantPages(attachment, query = '', maxPages = 4) {
  if (!attachment) return [];
  const limit = Math.max(1, Number(maxPages) || 4);
  const pages = Array.isArray(attachment.pages) ? attachment.pages : [];

  if (pages.length === 0) {
    if (!attachment.extractedText) return [];
    const text = String(attachment.extractedText);
    return [
      {
        pageNumber: 1,
        text,
        snippet: buildSnippet(text, tokenizeQuery(query)),
      },
    ];
  }

  const terms = tokenizeQuery(query);
  if (terms.length === 0) {
    return pages.slice(0, limit).map((p) => ({
      pageNumber: Number(p.pageNumber) || 1,
      text: String(p.text || ''),
      snippet: buildSnippet(p.text, []),
    }));
  }

  const scored = pages.map((page, idx) => {
    const text = String(page.text || '');
    const lower = text.toLowerCase();
    let score = 0;
    for (const term of terms) {
      let from = 0;
      let hits = 0;
      while (from < lower.length) {
        const pos = lower.indexOf(term, from);
        if (pos < 0) break;
        hits += 1;
        from = pos + term.length;
      }
      if (hits > 0) {
        score += 10 + Math.min(hits, 5);
      }
    }
    return {
      pageNumber: Number(page.pageNumber) || idx + 1,
      text,
      score,
      idx,
    };
  });

  const anyMatched = scored.some((item) => item.score > 0);
  const ordered = anyMatched
    ? [...scored].sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber)
    : scored;

  return ordered.slice(0, limit).map((item) => ({
    pageNumber: item.pageNumber,
    text: item.text,
    snippet: buildSnippet(item.text, terms),
  }));
}

function normalizeMode(mode) {
  const raw = String(mode || 'standard').toLowerCase();
  if (raw === 'student' || raw === 'student_qa' || raw === 'qa') return 'student';
  if (raw === 'pro' || raw === 'professional' || raw === 'overview') return 'pro';
  return 'standard';
}

export function formatAttachmentContext(attachment, { mode, query = '' } = {}) {
  if (!attachment) return '';
  const resolvedMode = normalizeMode(mode ?? attachment.mode ?? 'standard');
  const modeDirective =
    resolvedMode === 'student'
      ? 'Document Mode: Student Q&A — Explain clearly using the source, provide study Q&As when helpful, and cite page numbers as [Page N].\n'
      : resolvedMode === 'pro'
        ? 'Document Mode: Professional Overview — Summarize key points, action items, and risks concisely, citing page numbers as [Page N].\n'
        : '';

  const hasPages = Array.isArray(attachment.pages) && attachment.pages.length > 0;
  if (hasPages) {
    const selected = selectRelevantPages(attachment, query, 4);
    const { extractedText } = buildConcatenatedPages(selected, MAX_ATTACHMENT_CHARS);
    if (extractedText) {
      return `[Attached local file: ${attachment.name}]\n${modeDirective}${extractedText}\n[End attachment]\n\n`;
    }
  }

  if (attachment.extractedText) {
    return `[Attached local file: ${attachment.name}]\n${modeDirective}${attachment.extractedText}\n[End attachment]\n\n`;
  }
  if (attachment.kind === 'image') {
    return `[Attached local image: ${attachment.name} — vision mmproj ${
      attachment.visionSupported ? 'available' : 'not loaded'
    }]\n\n`;
  }
  if (attachment.kind === 'pdf') {
    return `[Attached local PDF: ${attachment.name} — text extraction unavailable offline]\n\n`;
  }
  return '';
}

export function getRecentDocuments() {
  const raw = readStorageString(RECENT_DOCS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentDocument(doc) {
  if (!doc || !doc.name) return getRecentDocuments();
  const entry = {
    id: String(doc.id || doc.uri || doc.name),
    name: String(doc.name),
    kind: String(doc.kind || 'text'),
    uri: String(doc.uri || ''),
    sizeBytes: Number(doc.sizeBytes || 0),
    pageCount: Number.isFinite(Number(doc.pageCount))
      ? Number(doc.pageCount)
      : Array.isArray(doc.pages) && doc.pages.length > 0
        ? doc.pages.length
        : 1,
    mode: normalizeMode(doc.mode),
    extractedText: String(doc.extractedText || '').slice(0, MAX_ATTACHMENT_CHARS),
    pages: Array.isArray(doc.pages) ? doc.pages.slice(0, MAX_PDF_EXTRACT_PAGES) : [],
    notice: doc.notice ? String(doc.notice) : '',
    truncated: Boolean(doc.truncated),
    savedAt: Date.now(),
  };

  const existing = getRecentDocuments().filter(
    (item) => item.id !== entry.id && !(entry.uri && item.uri === entry.uri),
  );
  const next = [entry, ...existing].slice(0, MAX_RECENT_DOCUMENTS);
  writeStorageString(RECENT_DOCS_KEY, JSON.stringify(next));
  return next;
}

export function clearRecentDocuments() {
  removeStorageKey(RECENT_DOCS_KEY);
}

export function setPendingDocumentHandoff(doc) {
  pendingDocumentHandoff = doc || null;
}

export function consumePendingDocumentHandoff() {
  const next = pendingDocumentHandoff;
  pendingDocumentHandoff = null;
  return next;
}

export function peekPendingDocumentHandoff() {
  return pendingDocumentHandoff;
}
