import { StyleSheet } from 'react-native';

export const createBackupStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    cardTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    caption: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    notice: {
      ...theme.typography.label,
      color: theme.colors.success,
    },
    errorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    input: {
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      minHeight: theme.minTouchTarget,
    },
  });
