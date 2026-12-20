import {
  escapeLikePattern,
  FIRST_AID_DISCLAIMER,
  FIRST_AID_PACK_ID,
  formatRagContext,
  PackSearchService,
  sanitizeFtsQuery,
} from '../src/services/PackSearchService';

describe('PackSearchService', () => {
  it('sanitizes FTS5 queries safely', () => {
    expect(sanitizeFtsQuery('CPR: burn? OR "drop table";')).toBe(
      'cpr OR burn OR or OR drop OR table',
    );
    expect(sanitizeFtsQuery('a !')).toBe('');
  });

  it('escapes SQL LIKE wildcards and backslashes', () => {
    expect(escapeLikePattern('100%_pure\\water')).toBe('100\\%\\_pure\\\\water');
  });

  it('runs FTS5 search via read-only connection and closes DB', async () => {
    const closeAsync = jest.fn(async () => {});
    const getAllAsync = jest.fn(async () => [
      { id: '1', title: 'CPR Basics', body: 'Push hard and fast at 100-120/min.', source: 'Guide' },
    ]);
    const openReadOnly = jest.fn(async () => ({ getAllAsync, closeAsync }));
    const svc = new PackSearchService({ openReadOnly });

    const hits = await svc.searchPack({
      pack: {
        id: FIRST_AID_PACK_ID,
        title: 'First Aid & Emergency',
        local_uri: 'file:///packs/fa.sqlite',
      },
      query: 'CPR chest compressions',
    });
    expect(openReadOnly).toHaveBeenCalledWith('file:///packs/fa.sqlite');
    expect(hits).toHaveLength(1);
    expect(formatRagContext(hits)).toContain('CPR Basics');
    expect(closeAsync).toHaveBeenCalledTimes(1);
    expect(FIRST_AID_DISCLAIMER).toMatch(/not medical advice/i);
  });

  it('falls back to escaped LIKE search when FTS5 table is unavailable', async () => {
    const getAllAsync = jest
      .fn()
      .mockRejectedValueOnce(new Error('no such table: entries_fts'))
      .mockResolvedValueOnce([
        { id: '2', title: '100% Burn', body: 'Cool with water.', source: 'Ref' },
      ]);
    const closeAsync = jest.fn(async () => {});
    const svc = new PackSearchService({
      openReadOnly: async () => ({ getAllAsync, closeAsync }),
    });

    const hits = await svc.searchPack({
      pack: { id: 'first-aid-emergency', local_uri: 'file:///packs/fa.sqlite' },
      query: '100%_burn\\test',
    });
    expect(hits[0].title).toBe('100% Burn');
    expect(getAllAsync).toHaveBeenCalledTimes(2);
    const [sql, params] = getAllAsync.mock.calls[1];
    expect(sql).toContain("ESCAPE '\\'");
    expect(params[0]).toBe('%100\\%\\_burn\\\\test%');
    expect(closeAsync).toHaveBeenCalledTimes(1);
  });

  it('guards closeAsync failures in finally without masking search results', async () => {
    const closeAsync = jest.fn(async () => {
      throw new Error('close failed');
    });
    const svc = new PackSearchService({
      openReadOnly: async () => ({
        getAllAsync: async () => [
          { id: '1', title: 'CPR', body: 'Press center.', source: 'Guide' },
        ],
        closeAsync,
      }),
    });

    const hits = await svc.searchPack({
      pack: { id: FIRST_AID_PACK_ID, local_uri: 'file:///packs/fa.sqlite' },
      query: 'CPR',
    });
    expect(hits).toHaveLength(1);
    expect(closeAsync).toHaveBeenCalledTimes(1);
  });

  it('supports browseEntries pagination, getEntryById, and fault-tolerant searchAllPacks', async () => {
    const closeAsync = jest.fn(async () => {});
    const getAllAsync = jest
      .fn()
      // browseEntries limit 2 -> asks for 3 rows, gets 3 => hasMore: true
      .mockResolvedValueOnce([
        { id: 'a', title: 'Allergy', body: 'EpiPen info', source: 'S1' },
        { id: 'b', title: 'Burns', body: 'Cool water', source: 'S1' },
        { id: 'c', title: 'Choking', body: 'Back blows', source: 'S1' },
      ])
      // getEntryById
      .mockResolvedValueOnce([
        { id: 'b', title: 'Burns', body: 'Cool water 20 min', source: 'S1' },
      ]);

    const svc = new PackSearchService({
      openReadOnly: async () => ({ getAllAsync, closeAsync }),
    });

    const page = await svc.browseEntries({
      pack: { id: 'fa', title: 'First Aid', local_uri: 'file:///packs/fa.sqlite' },
      limit: 2,
      offset: 0,
    });
    expect(page.entries).toHaveLength(2);
    expect(page.hasMore).toBe(true);
    expect(page.entries[0].body).toBe('EpiPen info');

    const entry = await svc.getEntryById({
      pack: { id: 'fa', title: 'First Aid', local_uri: 'file:///packs/fa.sqlite' },
      entryId: 'b',
    });
    expect(entry.body).toBe('Cool water 20 min');

    const mixedSvc = new PackSearchService({
      openReadOnly: async (uri) => {
        if (uri.includes('broken')) throw new Error('corrupt db');
        return {
          getAllAsync: async () => [
            { id: '9', title: 'Clean Water', body: 'Boil 1 min', source: 'S2' },
          ],
          closeAsync: async () => {},
        };
      },
    });
    const hits = await mixedSvc.searchAllPacks({
      packs: [
        { id: 'broken', local_uri: 'file:///packs/broken.sqlite' },
        { id: 'good', title: 'Survival', local_uri: 'file:///packs/good.sqlite' },
      ],
      query: 'water',
    });
    expect(hits).toHaveLength(1);
    expect(hits[0].packId).toBe('good');
  });

  it('matches build_packs.py SQLite schema (no source column; FTS5 joined by rowid)', async () => {
    const assertValidSql = (sql) => {
      if (/\bsource\b/i.test(sql)) {
        throw new Error('no such column: source');
      }
      if (
        /FROM entries_fts/i.test(sql) &&
        !/JOIN entries\s+e\s+ON\s+e\.id\s*=\s*entries_fts\.rowid/i.test(sql)
      ) {
        throw new Error('no such column: id on entries_fts');
      }
    };
    const getAllAsync = jest.fn(async (sql) => {
      assertValidSql(sql);
      return [
        {
          id: 1,
          title: 'Adult CPR Basics',
          body: 'Call emergency services first.',
          category: 'cardiac',
        },
      ];
    });
    const closeAsync = jest.fn(async () => {});
    const svc = new PackSearchService({ openReadOnly: async () => ({ getAllAsync, closeAsync }) });
    const pack = {
      id: FIRST_AID_PACK_ID,
      title: 'First Aid & Emergency',
      local_uri: 'file:///packs/first-aid-emergency.sqlite',
    };

    const hits = await svc.searchPack({ pack, query: 'Basic firstaid' });
    expect(hits).toHaveLength(1);
    expect(hits[0].source).toBe('First Aid & Emergency');

    const browsed = await svc.browseEntries({ pack, query: 'CPR', limit: 10, offset: 0 });
    expect(browsed.entries).toHaveLength(1);

    const listed = await svc.browseEntries({ pack, query: '', limit: 10, offset: 0 });
    expect(listed.entries).toHaveLength(1);

    const entry = await svc.getEntryById({ pack, entryId: 1 });
    expect(entry.title).toBe('Adult CPR Basics');

    expect(getAllAsync).toHaveBeenCalledTimes(4);
    expect(closeAsync).toHaveBeenCalledTimes(4);
  });
});
