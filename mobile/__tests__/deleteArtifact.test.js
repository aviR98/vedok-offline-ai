import { performDeleteArtifact } from '../src/context/AppContext';
import { StorageManager } from '../src/services/StorageManager';
import { deleteLifePack, electFallbackActiveModel, setAppDbForTests } from '../src/storage/sqlite';

describe('FDE-M02 deleteArtifact and StorageManager', () => {
  afterEach(() => {
    setAppDbForTests(null);
  });

  it('unloads active model, deletes disk + tmp, sweeps orphans, removes DB row, and loads fallback', async () => {
    const order = [];
    const fallback = { id: 'm-fallback', name: 'Fallback 1B', local_uri: 'file:///m/f.gguf' };
    const deps = {
      unloadModel: jest.fn(async () => order.push('unload')),
      isModelLoaded: jest.fn(() => true),
      deleteFile: jest.fn(async (uri) => {
        order.push(`delete:${uri}`);
        return { deleted: true, freedBytes: 1000, error: null };
      }),
      sweepOrphans: jest.fn(async () => {
        order.push('sweep');
        return { deletedCount: 2, freedBytes: 256, errors: [] };
      }),
      removeModelRow: jest.fn(async (id) => order.push(`removeRow:${id}`)),
      electFallback: jest.fn(async () => {
        order.push('electFallback');
        return fallback;
      }),
      saveActiveModelId: jest.fn((id) => order.push(`saveActive:${id}`)),
      refreshState: jest.fn(async () => {
        order.push('refresh');
        return { models: [fallback], packs: [], current: fallback };
      }),
      loadFallback: jest.fn(async (model) => order.push(`loadFallback:${model.id}`)),
      pathsForArtifact: (id, kind) => ({
        dirUri: `file:///docs/${kind}s`,
        tmpUri: `file:///docs/${kind}s/${id}.tmp`,
        finalUri: `file:///docs/${kind}s/${id}.gguf`,
      }),
    };

    const res = await performDeleteArtifact({
      id: 'm-active',
      kind: 'model',
      installedModels: [{ id: 'm-active', local_uri: 'file:///docs/models/m-active.gguf' }],
      activeModel: { id: 'm-active' },
      deps,
    });

    expect(res.ok).toBe(true);
    expect(res.wasActive).toBe(true);
    expect(res.fallbackModel).toEqual(fallback);
    expect(res.freedBytes).toBe(2256);
    expect(res.orphansRemoved).toBe(2);
    expect(order).toEqual([
      'unload',
      'delete:file:///docs/models/m-active.gguf',
      'delete:file:///docs/models/m-active.tmp',
      'sweep',
      'removeRow:m-active',
      'electFallback',
      'saveActive:m-fallback',
      'refresh',
      'loadFallback:m-fallback',
    ]);
  });

  it('clears active pack state and threads.active_pack_id without unloading model', async () => {
    const unloadModel = jest.fn();
    const removePackRow = jest.fn(async () => {});
    const setPackIdState = jest.fn();

    const res = await performDeleteArtifact({
      id: 'first-aid-emergency',
      kind: 'pack',
      installedPacks: [
        { id: 'first-aid-emergency', local_uri: 'file:///docs/packs/first-aid-emergency.sqlite' },
      ],
      activePackId: 'first-aid-emergency',
      deps: {
        unloadModel,
        deleteFile: jest.fn(async () => ({ deleted: true, freedBytes: 500, error: null })),
        sweepOrphans: jest.fn(async () => ({ deletedCount: 0, freedBytes: 0, errors: [] })),
        removePackRow,
        setPackIdState,
        refreshState: jest.fn(async () => ({ models: [], packs: [], current: null })),
        pathsForArtifact: (id) => ({
          tmpUri: `file:///docs/packs/${id}.tmp`,
        }),
      },
    });

    expect(res.ok).toBe(true);
    expect(unloadModel).not.toHaveBeenCalled();
    expect(removePackRow).toHaveBeenCalledWith('first-aid-emergency');
    expect(setPackIdState).toHaveBeenCalledWith(null);
  });

  it('sqlite deleteLifePack clears threads.active_pack_id and electFallbackActiveModel promotes next', async () => {
    const runAsync = jest.fn(async () => {});
    const getFirstAsync = jest.fn(async () => ({ id: 'm2', is_active: 0 }));
    setAppDbForTests({ runAsync, getFirstAsync });

    await deleteLifePack('first-aid-emergency');
    expect(runAsync).toHaveBeenCalledWith(
      'UPDATE threads SET active_pack_id = NULL WHERE active_pack_id = ?;',
      ['first-aid-emergency'],
    );
    expect(runAsync).toHaveBeenCalledWith('DELETE FROM life_packs WHERE id = ?;', [
      'first-aid-emergency',
    ]);

    const elected = await electFallbackActiveModel();
    expect(elected).toEqual({ id: 'm2', is_active: 1 });
    expect(runAsync).toHaveBeenCalledWith(
      'UPDATE installed_models SET is_active = 1 WHERE id = ?;',
      ['m2'],
    );
  });

  it('StorageManager computes breakdown, sweeps .tmp orphans, and verifies SHA-256', async () => {
    const deleted = [];
    const manager = new StorageManager({
      getDirUri: (kind) => `file:///docs/${kind}s`,
      listFiles: async (dirUri) =>
        dirUri.endsWith('/models')
          ? [
              { uri: `${dirUri}/m1.gguf`, name: 'm1.gguf', size: 1000 },
              { uri: `${dirUri}/stale.tmp`, name: 'stale.tmp', size: 250 },
            ]
          : [],
      getFileSize: async (uri) => (uri.endsWith('.gguf') ? 1000 : 400),
      deleteFile: async (uri) => {
        deleted.push(uri);
        return { deleted: true, freedBytes: 250 };
      },
      getFreeDiskBytes: async () => 5000,
      sha256: async (uri) => (uri.includes('good') ? 'a'.repeat(64) : 'b'.repeat(64)),
    });

    const summary = await manager.getStorageBreakdown({
      installedModels: [{ id: 'm1', local_uri: 'file:///docs/models/m1.gguf', size_bytes: 1000 }],
      installedPacks: [{ id: 'p1', local_uri: 'file:///docs/packs/p1.sqlite', size_bytes: 400 }],
    });
    expect(summary.modelsBytes).toBe(1000);
    expect(summary.packsBytes).toBe(400);
    expect(summary.orphanBytes).toBe(250);
    expect(summary.totalUsedBytes).toBe(1650);
    expect(summary.freeDiskBytes).toBe(5000);

    const sweep = await manager.sweepOrphanTempFiles();
    expect(sweep).toEqual({ deletedCount: 1, freedBytes: 250, errors: [] });
    expect(deleted).toEqual(['file:///docs/models/stale.tmp']);

    expect(
      await manager.verifyArtifactIntegrity({
        id: 'ok-item',
        local_uri: 'file:///good.gguf',
        sha256: 'a'.repeat(64),
      }),
    ).toMatchObject({ ok: true, status: 'verified' });

    expect(
      await manager.verifyArtifactIntegrity({
        id: 'bad-item',
        local_uri: 'file:///bad.gguf',
        sha256: 'a'.repeat(64),
      }),
    ).toMatchObject({ ok: false, status: 'mismatch' });
  });
});
