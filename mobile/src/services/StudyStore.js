import { getPrefsStorage } from '../storage/mmkv';
import {
  applyFlashcardRating,
  calculateDailyStreak,
  calculateExamReadiness,
  calculateFlashcardMastery,
  clampMaxMarks,
  gradeMockQuiz,
  toDayKey,
} from '../utils/studyMath';

const KEYS = Object.freeze({
  SELECTED_EXAM_ID: 'study_selected_exam_id',
  SYLLABUS_STATE: 'study_syllabus_state_json',
  EXAM_PREP_STATE: 'study_exam_prep_state_json',
  QUIZ_RESULTS_HISTORY: 'study_quiz_results_json',
  FLASHCARDS_STATE: 'study_flashcards_json',
  ACTIVITY_DATES: 'study_activity_dates_json',
});

const memoryFallback = new Map();
let customStorageOverride = null;

export const EXAM_CATALOG = Object.freeze([
  Object.freeze({
    id: 'upsc',
    label: 'UPSC CSE',
    stageTitle: 'Prelims & Mains',
    daysLeft: 64,
    subjects: ['All', 'Polity', 'Economy', 'History', 'CSAT'],
  }),
  Object.freeze({
    id: 'jee',
    label: 'JEE Main',
    stageTitle: 'Physics, Chemistry & Maths',
    daysLeft: 42,
    subjects: ['All', 'Physics', 'Chemistry', 'Maths'],
  }),
  Object.freeze({
    id: 'neet',
    label: 'NEET UG',
    stageTitle: 'Biology, Chemistry & Physics',
    daysLeft: 51,
    subjects: ['All', 'Biology', 'Chemistry', 'Physics'],
  }),
  Object.freeze({
    id: 'gate',
    label: 'GATE',
    stageTitle: 'CS & Aptitude Core',
    daysLeft: 78,
    subjects: ['All', 'Algorithms', 'OS & DBMS', 'Aptitude'],
  }),
  Object.freeze({
    id: 'ssc',
    label: 'SSC CGL',
    stageTitle: 'Tier I & Tier II',
    daysLeft: 35,
    subjects: ['All', 'Quant', 'Reasoning', 'General Awareness'],
  }),
]);

const DEFAULT_SYLLABUS_TOPICS = Object.freeze({
  upsc: [
    {
      id: 'upsc-1',
      title: 'Constitutional Framework & Preamble',
      subject: 'Polity',
      meta: 'Polity · Revised ×2',
      tone: 'default',
      completed: true,
    },
    {
      id: 'upsc-2',
      title: 'Fundamental Rights (Art. 12–35)',
      subject: 'Polity',
      meta: 'Polity · High yield',
      tone: 'default',
      completed: true,
    },
    {
      id: 'upsc-3',
      title: 'Indus Valley & Vedic Age',
      subject: 'History',
      meta: 'History · Revised ×1',
      tone: 'default',
      completed: true,
    },
    {
      id: 'upsc-4',
      title: 'Monetary Policy & RBI Tools',
      subject: 'Economy',
      meta: 'Economy · In progress',
      tone: 'warning',
      completed: false,
    },
    {
      id: 'upsc-5',
      title: 'Fiscal Deficit & Union Budget',
      subject: 'Economy',
      meta: 'Economy · High yield',
      tone: 'default',
      completed: false,
    },
    {
      id: 'upsc-6',
      title: 'Data Interpretation & Logic',
      subject: 'CSAT',
      meta: 'CSAT · Not started',
      tone: 'default',
      completed: false,
    },
  ],
  jee: [
    {
      id: 'jee-1',
      title: 'Electrostatics & Gauss Law',
      subject: 'Physics',
      meta: 'Physics · Revised ×2',
      tone: 'default',
      completed: true,
    },
    {
      id: 'jee-2',
      title: 'SN1 & SN2 Reaction Mechanisms',
      subject: 'Chemistry',
      meta: 'Chemistry · High yield',
      tone: 'default',
      completed: true,
    },
    {
      id: 'jee-3',
      title: 'Definite Integration & Areas',
      subject: 'Maths',
      meta: 'Maths · In progress',
      tone: 'warning',
      completed: false,
    },
    {
      id: 'jee-4',
      title: 'Rotational Dynamics & Torque',
      subject: 'Physics',
      meta: 'Physics · Not started',
      tone: 'default',
      completed: false,
    },
  ],
  neet: [
    {
      id: 'neet-1',
      title: 'Cell Cycle & Division',
      subject: 'Biology',
      meta: 'Biology · Revised ×2',
      tone: 'default',
      completed: true,
    },
    {
      id: 'neet-2',
      title: 'Biomolecules & Polymers',
      subject: 'Chemistry',
      meta: 'Chemistry · In progress',
      tone: 'warning',
      completed: false,
    },
    {
      id: 'neet-3',
      title: 'Human Physiology & Neural Control',
      subject: 'Biology',
      meta: 'Biology · High yield',
      tone: 'default',
      completed: false,
    },
    {
      id: 'neet-4',
      title: 'Ray & Wave Optics',
      subject: 'Physics',
      meta: 'Physics · Not started',
      tone: 'default',
      completed: false,
    },
  ],
  gate: [
    {
      id: 'gate-1',
      title: 'Graph Traversals & Shortest Paths',
      subject: 'Algorithms',
      meta: 'Algorithms · Revised ×1',
      tone: 'default',
      completed: true,
    },
    {
      id: 'gate-2',
      title: 'Deadlocks & CPU Scheduling',
      subject: 'OS & DBMS',
      meta: 'OS & DBMS · In progress',
      tone: 'warning',
      completed: false,
    },
    {
      id: 'gate-3',
      title: 'Normalization & B+ Trees',
      subject: 'OS & DBMS',
      meta: 'OS & DBMS · High yield',
      tone: 'default',
      completed: false,
    },
    {
      id: 'gate-4',
      title: 'Combinatorics & Probability',
      subject: 'Aptitude',
      meta: 'Aptitude · Not started',
      tone: 'default',
      completed: false,
    },
  ],
  ssc: [
    {
      id: 'ssc-1',
      title: 'Percentages, Profit & Loss',
      subject: 'Quant',
      meta: 'Quant · Revised ×2',
      tone: 'default',
      completed: true,
    },
    {
      id: 'ssc-2',
      title: 'Syllogism & Coding-Decoding',
      subject: 'Reasoning',
      meta: 'Reasoning · Revised ×1',
      tone: 'default',
      completed: true,
    },
    {
      id: 'ssc-3',
      title: 'Indian Polity & Articles',
      subject: 'General Awareness',
      meta: 'General Awareness · In progress',
      tone: 'warning',
      completed: false,
    },
    {
      id: 'ssc-4',
      title: 'Trigonometric Identities',
      subject: 'Quant',
      meta: 'Quant · Not started',
      tone: 'default',
      completed: false,
    },
  ],
});

const DEFAULT_EXAM_PREP_STATE = Object.freeze({
  subjectName: 'Organic Chemistry',
  maxMarks: 100,
  practiceMode: 'mock-quiz',
  attachedNote: {
    name: 'Reaction_Mechanisms_Ch1-4.pdf',
    pageCount: 38,
    summary: '38 pages · Indexed offline',
    extractedText: '',
  },
  units: [
    {
      id: 'unit-sn1-sn2',
      title: 'SN1 & SN2 Reaction Mechanisms',
      marks: 25,
      chapter: 'Ch. 1',
      status: 'Revised',
      tone: 'default',
      completed: true,
    },
    {
      id: 'unit-carbonyls',
      title: 'Aldehydes, Ketones & Carboxylics',
      marks: 20,
      chapter: 'Ch. 2',
      status: 'Revised',
      tone: 'default',
      completed: true,
    },
    {
      id: 'unit-amines',
      title: 'Amines & Diazonium Salts',
      marks: 20,
      chapter: 'Ch. 3',
      status: 'Revised',
      tone: 'default',
      completed: true,
    },
    {
      id: 'unit-biomolecules',
      title: 'Biomolecules & Polymers',
      marks: 15,
      chapter: 'Ch. 4',
      status: 'Due today',
      tone: 'warning',
      completed: false,
    },
    {
      id: 'unit-named-reactions',
      title: 'Named Reactions & Reagents',
      marks: 20,
      chapter: 'High yield',
      status: 'Not started',
      tone: 'default',
      completed: false,
    },
  ],
});

export const DEFAULT_QUIZ_QUESTIONS = Object.freeze([
  {
    id: 'q1',
    topic: 'SN1 & SN2 Mechanisms',
    sourceRef: 'From Reaction_Mechanisms_Ch1-4.pdf · p. 14',
    marks: 20,
    question: 'Which condition most strongly favors an SN1 mechanism over an SN2 pathway?',
    options: [
      'Primary haloalkane in dry acetone',
      'Tertiary substrate in polar protic solvent',
      'Strong unhindered nucleophile in DMSO',
      'Methyl halide with sodium methoxide',
    ],
    correctIndex: 1,
    explanation:
      'B is right. Tertiary carbocations are stabilized by hyperconjugation, and polar protic solvents solvate both the carbocation and leaving group.',
  },
  {
    id: 'q2',
    topic: 'Aldehydes, Ketones & Carboxylics',
    sourceRef: 'From Reaction_Mechanisms_Ch1-4.pdf · p. 22',
    marks: 20,
    question:
      'Which reagent converts a primary alcohol directly into an aldehyde without over-oxidation?',
    options: [
      'Acidified KMnO4 under reflux',
      'PCC in anhydrous dichloromethane',
      'Hot aqueous K2Cr2O7',
      'Concentrated HNO3',
    ],
    correctIndex: 1,
    explanation:
      'PCC (Pyridinium chlorochromate) in anhydrous CH2Cl2 stops oxidation cleanly at the aldehyde stage.',
  },
  {
    id: 'q3',
    topic: 'Amines & Diazonium Salts',
    sourceRef: 'From Reaction_Mechanisms_Ch1-4.pdf · p. 29',
    marks: 20,
    question: 'At what temperature range is benzene diazonium chloride typically kept stable?',
    options: ['0°C to 5°C', '40°C to 50°C', '80°C to 100°C', 'Above 120°C'],
    correctIndex: 0,
    explanation:
      'Diazonium salts decompose to phenol and nitrogen gas when warmed; keeping the bath at 0–5°C prevents hydrolysis.',
  },
  {
    id: 'q4',
    topic: 'Biomolecules & Polymers',
    sourceRef: 'From Reaction_Mechanisms_Ch1-4.pdf · p. 33',
    marks: 20,
    question: 'Which bond links successive amino acid residues in a polypeptide backbone?',
    options: [
      'Glycosidic ether linkage',
      'Phosphodiester linkage',
      'Amide (peptide) linkage',
      'Hydrogen bridge only',
    ],
    correctIndex: 2,
    explanation:
      'Peptide bonds are substituted amide (-CO-NH-) linkages formed by condensation between carboxyl and amino groups.',
  },
  {
    id: 'q5',
    topic: 'Named Reactions & Reagents',
    sourceRef: 'From Reaction_Mechanisms_Ch1-4.pdf · p. 36',
    marks: 20,
    question: 'Which aldehydes undergo the Cannizzaro disproportionation reaction in strong base?',
    options: [
      'Aldehydes with at least two alpha-hydrogens',
      'Aldehydes lacking alpha-hydrogen atoms',
      'Only aliphatic ketones',
      'Beta-keto esters',
    ],
    correctIndex: 1,
    explanation:
      'Aldehydes without alpha-hydrogens (like formaldehyde or benzaldehyde) cannot form enolates and undergo Cannizzaro reaction.',
  },
]);

export const DEFAULT_MOCK_TEST_SECTIONS = Object.freeze([
  {
    id: 'sec-a',
    label: 'Section A · 20 marks (10 × 2M)',
    prompt: '1. Explain why tertiary alkyl halides undergo racemization during SN1 solvolysis.',
  },
  {
    id: 'sec-b',
    label: 'Section B · 40 marks (5 × 8M)',
    prompt:
      '2. Compare Aldol condensation and Cannizzaro reaction with reagent conditions from Ch. 2.',
  },
  {
    id: 'sec-c',
    label: 'Section C · 40 marks (2 × 20M)',
    prompt:
      '3. Design a 4-step synthesis from aniline to p-bromoaniline using diazonium intermediates.',
  },
]);

const DEFAULT_FLASHCARDS = Object.freeze([
  {
    id: 'fc-1',
    tag: 'Organic Chemistry · Ch. 1',
    question: 'Why does an SN1 reaction produce a racemic mixture?',
    answer:
      'The planar carbocation intermediate allows nucleophilic attack equally from both faces (50:50 inversion and retention).',
    lastRating: 'good',
    mastered: true,
    reps: 1,
  },
  {
    id: 'fc-2',
    tag: 'Organic Chemistry · Ch. 2',
    question:
      'Which reagent converts a primary alcohol directly into an aldehyde without over-oxidation?',
    answer: 'PCC (Pyridinium chlorochromate) in anhydrous CH2Cl2 stops cleanly at the aldehyde.',
    lastRating: 'good',
    mastered: true,
    reps: 1,
  },
  {
    id: 'fc-3',
    tag: 'Organic Chemistry · Ch. 1',
    question: 'Why are polar aprotic solvents like DMSO ideal for SN2?',
    answer:
      'They solvate cations well while leaving the nucleophile unencumbered and highly reactive.',
    lastRating: 'easy',
    mastered: true,
    reps: 2,
  },
  {
    id: 'fc-4',
    tag: 'Organic Chemistry · Ch. 3',
    question: 'Why is an acetyl protecting group added before brominating aniline?',
    answer:
      'Acetanilide moderates ring activation so bromination stops at the mono-substituted para product instead of 2,4,6-tribromoaniline.',
    lastRating: null,
    mastered: false,
    reps: 0,
  },
  {
    id: 'fc-5',
    tag: 'Organic Chemistry · Ch. 4',
    question: 'What distinguishes reducing sugars from non-reducing sugars?',
    answer:
      'Reducing sugars retain a free hemiacetal or hemiketal group that opens to reduce Tollens or Fehling reagents.',
    lastRating: null,
    mastered: false,
    reps: 0,
  },
]);

function getStorage() {
  if (customStorageOverride) return customStorageOverride;
  return getPrefsStorage();
}

function readString(key) {
  try {
    const storage = getStorage();
    if (storage && typeof storage.getString === 'function') {
      const val = storage.getString(key);
      if (val !== undefined) return val;
    }
  } catch {
    // Fallback to in-memory store.
  }
  return memoryFallback.get(key);
}

function writeString(key, value) {
  memoryFallback.set(key, value);
  try {
    const storage = getStorage();
    if (storage && typeof storage.set === 'function') {
      storage.set(key, value);
    }
  } catch {
    // Keep in-memory fallback only.
  }
}

function removeKey(key) {
  memoryFallback.delete(key);
  try {
    const storage = getStorage();
    if (storage && typeof storage.remove === 'function') {
      storage.remove(key);
    }
  } catch {
    // Ignore storage removal errors.
  }
}

function readJson(key, fallback) {
  const raw = readString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  writeString(key, JSON.stringify(value));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function setStudyStorageForTests(storage) {
  customStorageOverride = storage;
}

export function resetStudyStore() {
  Object.values(KEYS).forEach((key) => removeKey(key));
}

// --- Syllabus Tracker ---

export function getSelectedExamId() {
  const saved = readString(KEYS.SELECTED_EXAM_ID);
  if (saved && EXAM_CATALOG.some((exam) => exam.id === saved)) {
    return saved;
  }
  return 'upsc';
}

export function setSelectedExamId(examId) {
  const valid = EXAM_CATALOG.some((exam) => exam.id === examId) ? examId : 'upsc';
  writeString(KEYS.SELECTED_EXAM_ID, valid);
  return valid;
}

export function getExamMeta(examId) {
  return EXAM_CATALOG.find((exam) => exam.id === examId) || EXAM_CATALOG[0];
}

function getAllSyllabusMap() {
  const stored = readJson(KEYS.SYLLABUS_STATE, null);
  if (stored && typeof stored === 'object') {
    return stored;
  }
  return clone(DEFAULT_SYLLABUS_TOPICS);
}

export function getSyllabusTopics(examId = getSelectedExamId()) {
  const map = getAllSyllabusMap();
  const list = map[examId];
  if (Array.isArray(list)) return clone(list);
  return clone(DEFAULT_SYLLABUS_TOPICS[examId] || DEFAULT_SYLLABUS_TOPICS.upsc);
}

export function toggleSyllabusTopic(examId, topicId) {
  const map = getAllSyllabusMap();
  const list = Array.isArray(map[examId])
    ? map[examId]
    : clone(DEFAULT_SYLLABUS_TOPICS[examId] || DEFAULT_SYLLABUS_TOPICS.upsc);
  const nextList = list.map((topic) =>
    topic.id === topicId ? { ...topic, completed: !topic.completed } : topic,
  );
  map[examId] = nextList;
  writeJson(KEYS.SYLLABUS_STATE, map);
  return clone(nextList);
}

export function addSyllabusTopics(examId, newTopics = []) {
  const map = getAllSyllabusMap();
  const list = Array.isArray(map[examId])
    ? map[examId]
    : clone(DEFAULT_SYLLABUS_TOPICS[examId] || DEFAULT_SYLLABUS_TOPICS.upsc);
  const validNew = newTopics
    .filter((item) => item && String(item.title || '').trim())
    .map((item, idx) => ({
      id: item.id || `${examId}-custom-${Date.now()}-${idx}`,
      title: String(item.title).trim(),
      subject: String(item.subject || 'Imported').trim(),
      meta: item.meta || `${item.subject || 'Imported'} · Added offline`,
      tone: 'default',
      completed: Boolean(item.completed),
    }));
  const nextList = [...list, ...validNew];
  map[examId] = nextList;
  writeJson(KEYS.SYLLABUS_STATE, map);
  return clone(nextList);
}

// --- Exam Prep ---

export function getExamPrepState() {
  const stored = readJson(KEYS.EXAM_PREP_STATE, null);
  if (stored && typeof stored === 'object' && Array.isArray(stored.units)) {
    return {
      ...clone(DEFAULT_EXAM_PREP_STATE),
      ...stored,
      maxMarks: clampMaxMarks(stored.maxMarks, 100),
    };
  }
  return clone(DEFAULT_EXAM_PREP_STATE);
}

export function saveExamPrepState(patch = {}) {
  const current = getExamPrepState();
  const next = {
    ...current,
    ...patch,
    maxMarks:
      patch.maxMarks !== undefined
        ? clampMaxMarks(patch.maxMarks, current.maxMarks)
        : current.maxMarks,
  };
  writeJson(KEYS.EXAM_PREP_STATE, next);
  return next;
}

export function toggleExamPrepUnit(unitId) {
  const current = getExamPrepState();
  const nextUnits = current.units.map((unit) =>
    unit.id === unitId ? { ...unit, completed: !unit.completed } : unit,
  );
  return saveExamPrepState({ units: nextUnits });
}

export function attachExamNote(attachment) {
  if (!attachment || !attachment.name) return getExamPrepState();
  const pageLabel = attachment.pageCount
    ? `${attachment.pageCount} pages · Indexed offline`
    : 'Indexed offline';
  return saveExamPrepState({
    attachedNote: {
      name: String(attachment.name),
      pageCount: Number(attachment.pageCount) || 1,
      summary: pageLabel,
      extractedText: String(attachment.extractedText || '').slice(0, 4000),
    },
  });
}

export function getExamReadinessSummary() {
  const state = getExamPrepState();
  return calculateExamReadiness(state.units, state.maxMarks);
}

// --- Mock Quiz & Results ---

export function getQuizQuestions(filterTopic = null) {
  const all = clone(DEFAULT_QUIZ_QUESTIONS);
  if (!filterTopic) return all;
  const targets = Array.isArray(filterTopic) ? filterTopic : [filterTopic];
  const normalized = new Set(targets.map((t) => String(t).toLowerCase()));
  const filtered = all.filter((q) => normalized.has(String(q.topic).toLowerCase()));
  return filtered.length > 0 ? filtered : all;
}

export function saveQuizResult({
  questions,
  answers,
  elapsedSeconds = 0,
  subjectName,
  maxMarks,
  weakThreshold,
}) {
  const prep = getExamPrepState();
  const resolvedSubject = subjectName || prep.subjectName || 'Organic Chemistry';
  const resolvedMaxMarks = maxMarks ?? prep.maxMarks ?? 100;
  const graded = gradeMockQuiz({
    questions,
    answers,
    maxMarks: resolvedMaxMarks,
    weakThreshold,
  });

  const record = {
    id: `quiz-${Date.now()}`,
    completedAt: Date.now(),
    subjectName: resolvedSubject,
    elapsedSeconds: Math.max(0, Math.floor(Number(elapsedSeconds) || 0)),
    ...graded,
  };

  const history = getQuizHistory();
  const nextHistory = [record, ...history].slice(0, 20);
  writeJson(KEYS.QUIZ_RESULTS_HISTORY, nextHistory);
  recordStudyActivity();
  return record;
}

export function getQuizHistory() {
  const list = readJson(KEYS.QUIZ_RESULTS_HISTORY, []);
  return Array.isArray(list) ? list : [];
}

export function getLatestQuizResult() {
  const history = getQuizHistory();
  if (history.length > 0) return history[0];
  // Fallback deterministic sample snapshot when visiting results directly
  const prep = getExamPrepState();
  return {
    id: 'quiz-preview',
    completedAt: Date.now(),
    subjectName: prep.subjectName,
    elapsedSeconds: 0,
    ...gradeMockQuiz({
      questions: DEFAULT_QUIZ_QUESTIONS,
      answers: { q1: 1, q2: 1, q3: 0, q4: 0, q5: 0 },
      maxMarks: prep.maxMarks,
    }),
  };
}

// --- Flashcards & Streaks ---

export function getFlashcards() {
  const stored = readJson(KEYS.FLASHCARDS_STATE, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return clone(DEFAULT_FLASHCARDS);
}

export function getStudyActivityDates() {
  const stored = readJson(KEYS.ACTIVITY_DATES, []);
  return Array.isArray(stored) ? stored : [];
}

export function recordStudyActivity(dateInput = new Date()) {
  const dayKey = toDayKey(dateInput);
  if (!dayKey) return getStudyActivityDates();
  const current = getStudyActivityDates();
  if (!current.includes(dayKey)) {
    const next = [...current, dayKey].sort();
    writeJson(KEYS.ACTIVITY_DATES, next);
    return next;
  }
  return current;
}

export function getStudyStreak(referenceDate = new Date()) {
  return calculateDailyStreak(getStudyActivityDates(), referenceDate);
}

export function rateFlashcard(cardId, rating, nowDate = new Date()) {
  const cards = getFlashcards();
  const nowMs = nowDate instanceof Date ? nowDate.getTime() : Number(nowDate) || Date.now();
  const nextCards = cards.map((card) =>
    card.id === cardId ? applyFlashcardRating(card, rating, nowMs) : card,
  );
  writeJson(KEYS.FLASHCARDS_STATE, nextCards);
  recordStudyActivity(nowDate);
  return {
    cards: nextCards,
    mastery: calculateFlashcardMastery(nextCards),
    streak: getStudyStreak(nowDate),
  };
}
