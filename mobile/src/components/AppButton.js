import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

const VALID_VARIANTS = new Set(['primary', 'secondary', 'danger', 'ghost']);

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  testID,
  icon = null,
  style,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const variantKey = VALID_VARIANTS.has(variant) ? variant : 'primary';

  const indicatorColor =
    variantKey === 'secondary'
      ? theme.colors.text
      : variantKey === 'ghost'
        ? theme.colors.primary
        : theme.colors.textInverse;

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
        styles[variantKey],
        pressed && styles[`${variantKey}Pressed`],
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={indicatorColor} />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, styles[`${variantKey}Label`]]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    button: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    disabled: {
      opacity: 0.5,
    },
    primary: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    primaryPressed: {
      backgroundColor: theme.colors.primaryPressed,
    },
    secondary: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
    },
    secondaryPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    danger: {
      backgroundColor: theme.colors.danger,
      borderColor: theme.colors.danger,
    },
    dangerPressed: {
      backgroundColor: theme.colors.danger,
    },
    ghost: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
    },
    ghostPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    label: {
      ...theme.typography.bodyMedium,
      textAlign: 'center',
    },
    primaryLabel: {
      color: theme.colors.textInverse,
    },
    secondaryLabel: {
      color: theme.colors.text,
    },
    dangerLabel: {
      color: theme.colors.textInverse,
    },
    ghostLabel: {
      color: theme.colors.primary,
    },
  });
