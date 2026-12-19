const DAY_MS = 24 * 60 * 60 * 1000;

function startOfLocalDay(ts) {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function groupThreadsByDate(threads, nowMs = Date.now()) {
  const todayStart = startOfLocalDay(nowMs);
  const yesterdayStart = todayStart - DAY_MS;
  const sevenDaysStart = todayStart - 7 * DAY_MS;

  const buckets = {
    pinned: [],
    today: [],
    yesterday: [],
    week: [],
    older: [],
  };

  for (const thread of Array.isArray(threads) ? threads : []) {
    if (!thread) continue;
    if (thread.pinned === 1 || thread.pinned === true) {
      buckets.pinned.push(thread);
      continue;
    }
    const ts = Number(thread.updated_at ?? thread.created_at ?? 0);
    if (ts >= todayStart) {
      buckets.today.push(thread);
    } else if (ts >= yesterdayStart) {
      buckets.yesterday.push(thread);
    } else if (ts >= sevenDaysStart) {
      buckets.week.push(thread);
    } else {
      buckets.older.push(thread);
    }
  }

  return [
    { key: 'pinned', title: 'Pinned', data: buckets.pinned },
    { key: 'today', title: 'Today', data: buckets.today },
    { key: 'yesterday', title: 'Yesterday', data: buckets.yesterday },
    { key: 'week', title: '7 Days', data: buckets.week },
    { key: 'older', title: 'Older', data: buckets.older },
  ].filter((section) => section.data.length > 0);
}
