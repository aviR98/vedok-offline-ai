import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  MessageSquare,
  Sparkles,
  WifiOff,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import {
  DEFAULT_MOCK_TEST_SECTIONS,
  getExamPrepState,
  getQuizQuestions,
  saveQuizResult,
} from '../services/StudyStore';
import { getActiveProfileId } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { clampPercentage, formatTimerClock, gradeMockQuiz } from '../utils/studyMath';
import { createExamMockQuizStyles } from './ExamMockQuizScreen.styles';
import { resolveStudyPalette } from './SyllabusTrackerScreen.styles';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const MODE_TABS = Object.freeze([
  { id: 'quiz', label: 'Mock Quiz' },
  { id: 'test', label: 'Mock Test' },
  { id: 'questionnaire', label: 'Mind Questionnaire' },
]);

function readSafeProfileId() {
  try {
    return getActiveProfileId();
  } catch {
    return 'standard';
  }
}

export function ExamMockQuizScreen({ profileId: profileIdOverride = null }) {
  const router = useRouter();
  const params = useLocalSearchParams?.() || {};
  const theme = useTheme();
  const styles = useMemo(() => createExamMockQuizStyles(theme), [theme]);
  const palette = useMemo(() => resolveStudyPalette(theme), [theme]);
  const isKidMode = (profileIdOverride || readSafeProfileId()) === 'kid';

  const prepState = useMemo(() => getExamPrepState(), []);
  const subjectName =
    typeof params.subject === 'string' && params.subject ? params.subject : prepState.subjectName;
  const initialTab =
    params.mode === 'test' || params.mode === 'questionnaire' ? params.mode : 'quiz';

  const topicFilter = useMemo(() => {
    if (typeof params.topics === 'string' && params.topics.trim()) {
      return params.topics
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (typeof params.topic === 'string' && params.topic.trim()) {
      return params.topic.trim();
    }
    return null;
  }, [params.topic, params.topics]);

  const questions = useMemo(() => getQuizQuestions(topicFilter), [topicFilter]);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [drillReasoning, setDrillReasoning] = useState('');
  const toolAi = useLocalToolAi();

  useEffect(() => {
    if (activeTab !== 'quiz') return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeTab]);

  const currentQuestion = questions[currentIndex] || questions[0];
  const selectedOption = currentQuestion ? answers[currentQuestion.id] : undefined;
  const hasSelectedCurrent = selectedOption !== undefined && selectedOption !== null;

  const liveGrade = useMemo(
    () => gradeMockQuiz({ questions, answers, maxMarks: prepState.maxMarks }),
    [questions, answers, prepState.maxMarks],
  );
  const progressPct = clampPercentage(
    questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0,
  );

  const handleBack = () => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/exam-prep');
    }
  };

  const handleSelectOption = (optIndex) => {
    if (!currentQuestion) return;
    triggerHaptic('selection');
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optIndex,
    }));
  };

  const handlePrev = () => {
    triggerHaptic('light');
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    triggerHaptic('light');
    setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
  };

  const handleFinishAndGrade = () => {
    triggerHaptic('success');
    saveQuizResult({
      questions,
      answers,
      elapsedSeconds,
      subjectName,
      maxMarks: prepState.maxMarks,
    });
    router.push('/exam-results');
  };

  const handleExplainCurrentInline = async () => {
    if (!currentQuestion) return;
    triggerHaptic('selection');
    await toolAi.runTask({
      taskId: 'exam-quiz-explain',
      systemPrompt:
        'Explain the correct quiz answer simply in 2 short sentences suitable for quick exam revision.',
      userPrompt: `Question: ${currentQuestion.question}\nKey answer: ${currentQuestion.explanation}`,
      maxTokens: 160,
      temperature: 0.25,
      profileId: isKidMode ? 'kid' : 'standard',
      fallbackFn: () => currentQuestion.explanation,
    });
  };

  const handleCheckDrillWithModel = () => {
    triggerHaptic('light');
    const note = drillReasoning.trim();
    const prompt = note
      ? `Check my answer for ${subjectName}: "Why does acetone slow down an SN1 reaction even though it is polar?" My reasoning: ${note}`
      : `Guide me step-by-step on why acetone slows down an SN1 reaction even though it is polar.`;
    router.push({
      pathname: '/(tabs)/chat',
      params: { docMode: 'student', prefill: prompt },
    });
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="quiz-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Exam Prep"
          onPress={handleBack}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnLeft,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={ArrowLeft} size="lg" color={palette.onBackground} />
        </Pressable>

        <View style={styles.topCenter}>
          <Text numberOfLines={1} style={styles.topTitle}>
            {subjectName}
          </Text>
          <View style={styles.topSubRow}>
            <Icon icon={WifiOff} size={12} color={palette.muted} />
            <Text style={styles.topSubText}>{prepState.maxMarks} marks · Offline model</Text>
          </View>
        </View>

        <Pressable
          testID="quiz-checklist-btn"
          accessibilityRole="button"
          accessibilityLabel="Open exam checklist"
          onPress={() => router.push('/exam-prep')}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={ListChecks} size="md" color={palette.onBackground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.modeTabsRow}
        >
          {MODE_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                testID={`quiz-mode-tab-${tab.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerHaptic('selection');
                  setActiveTab(tab.id);
                }}
                style={[styles.modeTabChip, active && styles.modeTabChipActive]}
              >
                <Text style={[styles.modeTabLabel, active && styles.modeTabLabelActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {activeTab === 'quiz' && currentQuestion ? (
          <View testID="quiz-panel-quiz" style={styles.panelWrap}>
            <View style={styles.statusStrip}>
              <Text testID="quiz-question-counter" style={styles.statusMeta}>
                Question {currentIndex + 1} of {questions.length} · {currentQuestion.marks} marks
              </Text>
              <View style={styles.statusTimerRow}>
                <Text testID="quiz-timer" style={styles.statusMeta}>
                  {formatTimerClock(elapsedSeconds)}
                </Text>
                <Text testID="quiz-live-score" style={styles.statusScore}>
                  Score: {liveGrade.correct} / {liveGrade.answered}
                </Text>
              </View>
            </View>

            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, styles[`progress${progressPct}`]]} />
            </View>

            <View style={styles.questionCard}>
              <Text style={styles.sourceRef}>{currentQuestion.sourceRef}</Text>
              <Text testID="quiz-question-text" style={styles.questionText}>
                {currentQuestion.question}
              </Text>

              <View style={styles.optionsList}>
                {currentQuestion.options.map((optText, idx) => {
                  const selected = selectedOption === idx;
                  return (
                    <Pressable
                      key={`${currentQuestion.id}-opt-${idx}`}
                      testID={`quiz-option-${idx}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => handleSelectOption(idx)}
                      style={[styles.optionBtn, selected && styles.optionBtnSelected]}
                    >
                      <Text style={[styles.optionLetter, selected && styles.optionLetterSelected]}>
                        {OPTION_LETTERS[idx] || String(idx + 1)}
                      </Text>
                      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                        {optText}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {hasSelectedCurrent ? (
              <View testID="quiz-explanation-box" style={styles.explanationBox}>
                <View style={styles.explanationHeader}>
                  <Icon icon={CheckCircle2} size="sm" color={palette.primary} />
                  <Text style={styles.explanationHeaderText}>
                    {isKidMode ? 'Step-by-step hint & answer' : 'Offline model answer key'}
                  </Text>
                </View>
                <Text style={styles.explanationBody}>{currentQuestion.explanation}</Text>
                <AppButton
                  testID="quiz-explain-ai-btn"
                  title="Explain Simply"
                  variant="secondary"
                  loading={toolAi.loading}
                  icon={<Icon icon={Sparkles} size="sm" color={palette.onSurface} />}
                  onPress={handleExplainCurrentInline}
                />
              </View>
            ) : null}

            {activeTab === 'quiz' && (toolAi.loading || toolAi.result) ? (
              <LocalAiResultCard
                testID="quiz-ai-card"
                title="Simple Explanation"
                result={toolAi.result}
                streamText={toolAi.streamText}
                loading={toolAi.loading}
                hasModel={toolAi.hasModel}
                onCancel={toolAi.cancel}
                onOpenLibrary={toolAi.openLibrary}
              />
            ) : null}

            <View style={styles.navRow}>
              <View style={styles.navBtnSlot}>
                <AppButton
                  testID="quiz-prev-btn"
                  title="Previous"
                  variant="secondary"
                  disabled={currentIndex === 0}
                  icon={<Icon icon={ChevronLeft} size="md" color={palette.onSurface} />}
                  onPress={handlePrev}
                />
              </View>
              <View style={styles.navBtnSlot}>
                <AppButton
                  testID="quiz-next-btn"
                  title="Next question"
                  variant="primary"
                  disabled={currentIndex >= questions.length - 1}
                  icon={<Icon icon={ChevronRight} size="md" color={palette.onPrimary} />}
                  onPress={handleNext}
                />
              </View>
            </View>

            <AppButton
              testID="quiz-submit-btn"
              title="Finish & Grade Offline"
              variant="secondary"
              icon={<Icon icon={CheckSquare} size="sm" color={palette.primary} />}
              onPress={handleFinishAndGrade}
            />
          </View>
        ) : null}

        {activeTab === 'test' ? (
          <View testID="quiz-panel-test" style={styles.panelWrap}>
            <View style={styles.testHeaderCard}>
              <View style={styles.testHeaderLeft}>
                <Text style={styles.testTitle}>Full {prepState.maxMarks}-Mark Paper</Text>
                <Text style={styles.testMeta}>3 sections · 180 min · Generated offline</Text>
              </View>
              <View style={styles.marksBadge}>
                <Text style={styles.marksBadgeText}>{prepState.maxMarks} M</Text>
              </View>
            </View>

            <View style={styles.sectionsListCard}>
              {DEFAULT_MOCK_TEST_SECTIONS.map((sec, idx) => (
                <React.Fragment key={sec.id}>
                  {idx > 0 ? <View style={styles.rowDivider} /> : null}
                  <View style={styles.sectionItemRow}>
                    <Text style={styles.sectionItemLabel}>{sec.label}</Text>
                    <Text style={styles.sectionItemPrompt}>{sec.prompt}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>
        ) : null}

        {activeTab === 'questionnaire' ? (
          <View testID="quiz-panel-questionnaire" style={styles.panelWrap}>
            <View style={styles.questionCard}>
              <Text style={styles.drillTag}>Conceptual drill · Viva &amp; recall</Text>
              <Text style={styles.questionText}>
                Why does acetone slow down an SN1 reaction even though it is polar?
              </Text>
              <TextInput
                testID="quiz-drill-input"
                accessibilityLabel="Write your reasoning"
                multiline
                value={drillReasoning}
                onChangeText={setDrillReasoning}
                placeholder="Write your reasoning before checking the offline model…"
                placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
                style={styles.drillInput}
              />
              <AppButton
                testID="quiz-drill-check-btn"
                title="Check with Offline Model"
                variant="primary"
                icon={<Icon icon={MessageSquare} size="sm" color={palette.onPrimary} />}
                onPress={handleCheckDrillWithModel}
              />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}
