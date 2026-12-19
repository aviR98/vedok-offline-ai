import { File } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';

export const MAX_TEXT_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENT_CHARS = 8000;

export const TEXT_DOC_TYPES = Object.freeze(['text/plain', 'text/markdown', 'application/pdf']);
export const IMAGE_DOC_TYPES = Object.freeze(['image/*']);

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

export async function processDocumentAttachment(asset, { readText = defaultReadText } = {}) {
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
    return {
      kind: 'pdf',
      name,
      uri: asset.uri,
      sizeBytes,
      extractedText: '',
      truncated: false,
      notice:
        'PDF saved locally for reference. On-device PDF text extraction requires a native parser not bundled in this build; paste key paragraphs below if you want the model to analyze them.',
    };
  }

  const isText =
    ext === '.txt' || ext === '.md' || mime === 'text/plain' || mime === 'text/markdown';
  if (!isText) {
    throw new Error('Supported documents: .txt, .md, and .pdf files.');
  }
  if (sizeBytes > MAX_TEXT_ATTACHMENT_BYTES) {
    throw new Error('Text or Markdown file exceeds 2 MB offline limit.');
  }

  const raw = await readText(asset.uri);
  const text = String(raw || '');
  const truncated = text.length > MAX_ATTACHMENT_CHARS;
  return {
    kind: ext === '.md' ? 'markdown' : 'text',
    name,
    uri: asset.uri,
    sizeBytes: sizeBytes || text.length,
    extractedText: truncated ? text.slice(0, MAX_ATTACHMENT_CHARS) : text,
    truncated,
    notice: truncated
      ? `Trimmed to first ${MAX_ATTACHMENT_CHARS} characters to fit offline context.`
      : 'Loaded locally. Zero data leaves this device.',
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

export function formatAttachmentContext(attachment) {
  if (!attachment) return '';
  if (attachment.extractedText) {
    return `[Attached local file: ${attachment.name}]\n${attachment.extractedText}\n[End attachment]\n\n`;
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
