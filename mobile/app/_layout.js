import React, { useMemo, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProvider, useApp } from '../src/context/AppContext';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';

function ThemedStack() {
  const { colors, isDark } = useTheme();
  const screenOptions = useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.text,
      contentStyle: { backgroundColor: colors.background },
      headerShadowVisible: false,
    }),
    [colors.background, colors.surface, colors.text],
  );
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="chat" options={{ title: 'Vedok Chat', headerBackVisible: false }} />
        <Stack.Screen name="onboarding" options={{ title: 'Setup' }} />
        <Stack.Screen name="models" options={{ title: 'Models & Packs' }} />
        <Stack.Screen name="storage" options={{ title: 'Storage & Integrity' }} />
        <Stack.Screen name="profiles" options={{ title: 'Family Profiles' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="diagnostics" options={{ title: 'Diagnostics' }} />
      </Stack>
    </>
  );
}

function ThemeBridge({ children }) {
  const { activeProfileId, themePreference } = useApp();
  return (
    <ThemeProvider activeProfileId={activeProfileId} initialPreference={themePreference}>
      {children}
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [, setSyncedPref] = useState(null);
  return (
    <SafeAreaProvider>
      <AppProvider onThemePreferenceLoaded={setSyncedPref}>
        <ThemeBridge>
          <ThemedStack />
        </ThemeBridge>
      </AppProvider>
    </SafeAreaProvider>
  );
}
