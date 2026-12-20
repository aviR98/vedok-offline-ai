import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Activity,
  Cpu,
  FileText,
  Gauge,
  HeartPulse,
  LifeBuoy,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  WifiOff,
} from 'lucide-react-native';

import { API_BASE_URL } from '../config/api';
import {
  DEFAULT_KEY_ID,
  KEY_METADATA,
  NEXT_KEY_ID,
  PINNED_PUBLIC_KEYS,
  REVOKED_KEY_IDS,
} from '../config/pinnedKeys';
import { PROFILE_IDS } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../i18n';
import { telemetryService } from '../services/TelemetryService';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { getPinStatus, setKidPin, verifyKidPin } from '../utils/securePin';
import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { PinModal } from '../components/PinModal';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { createPrivacyTrustStyles } from './PrivacyTrustScreen.styles';

const LICENSE_DETAILS = Object.freeze({
  qwen: {
    title: 'Qwen 2.5 1.5B Instruct',
    subtitle: 'Apache 2.0 · Alibaba Cloud',
    body: 'Licensed under the Apache License, Version 2.0. Weights run locally via llama.rn with SHA-256 verification before activation.',
  },
  llama: {
    title: 'Llama 3.2 1B Instruct',
    subtitle: 'Llama 3.2 Community License',
    body: 'Licensed under the Llama 3.2 Community License Agreement. Built with Llama; all inference runs offline on your phone.',
  },
  packs: {
    title: 'Life Pack sources',
    subtitle: 'Open-source & public domain',
    body: 'Curated offline reference databases (First Aid, Student Formulas, Offline Basics) distributed under permissive open-source and public-domain licenses.',
  },
});

export function PrivacyTrustScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { activeProfileId, backupExclusionStatus, telemetryOptIn, appLockEnabled } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createPrivacyTrustStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const isKidMode = activeProfileId === PROFILE_IDS.KID;
  const backupOk = backupExclusionStatus?.ok !== false;
  const isHttps = String(API_BASE_URL || '').startsWith('https://');
  const keyEntries = useMemo(() => Object.entries(PINNED_PUBLIC_KEYS), []);

  const [sentLog, setSentLog] = useState(() => telemetryService.getSentLog());
  const [activeSheet, setActiveSheet] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [pinModal, setPinModal] = useState({
    visible: false,
    mode: 'verify',
    pendingAction: null,
    lockoutMs: 0,
  });

  const closePinModal = () =>
    setPinModal({ visible: false, mode: 'verify', pendingAction: null, lockoutMs: 0 });

  const openWithKidGate = async (sheetKey) => {
    triggerHaptic('selection');
    if (!isKidMode) {
      setActiveSheet(sheetKey);
      return;
    }

    const status = await getPinStatus();
    if (status.state === 'empty') {
      setPinModal({
        visible: true,
        mode: 'setup',
        pendingAction: sheetKey,
        lockoutMs: 0,
      });
      return;
    }

    setPinModal({
      visible: true,
      mode: 'verify',
      pendingAction: sheetKey,
      lockoutMs: status.remainingMs || 0,
    });
  };

  const handlePinSubmit = async (pin) => {
    if (pinModal.mode === 'setup') {
      await setKidPin(pin);
      const nextSheet = pinModal.pendingAction;
      closePinModal();
      triggerHaptic('success');
      if (nextSheet) setActiveSheet(nextSheet);
      return { ok: true };
    }

    const res = await verifyKidPin(pin);
    if (!res.ok) return res;

    const nextSheet = pinModal.pendingAction;
    closePinModal();
    triggerHaptic('success');
    if (nextSheet) setActiveSheet(nextSheet);
    return { ok: true };
  };

  const handleRefreshLog = () => {
    triggerHaptic('selection');
    setSentLog(telemetryService.getSentLog());
    setToastMessage('Telemetry log refreshed.');
  };

  const handleClearLog = () => {
    triggerHaptic('warning');
    telemetryService.clearSentLog();
    setSentLog([]);
    setToastMessage('Telemetry buffer cleared.');
  };

  const kidTrailingHint = isKidMode ? (
    <View testID="legal-kid-pin-hint" style={styles.pinHintRow}>
      <Icon icon={LockKeyhole} size="sm" color={mutedColor} />
      <Text style={styles.pinHintText}>PIN in Kid Mode</Text>
    </View>
  ) : null;

  const kidLockIcon = isKidMode ? <Icon icon={LockKeyhole} size="sm" color={mutedColor} /> : null;

  const activeLicense =
    activeSheet && LICENSE_DETAILS[activeSheet] ? LICENSE_DETAILS[activeSheet] : null;

  return (
    <ScreenContainer>
      <ScrollView
        accessibilityLabel={t('compliance.legalPrivacyTitle')}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summarySection}>
          <View style={styles.summaryBadgeRow}>
            <Icon icon={WifiOff} size="sm" color={theme.colors.primary} />
            <Text style={styles.summaryLabel}>{t('compliance.onThisPhone')}</Text>
          </View>
          <Text style={styles.summaryBody}>
            Vedok has no accounts, no cloud chat history, and no ad trackers. Everything you ask
            stays on your device.
          </Text>
        </View>

        <GroupedList
          label={t('compliance.policiesData')}
          footer="In Kid Mode, external policy links require the parent PIN before opening."
        >
          <ListRow
            testID="legal-privacy-policy-row"
            icon={ShieldCheck}
            title={t('compliance.privacyPolicy')}
            trailing={kidTrailingHint}
            chevron
            onPress={() => openWithKidGate('privacy')}
          />
          <ListRow
            testID="legal-terms-row"
            icon={FileText}
            title={t('compliance.termsOfUse')}
            trailing={kidLockIcon}
            chevron
            onPress={() => openWithKidGate('terms')}
          />
          <ListRow
            testID="legal-telemetry-row"
            icon={Activity}
            title="Speed telemetry details"
            value={telemetryOptIn ? 'On' : 'Off'}
            chevron
            onPress={() => {
              triggerHaptic('selection');
              setActiveSheet('telemetry');
            }}
          />
        </GroupedList>

        <GroupedList label={t('compliance.limitsSupport')}>
          <ListRow
            testID="legal-limits-row"
            icon={Gauge}
            title="Limits & Capabilities"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/limits-capabilities');
            }}
          />
          <ListRow
            testID="legal-developer-row"
            icon={Mail}
            title="Developer Message"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/developer-message');
            }}
          />
          <ListRow
            testID="legal-support-row"
            icon={LifeBuoy}
            title="Support Request"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/support-request');
            }}
          />
        </GroupedList>

        <GroupedList label={t('compliance.modelsLicenses')}>
          <ListRow
            testID="legal-license-qwen"
            icon={Cpu}
            title="Qwen 2.5 1.5B Instruct"
            meta="Apache 2.0 · Alibaba Cloud"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              setActiveSheet('qwen');
            }}
          />
          <ListRow
            testID="legal-license-llama"
            icon={Cpu}
            title="Llama 3.2 1B Instruct"
            meta="Llama 3.2 Community License"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              setActiveSheet('llama');
            }}
          />
          <ListRow
            testID="legal-license-packs"
            icon={HeartPulse}
            title="Life Pack sources"
            meta="Open-source & public domain"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              setActiveSheet('packs');
            }}
          />
        </GroupedList>

        <GroupedList label={t('compliance.safetyAccuracy')}>
          <ListRow
            testID="legal-safety-row"
            icon={TriangleAlert}
            iconColor={theme.colors.warning}
            title="Verify critical guidance"
            subtitle="Offline AI models can make mistakes. Always verify medical, legal, or safety-critical guidance with a qualified professional."
          />
        </GroupedList>
      </ScrollView>

      <AppSheet
        testID="legal-privacy-sheet"
        visible={activeSheet === 'privacy'}
        title={t('compliance.privacyPolicy')}
        subtitle="Offline-first by design"
        onClose={() => setActiveSheet(null)}
        footer={
          <AppButton
            title={t('common.close')}
            variant="secondary"
            onPress={() => setActiveSheet(null)}
          />
        }
      >
        <View style={styles.sheetBody}>
          <Text style={styles.sheetParagraph}>
            Vedok stores chats, Life Packs, and AI models locally on this phone. We do not operate
            user accounts, cloud chat sync, or advertising trackers.
          </Text>
          <Text style={styles.sheetParagraph}>
            {Platform.OS === 'ios'
              ? backupOk
                ? 'Cloud backup exclusion: Active (NSURLIsExcludedFromBackupKey is set for models and Life Packs).'
                : `Cloud backup exclusion needs attention for: ${(backupExclusionStatus?.failedKinds || []).join(', ')}.`
              : 'Android Auto Backup is disabled (allowBackup: false).'}
          </Text>
          <Text style={styles.sheetParagraph}>
            Biometric App Lock is currently {appLockEnabled ? 'enabled' : 'disabled'}. Optional
            anonymous speed telemetry is {telemetryOptIn ? 'enabled' : 'off by default'}.
          </Text>
        </View>
      </AppSheet>

      <AppSheet
        testID="legal-terms-sheet"
        visible={activeSheet === 'terms'}
        title={t('compliance.termsOfUse')}
        subtitle="Informational offline assistant"
        onClose={() => setActiveSheet(null)}
        footer={
          <AppButton
            title={t('common.close')}
            variant="secondary"
            onPress={() => setActiveSheet(null)}
          />
        }
      >
        <View style={styles.sheetBody}>
          <Text style={styles.sheetParagraph}>
            Vedok provides offline AI responses and curated Life Packs for informational and
            educational reference only. Responses are not medical, legal, or financial advice.
          </Text>
          <Text style={styles.sheetParagraph}>
            Downloaded AI models and Life Packs remain subject to their respective open-source or
            community licenses listed under Models &amp; licenses.
          </Text>
        </View>
      </AppSheet>

      <AppSheet
        testID="legal-telemetry-sheet"
        visible={activeSheet === 'telemetry'}
        title="Speed telemetry & trust"
        subtitle={telemetryOptIn ? 'Opt-in ON' : 'Opt-in OFF'}
        onClose={() => setActiveSheet(null)}
        footer={
          <AppButton title="Close" variant="secondary" onPress={() => setActiveSheet(null)} />
        }
      >
        <View style={styles.sheetBody}>
          <Text style={styles.sheetParagraph}>
            Local ring buffer of recent outbound anonymous speed reports ({sentLog.length}{' '}
            recorded). Zero prompts, chats, or device IDs are ever included.
          </Text>

          <View style={styles.inspectorSection}>
            <Text style={styles.inspectorHeading}>Transport &amp; signing keys</Text>
            <Text style={styles.sheetMeta}>
              Endpoint: {API_BASE_URL} ({isHttps ? 'HTTPS enforced' : 'Dev loopback'})
            </Text>
            <Text style={styles.sheetMeta}>
              Active key: {DEFAULT_KEY_ID} · Next: {NEXT_KEY_ID || 'none'} · Revoked:{' '}
              {REVOKED_KEY_IDS.length}
            </Text>
            {keyEntries.map(([keyId, pubKey]) => {
              const meta = KEY_METADATA[keyId] || {};
              return (
                <View key={keyId} style={styles.keyItem}>
                  <Text style={styles.keyTitle}>{keyId}</Text>
                  <Text style={styles.sheetMeta}>
                    {meta.status || 'active'} · {meta.not_before || '?'} → {meta.not_after || '?'}
                  </Text>
                  <Text selectable style={styles.sheetMeta}>
                    {String(pubKey).slice(0, 28)}…
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.inspectorSection}>
            <Text style={styles.inspectorHeading}>Outbound buffer</Text>
            <ScrollView horizontal style={styles.jsonBox}>
              <Text selectable testID="trust-telemetry-json" style={styles.jsonText}>
                {JSON.stringify(sentLog, null, 2)}
              </Text>
            </ScrollView>
            <View style={styles.inspectorActions}>
              <AppButton
                testID="trust-refresh-log-btn"
                title="Refresh"
                variant="secondary"
                onPress={handleRefreshLog}
                style={styles.flexBtn}
              />
              <AppButton
                testID="trust-clear-log-btn"
                title="Clear"
                variant="ghost"
                icon={<Icon icon={Trash2} size="sm" color={theme.colors.primary} />}
                onPress={handleClearLog}
                style={styles.flexBtn}
              />
            </View>
          </View>
        </View>
      </AppSheet>

      <AppSheet
        testID="legal-license-sheet"
        visible={Boolean(activeLicense)}
        title={activeLicense?.title || ''}
        subtitle={activeLicense?.subtitle || ''}
        onClose={() => setActiveSheet(null)}
        footer={
          <AppButton title="Close" variant="secondary" onPress={() => setActiveSheet(null)} />
        }
      >
        <View style={styles.sheetBody}>
          <Text style={styles.sheetParagraph}>{activeLicense?.body}</Text>
        </View>
      </AppSheet>

      <PinModal
        visible={pinModal.visible}
        mode={pinModal.mode}
        title={pinModal.mode === 'setup' ? 'Set Parent PIN' : 'Enter Parent PIN'}
        subtitle={
          pinModal.mode === 'setup'
            ? 'Set a 4–8 digit parent PIN to unlock Kid Mode policy links.'
            : 'In Kid Mode, opening policy links requires the parent PIN.'
        }
        lockoutRemainingMs={pinModal.lockoutMs}
        onClose={closePinModal}
        onSubmit={handlePinSubmit}
      />

      <StatusToast
        visible={Boolean(toastMessage)}
        message={toastMessage}
        onDismiss={() => setToastMessage('')}
      />
    </ScreenContainer>
  );
}
