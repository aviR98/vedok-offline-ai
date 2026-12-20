import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as DocumentPicker from 'expo-document-picker';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { SyllabusTrackerScreen } from '../src/screens/SyllabusTrackerScreen';
import { ExamPrepScreen } from '../src/screens/ExamPrepScreen';
import { ExamMockQuizScreen } from '../src/screens/ExamMockQuizScreen';
import { ExamResultsScreen } from '../src/screens/ExamResultsScreen';
import { FlashcardsScreen } from '../src/screens/FlashcardsScreen';
import {
  getExamPrepState,
  getFlashcards,
  getLatestQuizResult,
  getSelectedExamId,
  getStudyStreak,
  getSyllabusTopics,
  rateFlashcard,
  resetStudyStore,
  saveQuizResult,
  setStudyStorageForTests,
  toggleSyllabusTopic,
} from '../src/services/StudyStore';
import { setPrefsStorageForTests } from '../src/storage/mmkv';
import {
  applyFlashcardRating,
  calculateDailyStreak,
  calculateExamReadiness,
  calculateFlashcardMastery,
  calculateSubjectBreakdown,
  calculateSyllabusCompletion,
  clampMaxMarks,
  clampPercentage,
  formatDurationCompact,
  formatTimerClock,
  getWeakTopics,
  gradeMockQuiz,
  toDayKey,
} from '../src/utils/studyMath';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockRouteParams = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockRouteParams,
}));

jest.mock('../src/services/AttachmentService', () => ({
  TEXT_DOC_TYPES: ['text/plain', 'application/pdf'],
  processDocumentAttachment: jest.fn(async (asset) => ({
    name: asset?.name || 'Notes.pdf',
    pageCount: 12,
    extractedText: '[Page 1]\nChemical Kinetics\nElectrochemistry\nCoordination Compounds',
  })),
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
    __map: map,
  };
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  const children = node.children || [];
  return children.map(collectText).join('');
}

const mountedTrees = [];

async function renderWithTheme(element, { preference = 'light', profileId = 'standard' } = {}) {
  let tree;
  await act(async () => {
    tree = renderer.create(
      React.createElement(
        ThemeProvider,
        { initialPreference: preference, activeProfileId: profileId },
        element,
      ),
    );
  });
  mountedTrees.push(tree);
  return tree;
}

afterEach(async () => {
  while (mountedTrees.length > 0) {
    const tree = mountedTrees.pop();
    await act(async () => {
      tree?.unmount();
    });
  }
});

describe('M3 Study Pure JS Math (studyMath.js)', () => {
  it('computes syllabus completion percentage and edge cases', () => {
    expect(calculateSyllabusCompletion([])).toEqual({
      total: 0,
      completed: 0,
      remaining: 0,
      percentage: 0,
    });
    expect(calculateSyllabusCompletion(null).percentage).toBe(0);

    const res = calculateSyllabusCompletion([
      { id: '1', subject: 'Polity', completed: true },
      { id: '2', subject: 'Polity', completed: false },
      { id: '3', subject: 'History', completed: true },
    ]);
    expect(res).toEqual({ total: 3, completed: 2, remaining: 1, percentage: 67 });

    const breakdown = calculateSubjectBreakdown([
      { id: '1', subject: 'Polity', completed: true },
      { id: '2', subject: 'Polity', completed: false },
      { id: '3', subject: 'History', completed: true },
    ]);
    expect(breakdown).toEqual([
      { subject: 'Polity', total: 2, completed: 1, percentage: 50 },
      { subject: 'History', total: 1, completed: 1, percentage: 100 },
    ]);
  });

  it('computes weighted exam readiness and clamps maxMarks safely', () => {
    expect(clampMaxMarks('abc', 100)).toBe(100);
    expect(clampMaxMarks(-5, 100)).toBe(100);
    expect(clampMaxMarks(4, 100)).toBe(10);
    expect(clampMaxMarks(999, 100)).toBe(500);
    expect(clampPercentage(-10)).toBe(0);
    expect(clampPercentage(140)).toBe(100);

    expect(calculateExamReadiness([], 200)).toEqual({
      totalUnits: 0,
      completedUnits: 0,
      coveredWeight: 0,
      totalWeight: 0,
      maxMarks: 200,
      scaledMarks: 0,
      percentage: 0,
    });

    const readiness = calculateExamReadiness(
      [
        { id: 'u1', marks: 25, completed: true },
        { id: 'u2', marks: 25, completed: false },
        { id: 'u3', marks: 50, completed: true },
      ],
      200,
    );
    expect(readiness.percentage).toBe(75);
    expect(readiness.scaledMarks).toBe(150);
    expect(readiness.completedUnits).toBe(2);
  });

  it('grades mock quizzes deterministically and sorts weak topics ascending', () => {
    const empty = gradeMockQuiz({ questions: [], answers: {} });
    expect(empty.total).toBe(0);
    expect(empty.percentage).toBe(0);
    expect(empty.weakTopics).toEqual([]);

    const questions = [
      { id: 'q1', topic: 'Optics', marks: 10, correctIndex: 1 },
      { id: 'q2', topic: 'Optics', marks: 10, correctIndex: 0 },
      { id: 'q3', topic: 'Thermo', marks: 10, correctIndex: 2 },
      { id: 'q4', topic: 'Thermo', marks: 10, correctIndex: 1 },
      { id: 'q5', topic: 'Kinematics', marks: 10, correctIndex: 3 },
    ];
    // Optics: 1/2 (50%), Thermo: 0/2 (0%), Kinematics: 1/1 (100%)
    const graded = gradeMockQuiz({
      questions,
      answers: { q1: 1, q2: 2, q3: 0, q5: 3 },
      maxMarks: 100,
    });

    expect(graded.total).toBe(5);
    expect(graded.answered).toBe(4);
    expect(graded.unanswered).toBe(1);
    expect(graded.correct).toBe(2);
    expect(graded.incorrect).toBe(2);
    expect(graded.percentage).toBe(40);
    expect(graded.scaledScore).toBe(40);
    expect(graded.strongestTopic.topic).toBe('Kinematics');
    expect(graded.weakTopics.map((t) => [t.topic, t.accuracy])).toEqual([
      ['Thermo', 0],
      ['Optics', 50],
    ]);

    expect(getWeakTopics(graded.topicBreakdown, 40).map((t) => t.topic)).toEqual(['Thermo']);
  });

  it('computes flashcard ratings, mastery, daily streaks, and time formatting', () => {
    const baseCard = { id: 'c1', mastered: false, reps: 0 };
    const goodCard = applyFlashcardRating(baseCard, 'good', 1000);
    expect(goodCard.mastered).toBe(true);
    expect(goodCard.reps).toBe(1);

    const easyCard = applyFlashcardRating(goodCard, 'easy', 2000);
    expect(easyCard.mastered).toBe(true);
    expect(easyCard.reps).toBe(2);

    const againCard = applyFlashcardRating(easyCard, 'again', 3000);
    expect(againCard.mastered).toBe(false);
    expect(againCard.reps).toBe(0);

    const mastery = calculateFlashcardMastery([goodCard, easyCard, againCard]);
    expect(mastery).toEqual({
      total: 3,
      mastered: 2,
      due: 1,
      percentage: 67,
      byRating: { again: 1, good: 1, easy: 1, unseen: 0 },
    });
    expect(calculateFlashcardMastery([]).percentage).toBe(0);

    expect(toDayKey('2026-02-30')).toBeNull();
    expect(toDayKey('2026-12-20')).toBe('2026-12-20');

    const activeStreak = calculateDailyStreak(
      ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-20'],
      '2026-12-20',
    );
    expect(activeStreak.currentStreak).toBe(3);
    expect(activeStreak.longestStreak).toBe(3);
    expect(activeStreak.activeToday).toBe(true);

    const yesterdayGrace = calculateDailyStreak(['2026-12-18', '2026-12-19'], '2026-12-20');
    expect(yesterdayGrace.currentStreak).toBe(2);
    expect(yesterdayGrace.activeToday).toBe(false);

    const broken = calculateDailyStreak(['2026-12-15', '2026-12-16'], '2026-12-20');
    expect(broken.currentStreak).toBe(0);
    expect(broken.longestStreak).toBe(2);

    expect(formatDurationCompact(760)).toBe('12m 40s');
    expect(formatDurationCompact(9)).toBe('0m 09s');
    expect(formatTimerClock(65)).toBe('01:05');
  });
});

describe('M3 StudyStore persistence & fallback', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const mem = makeMemoryStorage();
    setPrefsStorageForTests(mem);
    setStudyStorageForTests(null);
    resetStudyStore();
  });

  it('persists syllabus progress, quiz results, and flashcard streaks in MMKV and falls back safely', () => {
    expect(getSelectedExamId()).toBe('upsc');
    const updatedTopics = toggleSyllabusTopic('upsc', 'upsc-4');
    expect(updatedTopics.find((t) => t.id === 'upsc-4').completed).toBe(true);
    expect(getSyllabusTopics('upsc').find((t) => t.id === 'upsc-4').completed).toBe(true);

    const saved = saveQuizResult({
      questions: [
        { id: 'a', topic: 'T1', marks: 10, correctIndex: 0 },
        { id: 'b', topic: 'T2', marks: 10, correctIndex: 1 },
      ],
      answers: { a: 0, b: 0 },
      elapsedSeconds: 95,
      subjectName: 'Physics',
      maxMarks: 100,
    });
    expect(saved.percentage).toBe(50);
    expect(getLatestQuizResult().subjectName).toBe('Physics');

    const rated = rateFlashcard('fc-4', 'easy', new Date('2026-12-20T08:00:00Z'));
    expect(rated.mastery.mastered).toBe(4);
    expect(getStudyStreak(new Date('2026-12-20T08:00:00Z')).currentStreak).toBe(1);
    expect(getFlashcards().find((c) => c.id === 'fc-4').mastered).toBe(true);

    // Fallback when MMKV throws
    setStudyStorageForTests({
      getString: () => {
        throw new Error('MMKV locked');
      },
      set: () => {
        throw new Error('MMKV locked');
      },
      remove: () => {
        throw new Error('MMKV locked');
      },
    });
    expect(getExamPrepState().subjectName).toBe('Organic Chemistry');
  });
});

describe('M3 Study Screens & Theme Modes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    setPrefsStorageForTests(makeMemoryStorage());
    setStudyStorageForTests(null);
    resetStudyStore();
  });

  it('SyllabusTrackerScreen switches exams, toggles topics, filters, and imports notes', async () => {
    const tree = await renderWithTheme(React.createElement(SyllabusTrackerScreen));
    expect(collectText(tree.root.findByProps({ testID: 'syllabus-progress-pct' }))).toBe('50%');
    expect(collectText(tree.root.findByProps({ testID: 'syllabus-progress-count' }))).toBe(
      '3 / 6 topics',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'syllabus-topic-upsc-4' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'syllabus-progress-pct' }))).toBe('67%');

    await act(async () => {
      tree.root.findByProps({ testID: 'exam-chip-jee' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'syllabus-stage-title' }))).toBe(
      'Physics, Chemistry & Maths',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'subject-filter-Physics' }).props.onPress();
    });
    expect(tree.root.findAllByProps({ testID: 'syllabus-topic-jee-2' })).toHaveLength(0);

    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///notes.txt', name: 'JEE_Plan.txt' }],
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'syllabus-import-btn' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'syllabus-progress-count' }))).toContain(
      '/ 7 topics',
    );
  });

  it('ExamPrepScreen updates readiness, edits marks/subject, attaches notes, and starts quiz in Kid mode', async () => {
    const tree = await renderWithTheme(React.createElement(ExamPrepScreen, { profileId: 'kid' }), {
      preference: 'dark',
      profileId: 'standard',
    });

    expect(tree.root.findByProps({ testID: 'exam-prep-kid-banner' })).toBeTruthy();
    expect(collectText(tree.root.findByProps({ testID: 'exam-readiness-pct' }))).toBe('65%');

    await act(async () => {
      tree.root.findByProps({ testID: 'exam-unit-unit-biomolecules' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'exam-readiness-pct' }))).toBe('80%');

    await act(async () => {
      tree.root.findByProps({ testID: 'exam-prep-marks-input' }).props.onChangeText('200');
    });
    expect(collectText(tree.root.findByProps({ testID: 'exam-marks-covered' }))).toContain(
      '160 / 200 marks',
    );

    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///chem.pdf', name: 'Organic_Summary.pdf' }],
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'exam-prep-change-note-btn' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'exam-prep-note-name' }))).toBe(
      'Organic_Summary.pdf',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'exam-prep-start-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/exam-mock-quiz',
      params: { mode: 'quiz', subject: 'Organic Chemistry' },
    });
  });

  it('ExamMockQuizScreen runs timer, scores MCQ selections, switches panels, and submits to /exam-results', async () => {
    jest.useFakeTimers();
    const tree = await renderWithTheme(React.createElement(ExamMockQuizScreen), {
      preference: 'elderHighContrast',
      profileId: 'elder',
    });

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(collectText(tree.root.findByProps({ testID: 'quiz-timer' }))).toBe('00:03');

    await act(async () => {
      tree.root.findByProps({ testID: 'quiz-option-1' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'quiz-explanation-box' })).toBeTruthy();
    expect(collectText(tree.root.findByProps({ testID: 'quiz-live-score' }))).toBe('Score: 1 / 1');

    await act(async () => {
      tree.root.findByProps({ testID: 'quiz-next-btn' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'quiz-question-counter' }))).toContain(
      'Question 2 of 5',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'quiz-mode-tab-test' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'quiz-panel-test' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'quiz-mode-tab-questionnaire' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'quiz-panel-questionnaire' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'quiz-mode-tab-quiz' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'quiz-submit-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/exam-results');
    expect(getLatestQuizResult().correct).toBe(1);
    jest.useRealTimers();
  });

  it('ExamResultsScreen renders score, sorted weak topics, and links to /flashcards', async () => {
    const mockResult = {
      subjectName: 'Organic Chemistry',
      elapsedSeconds: 125,
      scaledScore: 60,
      scaledMaxMarks: 100,
      percentage: 60,
      correct: 3,
      total: 5,
      strongestTopic: { topic: 'SN1 & SN2 Mechanisms', accuracy: 100 },
      weakTopics: [
        { topic: 'Biomolecules', correct: 0, total: 2, accuracy: 0, totalMarks: 20 },
        { topic: 'Amines', correct: 1, total: 2, accuracy: 50, totalMarks: 20 },
      ],
    };

    const tree = await renderWithTheme(
      React.createElement(ExamResultsScreen, { result: mockResult }),
      { preference: 'dark' },
    );

    expect(collectText(tree.root.findByProps({ testID: 'results-score' }))).toBe('60 / 100');
    expect(collectText(tree.root.findByProps({ testID: 'results-pct' }))).toBe('60%');
    expect(collectText(tree.root.findByProps({ testID: 'results-elapsed' }))).toBe(
      'Completed · 2m 05s',
    );
    expect(collectText(tree.root.findByProps({ testID: 'weak-topic-row-0' }))).toContain(
      'Biomolecules',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'results-flashcards-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/flashcards');

    await act(async () => {
      tree.root.findByProps({ testID: 'results-retake-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/exam-mock-quiz',
      params: { mode: 'quiz', topics: 'Biomolecules|Amines' },
    });
  });

  it('FlashcardsScreen flips card, rates Again/Good/Easy, updates mastery and streak', async () => {
    const tree = await renderWithTheme(React.createElement(FlashcardsScreen));

    expect(collectText(tree.root.findByProps({ testID: 'flashcards-mastery-count' }))).toBe(
      '3 / 5 mastered',
    );
    expect(tree.root.findAllByProps({ testID: 'flashcard-answer' })).toHaveLength(0);

    await act(async () => {
      tree.root.findByProps({ testID: 'flashcard-card' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'flashcard-answer' })).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'flashcard-rate-again' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'flashcards-mastery-count' }))).toBe(
      '2 / 5 mastered',
    );
    expect(collectText(tree.root.findByProps({ testID: 'flashcards-streak' }))).toContain(
      '1-day study streak',
    );

    // Rate remaining cards Easy/Good one turn at a time so cardIndex advances
    for (const btnId of [
      'flashcard-rate-good',
      'flashcard-rate-easy',
      'flashcard-rate-good',
      'flashcard-rate-easy',
      'flashcard-rate-easy',
    ]) {
      await act(async () => {
        tree.root.findByProps({ testID: btnId }).props.onPress();
      });
    }
    expect(collectText(tree.root.findByProps({ testID: 'flashcards-mastery-count' }))).toBe(
      '5 / 5 mastered',
    );
    expect(tree.root.findByProps({ testID: 'flashcards-complete-banner' })).toBeTruthy();
  });
});
