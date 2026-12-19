/**
 * Build display message list and sibling branch lookup from flat SQLite message rows.
 * Legacy rows with `parent_msg_id === null` always appear in chronological order.
 * Assistant (or child) rows sharing a `parent_msg_id` collapse into a single slot
 * controlled by `selectedBranches[parentMsgId]` (defaults to the latest branch).
 */
export function buildBranchView(messages, selectedBranches = {}) {
  const rows = Array.isArray(messages) ? messages : [];
  const childrenByParent = new Map();

  for (const msg of rows) {
    if (!msg || !msg.parent_msg_id) continue;
    const key = msg.parent_msg_id;
    const list = childrenByParent.get(key) || [];
    list.push(msg);
    childrenByParent.set(key, list);
  }

  for (const list of childrenByParent.values()) {
    list.sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
  }

  const emittedGroupParents = new Set();
  const visibleMessages = [];
  const siblingsByMessageId = {};

  for (const msg of rows) {
    if (!msg) continue;
    const parentId = msg.parent_msg_id ?? null;

    if (!parentId) {
      visibleMessages.push(msg);
      continue;
    }

    const siblings = childrenByParent.get(parentId) || [msg];
    if (siblings.length <= 1) {
      visibleMessages.push(msg);
      siblingsByMessageId[msg.id] = siblings;
      continue;
    }

    if (emittedGroupParents.has(parentId)) {
      continue;
    }
    emittedGroupParents.add(parentId);

    const preferredId = selectedBranches[parentId];
    const selected =
      siblings.find((candidate) => candidate.id === preferredId) || siblings[siblings.length - 1];
    visibleMessages.push(selected);
    for (const candidate of siblings) {
      siblingsByMessageId[candidate.id] = siblings;
    }
  }

  return {
    visibleMessages,
    siblingsByMessageId,
  };
}

export function getBranchIndex(siblings, messageId) {
  if (!Array.isArray(siblings) || siblings.length === 0) return -1;
  return siblings.findIndex((item) => item.id === messageId);
}

export function stepBranch(siblings, messageId, delta) {
  if (!Array.isArray(siblings) || siblings.length <= 1) return null;
  const idx = getBranchIndex(siblings, messageId);
  if (idx === -1) return null;
  const nextIdx = idx + delta;
  if (nextIdx < 0 || nextIdx >= siblings.length) return null;
  return { branch: siblings[nextIdx], index: nextIdx };
}
