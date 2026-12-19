import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import * as Device from 'expo-device';
import { Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import { useRouter } from 'expo-router';
import { Gauge, Square } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { inferenceService } from '../services/InferenceService';
import { useTheme } from '../theme/ThemeProvider';
import { formatBytes, formatMb } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { createDeviceHealthStyles } from './DeviceHealthScreen.styles';

const BENCH_PROMPT =
  'List 5 practical tips for saving battery while traveling offline in short bullet points.';
const BENCH_TIMEOUT_MS = 30_000;

export function DeviceHealthScreen() {
  const router = useRouter();
  const { deviceRamMb, activeModel, diagnostics, refreshDiagnostics } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createDeviceHealthStyles(theme), [theme]);

  const [freeDiskBytes, setFreeDiskBytes] = useState(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const timeoutRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const space =
          typeof Paths.availableDiskSpace === 'number'
            ? Paths.availableDiskSpace
            : await LegacyFS.getFreeDiskStorageAsync();
        if (active && Number.isFinite(space)) setFreeDiskBytes(space);
      } catch {
        // Leave null if unavailable.
      }
    })();
    return () => {
      active = false;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleStop = useCallback(async () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    await inferenceService.cancel();
    setRunning(false);
  }, []);

  const handleRunTest = useCallback(async () => {
    if (!activeModel) {
      router.push('/models');
      return;
    }
    triggerHaptic('selection');
    setRunning(true);
    setError('');
    setResult(null);
    const startedAt = Date.now();
    timeoutRef.current = setTimeout(() => {
      inferenceService.cancel().catch(() => {});
    }, BENCH_TIMEOUT_MS);

    try {
      const output = await inferenceService.generate({
        profileId: 'standard',
        history: [],
        userMessage: BENCH_PROMPT,
        onToken: () => {},
      });
      const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
      setResult({
        tokensPerSec: Number(output?.metrics?.tokensPerSec || 0).toFixed(1),
        ttftMs: Math.round(Number(output?.metrics?.ttftMs || 0)),
        elapsedSec: elapsedSec.toFixed(1),
        canceled: Boolean(output?.canceled),
      });
      refreshDiagnostics();
      triggerHaptic('success');
    } catch (err) {
      setError(err?.message || 'Speed test failed. Ensure a model is loaded.');
    } finally {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setRunning(false);
    }
  }, [activeModel, refreshDiagnostics, router]);

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.headline}>Device Health & Speed</Text>
        <Text style={styles.subtitle}>
          Check hardware headroom and run a local 30-second inference speed test without leaving
          your phone.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Hardware Snapshot</Text>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Detected RAM</Text>
            <Text testID="health-ram" style={styles.metricValue}>
              {formatMb(deviceRamMb)}
            </Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Free Storage</Text>
            <Text testID="health-disk" style={styles.metricValue}>
              {freeDiskBytes !== null ? formatBytes(freeDiskBytes) : 'Unknown'}
            </Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Platform</Text>
            <Text style={styles.metricValue}>
              {Platform.OS} {String(Platform.Version || '')}
            </Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Device Model</Text>
            <Text style={styles.metricValue}>{Device.modelName || 'Local Device'}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Active Model</Text>
            <Text style={styles.metricValue}>{activeModel?.name || 'None loaded'}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Context Window</Text>
            <Text style={styles.metricValue}>{diagnostics?.contextLength || '—'}</Text>
          </View>
          <Text style={styles.caption}>
            Thermal tip: if replies slow down or the phone warms up, switch to a smaller model or
            lower context to 2048 tokens. Live OS thermal state is unavailable in JS-only mode.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>30s Local Speed Test</Text>
          <Text style={styles.caption}>
            Runs one short offline prompt on the active model and stops automatically at 30 seconds.
            Results stay strictly on-device.
          </Text>
          {result ? (
            <View testID="health-bench-result" style={styles.resultBox}>
              <Text style={styles.resultTitle}>
                {result.canceled ? 'Test Stopped Early' : 'Speed Test Complete'}
              </Text>
              <Text style={styles.metricValue}>Speed: {result.tokensPerSec} tok/s</Text>
              <Text style={styles.metricValue}>First token: {result.ttftMs} ms</Text>
              <Text style={styles.caption}>Duration: {result.elapsedSec}s</Text>
            </View>
          ) : null}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {running ? (
            <AppButton
              testID="health-bench-stop-btn"
              title="Stop Speed Test"
              variant="danger"
              icon={<Square size={16} color={theme.colors.textInverse} />}
              onPress={handleStop}
            />
          ) : (
            <AppButton
              testID="health-bench-run-btn"
              title={activeModel ? 'Run 30s Speed Test' : 'Install a Model First'}
              icon={<Gauge size={18} color={theme.colors.textInverse} />}
              onPress={handleRunTest}
            />
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
