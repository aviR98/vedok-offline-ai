export function unwrapCatalogResult(raw) {
  if (!raw) {
    return { envelope: null, status: 'missing', fetchedAt: null };
  }
  if (raw.envelope && typeof raw.envelope === 'object') {
    return {
      envelope: raw.envelope,
      status: raw.status || 'fresh',
      fetchedAt: raw.fetchedAt || null,
    };
  }
  if (raw.payload && typeof raw.payload === 'object') {
    return { envelope: raw, status: 'fresh', fetchedAt: raw.fetchedAt || null };
  }
  return { envelope: null, status: 'missing', fetchedAt: null };
}
