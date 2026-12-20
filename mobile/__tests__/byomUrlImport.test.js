import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { ByomImportScreen } from '../src/screens/ByomImportScreen';
import {
  MODEL_SOURCE_LABELS,
  downloadByomFromUrl,
  getModelSourceLabel,
  getPersistedModelSourceLabel,
  hasGgufMagicBytes,
  probeByomUrl,
  validateByomUrl,
} from '../src/services/ByomService';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn() }),
}));

const mockRefreshLocalState = jest.fn(async () => {});
const mockSelectModel = jest.fn(async () => {});

jest.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    deviceRamMb: 6144,
    refreshLocalState: mockRefreshLocalState,
    selectModel: mockSelectModel,
  }),
}));

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;
const VALID_SHA = 'e'.repeat(64);
const GGUF_BYTES = new Uint8Array([0x47, 0x47, 0x55, 0x46]);
const BAD_MAGIC_BYTES = new Uint8Array([0x3c, 0x68, 0x74, 0x6d]); // "<htm"

async function renderWrapped(element) {
  let tree;
  await act(async () => {
    tree = renderer.create(React.createElement(ThemeProvider, null, element));
  });
  return tree;
}

describe('BYOM Download from URL (ByomService & ByomImportScreen)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = originalFetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('rejects bad schemes, embedded credentials, query strings, and non-.gguf paths', () => {
    expect(validateByomUrl('').ok).toBe(false);
    expect(validateByomUrl('http://example.com/model.gguf')).toMatchObject({
      ok: false,
      code: 'INSECURE_SCHEME',
    });
    expect(validateByomUrl('file:///tmp/model.gguf')).toMatchObject({
      ok: false,
      code: 'INSECURE_SCHEME',
    });
    expect(validateByomUrl('ftp://example.com/model.gguf')).toMatchObject({
      ok: false,
      code: 'INSECURE_SCHEME',
    });
    expect(validateByomUrl('https://user:pass@example.com/model.gguf')).toMatchObject({
      ok: false,
      code: 'INVALID_URL',
    });
    expect(validateByomUrl('https://example.com/model.gguf?download=true')).toMatchObject({
      ok: false,
      code: 'QUERY_NOT_ALLOWED',
    });
    expect(validateByomUrl('https://example.com/download?file=model.gguf')).toMatchObject({
      ok: false,
      code: 'QUERY_NOT_ALLOWED',
    });
    expect(validateByomUrl('https://example.com/model.gguf#top')).toMatchObject({
      ok: false,
      code: 'INVALID_EXTENSION',
    });
    expect(validateByomUrl('https://example.com/model.safetensors')).toMatchObject({
      ok: false,
      code: 'INVALID_EXTENSION',
    });

    const okUpper = validateByomUrl('https://huggingface.co/org/repo/resolve/main/Model.GGUF');
    expect(okUpper).toMatchObject({
      ok: true,
      fileName: 'Model.GGUF',
      hostname: 'huggingface.co',
    });
  });

  it('probes HEAD Content-Length and rejects disk-insufficient or insecure redirects', async () => {
    const insecureRedirectFetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      url: 'http://cdn.insecure.example/model.gguf',
      headers: { get: () => String(500 * MIB) },
    }));
    await expect(
      probeByomUrl({
        url: 'https://huggingface.co/org/repo/resolve/main/model.gguf',
        deps: { fetchFn: insecureRedirectFetch },
      }),
    ).rejects.toMatchObject({ code: 'INSECURE_REDIRECT' });

    const missingLenFetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
    }));
    await expect(
      probeByomUrl({
        url: 'https://huggingface.co/org/repo/resolve/main/model.gguf',
        deps: { fetchFn: missingLenFetch },
      }),
    ).rejects.toMatchObject({ code: 'MISSING_CONTENT_LENGTH' });

    const headFetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: (k) => (k.toLowerCase() === 'content-length' ? String(1024 * MIB) : null) },
    }));
    const downloadToFile = jest.fn();

    await expect(
      downloadByomFromUrl({
        url: 'https://huggingface.co/org/repo/resolve/main/model.gguf',
        unverifiedAccepted: true,
        deps: {
          fetchFn: headFetch,
          getFreeDiskBytes: async () => 900 * MIB, // Less than 1.25 * 1024 MiB + 256 MiB
          getDeviceRamMb: () => 6144,
          downloadToFile,
        },
      }),
    ).rejects.toMatchObject({ code: 'DISK_INSUFFICIENT' });
    expect(downloadToFile).not.toHaveBeenCalled();
  });

  it('rejects bad GGUF magic bytes, deletes .tmp, and never saves model', async () => {
    expect(hasGgufMagicBytes(GGUF_BYTES)).toBe(true);
    expect(hasGgufMagicBytes(BAD_MAGIC_BYTES)).toBe(false);
    expect(hasGgufMagicBytes(new Uint8Array([0x47, 0x47]))).toBe(false);

    const deleteIfExists = jest.fn(async () => {});
    const moveFileAtomic = jest.fn(async () => {});
    const saveModel = jest.fn(async () => {});
    const sha256 = jest.fn(async () => VALID_SHA);

    await expect(
      downloadByomFromUrl({
        url: 'https://huggingface.co/org/repo/resolve/main/fake.gguf',
        unverifiedAccepted: true,
        deps: {
          fetchFn: jest.fn(async () => ({
            ok: true,
            status: 200,
            headers: { get: () => String(400 * MIB) },
          })),
          getFreeDiskBytes: async () => 8 * GIB,
          getDeviceRamMb: () => 6144,
          ensureDir: async () => {},
          downloadToFile: jest.fn(async (_u, tmpUri) => ({ uri: tmpUri, status: 200 })),
          readMagicBytes: jest.fn(async () => BAD_MAGIC_BYTES),
          deleteIfExists,
          moveFileAtomic,
          sha256,
          saveModel,
          nowFn: () => 4242,
        },
      }),
    ).rejects.toMatchObject({ code: 'INVALID_GGUF_MAGIC' });

    expect(deleteIfExists).toHaveBeenCalledWith(expect.stringMatching(/byom-fake-4242\.tmp$/));
    expect(moveFileAtomic).not.toHaveBeenCalled();
    expect(sha256).not.toHaveBeenCalled();
    expect(saveModel).not.toHaveBeenCalled();
  });

  it('downloads valid GGUF from URL, verifies magic + SHA-256, and persists Community URL label', async () => {
    const deleteIfExists = jest.fn(async () => {});
    const moveFileAtomic = jest.fn(async () => {});
    const excludeFromBackup = jest.fn(async () => true);
    const saveModel = jest.fn(async () => {});
    const progressEvents = [];

    const res = await downloadByomFromUrl({
      url: 'https://huggingface.co/bartowski/Test-GGUF/resolve/main/Test-1B-Q4.gguf',
      displayName: 'Community Test 1B',
      unverifiedAccepted: true,
      onProgress: (p) => progressEvents.push(p),
      deps: {
        fetchFn: jest.fn(async () => ({
          ok: true,
          status: 200,
          headers: { get: () => String(500 * MIB) },
        })),
        getFreeDiskBytes: async () => 8 * GIB,
        getDeviceRamMb: () => 6144,
        ensureDir: async () => {},
        downloadToFile: jest.fn(async (_u, tmpUri, cb) => {
          cb({ bytesWritten: 250 * MIB, totalBytes: 500 * MIB });
          cb({ bytesWritten: 500 * MIB, totalBytes: 500 * MIB });
          return { uri: tmpUri, status: 200 };
        }),
        readMagicBytes: jest.fn(async () => GGUF_BYTES),
        sha256: jest.fn(async () => `  ${VALID_SHA.toUpperCase()}  `),
        deleteIfExists,
        moveFileAtomic,
        excludeFromBackup,
        saveModel,
        nowFn: () => 999001,
      },
    });

    expect(progressEvents).toHaveLength(2);
    expect(progressEvents[1].ratio).toBe(1);
    expect(moveFileAtomic).toHaveBeenCalledWith(
      expect.stringMatching(/byom-community-test-1b-999001\.tmp$/),
      expect.stringMatching(/models\/byom-community-test-1b-999001\.gguf$/),
    );
    expect(res.sha256).toBe(VALID_SHA);
    expect(res.sourceLabel).toBe(MODEL_SOURCE_LABELS.COMMUNITY_URL);
    expect(res.model.source_label).toBe('Community URL');
    expect(saveModel).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'byom-community-test-1b-999001',
        sha256: VALID_SHA,
        source_label: 'Community URL',
        license: 'unverified-third-party',
      }),
      expect.stringMatching(/models\/byom-community-test-1b-999001\.gguf$/),
      { setActive: false },
    );
    expect(getPersistedModelSourceLabel('byom-community-test-1b-999001')).toBe('Community URL');
    expect(getModelSourceLabel({ id: 'byom-community-test-1b-999001' })).toBe('Community URL');
    expect(getModelSourceLabel({ id: 'llama-3.2-1b-instruct-q4_k_m' })).toBe('Verified catalog');
  });

  it('ByomImportScreen renders Download from URL mode, shows errors, and displays Community URL label', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => String(400 * MIB) },
    }));

    const tree = await renderWrapped(React.createElement(ByomImportScreen));

    await act(async () => {
      tree.root.findByProps({ testID: 'byom-mode-url' }).props.onPress();
    });

    const sourceBadge = tree.root.findByProps({ testID: 'byom-source-label' });
    expect(sourceBadge.props.children.props.children).toBe('Community URL');

    // Bad scheme check in UI
    await act(async () => {
      tree.root
        .findByProps({ testID: 'byom-url-input' })
        .props.onChangeText('http://example.com/bad.gguf');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'byom-check-url-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'byom-error' }).props.children).toMatch(/https/i);

    // Valid URL + HEAD probe
    await act(async () => {
      tree.root
        .findByProps({ testID: 'byom-url-input' })
        .props.onChangeText('https://huggingface.co/org/repo/resolve/main/community.gguf');
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'byom-check-url-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'byom-url-meta' }).props.children).toBe(
      'community.gguf',
    );
    expect(tree.root.findByProps({ testID: 'byom-guard-badge' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'byom-import-btn' }).props.disabled).toBe(true);

    await act(async () => {
      tree.root.findByProps({ testID: 'byom-unverified-checkbox' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'byom-import-btn' }).props.disabled).toBe(false);
  });
});
