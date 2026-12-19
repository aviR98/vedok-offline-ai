import { FLUSH_INTERVAL_MS, TokenFlushBuffer } from '../src/components/TokenFlushBuffer';

describe('TokenFlushBuffer', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('batches rapid streaming tokens into ~45ms flushes', () => {
    const flushed = [];
    const buf = new TokenFlushBuffer((chunk) => flushed.push(chunk), FLUSH_INTERVAL_MS);
    buf.push('Hel');
    buf.push('lo ');
    buf.push('world');
    expect(flushed).toEqual([]);
    jest.advanceTimersByTime(FLUSH_INTERVAL_MS);
    expect(flushed).toEqual(['Hello world']);
  });
});
