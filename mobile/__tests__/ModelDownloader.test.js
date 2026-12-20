import {
  getModelSourceLabel,
  getPersistedModelSourceLabel,
  MODEL_SOURCE_LABELS,
  ModelDownloader,
} from '../src/services/ModelDownloader';
import { sha256File } from '../modules/vedok-file-utils';

const VALID_HASH = 'a'.repeat(64);
const BASE_MODEL = {
  id: 'demo-1b-q4',
  name: 'Demo 1B',
  family: 'demo',
  quant: 'Q4_K_M',
  size_bytes: 1024,
  estimated_ram_mb: 1000,
  sha256: VALID_HASH,
  download_url: 'https://models.vedok.app/demo-1b-q4.gguf',
};

function makeQueue() {
  const store = new Map();
  return {
    store,
    getQueueTask: jest.fn(async (id) => (store.has(id) ? { ...store.get(id) } : null)),
    saveQueueTask: jest.fn(async (task) => {
      store.set(task.id, {
        ...task,
        entry_json:
          typeof task.entry_json === 'string' ? task.entry_json : JSON.stringify(task.entry),
      });
    }),
    updateQueueTask: jest.fn(async (id, patch) => {
      if (!store.has(id)) return;
      store.set(id, { ...store.get(id), ...patch });
    }),
    listQueueTasks: jest.fn(async () => Array.from(store.values())),
    removeQueueTask: jest.fn(async (id) => {
      store.delete(id);
    }),
  };
}

function makeDeps(overrides = {}) {
  const queue = makeQueue();
  return {
    queue,
    verifyEnvelope: jest.fn(() => ({ valid: true })),
    sha256: jest.fn(async () => VALID_HASH),
    excludeFromBackup: jest.fn(async () => true),
    getFreeDiskBytes: jest.fn(async () => 2 * 1024 * 1024 * 1024),
    getDeviceRamMb: jest.fn(() => 4096),
    getNetworkState: jest.fn(async () => ({ isConnected: true, type: 'WIFI' })),
    ensureDir: jest.fn(async () => {}),
    downloadToFile: jest.fn(async (_url, tmpUri) => ({ uri: tmpUri })),
    moveFileAtomic: jest.fn(async () => {}),
    deleteIfExists: jest.fn(async () => {}),
    saveModel: jest.fn(async () => {}),
    savePack: jest.fn(async () => {}),
    getQueueTask: queue.getQueueTask,
    saveQueueTask: queue.saveQueueTask,
    updateQueueTask: queue.updateQueueTask,
    listQueueTasks: queue.listQueueTasks,
    removeQueueTask: queue.removeQueueTask,
    ...overrides,
  };
}

describe('ModelDownloader', () => {
  it('rejects non-https download URLs before downloading', async () => {
    const deps = makeDeps();
    const dl = new ModelDownloader(deps);
    await expect(
      dl.downloadModel({ ...BASE_MODEL, download_url: 'http://models.vedok.app/x.gguf' }),
    ).rejects.toThrow(/https/i);
    expect(deps.downloadToFile).not.toHaveBeenCalled();
  });

  it('rejects invalid envelope signature and revoked catalog items', async () => {
    const deps = makeDeps({
      verifyEnvelope: jest.fn(() => ({ valid: false, reason: 'bad sig' })),
    });
    const dl = new ModelDownloader(deps);
    await expect(dl.downloadModel(BASE_MODEL, { envelope: { fake: true } })).rejects.toThrow(
      /signature/i,
    );
    await expect(dl.downloadModel({ ...BASE_MODEL, status: 'revoked' })).rejects.toMatchObject({
      code: 'ARTIFACT_REVOKED',
    });
    expect(deps.downloadToFile).not.toHaveBeenCalled();
  });

  it('requires confirmation on RAM warn tier and blocks on >=60%', async () => {
    const warnDeps = makeDeps({ getDeviceRamMb: () => 1900 });
    const warnDl = new ModelDownloader(warnDeps);
    await expect(warnDl.downloadModel(BASE_MODEL)).rejects.toMatchObject({
      code: 'RAM_WARN_CONFIRM_REQUIRED',
    });
    await expect(warnDl.downloadModel(BASE_MODEL, { allowWarned: true })).resolves.toMatchObject({
      sha256: VALID_HASH,
    });

    const blockDeps = makeDeps({ getDeviceRamMb: () => 1500 });
    const blockDl = new ModelDownloader(blockDeps);
    await expect(blockDl.downloadModel(BASE_MODEL, { allowWarned: true })).rejects.toThrow(
      /memory/i,
    );
  });

  it('gates cellular and offline downloads via expo-network', async () => {
    const cellDeps = makeDeps({
      getNetworkState: jest.fn(async () => ({ isConnected: true, type: 'CELLULAR' })),
    });
    const cellDl = new ModelDownloader(cellDeps);
    await expect(cellDl.downloadModel(BASE_MODEL)).rejects.toMatchObject({
      code: 'CELLULAR_CONFIRM_REQUIRED',
    });
    await expect(cellDl.downloadModel(BASE_MODEL, { allowCellular: true })).resolves.toMatchObject({
      sha256: VALID_HASH,
    });

    const offlineDeps = makeDeps({
      getNetworkState: jest.fn(async () => ({ isConnected: false, type: 'NONE' })),
    });
    const offlineDl = new ModelDownloader(offlineDeps);
    await expect(offlineDl.downloadModel(BASE_MODEL)).rejects.toMatchObject({
      code: 'OFFLINE_NETWORK',
    });
  });

  it('deletes .tmp on SHA-256 mismatch and never moves file', async () => {
    const deps = makeDeps({ sha256: jest.fn(async () => 'b'.repeat(64)) });
    const dl = new ModelDownloader(deps);
    await expect(dl.downloadModel(BASE_MODEL)).rejects.toMatchObject({ code: 'SHA256_MISMATCH' });
    expect(deps.moveFileAtomic).not.toHaveBeenCalled();
    expect(deps.deleteIfExists).toHaveBeenCalledWith(expect.stringMatching(/demo-1b-q4\.tmp$/));
    expect(deps.saveModel).not.toHaveBeenCalled();
    expect(deps.queue.store.get(BASE_MODEL.id).resume_data).toBeNull();
  });

  it('preserves .tmp and saves resumeData on transient drop, then resumes without deleting .tmp', async () => {
    let capturedResumeData = null;
    const mockResumable = {
      saveDataAsync: jest.fn(async () => 'resume-token-abc'),
      downloadAsync: jest.fn(async () => {
        throw new Error('Network connection lost');
      }),
      resumeAsync: jest.fn(async () => ({
        uri: 'file:///mock-documents/models/demo-1b-q4.tmp',
        status: 200,
      })),
    };

    const deps = makeDeps({
      downloadToFile: undefined,
      createResumable: jest.fn((_url, _tmp, _opts, _cb, resumeData) => {
        capturedResumeData = resumeData;
        return mockResumable;
      }),
    });
    const dl = new ModelDownloader(deps);

    await expect(dl.downloadModel(BASE_MODEL)).rejects.toThrow(/Network connection lost/);
    // Only the initial fresh-start delete runs; transient catch must NOT delete .tmp.
    expect(deps.deleteIfExists).toHaveBeenCalledTimes(1);
    expect(deps.queue.store.get(BASE_MODEL.id)).toMatchObject({
      status: 'failed',
      resume_data: 'resume-token-abc',
    });

    deps.deleteIfExists.mockClear();
    const res = await dl.resumeDownload(BASE_MODEL.id);
    expect(capturedResumeData).toBe('resume-token-abc');
    expect(deps.deleteIfExists).not.toHaveBeenCalled();
    expect(res.localUri).toMatch(/models\/demo-1b-q4\.gguf$/);
    expect(deps.queue.store.get(BASE_MODEL.id).status).toBe('completed');
  });

  it('enforces per-ID concurrency mutex and supports pause and cancel', async () => {
    let resolveDownload;
    const mockResumable = {
      downloadAsync: jest.fn(
        () =>
          new Promise((resolve) => {
            resolveDownload = resolve;
          }),
      ),
      pauseAsync: jest.fn(async () => ({ resumeData: 'paused-token' })),
      cancelAsync: jest.fn(async () => {}),
    };

    const deps = makeDeps({
      downloadToFile: undefined,
      createResumable: jest.fn(() => mockResumable),
    });
    const dl = new ModelDownloader(deps);

    const first = dl.downloadModel(BASE_MODEL);
    await new Promise((r) => setTimeout(r, 0));

    await expect(dl.downloadModel(BASE_MODEL)).rejects.toMatchObject({
      code: 'DOWNLOAD_IN_PROGRESS',
    });

    await dl.pauseDownload(BASE_MODEL.id);
    resolveDownload({ uri: 'file:///mock-documents/models/demo-1b-q4.tmp', status: 200 });
    const pausedResult = await first;
    expect(pausedResult.paused).toBe(true);
    expect(deps.queue.store.get(BASE_MODEL.id)).toMatchObject({
      status: 'paused',
      resume_data: 'paused-token',
    });

    deps.deleteIfExists.mockClear();
    await dl.cancelDownload(BASE_MODEL.id);
    expect(deps.deleteIfExists).toHaveBeenCalledWith(expect.stringMatching(/demo-1b-q4\.tmp$/));
    expect(deps.queue.store.get(BASE_MODEL.id).status).toBe('canceled');
  });

  it('downloads to .tmp, verifies SHA-256, moves atomically, excludes backup, and saves DB', async () => {
    const deps = makeDeps();
    const dl = new ModelDownloader(deps);
    const res = await dl.downloadModel(BASE_MODEL);
    expect(res.localUri).toMatch(/models\/demo-1b-q4\.gguf$/);
    expect(deps.downloadToFile).toHaveBeenCalled();
    expect(deps.sha256).toHaveBeenCalled();
    expect(deps.moveFileAtomic).toHaveBeenCalled();
    expect(deps.excludeFromBackup).toHaveBeenCalledWith(res.localUri);
    expect(deps.saveModel).toHaveBeenCalledWith(
      {
        ...BASE_MODEL,
        status: 'active',
        min_app_version: '1.0.0',
        source_label: MODEL_SOURCE_LABELS.VERIFIED_CATALOG,
      },
      res.localUri,
      { setActive: true },
    );
    expect(getPersistedModelSourceLabel(BASE_MODEL.id)).toBe('Verified catalog');
    expect(getModelSourceLabel({ id: BASE_MODEL.id })).toBe('Verified catalog');
  });

  it('supports HF 302 redirect URLs and HTTP 206 Range resume without wiping .tmp', async () => {
    const hfModel = {
      ...BASE_MODEL,
      id: 'gemma-3-1b-it-q4_k_m',
      download_url:
        'https://huggingface.co/ggml-org/gemma-3-1b-it-GGUF/resolve/f9c28bcd85737ffc5aef028638d3341d49869c27/gemma-3-1b-it-Q4_K_M.gguf',
    };
    const seenResumeArgs = [];
    let resolveFirstAttempt;
    const mockResumable = {
      downloadAsync: jest.fn(
        () =>
          new Promise((resolve) => {
            resolveFirstAttempt = resolve;
          }),
      ),
      pauseAsync: jest.fn(async () => ({ resumeData: '524288' })),
      resumeAsync: jest.fn(async () => ({
        uri: 'file:///mock-documents/models/gemma-3-1b-it-q4_k_m.tmp',
        status: 206,
        headers: { 'content-range': 'bytes 524288-1023/1024' },
      })),
    };

    const deps = makeDeps({
      downloadToFile: undefined,
      sha256: jest.fn(async () => `  ${VALID_HASH.toUpperCase()}  `),
      createResumable: jest.fn((url, _tmp, _opts, _cb, resumeData) => {
        seenResumeArgs.push({ url, resumeData });
        return mockResumable;
      }),
    });
    const dl = new ModelDownloader(deps);

    const firstPromise = dl.downloadModel(hfModel);
    await new Promise((r) => setTimeout(r, 0));
    await dl.pauseDownload(hfModel.id);
    resolveFirstAttempt({
      uri: 'file:///mock-documents/models/gemma-3-1b-it-q4_k_m.tmp',
      status: 200,
    });
    const paused = await firstPromise;
    expect(paused.paused).toBe(true);

    deps.deleteIfExists.mockClear();
    const resumed = await dl.resumeDownload(hfModel.id);
    expect(seenResumeArgs).toEqual([
      { url: hfModel.download_url, resumeData: null },
      { url: hfModel.download_url, resumeData: '524288' },
    ]);
    expect(deps.deleteIfExists).not.toHaveBeenCalled();
    expect(resumed.sha256).toBe(VALID_HASH);
    expect(deps.saveModel).toHaveBeenCalledWith(
      expect.objectContaining({
        id: hfModel.id,
        source_label: 'Verified catalog',
      }),
      resumed.localUri,
      { setActive: true },
    );
  });

  it('cleans up .tmp on HTTP >= 400 failure and on verify/cancel', async () => {
    const httpErrResumable = {
      downloadAsync: jest.fn(async () => ({
        uri: 'file:///mock-documents/models/demo-1b-q4.tmp',
        status: 404,
      })),
    };
    const deps = makeDeps({
      downloadToFile: undefined,
      createResumable: jest.fn(() => httpErrResumable),
    });
    const dl = new ModelDownloader(deps);

    await expect(dl.downloadModel(BASE_MODEL)).rejects.toThrow(/404/);
    expect(deps.deleteIfExists).toHaveBeenCalledTimes(2);
    expect(deps.queue.store.get(BASE_MODEL.id)).toMatchObject({
      status: 'failed',
      resume_data: null,
      bytes_written: 0,
    });
    expect(deps.moveFileAtomic).not.toHaveBeenCalled();

    // Cancel active download also cleans .tmp
    let resolveActive;
    const activeResumable = {
      downloadAsync: jest.fn(
        () =>
          new Promise((resolve) => {
            resolveActive = resolve;
          }),
      ),
      cancelAsync: jest.fn(async () => {}),
    };
    const cancelDeps = makeDeps({
      downloadToFile: undefined,
      createResumable: jest.fn(() => activeResumable),
    });
    const cancelDl = new ModelDownloader(cancelDeps);
    const pending = cancelDl.downloadModel(BASE_MODEL);
    await new Promise((r) => setTimeout(r, 0));
    cancelDeps.deleteIfExists.mockClear();

    await cancelDl.cancelDownload(BASE_MODEL.id);
    resolveActive(undefined);
    const cancelRes = await pending;
    expect(cancelRes.canceled).toBe(true);
    expect(cancelDeps.deleteIfExists).toHaveBeenCalledWith(
      expect.stringMatching(/demo-1b-q4\.tmp$/),
    );
    expect(cancelDeps.queue.store.get(BASE_MODEL.id).status).toBe('canceled');
  });

  it('awaits async File.move before returning from default moveFileAtomic', async () => {
    const { File } = require('expo-file-system');
    let settled = false;
    let resolveMove;
    const moveMock = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveMove = () => {
            settled = true;
            resolve();
          };
        }),
    );
    File.mockImplementationOnce((uri) => ({ uri, exists: true, delete: jest.fn() }));
    File.mockImplementationOnce((uri) => ({ uri, exists: true, move: moveMock }));

    const dl = new ModelDownloader();
    const pending = dl.deps.moveFileAtomic(
      'file:///mock-documents/models/demo.tmp',
      'file:///mock-documents/models/demo.gguf',
    );
    await Promise.resolve();
    expect(settled).toBe(false);
    expect(moveMock).toHaveBeenCalledWith(
      expect.objectContaining({ uri: 'file:///mock-documents/models/demo.gguf' }),
      { overwrite: true },
    );

    resolveMove();
    await pending;
    expect(settled).toBe(true);
  });

  it('invokes streamed native sha256File wrapper contract cleanly', async () => {
    await expect(sha256File('')).rejects.toThrow(/non-empty/i);
    await expect(sha256File('file:///mock-documents/models/demo.tmp')).rejects.toThrow(
      /VedokFileUtils/,
    );
    let isolatedResult = null;
    const mockNativeHash = jest.fn(async () => VALID_HASH);
    await jest.isolateModulesAsync(async () => {
      const core = require('expo-modules-core');
      core.requireOptionalNativeModule.mockReturnValueOnce({
        sha256File: mockNativeHash,
      });
      const freshUtils = require('../modules/vedok-file-utils');
      isolatedResult = await freshUtils.sha256File('file:///mock-documents/models/demo.tmp');
    });
    expect(isolatedResult).toBe(VALID_HASH);
    expect(mockNativeHash).toHaveBeenCalledWith('file:///mock-documents/models/demo.tmp');
  });
});
