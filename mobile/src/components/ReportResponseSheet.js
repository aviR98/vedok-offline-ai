import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { getPrefsStorage } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { ListRow } from './ListRow';

export const REPORT_REASONS = Object.freeze([
  { id: 'inaccurate', label: 'Inaccurate or misleading' },
  { id: 'unsafe', label: 'Unsafe or harmful advice' },
  { id: 'kid_inappropriate', label: 'Inappropriate for Kid Mode' },
  { id: 'other', label: 'Other issue' },
]);

const REPORTS_STORAGE_KEY = 'response_reports_json';
const MAX_SAVED_REPORTS = 50;

export function saveOfflineResponseReport(report) {
  try {
    const storage = getPrefsStorage();
    const raw = storage.getString(REPORTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? parsed : [];
    const next = [report, ...list].slice(0, MAX_SAVED_REPORTS);
    storage.set(REPORTS_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [report];
  }
}

export function ReportResponseSheet({ visible, message, activePackId = null, onSubmit, onClose }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const [reasonId, setReasonId] = useState(REPORT_REASONS[0].id);
  const [note, setNote] = useState('');
  const [prevKey, setPrevKey] = useState(`${Boolean(visible)}:${message?.id || ''}`);
  const currentKey = `${Boolean(visible)}:${message?.id || ''}`;

  if (prevKey !== currentKey) {
    setPrevKey(currentKey);
    if (visible) {
      setReasonId(REPORT_REASONS[0].id);
      setNote('');
    }
  }

  const handleSave = () => {
    triggerHaptic('success');
    const entry = {
      id: `report-${Date.now()}`,
      messageId: message?.id || null,
      modelId: message?.model_id || null,
      packId: activePackId || null,
      reason: reasonId,
      note: note.trim(),
      createdAt: Date.now(),
    };
    saveOfflineResponseReport(entry);
    onSubmit?.(entry);
    onClose?.();
  };

  return (
    <AppSheet
      testID="report-response-sheet"
      visible={Boolean(visible)}
      title="Report this answer"
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <AppButton
            testID="report-cancel-btn"
            title="Cancel"
            variant="secondary"
            onPress={onClose}
            style={styles.footerBtn}
          />
          <AppButton
            testID="report-save-btn"
            title="Save report"
            variant="primary"
            onPress={handleSave}
            style={styles.footerBtn}
          />
        </View>
      }
    >
      <Text style={styles.intro}>
        Help improve offline packs and safety filters. Reports are saved on this phone and sent only
        if you choose to share when online.
      </Text>

      <View accessibilityRole="radiogroup" accessibilityLabel="Report reason">
        <GroupedList testID="report-reason-group">
          {REPORT_REASONS.map((item) => {
            const selected = reasonId === item.id;
            return (
              <ListRow
                key={item.id}
                testID={`report-reason-${item.id}`}
                accessibilityRole="radio"
                title={item.label}
                selected={selected}
                onPress={() => {
                  triggerHaptic('selection');
                  setReasonId(item.id);
                }}
              />
            );
          })}
        </GroupedList>
      </View>

      <View style={styles.noteWrap}>
        <Text style={styles.noteLabel}>Details (optional)</Text>
        <TextInput
          testID="report-note-input"
          value={note}
          onChangeText={setNote}
          placeholder="What was wrong with this answer?"
          placeholderTextColor={mutedColor}
          multiline
          textAlignVertical="top"
          accessibilityLabel="Details (optional)"
          style={styles.noteInput}
        />
      </View>
    </AppSheet>
  );
}

const createStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;
  const hairline = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    intro: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    noteWrap: {
      gap: theme.spacing.xs,
    },
    noteLabel: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    noteInput: {
      minHeight: 76,
      backgroundColor: theme.colors.surface,
      borderColor: theme.isDark ? hairline : controlBorder,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    footerRow: {
      flexDirection: 'row',
      gap: theme.spacing.md,
    },
    footerBtn: {
      flex: 1,
    },
  });
};
