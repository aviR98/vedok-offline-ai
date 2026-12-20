import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, FileUp, Sparkles, WifiOff } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import { processDocumentAttachment, TEXT_DOC_TYPES } from '../services/AttachmentService';
import {
  addSyllabusTopics,
  EXAM_CATALOG,
  getExamMeta,
  getSelectedExamId,
  getSyllabusTopics,
  setSelectedExamId,
  toggleSyllabusTopic,
} from '../services/StudyStore';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { calculateSyllabusCompletion, clampPercentage } from '../utils/studyMath';
import { buildSyllabusPlanTask } from '../utils/toolPrompts';
import { createSyllabusTrackerStyles, resolveStudyPalette } from './SyllabusTrackerScreen.styles';

export function SyllabusTrackerScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createSyllabusTrackerStyles(theme), [theme]);
  const palette = useMemo(() => resolveStudyPalette(theme), [theme]);

  const [examId, setExamId] = useState(() => getSelectedExamId());
  const [topics, setTopics] = useState(() => getSyllabusTopics(getSelectedExamId()));
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [toast, setToast] = useState({ visible: false, message: '', tone: 'success' });
  const toolAi = useLocalToolAi();

  const examMeta = useMemo(() => getExamMeta(examId), [examId]);
  const completion = useMemo(() => calculateSyllabusCompletion(topics), [topics]);
  const pctStep = clampPercentage(completion.percentage);

  const visibleTopics = useMemo(() => {
    if (subjectFilter === 'All') return topics;
    return topics.filter((t) => t.subject === subjectFilter);
  }, [subjectFilter, topics]);

  const handleBack = () => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  };

  const handleSelectExam = (nextExamId) => {
    triggerHaptic('selection');
    const savedId = setSelectedExamId(nextExamId);
    setExamId(savedId);
    setTopics(getSyllabusTopics(savedId));
    setSubjectFilter('All');
  };

  const handleToggleTopic = (topicId) => {
    triggerHaptic('selection');
    const updated = toggleSyllabusTopic(examId, topicId);
    setTopics(updated);
  };

  const handleOpenTopicQa = (topic) => {
    triggerHaptic('light');
    router.push({
      pathname: '/(tabs)/chat',
      params: {
        docMode: 'student',
        prefill: `Quiz me with key concepts and practice questions for ${examMeta.label}: ${topic.title}.`,
      },
    });
  };

  const handleImportSyllabus = async () => {
    triggerHaptic('light');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: TEXT_DOC_TYPES,
        copyToCacheDirectory: true,
      });
      if (result?.canceled || !result?.assets?.length) return;
      const processed = await processDocumentAttachment(result.assets[0]);
      const lines = String(processed.extractedText || '')
        .split(/\r?\n/)
        .map((line) => line.replace(/^\[Page \d+\]\s*/, '').trim())
        .filter((line) => line.length >= 6)
        .slice(0, 5);

      if (lines.length === 0) {
        setToast({
          visible: true,
          message: `Imported ${processed.name}; no syllabus lines detected.`,
          tone: 'warning',
        });
        return;
      }

      const nextTopics = addSyllabusTopics(
        examId,
        lines.map((title) => ({ title: title.slice(0, 80), subject: 'Imported' })),
      );
      setTopics(nextTopics);
      setSubjectFilter('All');
      triggerHaptic('success');
      setToast({
        visible: true,
        message: `Added ${lines.length} topics from ${processed.name}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        visible: true,
        message: err?.message || 'Unable to import syllabus file offline.',
        tone: 'warning',
      });
    }
  };

  const subjectTabs = useMemo(() => {
    const base = new Set(examMeta.subjects || ['All']);
    topics.forEach((t) => {
      if (t.subject) base.add(t.subject);
    });
    return Array.from(base);
  }, [examMeta.subjects, topics]);

  const handleBuildRevisionPlan = async () => {
    triggerHaptic('selection');
    const task = buildSyllabusPlanTask({
      examLabel: examMeta.label,
      daysLeft: examMeta.daysLeft,
      completion,
      topics,
    });
    await toolAi.runTask(task);
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="syllabus-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to previous screen"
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
          <Text style={styles.topTitle}>Syllabus Tracker</Text>
          <View style={styles.topSubRow}>
            <Icon icon={WifiOff} size={12} color={palette.muted} />
            <Text style={styles.topSubText}>Competitive exam prep · Offline</Text>
          </View>
        </View>

        <Pressable
          testID="syllabus-import-btn"
          accessibilityRole="button"
          accessibilityLabel="Import syllabus file"
          onPress={handleImportSyllabus}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={FileUp} size="md" color={palette.onBackground} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipStrip}
        >
          {EXAM_CATALOG.map((exam) => {
            const active = exam.id === examId;
            return (
              <Pressable
                key={exam.id}
                testID={`exam-chip-${exam.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => handleSelectExam(exam.id)}
                style={[styles.examChip, active && styles.examChipActive]}
              >
                <Text style={[styles.examChipLabel, active && styles.examChipLabelActive]}>
                  {exam.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.progressCard}>
          <View style={styles.progressHeaderRow}>
            <Text testID="syllabus-stage-title" style={styles.progressTitle}>
              {examMeta.stageTitle}
            </Text>
            <Text testID="syllabus-progress-pct" style={styles.progressPct}>
              {completion.percentage}%
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              testID="syllabus-progress-bar"
              style={[styles.progressFill, styles[`progress${pctStep}`]]}
            />
          </View>

          <View style={styles.progressFooterRow}>
            <Text testID="syllabus-progress-count" style={styles.progressMeta}>
              {completion.completed} / {completion.total} topics
            </Text>
            <Text style={styles.progressMeta}>{examMeta.daysLeft} days to exam</Text>
          </View>
        </View>

        <AppButton
          testID="syllabus-ai-plan-btn"
          title="Suggest Revision Order"
          variant="secondary"
          loading={toolAi.loading}
          icon={<Icon icon={Sparkles} size="sm" color={palette.onSurface} />}
          onPress={handleBuildRevisionPlan}
        />

        {toolAi.loading || toolAi.result ? (
          <LocalAiResultCard
            testID="syllabus-ai-card"
            title="Revision Order"
            result={toolAi.result}
            streamText={toolAi.streamText}
            loading={toolAi.loading}
            hasModel={toolAi.hasModel}
            onCancel={toolAi.cancel}
            onOpenLibrary={toolAi.openLibrary}
          />
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipStrip}
        >
          {subjectTabs.map((subject) => {
            const active = subjectFilter === subject;
            return (
              <Pressable
                key={subject}
                testID={`subject-filter-${subject}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerHaptic('selection');
                  setSubjectFilter(subject);
                }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>
                  {subject}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sectionGroup}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>
            Topics &amp; revision
          </Text>

          <View style={styles.topicListCard}>
            {visibleTopics.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No topics under {subjectFilter} yet.</Text>
              </View>
            ) : (
              visibleTopics.map((topic, index) => (
                <React.Fragment key={topic.id}>
                  {index > 0 ? <View style={styles.rowDivider} /> : null}
                  <View style={styles.topicRow}>
                    <Pressable
                      testID={`syllabus-topic-${topic.id}`}
                      accessibilityRole="checkbox"
                      accessibilityLabel={topic.title}
                      accessibilityState={{ checked: Boolean(topic.completed) }}
                      onPress={() => handleToggleTopic(topic.id)}
                      style={styles.topicTouchArea}
                    >
                      <View style={[styles.checkbox, topic.completed && styles.checkboxChecked]}>
                        {topic.completed ? (
                          <Icon icon={Check} size={14} color={palette.onPrimary} />
                        ) : null}
                      </View>
                      <View style={styles.topicTextCol}>
                        <Text style={[styles.topicTitle, topic.completed && styles.topicTitleDone]}>
                          {topic.title}
                        </Text>
                        <Text
                          style={[
                            styles.topicMeta,
                            !topic.completed && topic.tone === 'warning' && styles.topicMetaWarning,
                          ]}
                        >
                          {topic.meta}
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      testID={`syllabus-qa-${topic.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Q and A for ${topic.title}`}
                      onPress={() => handleOpenTopicQa(topic)}
                      style={({ pressed }) => [styles.qaBadge, pressed && styles.qaBadgePressed]}
                    >
                      <Text style={styles.qaBadgeText}>Q&amp;A</Text>
                    </Pressable>
                  </View>
                </React.Fragment>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      <StatusToast
        visible={toast.visible}
        message={toast.message}
        tone={toast.tone}
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </ScreenContainer>
  );
}
