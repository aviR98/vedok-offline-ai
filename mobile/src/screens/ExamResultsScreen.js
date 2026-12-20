import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Award, Layers, RefreshCw } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import { getLatestQuizResult } from '../services/StudyStore';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { clampPercentage, formatDurationCompact } from '../utils/studyMath';
import { createExamResultsStyles } from './ExamResultsScreen.styles';
import { resolveStudyPalette } from './SyllabusTrackerScreen.styles';

export function ExamResultsScreen({ result: resultOverride = null }) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createExamResultsStyles(theme), [theme]);
  const palette = useMemo(() => resolveStudyPalette(theme), [theme]);

  const [storedResult] = useState(() => getLatestQuizResult());
  const result = resultOverride || storedResult;

  const pctStep = clampPercentage(result.percentage);
  const weakTopics = Array.isArray(result.weakTopics) ? result.weakTopics : [];
  const strongestName = result.strongestTopic?.topic;

  const handleBack = () => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/exam-mock-quiz');
    }
  };

  const handleExplainTopic = (topicName) => {
    triggerHaptic('light');
    router.push({
      pathname: '/(tabs)/chat',
      params: {
        docMode: 'student',
        prefill: `Explain ${topicName} in ${result.subjectName} clearly with worked examples from my study notes.`,
      },
    });
  };

  const handleRetakeWeakTopics = () => {
    triggerHaptic('light');
    const topicList = weakTopics.map((t) => t.topic).join('|');
    router.push({
      pathname: '/exam-mock-quiz',
      params: topicList ? { mode: 'quiz', topics: topicList } : { mode: 'quiz' },
    });
  };

  const handlePracticeFlashcards = () => {
    triggerHaptic('light');
    router.push('/flashcards');
  };

  const handleBackToChecklist = () => {
    triggerHaptic('light');
    router.push('/exam-prep');
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="results-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Mock Quiz"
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
          <Text style={styles.topTitle}>Test Results</Text>
          <Text numberOfLines={1} style={styles.topSubText}>
            {result.subjectName} · Graded offline
          </Text>
        </View>

        <View style={styles.topIconSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.scoreCard}>
          <Text testID="results-elapsed" style={styles.elapsedLabel}>
            Completed · {formatDurationCompact(result.elapsedSeconds)}
          </Text>

          <View style={styles.scoreRow}>
            <Text testID="results-score" style={styles.scoreValue}>
              {result.scaledScore} / {result.scaledMaxMarks}
            </Text>
            <View style={styles.pctBadge}>
              <Text testID="results-pct" style={styles.pctBadgeText}>
                {result.percentage}%
              </Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              testID="results-progress-bar"
              style={[styles.progressFill, styles[`progress${pctStep}`]]}
            />
          </View>

          <Text testID="results-summary" style={styles.summaryText}>
            {result.correct} of {result.total} questions correct
            {strongestName && result.correct > 0 ? ` · Strongest in ${strongestName}` : ''}
          </Text>
        </View>

        <View style={styles.sectionGroup}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>
            Weak topics to review
          </Text>

          {weakTopics.length === 0 ? (
            <View testID="results-all-strong" style={styles.allStrongCard}>
              <Icon icon={Award} size="md" color={palette.onPrimarySoft} />
              <Text style={styles.allStrongText}>
                All covered topics scored 75% or above. Review flashcards to lock them in.
              </Text>
            </View>
          ) : (
            <View style={styles.weakListCard}>
              {weakTopics.map((item, idx) => (
                <React.Fragment key={item.topic}>
                  {idx > 0 ? <View style={styles.rowDivider} /> : null}
                  <View testID={`weak-topic-row-${idx}`} style={styles.weakRow}>
                    <View style={styles.weakLeft}>
                      <Text style={styles.weakTopicTitle}>{item.topic}</Text>
                      <Text style={styles.weakTopicMeta}>
                        {item.correct} / {item.total} correct · {item.accuracy}% · {item.totalMarks}{' '}
                        marks
                      </Text>
                    </View>

                    <Pressable
                      testID={`weak-topic-explain-${idx}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Explain ${item.topic}`}
                      onPress={() => handleExplainTopic(item.topic)}
                      style={styles.explainBtn}
                    >
                      <Text style={styles.explainBtnText}>Explain</Text>
                    </Pressable>
                  </View>
                </React.Fragment>
              ))}
            </View>
          )}
        </View>

        <View style={styles.actionsStack}>
          <AppButton
            testID="results-retake-btn"
            title="Retake Weak Topics"
            variant="primary"
            icon={<Icon icon={RefreshCw} size="md" color={palette.onPrimary} />}
            onPress={handleRetakeWeakTopics}
          />
          <AppButton
            testID="results-flashcards-btn"
            title="Practice Flashcards"
            variant="secondary"
            icon={<Icon icon={Layers} size="md" color={palette.primary} />}
            onPress={handlePracticeFlashcards}
          />
          <AppButton
            testID="results-checklist-btn"
            title="Back to Exam Checklist"
            variant="ghost"
            onPress={handleBackToChecklist}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
