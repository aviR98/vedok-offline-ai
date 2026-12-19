import { StyleSheet } from 'react-native';

export const createPackDetailStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    hero: {
      gap: theme.spacing.xs,
    },
    title: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    summary: {
      ...theme.typography.body,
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
    specRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      paddingVertical: theme.spacing.xs,
    },
    specRowLast: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    specLabel: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    specValue: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
      flexShrink: 1,
      textAlign: 'right',
    },
    actions: {
      gap: theme.spacing.sm,
    },
    note: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
  });
