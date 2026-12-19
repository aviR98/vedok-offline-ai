import { StyleSheet } from 'react-native';

export const createModelDetailStyles = (theme) =>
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
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    badge: {
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.surfaceAlt,
    },
    badgeAllow: {
      backgroundColor: theme.colors.successSoft,
    },
    badgeWarn: {
      backgroundColor: theme.colors.warningSoft,
    },
    badgeBlock: {
      backgroundColor: theme.colors.dangerSoft,
    },
    badgeText: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    badgeTextAllow: {
      color: theme.colors.success,
    },
    badgeTextWarn: {
      color: theme.colors.warning,
    },
    badgeTextBlock: {
      color: theme.colors.danger,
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
    kpiGrid: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    kpiBox: {
      flex: 1,
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    kpiLabel: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    kpiValue: {
      ...theme.typography.title,
      color: theme.colors.primary,
    },
    note: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    actions: {
      gap: theme.spacing.sm,
    },
    statusText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
  });
