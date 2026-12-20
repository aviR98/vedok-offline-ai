import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft } from 'lucide-react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLockOverlay } from '../src/components/AppLockOverlay';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { Icon } from '../src/components/Icon';
import { AppProvider, useApp } from '../src/context/AppContext';
import { inferenceService } from '../src/services/InferenceService';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';

function HeaderBackButton({ navigation }) {
  const theme = useTheme();
  const styles = useMemo(() => createHeaderStyles(theme), [theme]);
  const router = useRouter();

  const handlePress = useCallback(() => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [navigation, router]);

  return (
    <Pressable
      testID="header-back-btn"
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={handlePress}
      style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
    >
      <Icon icon={ArrowLeft} size={theme.isElder ? 24 : 22} color={theme.colors.text} />
    </Pressable>
  );
}

function ThemedStack() {
  const theme = useTheme();
  const { colors, isDark } = theme;
  const stackAnimation = theme.motion.reduceMotion ? 'fade' : 'default';

  const baseScreenOptions = useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.text,
      contentStyle: { backgroundColor: colors.background },
      headerShadowVisible: false,
      animation: stackAnimation,
    }),
    [colors.background, colors.surface, colors.text, stackAnimation],
  );

  const renderBack = useCallback(
    ({ navigation }) => <HeaderBackButton navigation={navigation} />,
    [],
  );

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={baseScreenOptions}>
        <Stack.Screen name="index" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="onboarding"
          options={{ title: 'Setup', headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen name="chat" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="models" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="settings" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen
          name="search"
          options={({ navigation }) => ({
            title: 'Offline Search',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="models/[id]"
          options={({ navigation }) => ({
            title: 'Model Details',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="models/import"
          options={({ navigation }) => ({
            title: 'Import Model',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="packs/[id]"
          options={({ navigation }) => ({
            title: 'Life Pack',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="packs/reader"
          options={({ navigation }) => ({
            title: 'Offline Reader',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="storage"
          options={({ navigation }) => ({
            title: 'Storage',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="downloads"
          options={({ navigation }) => ({
            title: 'Downloads & Queue',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="profiles"
          options={({ navigation }) => ({
            title: 'Family Profiles',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="diagnostics"
          options={({ navigation }) => ({
            title: 'Diagnostics',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="elder"
          options={({ navigation }) => ({
            title: 'Elder Home',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="privacy-trust"
          options={({ navigation }) => ({
            title: 'Privacy & Trust',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="device-health"
          options={({ navigation }) => ({
            title: 'Device Health',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="about"
          options={({ navigation }) => ({
            title: 'About & FAQ',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="templates"
          options={({ navigation }) => ({
            title: 'Templates',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="scam-check"
          options={({ navigation }) => ({
            title: 'Scam Check',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="personas"
          options={({ navigation }) => ({
            title: 'Personas',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="backup"
          options={({ navigation }) => ({
            title: 'Export & Backup',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="memory"
          options={({ navigation }) => ({
            title: 'On-Device Memory',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="accessibility"
          options={({ navigation }) => ({
            title: 'Accessibility',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="languages"
          options={({ navigation }) => ({
            title: 'Languages',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="limits-capabilities"
          options={({ navigation }) => ({
            title: 'Limits & Capabilities',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="developer-message"
          options={({ navigation }) => ({
            title: 'Developer Message',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen
          name="support-request"
          options={({ navigation }) => ({
            title: 'Support Request',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Stack.Screen name="tools" options={{ headerShown: false }} />
        <Stack.Screen name="scan-ocr" options={{ headerShown: false }} />
        <Stack.Screen name="voice-input" options={{ headerShown: false }} />
        <Stack.Screen name="syllabus-tracker" options={{ headerShown: false }} />
        <Stack.Screen name="exam-prep" options={{ headerShown: false }} />
        <Stack.Screen name="exam-mock-quiz" options={{ headerShown: false }} />
        <Stack.Screen name="exam-results" options={{ headerShown: false }} />
        <Stack.Screen name="flashcards" options={{ headerShown: false }} />
        <Stack.Screen name="bedtime-stories" options={{ headerShown: false }} />
        <Stack.Screen name="story-reader" options={{ headerShown: false }} />
        <Stack.Screen name="attendance-import" options={{ headerShown: false }} />
        <Stack.Screen name="attendance-tracker" options={{ headerShown: false }} />
        <Stack.Screen name="form-generator" options={{ headerShown: false }} />
        <Stack.Screen name="form-preview" options={{ headerShown: false }} />
        <Stack.Screen name="profession-tools" options={{ headerShown: false }} />
        <Stack.Screen name="farmer-companion" options={{ headerShown: false }} />
        <Stack.Screen name="elder-medicine" options={{ headerShown: false }} />
        <Stack.Screen name="shopkeeper-sheet" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

function RecoveryBoundary({ children }) {
  const router = useRouter();
  const {
    activeModel,
    diagnostics,
    switchToSmallerModel,
    lowerContextLength,
    verifyActiveModelSha256,
  } = useApp();

  const handleSwitchSmaller = useCallback(async () => {
    const res = await switchToSmallerModel?.();
    if (!res?.switched) {
      router.replace('/(tabs)/library');
    }
  }, [router, switchToSmallerModel]);

  const handleLowerContext = useCallback(async () => {
    if (lowerContextLength) {
      await lowerContextLength(2048);
    } else if (activeModel) {
      await inferenceService.loadModel(activeModel, { contextLength: 2048 });
    }
  }, [activeModel, lowerContextLength]);

  const handleVerifySha256 = useCallback(async () => {
    if (verifyActiveModelSha256) {
      const check = await verifyActiveModelSha256();
      if (check?.ok) return check;
    }
    router.replace('/storage');
    return null;
  }, [router, verifyActiveModelSha256]);

  return (
    <ErrorBoundary
      activeModelName={activeModel?.name || null}
      contextLength={diagnostics?.contextLength || null}
      onSwitchSmallerModel={handleSwitchSmaller}
      onLowerContext={handleLowerContext}
      onVerifySha256={handleVerifySha256}
    >
      {children}
    </ErrorBoundary>
  );
}

function ThemeBridge({ children }) {
  const {
    activeProfileId,
    themePreference,
    fontScaleOverride,
    highContrastPref,
    appLockEnabled,
    appLocked,
    appInBackground,
    unlockApp,
  } = useApp();
  return (
    <ThemeProvider
      activeProfileId={activeProfileId}
      initialPreference={themePreference}
      initialFontScaleOverride={fontScaleOverride}
      initialHighContrast={highContrastPref}
    >
      {children}
      <AppLockOverlay
        visible={appLockEnabled && (appInBackground || appLocked)}
        blurOnly={appInBackground && !appLocked}
        onUnlock={unlockApp}
      />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [, setSyncedPref] = useState(null);
  const styles = useMemo(() => createLayoutStyles(), []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <AppProvider onThemePreferenceLoaded={setSyncedPref}>
            <RecoveryBoundary>
              <ThemeBridge>
                <ThemedStack />
              </ThemeBridge>
            </RecoveryBoundary>
          </AppProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const createLayoutStyles = () =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
  });

const createHeaderStyles = (theme) =>
  StyleSheet.create({
    btn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      marginHorizontal: theme.spacing.xs,
      borderRadius: theme.radii.full,
    },
    btnPressed: {
      backgroundColor: theme.colors.sunken || theme.colors.surfaceAlt,
    },
  });
