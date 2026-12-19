import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  testID,
  style,
}) {
  const { colors, typography, spacing, radii, minTouchTarget, metrics } = useTheme();

  const palette = {
    primary: {
      bg: colors.primary,
      pressed: colors.primaryPressed,
      text: colors.textInverse,
      border: colors.primary,
    },
    secondary: {
      bg: colors.surface,
      pressed: colors.surfaceAlt,
      text: colors.text,
      border: colors.borderStrong,
    },
    danger: {
      bg: colors.danger,
      pressed: colors.danger,
      text: colors.textInverse,
      border: colors.danger,
    },
    ghost: {
      bg: 'transparent',
      pressed: colors.surfaceAlt,
      text: colors.primary,
      border: 'transparent',
    },
  }[variant] || {
    bg: colors.primary,
    pressed: colors.primaryPressed,
    text: colors.textInverse,
    border: colors.primary,
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: minTouchTarget,
          borderRadius: radii.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderWidth: variant === 'ghost' ? 0 : metrics.borderWidth.hairline,
          borderColor: palette.border,
          backgroundColor: pressed ? palette.pressed : palette.bg,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <Text style={[typography.bodyMedium, { color: palette.text, textAlign: 'center' }]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
