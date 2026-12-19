const listeners = new Set();

export function emitThreadsChanged(payload = {}) {
  for (const fn of listeners) {
    try {
      fn(payload);
    } catch {
      // Isolate listener failures.
    }
  }
}

export function subscribeThreadsChanged(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
