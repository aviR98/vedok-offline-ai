import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Menu } from 'lucide-react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLockOverlay } from '../src/components/AppLockOverlay';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { ThreadDrawer } from '../src/components/ThreadDrawer';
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
      router.replace('/chat');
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
      <ArrowLeft size={theme.isElder ? 24 : 22} color={theme.colors.text} />
    </Pressable>
  );
}

function HeaderDrawerButton({ navigation }) {
  const theme = useTheme();
  const styles = useMemo(() => createHeaderStyles(theme), [theme]);

  return (
    <Pressable
      testID="chat-nav-drawer"
      accessibilityRole="button"
      accessibilityLabel="Open conversation history"
      onPress={() => navigation?.toggleDrawer?.()}
      style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
    >
      <Menu size={theme.isElder ? 24 : 22} color={theme.colors.text} />
    </Pressable>
  );
}

function ThemedDrawer() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createLayoutStyles(), []);

  const baseScreenOptions = useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.text,
      sceneStyle: { backgroundColor: colors.background },
      headerShadowVisible: false,
      drawerType: 'front',
      drawerStyle: { backgroundColor: colors.surface, width: 310 },
      drawerItemStyle: styles.hiddenItem,
    }),
    [colors.background, colors.surface, colors.text, styles.hiddenItem],
  );

  const renderDrawerContent = useCallback((props) => <ThreadDrawer {...props} />, []);

  const renderBack = useCallback(
    ({ navigation }) => <HeaderBackButton navigation={navigation} />,
    [],
  );

  const renderMenu = useCallback(
    ({ navigation }) => <HeaderDrawerButton navigation={navigation} />,
    [],
  );

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Drawer screenOptions={baseScreenOptions} drawerContent={renderDrawerContent}>
        <Drawer.Screen
          name="index"
          options={{ headerShown: false, swipeEnabled: false, drawerLabel: () => null }}
        />
        <Drawer.Screen
          name="chat"
          options={({ navigation }) => ({
            title: 'Vedok',
            headerLeft: () => renderMenu({ navigation }),
          })}
        />
        <Drawer.Screen
          name="search"
          options={({ navigation }) => ({
            title: 'Offline Search',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="onboarding"
          options={{ title: 'Setup', headerShown: false, swipeEnabled: false }}
        />
        <Drawer.Screen
          name="models"
          options={({ navigation }) => ({
            title: 'Models & Packs',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="models/[id]"
          options={({ navigation }) => ({
            title: 'Model Details',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="packs/[id]"
          options={({ navigation }) => ({
            title: 'Life Pack',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="packs/reader"
          options={({ navigation }) => ({
            title: 'Offline Reader',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="storage"
          options={({ navigation }) => ({
            title: 'Storage & Integrity',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="downloads"
          options={({ navigation }) => ({
            title: 'Downloads & Queue',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="profiles"
          options={({ navigation }) => ({
            title: 'Family Profiles',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="settings"
          options={({ navigation }) => ({
            title: 'Settings',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="diagnostics"
          options={({ navigation }) => ({
            title: 'Diagnostics',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="elder"
          options={({ navigation }) => ({
            title: 'Elder Home',
            headerLeft: () => renderMenu({ navigation }),
          })}
        />
        <Drawer.Screen
          name="privacy-trust"
          options={({ navigation }) => ({
            title: 'Privacy & Trust',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="device-health"
          options={({ navigation }) => ({
            title: 'Device Health',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="about"
          options={({ navigation }) => ({
            title: 'About & FAQ',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="templates"
          options={({ navigation }) => ({
            title: 'Templates',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="scam-check"
          options={({ navigation }) => ({
            title: 'Scam Check',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="personas"
          options={({ navigation }) => ({
            title: 'Personas',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="backup"
          options={({ navigation }) => ({
            title: 'Export & Backup',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="memory"
          options={({ navigation }) => ({
            title: 'On-Device Memory',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
        <Drawer.Screen
          name="accessibility"
          options={({ navigation }) => ({
            title: 'Accessibility',
            headerLeft: () => renderBack({ navigation }),
          })}
        />
      </Drawer>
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
      router.replace('/models');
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
                <ThemedDrawer />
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
    hiddenItem: {
      display: 'none',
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
      borderRadius: theme.radii.sm,
    },
    btnPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
  });
