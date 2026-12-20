import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { DEFAULT_KEY_ID } from '../config/pinnedKeys';
import { useApp } from '../context/AppContext';
import { telemetryService } from '../services/TelemetryService';
import { useTheme } from '../theme/ThemeProvider';
import { formatDurationMs, formatMb, formatTokPerSec } from '../utils/formatters';

export function DiagnosticsScreen() {
  const { diagnostics, refreshDiagnostics, deviceRamMb, telemetryOptIn } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [uploadStatus, setUploadStatus] = useState('');

  const rows = [
    ['Model ID', diagnostics.modelId || 'None loaded'],
    ['Quant / KV Cache', `${diagnostics.quant || '—'} / ${diagnostics.kvCacheQuant || 'q8_0'}`],
    ['Model Load Time', formatDurationMs(diagnostics.loadTimeMs)],
    ['TTFT (last)', formatDurationMs(diagnostics.lastTtftMs)],
    ['Tokens / sec (last)', formatTokPerSec(diagnostics.lastTokensPerSec)],
    ['Peak RAM (last)', diagnostics.lastPeakRamMb ? formatMb(diagnostics.lastPeakRamMb) : '—'],
    ['Device RAM', formatMb(deviceRamMb)],
    ['Context Window', `${diagnostics.contextLength || '—'} tokens`],
    ['Canceled Runs', String(diagnostics.canceledCount ?? 0)],
    ['Pinned Key ID', DEFAULT_KEY_ID],
    ['Telemetry Opt-In', telemetryOptIn ? 'Enabled' : 'Disabled'],
  ];

  const handleUploadSnapshot = async () => {
    setUploadStatus('');
    try {
      const res = await telemetryService.sendBenchmark({
        modelId: diagnostics.modelId,
        quant: diagnostics.quant || 'Q4_K_M',
        deviceRamMb,
        tokensPerSec: diagnostics.lastTokensPerSec,
        ttftMs: diagnostics.lastTtftMs,
        peakRamMb: diagnostics.lastPeakRamMb,
        contextLength: diagnostics.contextLength,
      });
      setUploadStatus(res.sent ? 'Anonymous snapshot uploaded.' : `Skipped: ${res.reason}`);
    } catch (err) {
      setUploadStatus(err?.message || 'Snapshot rejected.');
    }
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text testID="diagnostics-title" style={styles.headline}>
            FDE Diagnostics
          </Text>
          <Text style={styles.caption}>
            Local runtime telemetry for benchmark validation. Zero prompt or message content is
            recorded.
          </Text>
        </View>

        <GroupedList testID="diagnostics-table">
          {rows.map(([label, value]) => (
            <ListRow key={label} title={label} value={value} valueMono />
          ))}
        </GroupedList>

        <View style={styles.actions}>
          <AppButton
            testID="diagnostics-refresh-btn"
            title="Refresh Metrics"
            variant="secondary"
            onPress={refreshDiagnostics}
          />
          <AppButton
            title="Send Anonymous Benchmark"
            disabled={!telemetryOptIn || !diagnostics.modelId || !diagnostics.lastTokensPerSec}
            onPress={handleUploadSnapshot}
          />
          {uploadStatus ? <Text style={styles.statusText}>{uploadStatus}</Text> : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.lg,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    caption: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    actions: {
      gap: theme.spacing.sm,
    },
    statusText: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
  });
};
