import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { PinModal } from '../components/PinModal';
import { clearAllThreads } from '../storage/sqlite';
import { clearKidPin, setKidPin } from '../utils/securePin';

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
  const { colors, typography, spacing, radii, metrics } = useTheme();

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
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl }}>
        <Text style={[typography.headline, { color: colors.text }]}>Settings</Text>

        <View
          style={[
            styles.section,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: metrics.borderWidth.hairline,
              borderRadius: radii.lg,
              padding: spacing.md,
              gap: spacing.sm,
            },
          ]}
        >
          <Text style={[typography.subtitle, { color: colors.text }]}>Appearance</Text>
          {activeProfileId === 'elder' ? (
            <Text style={[typography.caption, { color: colors.warning }]}>
              Elder Mode enforces high-contrast palette and 1.35x typography.
            </Text>
          ) : null}
          <View style={[styles.row, { gap: spacing.sm }]}>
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

        <View
          style={[
            styles.toggleRow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: metrics.borderWidth.hairline,
              borderRadius: radii.lg,
              padding: spacing.md,
            },
          ]}
        >
          <View style={styles.toggleText}>
            <Text style={[typography.subtitle, { color: colors.text }]}>Anonymous Benchmarks</Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Strict opt-in (default OFF). Sends model ID, RAM bucket, tok/s, TTFT, and peak RAM
              only. Zero chats or identifiers.
            </Text>
          </View>
          <Switch
            testID="settings-telemetry-switch"
            value={telemetryOptIn}
            onValueChange={updateTelemetryOptIn}
            accessibilityLabel="Anonymous benchmark telemetry toggle"
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>

        <View
          style={[
            styles.section,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: metrics.borderWidth.hairline,
              borderRadius: radii.lg,
              padding: spacing.md,
              gap: spacing.sm,
            },
          ]}
        >
          <Text style={[typography.subtitle, { color: colors.text }]}>Kid Mode Parent PIN</Text>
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

        <View
          style={[
            styles.section,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: metrics.borderWidth.hairline,
              borderRadius: radii.lg,
              padding: spacing.md,
              gap: spacing.sm,
            },
          ]}
        >
          <Text style={[typography.subtitle, { color: colors.text }]}>Local Data</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Cloud backups are disabled on Android and excluded per-file on iOS.
          </Text>
          <AppButton title="Clear Chat History" variant="danger" onPress={handleClearHistory} />
        </View>

        <Pressable
          testID="settings-version-tap"
          accessibilityRole="button"
          accessibilityLabel={`App version ${APP_VERSION}`}
          onPress={handleVersionTap}
          style={[styles.versionBox, { padding: spacing.md }]}
        >
          <Text style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}>
            Vedok Offline AI v{APP_VERSION}
          </Text>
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

const styles = StyleSheet.create({
  section: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
  },
  flex: {
    flex: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleText: {
    flex: 1,
    gap: 4,
  },
  versionBox: {
    alignItems: 'center',
  },
});
