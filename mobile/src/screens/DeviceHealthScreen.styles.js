import { StyleSheet } from 'react-native';

export const createDeviceHealthStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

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
    metricValue: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    resultBox: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
      gap: theme.spacing.xs,
    },
    resultTitle: {
      ...theme.typography.headline,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    resultMetric: {
      ...theme.typography.mono,
      color: theme.colors.text,
    },
    caption: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    errorText: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
    },
  });
};
