import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { KeyRound, Lock, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react-native';

import { API_BASE_URL } from '../config/api';
import {
  DEFAULT_KEY_ID,
  KEY_METADATA,
  NEXT_KEY_ID,
  PINNED_PUBLIC_KEYS,
  REVOKED_KEY_IDS,
} from '../config/pinnedKeys';
import { useApp } from '../context/AppContext';
import { telemetryService } from '../services/TelemetryService';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { createPrivacyTrustStyles } from './PrivacyTrustScreen.styles';

export function PrivacyTrustScreen() {
  const { backupExclusionStatus, telemetryOptIn, appLockEnabled } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createPrivacyTrustStyles(theme), [theme]);
  const [sentLog, setSentLog] = useState(() => telemetryService.getSentLog());

  const backupOk = backupExclusionStatus?.ok !== false;
  const keyEntries = useMemo(() => Object.entries(PINNED_PUBLIC_KEYS), []);

  const handleRefreshLog = () => {
    triggerHaptic('selection');
    setSentLog(telemetryService.getSentLog());
  };

  const handleClearLog = () => {
    triggerHaptic('warning');
    telemetryService.clearSentLog();
    setSentLog([]);
  };

  const isHttps = String(API_BASE_URL || '').startsWith('https://');

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.headline}>Privacy, Trust & Security</Text>
        <Text style={styles.subtitle}>
          Inspect live backup protection, Ed25519 signing keys, HTTPS transport, and outbound
          anonymous telemetry logs.
        </Text>

        <View testID="trust-backup-card" style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.titleRow}>
              {backupOk ? (
                <ShieldCheck size={20} color={theme.colors.success} />
              ) : (
                <ShieldAlert size={20} color={theme.colors.warning} />
              )}
              <Text style={styles.cardTitle}>Cloud Backup Exclusion</Text>
            </View>
            <View style={backupOk ? styles.badgeOk : styles.badgeWarn}>
              <Text style={backupOk ? styles.badgeOkText : styles.badgeWarnText}>
                {backupOk ? 'Active' : 'Needs Rebuild'}
              </Text>
            </View>
          </View>
          <Text style={styles.body}>
            {Platform.OS === 'ios'
              ? backupOk
                ? 'Model and Life Pack directories are marked NSURLIsExcludedFromBackupKey.'
                : `Backup exclusion failed for: ${(backupExclusionStatus?.failedKinds || []).join(', ')}. Rebuild with Expo Dev Client to restore iCloud exclusion.`
              : 'Android Auto Backup is disabled (allowBackup: false) in app manifest.'}
          </Text>
        </View>

        <View testID="trust-transport-card" style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.titleRow}>
              <Lock size={20} color={isHttps ? theme.colors.success : theme.colors.warning} />
              <Text style={styles.cardTitle}>Transport & App Lock</Text>
            </View>
            <View style={isHttps ? styles.badgeOk : styles.badgeWarn}>
              <Text style={isHttps ? styles.badgeOkText : styles.badgeWarnText}>
                {isHttps ? 'HTTPS Enforced' : 'Dev Loopback'}
              </Text>
            </View>
          </View>
          <Text style={styles.caption}>Catalog endpoint: {API_BASE_URL}</Text>
          <Text style={styles.caption}>
            Biometric App Lock: {appLockEnabled ? 'Enabled' : 'Disabled'}
          </Text>
        </View>

        <View testID="trust-keys-card" style={styles.card}>
          <View style={styles.titleRow}>
            <KeyRound size={20} color={theme.colors.primary} />
            <Text style={styles.cardTitle}>Pinned Ed25519 Signing Keys</Text>
          </View>
          <Text style={styles.caption}>
            Active: {DEFAULT_KEY_ID} · Next rotation: {NEXT_KEY_ID || 'none'} · Revoked:{' '}
            {REVOKED_KEY_IDS.length}
          </Text>
          {keyEntries.map(([keyId, pubKey]) => {
            const meta = KEY_METADATA[keyId] || {};
            return (
              <View key={keyId} style={styles.keyBox}>
                <Text style={styles.cardTitle}>{keyId}</Text>
                <Text style={styles.caption}>
                  Status: {meta.status || 'active'} · Valid: {meta.not_before || '?'} →{' '}
                  {meta.not_after || '?'}
                </Text>
                <Text selectable style={styles.mono}>
                  {String(pubKey).slice(0, 28)}…
                </Text>
              </View>
            );
          })}
        </View>

        <View testID="trust-telemetry-inspector" style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Telemetry JSON Inspector</Text>
            <View style={telemetryOptIn ? styles.badgeWarn : styles.badgeOk}>
              <Text style={telemetryOptIn ? styles.badgeWarnText : styles.badgeOkText}>
                {telemetryOptIn ? 'Opt-in ON' : 'Opt-in OFF'}
              </Text>
            </View>
          </View>
          <Text style={styles.body}>
            Local ring buffer of recent outbound anonymous speed reports ({sentLog.length}{' '}
            recorded). Zero prompts, chats, or device IDs are ever included.
          </Text>
          <ScrollView horizontal style={styles.jsonBox}>
            <Text selectable testID="trust-telemetry-json" style={styles.mono}>
              {JSON.stringify(sentLog, null, 2)}
            </Text>
          </ScrollView>
          <View style={styles.rowBetween}>
            <AppButton
              testID="trust-refresh-log-btn"
              title="Refresh Log"
              variant="secondary"
              onPress={handleRefreshLog}
            />
            <AppButton
              testID="trust-clear-log-btn"
              title="Clear Buffer"
              variant="ghost"
              icon={<Trash2 size={16} color={theme.colors.text} />}
              onPress={handleClearLog}
            />
          </View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
