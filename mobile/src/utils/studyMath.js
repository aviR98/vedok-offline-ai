/**
 * Pure JS deterministic math for M3 Study screens.
 * Zero LLM involvement for any counts, percentages, grades, or streaks.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_WEAK_THRESHOLD = 75;

function toFiniteNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function clampPercentage(value) {
  const num = toFiniteNumber(value, 0);
  if (num <= 0) return 0;
  if (num >= 100) return 100;
  return Math.round(num);
}

/**
 * Computes syllabus completion statistics for an array of topic items.
 */
export function calculateSyllabusCompletion(topics = []) {
  if (!Array.isArray(topics) || topics.length === 0) {
    return { total: 0, completed: 0, remaining: 0, percentage: 0 };
  }
  const total = topics.length;
  let completed = 0;
  for (const topic of topics) {
    if (topic && topic.completed) {
      completed += 1;
    }
  }
  const percentage = Math.round((completed / total) * 100);
  return {
    total,
    completed,
    remaining: total - completed,
    percentage,
  };
}

/**
 * Groups syllabus topics by subject and computes per-subject completion.
 */
export function calculateSubjectBreakdown(topics = []) {
  if (!Array.isArray(topics) || topics.length === 0) {
    return [];
  }
  const bySubject = new Map();
  for (const topic of topics) {
    if (!topic) continue;
    const subject = String(topic.subject || 'General').trim() || 'General';
    const entry = bySubject.get(subject) || { subject, total: 0, completed: 0 };
    entry.total += 1;
    if (topic.completed) {
      entry.completed += 1;
    }
    bySubject.set(subject, entry);
  }
  return Array.from(bySubject.values()).map((entry) => ({
    ...entry,
    percentage: entry.total > 0 ? Math.round((entry.completed / entry.total) * 100) : 0,
  }));
}

/**
 * Clamps exam max marks to a safe positive integer (default 100, range 10..500).
 */
export function clampMaxMarks(maxMarks, fallback = 100) {
  const num = toFiniteNumber(maxMarks, fallback);
  if (num <= 0) return fallback;
  return Math.min(500, Math.max(10, Math.round(num)));
}

/**
 * Computes weighted exam readiness score from checklist units and configured maxMarks.
 */
export function calculateExamReadiness(units = [], maxMarks = 100) {
  const safeMaxMarks = clampMaxMarks(maxMarks, 100);
  if (!Array.isArray(units) || units.length === 0) {
    return {
      totalUnits: 0,
      completedUnits: 0,
      coveredWeight: 0,
      totalWeight: 0,
      maxMarks: safeMaxMarks,
      scaledMarks: 0,
      percentage: 0,
    };
  }

  let completedUnits = 0;
  let coveredWeight = 0;
  let totalWeight = 0;

  for (const unit of units) {
    if (!unit) continue;
    const rawMarks = toFiniteNumber(unit.marks, 20);
    const weight = rawMarks > 0 ? rawMarks : 0;
    totalWeight += weight;
    if (unit.completed) {
      completedUnits += 1;
      coveredWeight += weight;
    }
  }

  const percentage =
    totalWeight > 0
      ? Math.round((coveredWeight / totalWeight) * 100)
      : Math.round((completedUnits / units.length) * 100);
  const scaledMarks = Math.round((percentage / 100) * safeMaxMarks);

  return {
    totalUnits: units.length,
    completedUnits,
    coveredWeight,
    totalWeight,
    maxMarks: safeMaxMarks,
    scaledMarks,
    percentage,
  };
}

/**
 * Returns topics below threshold accuracy sorted ascending by accuracy (weakest first).
 */
export function getWeakTopics(topicBreakdown = [], threshold = DEFAULT_WEAK_THRESHOLD) {
  if (!Array.isArray(topicBreakdown) || topicBreakdown.length === 0) {
    return [];
  }
  const safeThreshold = toFiniteNumber(threshold, DEFAULT_WEAK_THRESHOLD);
  return topicBreakdown
    .filter((entry) => entry && entry.total > 0 && entry.accuracy < safeThreshold)
    .slice()
    .sort((a, b) => {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      if (a.correct !== b.correct) return a.correct - b.correct;
      return String(a.topic).localeCompare(String(b.topic));
    });
}

/**
 * Grades a mock quiz deterministically in pure JS.
 * Supports answers as a map { [questionId]: selectedIndex } or array indexed by question order.
 */
export function gradeMockQuiz({
  questions = [],
  answers = {},
  maxMarks = null,
  weakThreshold = DEFAULT_WEAK_THRESHOLD,
} = {}) {
  const safeQuestions = Array.isArray(questions) ? questions.filter(Boolean) : [];
  const total = safeQuestions.length;

  if (total === 0) {
    return {
      total: 0,
      answered: 0,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
      percentage: 0,
      earnedMarks: 0,
      totalMarks: 0,
      scaledScore: 0,
      scaledMaxMarks: maxMarks ? clampMaxMarks(maxMarks, 100) : 0,
      topicBreakdown: [],
      weakTopics: [],
      strongestTopic: null,
    };
  }

  const topicMap = new Map();
  let answered = 0;
  let correct = 0;
  let earnedMarks = 0;
  let totalMarks = 0;

  safeQuestions.forEach((question, index) => {
    const qId = question.id ?? String(index);
    const topic = String(question.topic || 'General').trim() || 'General';
    const rawMarks = toFiniteNumber(question.marks, 1);
    const marks = rawMarks > 0 ? rawMarks : 1;
    totalMarks += marks;

    const rawAnswer = Array.isArray(answers) ? answers[index] : answers?.[qId];
    const hasAnswer = rawAnswer !== undefined && rawAnswer !== null && rawAnswer !== '';
    const selectedIndex = hasAnswer ? toFiniteNumber(rawAnswer, -1) : -1;
    const isAnswered = hasAnswer && Number.isInteger(selectedIndex) && selectedIndex >= 0;

    if (isAnswered) {
      answered += 1;
    }

    const correctIndex = toFiniteNumber(question.correctIndex, -2);
    const isCorrect = isAnswered && selectedIndex === correctIndex;
    if (isCorrect) {
      correct += 1;
      earnedMarks += marks;
    }

    const topicEntry = topicMap.get(topic) || {
      topic,
      total: 0,
      answered: 0,
      correct: 0,
      earnedMarks: 0,
      totalMarks: 0,
    };
    topicEntry.total += 1;
    topicEntry.totalMarks += marks;
    if (isAnswered) {
      topicEntry.answered += 1;
    }
    if (isCorrect) {
      topicEntry.correct += 1;
      topicEntry.earnedMarks += marks;
    }
    topicMap.set(topic, topicEntry);
  });

  const topicBreakdown = Array.from(topicMap.values())
    .map((entry) => ({
      ...entry,
      accuracy: entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0,
    }))
    .sort((a, b) => {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      return String(a.topic).localeCompare(String(b.topic));
    });

  const weakTopics = getWeakTopics(topicBreakdown, weakThreshold);
  const strongestTopic =
    topicBreakdown.length > 0
      ? topicBreakdown.reduce((best, item) => {
          if (!best) return item;
          if (item.accuracy !== best.accuracy) return item.accuracy > best.accuracy ? item : best;
          return item.correct > best.correct ? item : best;
        }, null)
      : null;

  const percentage = Math.round((correct / total) * 100);
  const marksPct = totalMarks > 0 ? (earnedMarks / totalMarks) * 100 : 0;
  const scaledMaxMarks = maxMarks ? clampMaxMarks(maxMarks, totalMarks) : totalMarks;
  const scaledScore =
    maxMarks && totalMarks > 0
      ? Math.round((earnedMarks / totalMarks) * scaledMaxMarks)
      : earnedMarks;

  return {
    total,
    answered,
    correct,
    incorrect: Math.max(0, answered - correct),
    unanswered: Math.max(0, total - answered),
    percentage,
    marksPercentage: Math.round(marksPct),
    earnedMarks,
    totalMarks,
    scaledScore,
    scaledMaxMarks,
    topicBreakdown,
    weakTopics,
    strongestTopic,
  };
}

/**
 * Pure transition for rating a flashcard ('again' | 'good' | 'easy').
 */
export function applyFlashcardRating(card, rating, nowMs = Date.now()) {
  const normalized = String(rating || '').toLowerCase();
  const prevReps = Math.max(0, Math.floor(toFiniteNumber(card?.reps, 0)));

  if (normalized === 'again') {
    return {
      ...card,
      lastRating: 'again',
      mastered: false,
      reps: 0,
      intervalDays: 0,
      lastReviewedAt: nowMs,
    };
  }

  if (normalized === 'easy') {
    const nextReps = prevReps + 1;
    return {
      ...card,
      lastRating: 'easy',
      mastered: true,
      reps: nextReps,
      intervalDays: Math.max(4, nextReps * 3),
      lastReviewedAt: nowMs,
    };
  }

  // Default to 'good'
  const nextReps = prevReps + 1;
  return {
    ...card,
    lastRating: 'good',
    mastered: true,
    reps: nextReps,
    intervalDays: Math.max(1, nextReps * 2),
    lastReviewedAt: nowMs,
  };
}

/**
 * Computes flashcard mastery counts and percentage.
 */
export function calculateFlashcardMastery(cards = []) {
  if (!Array.isArray(cards) || cards.length === 0) {
    return {
      total: 0,
      mastered: 0,
      due: 0,
      percentage: 0,
      byRating: { again: 0, good: 0, easy: 0, unseen: 0 },
    };
  }

  let mastered = 0;
  const byRating = { again: 0, good: 0, easy: 0, unseen: 0 };

  for (const card of cards) {
    if (!card) continue;
    const rating = card.lastRating;
    if (rating === 'again' || rating === 'good' || rating === 'easy') {
      byRating[rating] += 1;
    } else {
      byRating.unseen += 1;
    }
    if (card.mastered === true || rating === 'good' || rating === 'easy') {
      mastered += 1;
    }
  }

  const total = cards.length;
  return {
    total,
    mastered,
    due: Math.max(0, total - mastered),
    percentage: Math.round((mastered / total) * 100),
    byRating,
  };
}

/**
 * Normalizes a Date, timestamp, or YYYY-MM-DD string into a canonical YYYY-MM-DD key.
 */
export function toDayKey(dateInput) {
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (ymdMatch) {
      const year = Number(ymdMatch[1]);
      const month = Number(ymdMatch[2]);
      const day = Number(ymdMatch[3]);
      const check = new Date(Date.UTC(year, month - 1, day));
      if (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() + 1 === month &&
        check.getUTCDate() === day
      ) {
        return trimmed;
      }
      return null;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString().slice(0, 10);
  }

  if (dateInput instanceof Date) {
    if (Number.isNaN(dateInput.getTime())) return null;
    return dateInput.toISOString().slice(0, 10);
  }

  if (typeof dateInput === 'number' && Number.isFinite(dateInput)) {
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString().slice(0, 10);
  }

  return null;
}

function dayKeyToUtcMs(dayKey) {
  const [year, month, day] = dayKey.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function utcMsToDayKey(utcMs) {
  return new Date(utcMs).toISOString().slice(0, 10);
}

/**
 * Computes current daily streak, longest streak, and activeToday status from study dates.
 */
export function calculateDailyStreak(activityDates = [], referenceDate = new Date()) {
  const todayKey = toDayKey(referenceDate) || toDayKey(new Date());
  if (!Array.isArray(activityDates) || activityDates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      activeToday: false,
      totalActiveDays: 0,
      todayKey,
    };
  }

  const daySet = new Set();
  for (const raw of activityDates) {
    const key = toDayKey(raw);
    if (key) daySet.add(key);
  }

  if (daySet.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      activeToday: false,
      totalActiveDays: 0,
      todayKey,
    };
  }

  const sortedDays = Array.from(daySet).sort();
  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < sortedDays.length; i += 1) {
    const diff = dayKeyToUtcMs(sortedDays[i]) - dayKeyToUtcMs(sortedDays[i - 1]);
    if (diff === DAY_MS) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  const todayMs = dayKeyToUtcMs(todayKey);
  const yesterdayKey = utcMsToDayKey(todayMs - DAY_MS);
  const activeToday = daySet.has(todayKey);

  let currentStreak = 0;
  let cursorMs = activeToday ? todayMs : daySet.has(yesterdayKey) ? todayMs - DAY_MS : null;

  while (cursorMs !== null && daySet.has(utcMsToDayKey(cursorMs))) {
    currentStreak += 1;
    cursorMs -= DAY_MS;
  }

  return {
    currentStreak,
    longestStreak,
    activeToday,
    totalActiveDays: daySet.size,
    todayKey,
  };
}

/**
 * Formats seconds into human-readable duration: "12m 40s" or "0:45".
 */
export function formatDurationCompact(totalSeconds) {
  const safe = Math.max(0, Math.floor(toFiniteNumber(totalSeconds, 0)));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `0m ${String(secs).padStart(2, '0')}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

/**
 * Formats seconds into MM:SS clock format for quiz timer.
 */
export function formatTimerClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(toFiniteNumber(totalSeconds, 0)));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
