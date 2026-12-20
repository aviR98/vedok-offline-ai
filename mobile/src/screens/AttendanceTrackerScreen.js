import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Search,
  Share2,
  Sparkles,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import {
  createSampleAttendanceSheet,
  exportWorkingSheet,
  getWorkingSheet,
  saveWorkingSheet,
} from '../services/SpreadsheetService';
import { useTheme } from '../theme/ThemeProvider';
import { computeAttendanceStats } from '../utils/fieldMath';
import { triggerHaptic } from '../utils/haptics';
import { buildAttendanceTask } from '../utils/toolPrompts';
import { createAttendanceTrackerStyles } from './AttendanceTrackerScreen.styles';

const DATE_LABELS = Object.freeze(['Dec 17, 2026', 'Dec 18, 2026', 'Dec 19, 2026', 'Dec 20, 2026']);

export function AttendanceTrackerScreen({ initialSheet }) {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const styles = useMemo(() => createAttendanceTrackerStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimary = theme.colors.onPrimary || theme.colors.textInverse;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;

  const [sheet, setSheet] = useState(
    () => initialSheet || getWorkingSheet() || createSampleAttendanceSheet(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [dateIndex, setDateIndex] = useState(2);
  const [syncStatus, setSyncStatus] = useState('Direct write · Saved locally');
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toolAi = useLocalToolAi();

  useEffect(() => {
    if (typeof navigation?.setOptions === 'function') {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const stats = useMemo(() => computeAttendanceStats(sheet.rows), [sheet.rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sheet.rows;
    return sheet.rows.filter(
      (row) =>
        String(row.name || '')
          .toLowerCase()
          .includes(q) ||
        String(row.rollNo || '')
          .toLowerCase()
          .includes(q),
    );
  }, [sheet.rows, searchQuery]);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/attendance-import');
    }
  }, [router]);

  const handleSetStatus = useCallback((rowId, nextStatus) => {
    triggerHaptic('selection');
    setSheet((prev) => {
      const nextRows = prev.rows.map((row) =>
        row.id === rowId ? { ...row, status: nextStatus } : row,
      );
      const nextSheet = { ...prev, rows: nextRows };
      saveWorkingSheet(nextSheet);
      setSyncStatus(`Updated ${prev.name} just now`);
      return nextSheet;
    });
  }, []);

  const handleMarkAllPresent = useCallback(() => {
    triggerHaptic('success');
    setSheet((prev) => {
      const nextRows = prev.rows.map((row) => ({ ...row, status: 'P' }));
      const nextSheet = { ...prev, rows: nextRows };
      saveWorkingSheet(nextSheet);
      setSyncStatus(`All marked Present · Saved to .${prev.format || 'xlsx'}`);
      return nextSheet;
    });
  }, []);

  const handleExport = useCallback(
    async ({ share = false, navigateBack = false } = {}) => {
      if (busy) return;
      setBusy(true);
      try {
        const result = await exportWorkingSheet(sheet, { share });
        setSyncStatus(`Saved ${result.fileName}`);
        setToastMsg(`Saved ${result.fileName} locally`);
        triggerHaptic('success');
        if (navigateBack) {
          router.replace('/attendance-import');
        }
      } catch (err) {
        setToastMsg(err?.message || 'Unable to export spreadsheet.');
      } finally {
        setBusy(false);
      }
    },
    [busy, router, sheet],
  );

  const currentDateLabel = DATE_LABELS[dateIndex] || sheet.dateLabel || 'Dec 19, 2026';

  const handleRunAttendanceAi = useCallback(
    async (mode) => {
      triggerHaptic('selection');
      const task = buildAttendanceTask({
        mode,
        sheetName: sheet.name,
        dateLabel: currentDateLabel,
        rows: sheet.rows,
        stats,
      });
      await toolAi.runTask(task);
    },
    [currentDateLabel, sheet.name, sheet.rows, stats, toolAi],
  );

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="att-tracker-top-bar" style={styles.topBar}>
        <Pressable
          testID="att-tracker-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Attendance files"
          onPress={handleBack}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>

        <View style={styles.titleCenter}>
          <Text testID="att-tracker-filename" numberOfLines={1} style={styles.titleText}>
            {sheet.name}
          </Text>
          <View style={styles.syncRow}>
            <Icon icon={CheckCircle2} size={12} color={theme.colors.primary} />
            <Text testID="att-tracker-sync-status" numberOfLines={1} style={styles.syncText}>
              {syncStatus}
            </Text>
          </View>
        </View>

        <Pressable
          testID="att-tracker-switch-btn"
          accessibilityRole="button"
          accessibilityLabel="Switch sheet"
          onPress={() => {
            triggerHaptic('light');
            router.push('/attendance-import');
          }}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={FileSpreadsheet} size="md" color={theme.colors.text} />
        </Pressable>
      </View>

      <View style={styles.summaryStrip}>
        <View style={styles.dateBarRow}>
          <View style={styles.dateStepper}>
            <Pressable
              testID="att-tracker-prev-day"
              accessibilityRole="button"
              accessibilityLabel="Previous day"
              onPress={() => {
                triggerHaptic('selection');
                setDateIndex((i) => Math.max(0, i - 1));
              }}
              style={styles.dateStepBtn}
            >
              <Icon icon={ChevronLeft} size="sm" color={theme.colors.text} />
            </Pressable>
            <Text testID="att-tracker-date" style={styles.dateLabel}>
              {currentDateLabel}
            </Text>
            <Pressable
              testID="att-tracker-next-day"
              accessibilityRole="button"
              accessibilityLabel="Next day"
              onPress={() => {
                triggerHaptic('selection');
                setDateIndex((i) => Math.min(DATE_LABELS.length - 1, i + 1));
              }}
              style={styles.dateStepBtn}
            >
              <Icon icon={ChevronRight} size="sm" color={theme.colors.text} />
            </Pressable>
          </View>

          <Pressable
            testID="att-tracker-all-present"
            accessibilityRole="button"
            accessibilityLabel="Mark all students present"
            onPress={handleMarkAllPresent}
            style={styles.allPresentBtn}
          >
            <Icon icon={CheckCheck} size="sm" color={onPrimarySoft} />
            <Text style={styles.allPresentText}>All Present</Text>
          </Pressable>
        </View>

        <View style={styles.countsGrid}>
          <View style={styles.countCardPresent}>
            <Text style={styles.countLabelPresent}>Present</Text>
            <Text testID="att-tracker-count-present" style={styles.countValuePresent}>
              {stats.presentCount}
            </Text>
          </View>
          <View style={styles.countCardAbsent}>
            <Text style={styles.countLabelAbsent}>Absent</Text>
            <Text testID="att-tracker-count-absent" style={styles.countValueAbsent}>
              {stats.absentCount}
            </Text>
          </View>
          <View style={styles.countCardLate}>
            <Text style={styles.countLabelLate}>Late</Text>
            <Text testID="att-tracker-count-late" style={styles.countValueLate}>
              {stats.lateCount}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.searchRow}>
          <Icon icon={Search} size="sm" color={mutedColor} />
          <TextInput
            testID="att-tracker-search"
            accessibilityLabel="Search student or roll number"
            placeholder="Search student or roll no…"
            placeholderTextColor={mutedColor}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
          <Text testID="att-tracker-percent" style={styles.percentText}>
            {`${stats.attendancePercent}%`}
          </Text>
        </View>

        <View testID="att-tracker-roster" style={styles.rosterList}>
          {filteredRows.length === 0 ? (
            <View style={styles.emptyRoster}>
              <Text style={styles.emptyRosterText}>No matching students found</Text>
            </View>
          ) : (
            filteredRows.map((row, idx) => (
              <React.Fragment key={row.id}>
                {idx > 0 ? <View style={styles.rowDivider} /> : null}
                <View testID={`att-row-${row.id}`} style={styles.rosterRow}>
                  <View style={styles.studentInfo}>
                    <Text style={styles.rollMono}>{row.rollNo}</Text>
                    <Text numberOfLines={1} style={styles.studentName}>
                      {row.name}
                    </Text>
                  </View>

                  <View style={styles.statusBtnGroup}>
                    <Pressable
                      testID={`att-btn-${row.id}-P`}
                      accessibilityRole="button"
                      accessibilityLabel={`Mark ${row.name} present`}
                      accessibilityState={{ selected: row.status === 'P' }}
                      onPress={() => handleSetStatus(row.id, 'P')}
                      style={[styles.statusBtn, row.status === 'P' && styles.statusBtnActiveP]}
                    >
                      <Text
                        style={[
                          styles.statusBtnText,
                          row.status === 'P' && styles.statusBtnTextActiveP,
                        ]}
                      >
                        P
                      </Text>
                    </Pressable>

                    <Pressable
                      testID={`att-btn-${row.id}-A`}
                      accessibilityRole="button"
                      accessibilityLabel={`Mark ${row.name} absent`}
                      accessibilityState={{ selected: row.status === 'A' }}
                      onPress={() => handleSetStatus(row.id, 'A')}
                      style={[styles.statusBtn, row.status === 'A' && styles.statusBtnActiveA]}
                    >
                      <Text
                        style={[
                          styles.statusBtnText,
                          row.status === 'A' && styles.statusBtnTextActiveA,
                        ]}
                      >
                        A
                      </Text>
                    </Pressable>

                    <Pressable
                      testID={`att-btn-${row.id}-L`}
                      accessibilityRole="button"
                      accessibilityLabel={`Mark ${row.name} late`}
                      accessibilityState={{ selected: row.status === 'L' }}
                      onPress={() => handleSetStatus(row.id, 'L')}
                      style={[styles.statusBtn, row.status === 'L' && styles.statusBtnActiveL]}
                    >
                      <Text
                        style={[
                          styles.statusBtnText,
                          row.status === 'L' && styles.statusBtnTextActiveL,
                        ]}
                      >
                        L
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </React.Fragment>
            ))
          )}
        </View>

        <View style={styles.aiActionsRow}>
          <AppButton
            testID="att-ai-summary-btn"
            title="Absent Summary"
            variant="secondary"
            loading={toolAi.loading}
            icon={<Icon icon={Sparkles} size="sm" color={theme.colors.text} />}
            onPress={() => handleRunAttendanceAi('summary')}
            style={styles.aiActionBtn}
          />
          <AppButton
            testID="att-ai-parent-btn"
            title="Parent Note"
            variant="secondary"
            disabled={toolAi.loading}
            onPress={() => handleRunAttendanceAi('parent')}
            style={styles.aiActionBtn}
          />
          <AppButton
            testID="att-ai-quiz-btn"
            title="Quick Quiz"
            variant="secondary"
            disabled={toolAi.loading}
            onPress={() => handleRunAttendanceAi('quiz')}
            style={styles.aiActionBtn}
          />
        </View>

        {toolAi.loading || toolAi.result ? (
          <LocalAiResultCard
            testID="att-ai-card"
            title="Attendance Assistant"
            result={toolAi.result}
            streamText={toolAi.streamText}
            loading={toolAi.loading}
            hasModel={toolAi.hasModel}
            onCancel={toolAi.cancel}
            onOpenLibrary={toolAi.openLibrary}
          />
        ) : null}
      </ScrollView>

      <View style={styles.footerBar}>
        <View style={styles.footerInfo}>
          <Text numberOfLines={1} style={styles.footerTitle}>
            Writes directly to .xlsx / .csv
          </Text>
          <Text style={styles.footerMeta}>Auto-saved locally</Text>
        </View>

        <View style={styles.footerActions}>
          <Pressable
            testID="att-tracker-export-btn"
            accessibilityRole="button"
            accessibilityLabel="Export and share sheet"
            disabled={busy}
            onPress={() => handleExport({ share: true, navigateBack: false })}
            style={styles.exportBtn}
          >
            <Icon icon={Share2} size="sm" color={theme.colors.text} />
            <Text style={styles.exportBtnText}>Export</Text>
          </Pressable>

          <AppButton
            testID="att-tracker-done-btn"
            title="Done"
            loading={busy}
            icon={<Icon icon={Check} size="sm" color={onPrimary} />}
            onPress={() => handleExport({ share: false, navigateBack: true })}
            style={styles.doneBtn}
          />
        </View>
      </View>

      <StatusToast
        testID="att-tracker-toast"
        visible={Boolean(toastMsg)}
        message={toastMsg}
        tone="success"
        placement="bottom"
        style={styles.toastPosition}
        onDismiss={() => setToastMsg('')}
      />
    </ScreenContainer>
  );
}
