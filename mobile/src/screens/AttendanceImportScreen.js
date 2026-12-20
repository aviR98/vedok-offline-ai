import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowLeft,
  FileSpreadsheet,
  ShieldCheck,
  Sparkles,
  Table,
  Upload,
  WifiOff,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import {
  createSampleAttendanceSheet,
  getRecentSheets,
  getWorkingSheet,
  importAttendanceSheetFromUri,
  pickAndImportAttendanceSheet,
  saveWorkingSheet,
} from '../services/SpreadsheetService';
import { useTheme } from '../theme/ThemeProvider';
import { computeAttendanceStats } from '../utils/fieldMath';
import { triggerHaptic } from '../utils/haptics';
import { buildAttendanceTask } from '../utils/toolPrompts';
import { createAttendanceImportStyles } from './AttendanceImportScreen.styles';

const FALLBACK_RECENT_SHEETS = Object.freeze([
  {
    id: 'sample-grade-6b',
    name: 'Grade_6B_Attendance.xlsx',
    format: 'xlsx',
    studentCount: 6,
    sourceLabel: 'Direct write',
    timeLabel: '2m ago',
  },
  {
    id: 'sample-field-shift',
    name: 'Field_Team_Shift_Dec.csv',
    format: 'csv',
    studentCount: 14,
    sourceLabel: 'Direct write',
    timeLabel: 'Dec 18',
  },
  {
    id: 'sample-workshop',
    name: 'Workshop_Roster (Google Sheet)',
    format: 'xlsx',
    studentCount: 24,
    sourceLabel: 'Local copy',
    timeLabel: 'Dec 15',
  },
]);

export function AttendanceImportScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const styles = useMemo(() => createAttendanceImportStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimary = theme.colors.onPrimary || theme.colors.textInverse;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const toolAi = useLocalToolAi();
  const [recentSheets, setRecentSheets] = useState(() => {
    const saved = getRecentSheets();
    return saved.length > 0 ? saved : FALLBACK_RECENT_SHEETS;
  });

  useEffect(() => {
    if (typeof navigation?.setOptions === 'function') {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/profession-tools');
    }
  }, [router]);

  const handlePickFile = useCallback(async () => {
    setErrorMsg('');
    setBusy(true);
    triggerHaptic('light');
    try {
      const sheet = await pickAndImportAttendanceSheet();
      if (!sheet) return;
      const updated = getRecentSheets();
      if (updated.length > 0) setRecentSheets(updated);
      triggerHaptic('success');
      router.push('/attendance-tracker');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not open this spreadsheet.');
    } finally {
      setBusy(false);
    }
  }, [router]);

  const handleOpenRecent = useCallback(
    async (item) => {
      setErrorMsg('');
      triggerHaptic('selection');
      if (item.uri) {
        try {
          await importAttendanceSheetFromUri({
            uri: item.uri,
            name: item.name,
            mimeType: item.format === 'csv' ? 'text/csv' : undefined,
          });
          router.push('/attendance-tracker');
          return;
        } catch {
          // Fall through to local sample if file moved.
        }
      }
      const sample = createSampleAttendanceSheet(item.name, item.format === 'csv' ? 'csv' : 'xlsx');
      saveWorkingSheet(sample);
      router.push('/attendance-tracker');
    },
    [router],
  );

  const handleSummarizeActiveSheet = useCallback(async () => {
    triggerHaptic('selection');
    const activeSheet =
      getWorkingSheet() ||
      createSampleAttendanceSheet(
        recentSheets[0]?.name || 'Grade_6B_Attendance.xlsx',
        recentSheets[0]?.format === 'csv' ? 'csv' : 'xlsx',
      );
    const stats = computeAttendanceStats(activeSheet.rows || []);
    const task = buildAttendanceTask({
      mode: 'summary',
      sheetName: activeSheet.name,
      dateLabel: activeSheet.dateLabel || 'Today',
      rows: activeSheet.rows || [],
      stats,
    });
    await toolAi.runTask(task);
  }, [recentSheets, toolAi]);

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="att-import-top-bar" style={styles.topBar}>
        <Pressable
          testID="att-import-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={handleBack}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>

        <View style={styles.titleCenter}>
          <Text testID="att-import-header-title" style={styles.titleText}>
            Attendance Tracker
          </Text>
          <View style={styles.subtitleRow}>
            <Icon icon={WifiOff} size={14} color={mutedColor} />
            <Text style={styles.subtitleText}>Local · Updates file directly</Text>
          </View>
        </View>

        <View style={styles.navSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View testID="att-import-upload-card" style={styles.uploadCard}>
          <View style={styles.uploadIconBox}>
            <Icon icon={FileSpreadsheet} size="lg" color={onPrimarySoft} />
          </View>

          <View style={styles.uploadTextGroup}>
            <Text style={styles.uploadTitle}>Attach an attendance sheet</Text>
            <Text style={styles.uploadBody}>
              Mark Present, Absent, or Late in an interactive window. Changes save straight back to
              your file.
            </Text>
          </View>

          <View style={styles.formatsRow}>
            <View style={styles.formatPill}>
              <Text style={styles.formatPillText}>Excel .xlsx</Text>
            </View>
            <View style={styles.formatPill}>
              <Text style={styles.formatPillText}>Google Sheets</Text>
            </View>
            <View style={styles.formatPill}>
              <Text style={styles.formatPillText}>CSV .csv</Text>
            </View>
          </View>

          <AppButton
            testID="att-import-upload-btn"
            title="Upload Excel, Sheet, or CSV"
            loading={busy}
            icon={<Icon icon={Upload} size="md" color={onPrimary} />}
            onPress={handlePickFile}
            style={styles.uploadBtn}
          />

          {errorMsg ? (
            <Text testID="att-import-error" style={styles.errorText}>
              {errorMsg}
            </Text>
          ) : null}
        </View>

        <GroupedList testID="att-import-recent-list" label="Recent local sheets">
          {recentSheets.map((item) => {
            const countLabel =
              item.format === 'csv'
                ? `${item.studentCount} members · ${item.sourceLabel || 'Direct write'}`
                : `${item.studentCount} students · ${item.sourceLabel || 'Direct write'}`;
            const isSheetTable = String(item.name).includes('Google Sheet');

            return (
              <ListRow
                key={item.id || item.name}
                testID={`att-import-recent-${item.id || item.name}`}
                title={item.name}
                subtitle={countLabel}
                value={item.timeLabel || 'Saved'}
                valueMono
                icon={isSheetTable ? Table : FileSpreadsheet}
                iconColor={theme.colors.primary}
                onPress={() => handleOpenRecent(item)}
              />
            );
          })}
        </GroupedList>

        <AppButton
          testID="att-import-ai-summary-btn"
          title="Summarize Latest Sheet"
          variant="secondary"
          loading={toolAi.loading}
          icon={<Icon icon={Sparkles} size="sm" color={theme.colors.text} />}
          onPress={handleSummarizeActiveSheet}
        />

        {toolAi.loading || toolAi.result ? (
          <LocalAiResultCard
            testID="att-import-ai-card"
            title="Latest Sheet Summary"
            result={toolAi.result}
            streamText={toolAi.streamText}
            loading={toolAi.loading}
            hasModel={toolAi.hasModel}
            onCancel={toolAi.cancel}
            onOpenLibrary={toolAi.openLibrary}
          />
        ) : null}

        <View style={styles.footerRow}>
          <Icon icon={ShieldCheck} size="sm" color={mutedColor} />
          <Text style={styles.footerText}>Works 100% offline · Never leaves this device</Text>
        </View>
      </ScrollView>

      <StatusToast
        testID="att-import-toast"
        visible={Boolean(errorMsg)}
        message={errorMsg}
        tone="danger"
        placement="bottom"
        style={styles.toastPosition}
        onDismiss={() => setErrorMsg('')}
      />
    </ScreenContainer>
  );
}
