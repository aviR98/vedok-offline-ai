import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeProvider';

export function ScreenContainer({ children, edges = ['left', 'right', 'bottom'], padded = false }) {
  const { colors, metrics, spacing } = useTheme();

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.inner,
          {
            maxWidth: metrics.maxContentWidth,
            paddingHorizontal: padded ? spacing.lg : 0,
            paddingTop: padded ? spacing.md : 0,
          },
        ]}
      >
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
  },
  inner: {
    flex: 1,
    width: '100%',
  },
});
