import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Archive,
  Brain,
  Gauge,
  HardDrive,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Type,
} from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { PinModal } from '../components/PinModal';
import { clearAllThreads } from '../storage/sqlite';
import { triggerHaptic } from '../utils/haptics';
import { clearKidPin, getPinStatus, setKidPin, verifyKidPin } from '../utils/securePin';
import { createSettingsStyles } from './SettingsScreen.styles';

const APP_VERSION = '1.0.0';

export function SettingsScreen() {
  const router = useRouter();
  const {
    telemetryOptIn,
    updateTelemetryOptIn,
    themePreference,
    updateThemePreference,
    activeProfileId,
    backupExclusionStatus,
    appLockEnabled,
    updateAppLockEnabled,
  } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createSettingsStyles(theme), [theme]);

  const [tapCount, setTapCount] = useState(0);
  const [pinModal, setPinModal] = useState({
    visible: false,
    mode: 'setup',
    purpose: 'set_pin',
    title: '',
    subtitle: '',
    lockoutMs: 0,
  });

  const closePinModal = () =>
    setPinModal({
      visible: false,
      mode: 'setup',
      purpose: 'set_pin',
      title: '',
      subtitle: '',
      lockoutMs: 0,
    });

  const handleVersionTap = () => {
    const next = tapCount + 1;
    if (next >= 5) {
      setTapCount(0);
      router.push('/diagnostics');
    } else {
      setTapCount(next);
    }
  };

  const confirmAndClearHistory = () => {
    Alert.alert('Clear all chats?', 'This deletes all local chat threads from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          await clearAllThreads();
          triggerHaptic('success');
          Alert.alert('Cleared', 'Local chat history has been removed.');
        },
      },
    ]);
  };

  const handleRequestSetPin = async () => {
    const status = await getPinStatus();
    if (status.state !== 'empty') {
      setPinModal({
        visible: true,
        mode: 'verify',
        purpose: 'verify_before_update',
        title: 'Verify Current PIN',
        subtitle: 'Enter your current parent PIN before setting a new one.',
        lockoutMs: status.remainingMs,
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
    const status = await getPinStatus();
    if (status.state === 'empty') {
      Alert.alert('No PIN set', 'There is no Kid Mode parent PIN configured.');
      return;
    }
    setPinModal({
      visible: true,
      mode: 'verify',
      purpose: 'clear_pin',
      title: 'Verify Parent PIN',
      subtitle: 'Enter the parent PIN to remove Kid Mode protection.',
      lockoutMs: status.remainingMs,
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
        lockoutMs: status.remainingMs,
      });
      return;
    }
    confirmAndClearHistory();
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
        lockoutMs: status.remainingMs,
      });
      return;
    }
    router.push('/storage');
  };

  const handlePinSubmit = async (pin) => {
    if (pinModal.purpose === 'set_pin') {
      await setKidPin(pin);
      closePinModal();
      triggerHaptic('success');
      Alert.alert('Saved', 'Kid Mode parent PIN updated.');
      return { ok: true };
    }

    if (pinModal.purpose === 'clear_pin') {
      const res = await clearKidPin({ pin });
      if (res.ok) {
        closePinModal();
        triggerHaptic('success');
        Alert.alert('Removed', 'Kid Mode PIN cleared.');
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
      confirmAndClearHistory();
    } else if (purpose === 'open_storage') {
      router.push('/storage');
    }
    return { ok: true };
  };

  const themeOptions = [
    { id: 'system', label: 'System' },
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
  ];

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headline}>Settings</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          {activeProfileId === 'elder' ? (
            <Text style={styles.warningText}>
              Elder Mode enforces high-contrast palette and 1.35x typography.
            </Text>
          ) : null}
          <View style={styles.row}>
            {themeOptions.map((opt) => (
              <AppButton
                key={opt.id}
                title={opt.label}
                variant={themePreference === opt.id ? 'primary' : 'secondary'}
                onPress={() => {
                  triggerHaptic('selection');
                  updateThemePreference(opt.id);
                }}
                style={styles.flex}
              />
            ))}
          </View>
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.sectionTitle}>Anonymous Benchmarks</Text>
            <Text style={styles.caption}>
              Strict opt-in (default OFF). Sends model ID, RAM bucket, tok/s, TTFT, and peak RAM
              only. Zero chats or identifiers.
            </Text>
          </View>
          <Switch
            testID="settings-telemetry-switch"
            value={telemetryOptIn}
            onValueChange={updateTelemetryOptIn}
            accessibilityLabel="Anonymous benchmark telemetry toggle"
            trackColor={{ false: theme.colors.borderStrong, true: theme.colors.primary }}
            thumbColor={theme.colors.surface}
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.sectionTitle}>Biometric App Lock</Text>
            <Text style={styles.caption}>
              Blur screen when switching apps and require Face ID, fingerprint, or passcode on
              return.
            </Text>
          </View>
          <Switch
            testID="settings-applock-switch"
            value={appLockEnabled}
            onValueChange={updateAppLockEnabled}
            accessibilityLabel="Biometric App Lock toggle"
            trackColor={{ false: theme.colors.borderStrong, true: theme.colors.primary }}
            thumbColor={theme.colors.surface}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personalization & Tools</Text>
          <AppButton
            testID="settings-open-a11y-btn"
            title="Accessibility & Reading (0.9x–1.6x)"
            variant="secondary"
            icon={<Type size={18} color={theme.colors.text} />}
            onPress={() => router.push('/accessibility')}
          />
          <AppButton
            testID="settings-open-personas-btn"
            title="Personas & Projects"
            variant="secondary"
            icon={<Sparkles size={18} color={theme.colors.text} />}
            onPress={() => router.push('/personas')}
          />
          <AppButton
            testID="settings-open-memory-btn"
            title="On-Device Memory"
            variant="secondary"
            icon={<Brain size={18} color={theme.colors.text} />}
            onPress={() => router.push('/memory')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Trust, Health & Backup</Text>
          <AppButton
            testID="settings-open-trust-btn"
            title="Privacy, Trust & Security Center"
            variant="secondary"
            icon={<ShieldCheck size={18} color={theme.colors.text} />}
            onPress={() => router.push('/privacy-trust')}
          />
          <AppButton
            testID="settings-open-health-btn"
            title="Device Health & 30s Speed Test"
            variant="secondary"
            icon={<Gauge size={18} color={theme.colors.text} />}
            onPress={() => router.push('/device-health')}
          />
          <AppButton
            testID="settings-open-backup-btn"
            title="Export & Encrypted Backup"
            variant="secondary"
            icon={<Archive size={18} color={theme.colors.text} />}
            onPress={() => router.push('/backup')}
          />
          <AppButton
            testID="settings-open-about-btn"
            title="About, Licenses & Offline FAQ"
            variant="ghost"
            icon={<Info size={18} color={theme.colors.text} />}
            onPress={() => router.push('/about')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Kid Mode Parent PIN</Text>
          <AppButton
            testID="settings-set-pin-btn"
            title="Set / Update PIN"
            onPress={handleRequestSetPin}
          />
          <AppButton
            testID="settings-clear-pin-btn"
            title="Clear Kid PIN"
            variant="ghost"
            onPress={handleRequestClearPin}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Local Data</Text>
          <Text style={styles.caption}>
            Cloud backups are disabled on Android and excluded per-file on iOS.
          </Text>
          {backupExclusionStatus && !backupExclusionStatus.ok ? (
            <View testID="settings-backup-warning" style={styles.row}>
              <ShieldAlert size={16} color={theme.colors.warning} />
              <Text style={styles.warningText}>
                Backup exclusion failed for: {backupExclusionStatus.failedKinds.join(', ')}. Rebuild
                with Expo Dev Client to restore iCloud exclusion.
              </Text>
            </View>
          ) : null}
          <AppButton
            testID="settings-open-storage-btn"
            title="Storage & Integrity Manager"
            variant="secondary"
            icon={<HardDrive size={18} color={theme.colors.text} />}
            onPress={handleOpenStorage}
          />
          <AppButton
            testID="settings-clear-history-btn"
            title="Clear Chat History"
            variant="danger"
            onPress={handleClearHistory}
          />
        </View>

        <Pressable
          testID="settings-version-tap"
          accessibilityRole="button"
          accessibilityLabel={`App version ${APP_VERSION}`}
          onPress={handleVersionTap}
          style={styles.versionBox}
        >
          <Text style={styles.versionText}>Vedok Offline AI v{APP_VERSION}</Text>
        </Pressable>
      </ScrollView>

      <PinModal
        visible={pinModal.visible}
        mode={pinModal.mode}
        title={pinModal.title}
        subtitle={pinModal.subtitle}
        lockoutRemainingMs={pinModal.lockoutMs}
        onClose={closePinModal}
        onSubmit={handlePinSubmit}
      />
    </ScreenContainer>
  );
}
