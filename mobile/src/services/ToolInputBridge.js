const pendingByTarget = new Map();
const listenersByTarget = new Map();

export function setPendingToolInput({ target, kind = 'text', text = '', meta = null } = {}) {
  const cleanTarget = String(target || '').trim();
  const cleanText = String(text ?? '').trim();
  if (!cleanTarget || !cleanText) return null;

  const payload = {
    target: cleanTarget,
    kind: kind === 'ocr' || kind === 'voice' ? kind : 'text',
    text: cleanText,
    meta: meta && typeof meta === 'object' ? meta : null,
    createdAt: Date.now(),
  };

  const listeners = listenersByTarget.get(cleanTarget);
  if (listeners && listeners.size > 0) {
    pendingByTarget.delete(cleanTarget);
    listeners.forEach((cb) => {
      try {
        cb(payload);
      } catch {
        // Guard against stale subscriber failures.
      }
    });
    return payload;
  }

  pendingByTarget.set(cleanTarget, payload);
  return payload;
}

export function consumePendingToolInput(target) {
  const cleanTarget = String(target || '').trim();
  if (!cleanTarget) return null;
  const payload = pendingByTarget.get(cleanTarget) || null;
  if (payload) {
    pendingByTarget.delete(cleanTarget);
  }
  return payload;
}

export function subscribePendingToolInput(target, listener) {
  const cleanTarget = String(target || '').trim();
  if (!cleanTarget || typeof listener !== 'function') {
    return () => {};
  }

  let set = listenersByTarget.get(cleanTarget);
  if (!set) {
    set = new Set();
    listenersByTarget.set(cleanTarget, set);
  }
  set.add(listener);

  const pending = consumePendingToolInput(cleanTarget);
  if (pending) {
    listener(pending);
  }

  return () => {
    const current = listenersByTarget.get(cleanTarget);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      listenersByTarget.delete(cleanTarget);
    }
  };
}

export function clearAllPendingToolInputs() {
  pendingByTarget.clear();
}
