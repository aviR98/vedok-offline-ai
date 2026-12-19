import { StyleSheet } from 'react-native';

export const createScamCheckStyles = (theme) =>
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
    input: {
      minHeight: 140,
      textAlignVertical: 'top',
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
    },
    resultCard: {
      borderRadius: theme.radii.lg,
      borderWidth: theme.metrics.borderWidth.emphasis,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    resultHigh: {
      backgroundColor: theme.colors.dangerSoft,
      borderColor: theme.colors.danger,
    },
    resultCaution: {
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
    },
    resultLow: {
      backgroundColor: theme.colors.successSoft,
      borderColor: theme.colors.success,
    },
    resultTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    scoreText: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    reasonText: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
    actions: {
      gap: theme.spacing.sm,
    },
  });
