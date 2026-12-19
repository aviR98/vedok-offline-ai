export const FLUSH_INTERVAL_MS = 45;

/**
 * Batches high-frequency streaming token callbacks into ~45ms UI flushes
 * to avoid re-rendering FlashList on every decoded token.
 */
export class TokenFlushBuffer {
  constructor(onFlush, intervalMs = FLUSH_INTERVAL_MS) {
    this.onFlush = onFlush;
    this.intervalMs = intervalMs;
    this.buffer = '';
    this.timer = null;
  }

  push(token) {
    if (!token) return;
    this.buffer += token;
    if (!this.timer) {
      this.timer = setTimeout(() => {
        this.flush();
      }, this.intervalMs);
    }
  }

  flush() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.buffer.length > 0) {
      const chunk = this.buffer;
      this.buffer = '';
      this.onFlush(chunk);
    }
  }

  reset() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.buffer = '';
  }
}
