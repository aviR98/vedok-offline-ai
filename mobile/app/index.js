import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';

import { useApp } from '../src/context/AppContext';
import { useTheme } from '../src/theme/ThemeProvider';

/**
 * True offline cold start gate:
 * - If a verified model is already installed locally -> boot directly into Chat.
 * - Otherwise -> launch Zero-Jargon Auto-Pilot Onboarding.
 */
export default function IndexGate() {
  const { bootReady, installedModels } = useApp();
  const { colors } = useTheme();

  if (!bootReady) {
    return (
      <View style={[styles.loader, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <Redirect href={installedModels.length > 0 ? '/chat' : '/onboarding'} />;
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
