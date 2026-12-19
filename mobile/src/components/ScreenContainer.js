import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeProvider';

export function ScreenContainer({ children, edges = ['left', 'right', 'bottom'], padded = false }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <SafeAreaView edges={edges} style={styles.safe}>
      <View style={[styles.inner, padded && styles.innerPadded]}>{children}</View>
    </SafeAreaView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: theme.colors.background,
    },
    inner: {
      flex: 1,
      width: '100%',
      maxWidth: theme.metrics.maxContentWidth,
    },
    innerPadded: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
    },
  });
