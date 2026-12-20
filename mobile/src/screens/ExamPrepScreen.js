import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  FileText,
  FileUp,
  HelpCircle,
  LockKeyhole,
  Play,
  Sparkles,
  WifiOff,
  Zap,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import { processDocumentAttachment, TEXT_DOC_TYPES } from '../services/AttachmentService';
import {
  attachExamNote,
  getExamPrepState,
  saveExamPrepState,
  toggleExamPrepUnit,
} from '../services/StudyStore';
import { getActiveProfileId } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { calculateExamReadiness, clampMaxMarks, clampPercentage } from '../utils/studyMath';
import { buildExamStudyPlanTask } from '../utils/toolPrompts';
import { createExamPrepStyles } from './ExamPrepScreen.styles';
import { resolveStudyPalette } from './SyllabusTrackerScreen.styles';

const PRACTICE_MODES = Object.freeze([
  {
    id: 'mock-test',
    routeMode: 'test',
    title: 'Mock Test',
    meta: '100 marks',
    icon: ClipboardCheck,
  },
  { id: 'mock-quiz', routeMode: 'quiz', title: 'Mock Quiz', meta: '5 MCQs', icon: Zap },
  {
    id: 'questionnaire',
    routeMode: 'questionnaire',
    title: 'Mind Drill',
    meta: 'Viva prompts',
    icon: HelpCircle,
  },
]);

function readSafeProfileId() {
  try {
    return getActiveProfileId();
  } catch {
    return 'standard';
  }
}

export function ExamPrepScreen({ profileId: profileIdOverride = null }) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createExamPrepStyles(theme), [theme]);
  const palette = useMemo(() => resolveStudyPalette(theme), [theme]);
  const isKidMode = (profileIdOverride || readSafeProfileId()) === 'kid';

  const [prepState, setPrepState] = useState(() => getExamPrepState());
  const [marksDraft, setMarksDraft] = useState(() => String(getExamPrepState().maxMarks));
  const [toast, setToast] = useState({ visible: false, message: '', tone: 'success' });
  const toolAi = useLocalToolAi();

  const readiness = useMemo(
    () => calculateExamReadiness(prepState.units, prepState.maxMarks),
    [prepState.units, prepState.maxMarks],
  );
  const pctStep = clampPercentage(readiness.percentage);

  const handleBack = () => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  };

  const handleSubjectChange = (text) => {
    const next = saveExamPrepState({ subjectName: text });
    setPrepState(next);
  };

  const handleMarksChange = (text) => {
    setMarksDraft(text);
    const parsed = Number(text);
    if (Number.isFinite(parsed) && parsed >= 10) {
      const next = saveExamPrepState({ maxMarks: clampMaxMarks(parsed, 100) });
      setPrepState(next);
    }
  };

  const handleToggleUnit = (unitId) => {
    triggerHaptic('selection');
    const next = toggleExamPrepUnit(unitId);
    setPrepState(next);
  };

  const handleSelectMode = (modeId) => {
    triggerHaptic('selection');
    const next = saveExamPrepState({ practiceMode: modeId });
    setPrepState(next);
  };

  const handlePickNotes = async () => {
    triggerHaptic('light');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: TEXT_DOC_TYPES,
        copyToCacheDirectory: true,
      });
      if (result?.canceled || !result?.assets?.length) return;
      const processed = await processDocumentAttachment(result.assets[0]);
      const next = attachExamNote(processed);
      setPrepState(next);
      triggerHaptic('success');
      setToast({
        visible: true,
        message: `Attached ${processed.name} offline.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        visible: true,
        message: err?.message || 'Unable to attach study notes.',
        tone: 'warning',
      });
    }
  };

  const handleStartPractice = (topicFilter = null) => {
    triggerHaptic('light');
    const selectedMode =
      PRACTICE_MODES.find((m) => m.id === prepState.practiceMode) || PRACTICE_MODES[1];
    const params = {
      mode: topicFilter ? 'quiz' : selectedMode.routeMode,
      subject: prepState.subjectName || 'Organic Chemistry',
    };
    if (topicFilter) {
      params.topic = topicFilter;
    }
    router.push({ pathname: '/exam-mock-quiz', params });
  };

  const handleBuildStudyPlan = async () => {
    triggerHaptic('selection');
    const task = buildExamStudyPlanTask({
      subjectName: prepState.subjectName,
      maxMarks: prepState.maxMarks,
      readiness,
      units: prepState.units,
    });
    await toolAi.runTask(task);
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="exam-prep-back-btn"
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
          <Text style={styles.topTitle}>Exam Prep</Text>
          <View style={styles.topSubRow}>
            <Icon icon={WifiOff} size={12} color={palette.muted} />
            <Text style={styles.topSubText}>Offline checklist &amp; practice</Text>
          </View>
        </View>

        <Pressable
          testID="exam-prep-upload-btn"
          accessibilityRole="button"
          accessibilityLabel="Upload study notes"
          onPress={handlePickNotes}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={FileUp} size="md" color={palette.onBackground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {isKidMode ? (
          <View testID="exam-prep-kid-banner" style={styles.kidBanner}>
            <Icon icon={LockKeyhole} size="sm" color={palette.primary} />
            <Text style={styles.kidBannerText}>
              Kid Tutor Mode: Check off one small unit at a time and use hints when stuck.
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.setupRow}>
            <View style={styles.subjectCol}>
              <Text style={styles.fieldLabel}>Subject name</Text>
              <TextInput
                testID="exam-prep-subject-input"
                accessibilityLabel="Subject name"
                value={prepState.subjectName}
                onChangeText={handleSubjectChange}
                placeholder="Subject name"
                placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
                style={styles.textInput}
              />
            </View>
            <View style={styles.marksCol}>
              <Text style={styles.fieldLabel}>Max marks</Text>
              <TextInput
                testID="exam-prep-marks-input"
                accessibilityLabel="Max marks"
                value={marksDraft}
                onChangeText={handleMarksChange}
                keyboardType="numeric"
                placeholder="100"
                placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
                style={styles.marksInput}
              />
            </View>
          </View>

          <View style={styles.notesRow}>
            <View style={styles.notesLeft}>
              <View style={styles.notesIconWrap}>
                <Icon icon={FileText} size="md" color={palette.primary} />
              </View>
              <View style={styles.notesTextCol}>
                <Text testID="exam-prep-note-name" numberOfLines={1} style={styles.notesFileName}>
                  {prepState.attachedNote?.name}
                </Text>
                <Text style={styles.notesMeta}>{prepState.attachedNote?.summary}</Text>
              </View>
            </View>

            <Pressable
              testID="exam-prep-change-note-btn"
              accessibilityRole="button"
              accessibilityLabel="Change attached study notes"
              onPress={handlePickNotes}
              style={({ pressed }) => [styles.changeBtn, pressed && styles.changeBtnPressed]}
            >
              <Text style={styles.changeBtnText}>Change</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.readinessHeader}>
            <Text style={styles.readinessTitle}>Exam readiness</Text>
            <Text testID="exam-readiness-pct" style={styles.readinessPct}>
              {readiness.percentage}%
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              testID="exam-readiness-bar"
              style={[styles.progressFill, styles[`progress${pctStep}`]]}
            />
          </View>

          <Text testID="exam-marks-covered" style={styles.readinessMarks}>
            {readiness.scaledMarks} / {readiness.maxMarks} marks · {readiness.completedUnits} of{' '}
            {readiness.totalUnits} units
          </Text>
        </View>

        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionLabel}>
              Checklist from your notes
            </Text>
            <Text style={styles.sectionMeta}>Auto-extracted</Text>
          </View>

          <View style={styles.checklistCard}>
            {prepState.units.map((unit, index) => (
              <React.Fragment key={unit.id}>
                {index > 0 ? <View style={styles.rowDivider} /> : null}
                <View style={styles.unitRow}>
                  <Pressable
                    testID={`exam-unit-${unit.id}`}
                    accessibilityRole="checkbox"
                    accessibilityLabel={unit.title}
                    accessibilityState={{ checked: Boolean(unit.completed) }}
                    onPress={() => handleToggleUnit(unit.id)}
                    style={styles.unitTouchArea}
                  >
                    <View style={[styles.checkbox, unit.completed && styles.checkboxChecked]}>
                      {unit.completed ? (
                        <Icon icon={Check} size={14} color={palette.onPrimary} />
                      ) : null}
                    </View>
                    <View style={styles.unitTextCol}>
                      <Text style={[styles.unitTitle, unit.completed && styles.unitTitleDone]}>
                        {unit.title}
                      </Text>
                      <Text
                        style={[
                          styles.unitMeta,
                          !unit.completed && unit.tone === 'warning' && styles.unitMetaWarning,
                        ]}
                      >
                        {unit.marks} marks · {unit.chapter} ·{' '}
                        {unit.completed ? 'Revised' : unit.status}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    testID={`exam-unit-quiz-${unit.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Quiz on ${unit.title}`}
                    onPress={() => handleStartPractice(unit.title)}
                    style={styles.quizBadge}
                  >
                    <Text style={styles.quizBadgeText}>Quiz</Text>
                  </Pressable>
                </View>
              </React.Fragment>
            ))}
          </View>
        </View>

        <View style={styles.sectionGroup}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>
            Sharpen your mind
          </Text>

          <View style={styles.modeRow}>
            {PRACTICE_MODES.map((mode) => {
              const active = prepState.practiceMode === mode.id;
              return (
                <Pressable
                  key={mode.id}
                  testID={`practice-mode-${mode.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => handleSelectMode(mode.id)}
                  style={[styles.modeCard, active && styles.modeCardActive]}
                >
                  <Icon
                    icon={mode.icon}
                    size="md"
                    color={active ? palette.onPrimarySoft : palette.primary}
                  />
                  <Text style={[styles.modeTitle, active && styles.modeTitleActive]}>
                    {mode.title}
                  </Text>
                  <Text style={styles.modeMeta}>{mode.meta}</Text>
                </Pressable>
              );
            })}
          </View>

          <AppButton
            testID="exam-prep-start-btn"
            title="Generate Offline Practice"
            variant="primary"
            icon={<Icon icon={Play} size="md" color={palette.onPrimary} />}
            onPress={() => handleStartPractice(null)}
          />

          <AppButton
            testID="exam-prep-ai-plan-btn"
            title="Build Study Plan"
            variant="secondary"
            loading={toolAi.loading}
            icon={<Icon icon={Sparkles} size="md" color={palette.onSurface} />}
            onPress={handleBuildStudyPlan}
          />

          {toolAi.loading || toolAi.result ? (
            <LocalAiResultCard
              testID="exam-prep-ai-card"
              title="Revision Plan"
              result={toolAi.result}
              streamText={toolAi.streamText}
              loading={toolAi.loading}
              hasModel={toolAi.hasModel}
              onCancel={toolAi.cancel}
              onOpenLibrary={toolAi.openLibrary}
            />
          ) : null}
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
