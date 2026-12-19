import { ModelDownloader } from '../src/services/ModelDownloader';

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

function makeDeps(overrides = {}) {
  return {
    verifyEnvelope: jest.fn(() => ({ valid: true })),
    sha256: jest.fn(async () => VALID_HASH),
    excludeFromBackup: jest.fn(async () => true),
    getFreeDiskBytes: jest.fn(async () => 2 * 1024 * 1024 * 1024),
    getDeviceRamMb: jest.fn(() => 4096),
    ensureDir: jest.fn(async () => {}),
    downloadToFile: jest.fn(async (_url, tmpUri) => ({ uri: tmpUri })),
    moveFileAtomic: jest.fn(async () => {}),
    deleteIfExists: jest.fn(async () => {}),
    saveModel: jest.fn(async () => {}),
    savePack: jest.fn(async () => {}),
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

  it('rejects invalid envelope signature', async () => {
    const deps = makeDeps({
      verifyEnvelope: jest.fn(() => ({ valid: false, reason: 'bad sig' })),
    });
    const dl = new ModelDownloader(deps);
    await expect(dl.downloadModel(BASE_MODEL, { envelope: { fake: true } })).rejects.toThrow(
      /signature/i,
    );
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

  it('deletes .tmp on SHA-256 mismatch and never moves file', async () => {
    const deps = makeDeps({ sha256: jest.fn(async () => 'b'.repeat(64)) });
    const dl = new ModelDownloader(deps);
    await expect(dl.downloadModel(BASE_MODEL)).rejects.toThrow(/SHA-256/i);
    expect(deps.moveFileAtomic).not.toHaveBeenCalled();
    expect(deps.deleteIfExists).toHaveBeenCalledWith(expect.stringMatching(/demo-1b-q4\.tmp$/));
    expect(deps.saveModel).not.toHaveBeenCalled();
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
    expect(deps.saveModel).toHaveBeenCalledWith(BASE_MODEL, res.localUri, { setActive: true });
  });
});
