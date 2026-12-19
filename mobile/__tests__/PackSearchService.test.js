import {
  FIRST_AID_DISCLAIMER,
  FIRST_AID_PACK_ID,
  formatRagContext,
  PackSearchService,
  sanitizeFtsQuery,
} from '../src/services/PackSearchService';

describe('PackSearchService', () => {
  it('sanitizes FTS5 queries safely', () => {
    expect(sanitizeFtsQuery('CPR: burn? OR "drop table";')).toBe('cpr OR burn OR or OR drop OR table');
    expect(sanitizeFtsQuery('a !')).toBe('');
  });

  it('runs FTS5 search via read-only connection and closes DB', async () => {
    const closeAsync = jest.fn(async () => {});
    const getAllAsync = jest.fn(async () => [
      { id: '1', title: 'CPR Basics', body: 'Push hard and fast at 100-120/min.', source: 'Guide' },
    ]);
    const openReadOnly = jest.fn(async () => ({ getAllAsync, closeAsync }));
    const svc = new PackSearchService({ openReadOnly });

    const hits = await svc.searchPack({
      pack: { id: FIRST_AID_PACK_ID, title: 'First Aid & Emergency', local_uri: 'file:///packs/fa.sqlite' },
      query: 'CPR chest compressions',
    });
    expect(openReadOnly).toHaveBeenCalledWith('file:///packs/fa.sqlite');
    expect(hits).toHaveLength(1);
    expect(formatRagContext(hits)).toContain('CPR Basics');
    expect(closeAsync).toHaveBeenCalledTimes(1);
    expect(FIRST_AID_DISCLAIMER).toMatch(/not medical advice/i);
  });

  it('falls back to LIKE search when FTS5 table is unavailable', async () => {
    const getAllAsync = jest
      .fn()
      .mockRejectedValueOnce(new Error('no such table: entries_fts'))
      .mockResolvedValueOnce([{ id: '2', title: 'Burns', body: 'Cool with water.', source: 'Ref' }]);
    const closeAsync = jest.fn(async () => {});
    const svc = new PackSearchService({
      openReadOnly: async () => ({ getAllAsync, closeAsync }),
    });

    const hits = await svc.searchPack({
      pack: { id: 'first-aid-emergency', local_uri: 'file:///packs/fa.sqlite' },
      query: 'burn',
    });
    expect(hits[0].title).toBe('Burns');
    expect(getAllAsync).toHaveBeenCalledTimes(2);
    expect(closeAsync).toHaveBeenCalledTimes(1);
  });
});
