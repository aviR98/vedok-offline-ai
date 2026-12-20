import React, { useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import {
  Bug,
  Copy,
  Cpu,
  RefreshCw,
  ShieldCheck,
  Sliders,
  TriangleAlert,
} from 'lucide-react-native';

import { buildThemeValue } from '../theme/ThemeProvider';
import { buildGitHubIssueUrl, sanitizeStackTrace, submitIssueReport } from '../utils/crashLog';
import { triggerHaptic } from '../utils/haptics';
import { createRecoveryStyles } from './RecoveryScreen.styles';

const LOWER_CONTEXT_TARGET = 2048;

function getAppVersion() {
  return Constants?.expoConfig?.version || '1.0.1';
}

export function buildSanitizedRecoveryReport({
  error,
  errorCode = null,
  activeModelName = null,
  contextLength = null,
  componentStack = '',
}) {
  const safeCode = errorCode || error?.code || 'UNKNOWN';
  const safeName = error?.name || 'Error';
  const lines = [
    'Vedok Recovery Report (sanitized, zero chat data)',
    `app_version: ${getAppVersion()}`,
    `platform: ${Platform.OS}`,
    `os_version: ${String(Platform.Version ?? 'unknown')}`,
    `error_name: ${safeName}`,
    `error_code: ${safeCode}`,
    `active_model: ${activeModelName || 'none'}`,
    `context_length: ${contextLength || 'unknown'}`,
  ];
  const cleanStack = sanitizeStackTrace(error?.stack);
  if (cleanStack) {
    lines.push('stack:', cleanStack);
  }
  const cleanComp = sanitizeStackTrace(componentStack, { maxLines: 8, maxChars: 600 });
  if (cleanComp) {
    lines.push('component_stack:', cleanComp);
  }
  return lines.join('\n');
}

function classifyBannerLabel(error) {
  const code = error?.code;
  if (code === 'MODEL_OOM') return 'Low memory detected';
  if (code === 'MODEL_CORRUPT') return 'Model file needs check';
  return 'Unexpected app issue';
}

export function RecoveryScreen({
  error = null,
  activeModelName = null,
  contextLength = null,
  onSwitchSmallerModel = null,
  onLowerContext = null,
  onVerifySha256 = null,
  onRetry = null,
  themeOverride = null,
}) {
  const systemScheme = useColorScheme();
  const { width, height } = useWindowDimensions();

  const theme = useMemo(() => {
    if (themeOverride) return themeOverride;
    return buildThemeValue({
      themeMode: systemScheme === 'dark' ? 'dark' : 'light',
      activeProfileId: 'standard',
      width,
      height,
      themePreference: 'system',
      setThemePreference: () => {},
    });
  }, [themeOverride, systemScheme, width, height]);

  const styles = useMemo(() => createRecoveryStyles(theme), [theme]);
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const [busyAction, setBusyAction] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [actionError, setActionError] = useState(null);

  const runAction = async (key, fn, successText) => {
    if (typeof fn !== 'function') return;
    setBusyAction(key);
    setStatusMessage(null);
    setActionError(null);
    try {
      await fn();
      triggerHaptic('success');
      if (successText) setStatusMessage(successText);
    } catch (err) {
      triggerHaptic('warning');
      setActionError(err?.message || 'Action could not be completed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyReport = async () => {
    const report = buildSanitizedRecoveryReport({
      error,
      errorCode: error?.code,
      activeModelName,
      contextLength,
    });
    await runAction(
      'copy',
      () => Clipboard.setStringAsync(report),
      'Sanitized report copied. No chats or prompts included.',
    );
  };

  const handleReportGitHub = async () => {
    const report = buildSanitizedRecoveryReport({
      error,
      errorCode: error?.code,
      activeModelName,
      contextLength,
    });
    const code = error?.code || error?.name || 'RENDER_CRASH';
    const title = `[Vedok ${getAppVersion()}] Crash: ${code}`;
    const body = `## Crash Report\n\`\`\`text\n${report}\n\`\`\`\n\n## What happened\n(Optional — describe the screen and steps)`;
    await runAction('github', async () => {
      await Clipboard.setStringAsync(report);
      const submitted = await submitIssueReport({
        topic: 'Crash report',
        screenModule: 'RenderTree',
        title,
        body,
        appVersion: getAppVersion(),
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
      });
      if (submitted.ok) {
        setStatusMessage(
          submitted.issueNumber
            ? `Reported directly as GitHub Issue #${submitted.issueNumber}.`
            : 'Crash report submitted directly to GitHub.',
        );
        return;
      }
      if (submitted.reason === 'unconfigured') {
        const { url, truncated } = buildGitHubIssueUrl({ title, body, labels: 'bug' });
        try {
          await Linking.openURL(url);
        } catch {
          // Offline / browser unavailable — clipboard copy already succeeded.
        }
        setStatusMessage(
          truncated
            ? 'Report copied. GitHub draft trimmed — paste full trace from clipboard.'
            : 'Sanitized crash report copied and GitHub issue draft opened.',
        );
        return;
      }
      setStatusMessage(
        submitted.reason === 'rate_limited'
          ? 'Too many reports right now. Full sanitized report copied to clipboard.'
          : 'Could not reach server right now. Full sanitized report copied to clipboard.',
      );
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View testID="recovery-screen" style={styles.heroCard}>
          <View style={styles.iconWrap}>
            <TriangleAlert
              size={theme.icon.lg}
              strokeWidth={theme.icon.stroke}
              color={theme.colors.danger}
            />
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{classifyBannerLabel(error)}</Text>
          </View>
          <Text style={styles.title}>Vedok paused safely</Text>
          <Text style={styles.subtitle}>
            Your saved chats stay private on this device. Try one of the safe recovery steps below.
          </Text>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Diagnostic code (no chat content)</Text>
            <Text testID="recovery-error-code" style={styles.metaValue}>
              {error?.code || error?.name || 'RENDER_CRASH'}
            </Text>
          </View>
        </View>

        {statusMessage ? (
          <View testID="recovery-status-banner" style={styles.statusBanner}>
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>
        ) : null}

        {actionError ? (
          <View testID="recovery-error-banner" style={styles.errorBanner}>
            <Text style={styles.errorText}>{actionError}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {onSwitchSmallerModel ? (
            <Pressable
              testID="recovery-switch-smaller-btn"
              accessibilityRole="button"
              accessibilityLabel="Switch to Smaller Model"
              disabled={Boolean(busyAction)}
              onPress={() =>
                runAction('smaller', onSwitchSmallerModel, 'Switched to a smaller model.')
              }
              style={({ pressed }) => [
                styles.actionBtn,
                styles.primaryBtn,
                pressed && styles.primaryBtnPressed,
                busyAction && styles.btnDisabled,
              ]}
            >
              <Cpu size={theme.icon.md} strokeWidth={theme.icon.stroke} color={onPrimaryColor} />
              <Text style={styles.primaryLabel}>Switch to Smaller Model</Text>
            </Pressable>
          ) : null}

          {onLowerContext ? (
            <Pressable
              testID="recovery-lower-context-btn"
              accessibilityRole="button"
              accessibilityLabel="Lower Context 2048"
              disabled={Boolean(busyAction)}
              onPress={() =>
                runAction(
                  'ctx',
                  () => onLowerContext(LOWER_CONTEXT_TARGET),
                  'Context window lowered to 2048 tokens.',
                )
              }
              style={({ pressed }) => [
                styles.actionBtn,
                styles.secondaryBtn,
                pressed && styles.secondaryBtnPressed,
                busyAction && styles.btnDisabled,
              ]}
            >
              <Sliders
                size={theme.icon.md}
                strokeWidth={theme.icon.stroke}
                color={theme.colors.text}
              />
              <Text style={styles.secondaryLabel}>Lower Context 2048</Text>
            </Pressable>
          ) : null}

          {onVerifySha256 ? (
            <Pressable
              testID="recovery-verify-sha256-btn"
              accessibilityRole="button"
              accessibilityLabel="Verify SHA-256"
              disabled={Boolean(busyAction)}
              onPress={() => runAction('verify', onVerifySha256, 'SHA-256 verification finished.')}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.secondaryBtn,
                pressed && styles.secondaryBtnPressed,
                busyAction && styles.btnDisabled,
              ]}
            >
              <ShieldCheck
                size={theme.icon.md}
                strokeWidth={theme.icon.stroke}
                color={theme.colors.text}
              />
              <Text style={styles.secondaryLabel}>Verify SHA-256</Text>
            </Pressable>
          ) : null}

          <Pressable
            testID="recovery-copy-report-btn"
            accessibilityRole="button"
            accessibilityLabel="Copy Sanitized Report"
            disabled={Boolean(busyAction)}
            onPress={handleCopyReport}
            style={({ pressed }) => [
              styles.actionBtn,
              styles.secondaryBtn,
              pressed && styles.secondaryBtnPressed,
              busyAction && styles.btnDisabled,
            ]}
          >
            <Copy size={theme.icon.md} strokeWidth={theme.icon.stroke} color={theme.colors.text} />
            <Text style={styles.secondaryLabel}>Copy Sanitized Report</Text>
          </Pressable>

          <Pressable
            testID="recovery-report-github-btn"
            accessibilityRole="button"
            accessibilityLabel="Report Issue on GitHub"
            disabled={Boolean(busyAction)}
            onPress={handleReportGitHub}
            style={({ pressed }) => [
              styles.actionBtn,
              styles.secondaryBtn,
              pressed && styles.secondaryBtnPressed,
              busyAction && styles.btnDisabled,
            ]}
          >
            <Bug size={theme.icon.md} strokeWidth={theme.icon.stroke} color={theme.colors.text} />
            <Text style={styles.secondaryLabel}>Report Issue on GitHub</Text>
          </Pressable>

          {onRetry ? (
            <Pressable
              testID="recovery-retry-btn"
              accessibilityRole="button"
              accessibilityLabel="Try Again"
              disabled={Boolean(busyAction)}
              onPress={onRetry}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.secondaryBtn,
                pressed && styles.secondaryBtnPressed,
                busyAction && styles.btnDisabled,
              ]}
            >
              <RefreshCw
                size={theme.icon.md}
                strokeWidth={theme.icon.stroke}
                color={theme.colors.text}
              />
              <Text style={styles.secondaryLabel}>Try Again</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
