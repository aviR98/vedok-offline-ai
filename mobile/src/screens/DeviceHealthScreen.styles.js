import { StyleSheet } from 'react-native';

export const createDeviceHealthStyles = (theme) =>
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
    metricRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: theme.spacing.xs,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
    },
    metricLabel: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    metricValue: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    resultBox: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    resultTitle: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    caption: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    errorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
  });
