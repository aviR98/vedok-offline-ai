import { StyleSheet } from 'react-native';

export const createAboutStyles = (theme) =>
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
    faqRow: {
      minHeight: theme.minTouchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: theme.spacing.sm,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
    faqQ: {
      ...theme.typography.label,
      color: theme.colors.text,
      flex: 1,
    },
    faqA: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      paddingBottom: theme.spacing.sm,
    },
    licenseRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: theme.spacing.xs,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
    },
    licenseName: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    licenseType: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
  });
