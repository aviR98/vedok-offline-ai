import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { PinModal } from '../components/PinModal';
import { clearAllThreads } from '../storage/sqlite';
import { clearKidPin, setKidPin } from '../utils/securePin';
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
  } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createSettingsStyles(theme), [theme]);

  const [tapCount, setTapCount] = useState(0);
  const [pinModalVisible, setPinModalVisible] = useState(false);

  const handleVersionTap = () => {
    const next = tapCount + 1;
    if (next >= 5) {
      setTapCount(0);
      router.push('/diagnostics');
    } else {
      setTapCount(next);
    }
  };

  const handleClearHistory = () => {
    Alert.alert('Clear all chats?', 'This deletes all local chat threads from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          await clearAllThreads();
          Alert.alert('Cleared', 'Local chat history has been removed.');
        },
      },
    ]);
  };

  const handleSavePin = async (pin) => {
    await setKidPin(pin);
    setPinModalVisible(false);
    Alert.alert('Saved', 'Kid Mode parent PIN updated.');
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
                onPress={() => updateThemePreference(opt.id)}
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

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Kid Mode Parent PIN</Text>
          <AppButton title="Set / Update PIN" onPress={() => setPinModalVisible(true)} />
          <AppButton
            title="Clear Kid PIN"
            variant="ghost"
            onPress={async () => {
              await clearKidPin();
              Alert.alert('Removed', 'Kid Mode PIN cleared.');
            }}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Local Data</Text>
          <Text style={styles.caption}>
            Cloud backups are disabled on Android and excluded per-file on iOS.
          </Text>
          <AppButton title="Clear Chat History" variant="danger" onPress={handleClearHistory} />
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
        visible={pinModalVisible}
        mode="setup"
        onClose={() => setPinModalVisible(false)}
        onSubmit={handleSavePin}
      />
    </ScreenContainer>
  );
}
