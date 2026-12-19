import React, { useMemo } from 'react';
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
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!bootReady) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return <Redirect href={installedModels.length > 0 ? '/chat' : '/onboarding'} />;
}

const createStyles = (theme) =>
  StyleSheet.create({
    loader: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.background,
    },
  });
