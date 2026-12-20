import { StyleSheet } from 'react-native';

export const createBackupStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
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
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
      gap: theme.spacing.md,
    },
    cardTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    caption: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    notice: {
      ...theme.typography.callout,
      color: theme.colors.primary,
    },
    errorText: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
    },
    input: {
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
      borderColor: controlBorderColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      minHeight: theme.minTouchTarget,
    },
  });
};
