import React, { useState } from 'react';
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
  const { colors, typography, spacing, radii, metrics } = useTheme();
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
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl }}>
        <View style={{ gap: spacing.xs }}>
          <Text testID="diagnostics-title" style={[typography.headline, { color: colors.text }]}>
            FDE Diagnostics
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Local runtime telemetry for benchmark validation. Zero prompt or message content is
            recorded.
          </Text>
        </View>

        <View
          testID="diagnostics-table"
          style={[
            styles.table,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: metrics.borderWidth.hairline,
              borderRadius: radii.lg,
              overflow: 'hidden',
            },
          ]}
        >
          {rows.map(([label, value], idx) => (
            <View
              key={label}
              style={[
                styles.row,
                {
                  borderBottomColor: colors.border,
                  borderBottomWidth: idx < rows.length - 1 ? metrics.borderWidth.hairline : 0,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                },
              ]}
            >
              <Text style={[typography.label, { color: colors.textSecondary }]}>{label}</Text>
              <Text style={[typography.mono, { color: colors.text }]}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={{ gap: spacing.sm }}>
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
          {uploadStatus ? (
            <Text style={[typography.caption, { color: colors.primary }]}>{uploadStatus}</Text>
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  table: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
