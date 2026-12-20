import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import {
  Activity,
  FileText,
  Gauge,
  HardDrive,
  Info,
  KeyRound,
  Languages,
  LifeBuoy,
  Lock,
  MessageCircleHeart,
  SunMoon,
  Trash2,
  TriangleAlert,
  Users,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { PinModal } from '../components/PinModal';
import { ProfileSwitcherSheet } from '../components/ProfileSwitcherSheet';
import { ScreenContainer } from '../components/ScreenContainer';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatusToast } from '../components/StatusToast';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../i18n';
import { clearAllThreads } from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { clearKidPin, getPinStatus, setKidPin, verifyKidPin } from '../utils/securePin';
import { createSettingsStyles } from './SettingsScreen.styles';

const APP_VERSION = Constants?.expoConfig?.version || '1.1.1';

const THEME_OPTIONS = Object.freeze([
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]);

const CLOSED_PIN_MODAL = Object.freeze({
  visible: false,
  mode: 'setup',
  purpose: 'set_pin',
  title: '',
  subtitle: '',
  lockoutMs: 0,
});

export function SettingsScreen() {
  const router = useRouter();
  const {
    telemetryOptIn,
    updateTelemetryOptIn,
    themePreference,
    updateThemePreference,
    activeProfileId,
    activeProfile,
    backupExclusionStatus,
    installedModels,
    installedPacks,
  } = useApp();
  const { t, currentLanguageMeta } = useTranslation();
  const theme = useTheme();
  const styles = useMemo(() => createSettingsStyles(theme), [theme]);

  const [tapCount, setTapCount] = useState(0);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [pinMenuOpen, setPinMenuOpen] = useState(false);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [clearSheetOpen, setClearSheetOpen] = useState(false);
  const [pinModal, setPinModal] = useState(CLOSED_PIN_MODAL);
  const [toast, setToast] = useState({ message: '', tone: 'success' });

  useEffect(() => {
    let active = true;
    getPinStatus()
      .then((status) => {
        if (active) setPinConfigured(status.state !== 'empty');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const totalStorageBytes = useMemo(() => {
    const modelBytes = (installedModels || []).reduce((sum, m) => sum + (m.size_bytes || 0), 0);
    const packBytes = (installedPacks || []).reduce((sum, p) => sum + (p.size_bytes || 0), 0);
    return modelBytes + packBytes;
  }, [installedModels, installedPacks]);

  const closePinModal = () => setPinModal(CLOSED_PIN_MODAL);

  const handleVersionTap = () => {
    const next = tapCount + 1;
    if (next >= 5) {
      setTapCount(0);
      router.push('/diagnostics');
    } else {
      setTapCount(next);
    }
  };

  const handleOpenPinRow = async () => {
    triggerHaptic('selection');
    const status = await getPinStatus();
    const hasPin = status.state !== 'empty';
    setPinConfigured(hasPin);
    if (!hasPin) {
      setPinModal({
        visible: true,
        mode: 'setup',
        purpose: 'set_pin',
        title: 'Set Parent PIN',
        subtitle: 'Choose a 4–8 digit PIN stored securely on this device to lock Kid Mode.',
        lockoutMs: 0,
      });
      return;
    }
    setPinMenuOpen(true);
  };

  const handleRequestSetPin = async () => {
    setPinMenuOpen(false);
    const status = await getPinStatus();
    if (status.state !== 'empty') {
      setPinModal({
        visible: true,
        mode: 'verify',
        purpose: 'verify_before_update',
        title: 'Verify Current PIN',
        subtitle: 'Enter your current parent PIN before setting a new one.',
        lockoutMs: status.remainingMs || 0,
      });
      return;
    }
    setPinModal({
      visible: true,
      mode: 'setup',
      purpose: 'set_pin',
      title: 'Set Parent PIN',
      subtitle: 'Choose a 4–8 digit PIN stored securely on this device to lock Kid Mode.',
      lockoutMs: 0,
    });
  };

  const handleRequestClearPin = async () => {
    setPinMenuOpen(false);
    const status = await getPinStatus();
    if (status.state === 'empty') {
      setPinConfigured(false);
      setToast({ message: 'No parent PIN configured.', tone: 'warning' });
      return;
    }
    setPinModal({
      visible: true,
      mode: 'verify',
      purpose: 'clear_pin',
      title: 'Verify Parent PIN',
      subtitle: 'Enter the parent PIN to remove Kid Mode protection.',
      lockoutMs: status.remainingMs || 0,
    });
  };

  const handleClearHistory = async () => {
    const status = await getPinStatus();
    if (status.state !== 'empty') {
      setPinModal({
        visible: true,
        mode: 'verify',
        purpose: 'clear_history',
        title: 'Verify Parent PIN',
        subtitle: 'Enter the parent PIN before deleting local chat history.',
        lockoutMs: status.remainingMs || 0,
      });
      return;
    }
    setClearSheetOpen(true);
  };

  const handleConfirmClearHistory = async () => {
    await clearAllThreads();
    setClearSheetOpen(false);
    triggerHaptic('success');
    setToast({ message: 'Local chat history cleared.', tone: 'success' });
  };

  const handleOpenStorage = async () => {
    triggerHaptic('light');
    const status = await getPinStatus();
    if (activeProfileId === 'kid' && status.state !== 'empty') {
      setPinModal({
        visible: true,
        mode: 'verify',
        purpose: 'open_storage',
        title: 'Verify Parent PIN',
        subtitle: 'Enter the parent PIN to manage offline storage in Kid Mode.',
        lockoutMs: status.remainingMs || 0,
      });
      return;
    }
    router.push('/storage');
  };

  const handlePinSubmit = async (pin) => {
    if (pinModal.purpose === 'set_pin') {
      await setKidPin(pin);
      setPinConfigured(true);
      closePinModal();
      triggerHaptic('success');
      setToast({ message: 'Parent PIN saved.', tone: 'success' });
      return { ok: true };
    }

    if (pinModal.purpose === 'clear_pin') {
      const res = await clearKidPin({ pin });
      if (res.ok) {
        setPinConfigured(false);
        closePinModal();
        triggerHaptic('success');
        setToast({ message: 'Parent PIN removed.', tone: 'success' });
      }
      return res;
    }

    const res = await verifyKidPin(pin);
    if (!res.ok) return res;

    if (pinModal.purpose === 'verify_before_update') {
      setPinModal({
        visible: true,
        mode: 'setup',
        purpose: 'set_pin',
        title: 'Set New Parent PIN',
        subtitle: 'Choose a new 4–8 digit parent PIN.',
        lockoutMs: 0,
      });
      return { ok: true };
    }

    const purpose = pinModal.purpose;
    closePinModal();
    if (purpose === 'clear_history') {
      setClearSheetOpen(true);
    } else if (purpose === 'open_storage') {
      router.push('/storage');
    }
    return { ok: true };
  };

  const backupOk = !backupExclusionStatus || backupExclusionStatus.ok;
  const privacyFooter = (
    <View style={styles.footerStack}>
      <Text style={styles.footerText}>
        Speed reports include only the model name, memory size and speed — never your chats.
      </Text>
      {!backupOk ? (
        <Text testID="settings-backup-warning" style={styles.warningText}>
          Some Vedok files could not be excluded from iCloud backup (
          {backupExclusionStatus.failedKinds.join(', ')}). Reinstall the app to fix this.
        </Text>
      ) : null}
    </View>
  );

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text testID="settings-title" style={styles.largeTitle}>
            {t('settings.title')}
          </Text>
        </View>

        <GroupedList label={t('settings.appearance')}>
          {theme.isElder ? (
            <ListRow
              testID="settings-elder-theme-note"
              icon={SunMoon}
              title="Theme"
              subtitle="Elder Mode uses its own high-contrast theme."
            />
          ) : (
            <View style={styles.themeBlock}>
              <View style={styles.themeHeader}>
                <Icon icon={SunMoon} size="md" color={theme.colors.text} />
                <Text style={styles.themeTitle}>Theme</Text>
              </View>
              <SegmentedControl
                testID="settings-theme-segmented"
                options={THEME_OPTIONS}
                value={themePreference}
                onChange={updateThemePreference}
                accessibilityLabel="Theme"
              />
            </View>
          )}
        </GroupedList>

        <GroupedList label={t('settings.family')}>
          <ListRow
            testID="settings-profiles-row"
            icon={Users}
            title="Profiles"
            value={activeProfile?.label || 'Standard'}
            chevron
            onPress={() => {
              triggerHaptic('selection');
              setProfileSheetOpen(true);
            }}
          />
          <ListRow
            testID="settings-pin-row"
            icon={KeyRound}
            title="Parent PIN"
            value={pinConfigured ? 'On' : 'Off'}
            chevron
            onPress={handleOpenPinRow}
          />
        </GroupedList>

        <GroupedList label={t('settings.languages')}>
          <ListRow
            testID="settings-language-row"
            icon={Languages}
            title={t('settings.languages')}
            value={currentLanguageMeta.name}
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/languages');
            }}
          />
        </GroupedList>

        <GroupedList label={t('settings.privacy')} footer={privacyFooter}>
          <ListRow
            testID="settings-telemetry-row"
            icon={Activity}
            title="Share anonymous speed numbers"
            switchProps={{
              testID: 'settings-telemetry-switch',
              value: telemetryOptIn,
              onValueChange: updateTelemetryOptIn,
              accessibilityLabel: 'Share anonymous speed numbers',
            }}
          />
          <ListRow
            testID="settings-backup-row"
            icon={Lock}
            title="Cloud backup"
            value={backupOk ? 'Off for Vedok files' : undefined}
            badge={
              backupOk
                ? undefined
                : { label: 'Needs attention', tone: 'warning', icon: TriangleAlert }
            }
          />
        </GroupedList>

        <GroupedList label={t('settings.storage')}>
          <ListRow
            testID="settings-open-storage-btn"
            icon={HardDrive}
            title="Storage & integrity"
            value={formatBytes(totalStorageBytes)}
            valueMono
            chevron
            onPress={handleOpenStorage}
          />
        </GroupedList>

        <GroupedList label="About & support">
          <ListRow
            testID="settings-open-trust-btn"
            icon={FileText}
            title={t('compliance.legalPrivacyTitle')}
            chevron
            onPress={() => router.push('/privacy-trust')}
          />
          <ListRow
            testID="settings-open-limits-btn"
            icon={Gauge}
            title="Limits & capabilities"
            chevron
            onPress={() => router.push('/limits-capabilities')}
          />
          <ListRow
            testID="settings-open-devmsg-btn"
            icon={MessageCircleHeart}
            title="Developer message"
            chevron
            onPress={() => router.push('/developer-message')}
          />
          <ListRow
            testID="settings-open-support-btn"
            icon={LifeBuoy}
            title="Support request"
            chevron
            onPress={() => router.push('/support-request')}
          />
          <ListRow
            testID="settings-open-about-btn"
            icon={Info}
            title="About"
            chevron
            onPress={() => router.push('/about')}
          />
        </GroupedList>

        <GroupedList>
          <ListRow
            testID="settings-clear-history-btn"
            icon={Trash2}
            title="Clear chat history"
            destructive
            onPress={handleClearHistory}
          />
        </GroupedList>

        <Pressable
          testID="settings-version-tap"
          accessibilityRole="button"
          accessibilityLabel={`Vedok ${APP_VERSION}. Runs fully offline.`}
          onPress={handleVersionTap}
          style={styles.versionBox}
        >
          <Text style={styles.versionText}>Vedok {APP_VERSION} · Runs fully offline</Text>
        </Pressable>
      </ScrollView>

      <ProfileSwitcherSheet
        visible={profileSheetOpen}
        onClose={() => setProfileSheetOpen(false)}
        onProfileChanged={(_id, label) => {
          setToast({ message: `Switched to ${label}.`, tone: 'success' });
        }}
      />

      <AppSheet
        testID="settings-pin-sheet"
        visible={pinMenuOpen}
        title="Parent PIN"
        subtitle="Manage your Kid Mode parent PIN."
        onClose={() => setPinMenuOpen(false)}
      >
        <GroupedList>
          <ListRow
            testID="settings-set-pin-btn"
            icon={KeyRound}
            title="Change parent PIN"
            chevron
            onPress={handleRequestSetPin}
          />
          <ListRow
            testID="settings-clear-pin-btn"
            icon={Trash2}
            title="Remove parent PIN"
            destructive
            onPress={handleRequestClearPin}
          />
        </GroupedList>
      </AppSheet>

      <AppSheet
        testID="settings-clear-confirm-sheet"
        visible={clearSheetOpen}
        title="Clear chat history?"
        onClose={() => setClearSheetOpen(false)}
        footer={
          <View style={styles.confirmActions}>
            <AppButton
              testID="settings-clear-cancel-btn"
              title={t('common.cancel')}
              variant="secondary"
              onPress={() => setClearSheetOpen(false)}
              style={styles.confirmBtn}
            />
            <AppButton
              testID="settings-clear-confirm-btn"
              title="Delete all"
              variant="danger"
              icon={
                <Icon
                  icon={Trash2}
                  size="md"
                  color={theme.colors.onDanger || theme.colors.textInverse}
                />
              }
              onPress={handleConfirmClearHistory}
              style={styles.confirmBtn}
            />
          </View>
        }
      >
        <Text style={styles.confirmBody}>
          Delete all offline chats on this phone? This cannot be undone.
        </Text>
      </AppSheet>

      <PinModal
        visible={pinModal.visible}
        mode={pinModal.mode}
        title={pinModal.title}
        subtitle={pinModal.subtitle}
        lockoutRemainingMs={pinModal.lockoutMs}
        onClose={closePinModal}
        onSubmit={handlePinSubmit}
      />

      <StatusToast
        testID="settings-toast"
        visible={Boolean(toast.message)}
        message={toast.message}
        tone={toast.tone}
        onDismiss={() => setToast({ message: '', tone: 'success' })}
      />
    </ScreenContainer>
  );
}
