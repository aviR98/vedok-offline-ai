import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { DEFAULT_KEY_ID } from '../config/pinnedKeys';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { telemetryService } from '../services/TelemetryService';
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
    <ScreenContainer padded>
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

        <View testID="diagnostics-table" style={styles.table}>
          {rows.map(([label, value], idx) => (
            <View key={label} style={[styles.row, idx < rows.length - 1 && styles.rowBorder]}>
              <Text style={styles.rowLabel}>{label}</Text>
              <Text style={styles.rowValue}>{value}</Text>
            </View>
          ))}
        </View>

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

const createStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    caption: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    table: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    rowBorder: {
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
    },
    rowLabel: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    rowValue: {
      ...theme.typography.mono,
      color: theme.colors.text,
    },
    actions: {
      gap: theme.spacing.sm,
    },
    statusText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
  });
