import { StyleSheet } from 'react-native';

export const createScamCheckStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.lg,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    input: {
      minHeight: 140,
      textAlignVertical: 'top',
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
      borderColor: controlBorderColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
    },
    resultCard: {
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      padding: theme.spacing.base,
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
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    resultTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    scoreText: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    reasonText: {
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    actions: {
      gap: theme.spacing.sm,
    },
  });
};
