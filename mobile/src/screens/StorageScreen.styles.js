import { StyleSheet } from 'react-native';

export const createStorageStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    statusText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    summaryCard: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      overflow: 'hidden',
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    summaryRowBorder: {
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
    },
    summaryLabel: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    summaryValue: {
      ...theme.typography.mono,
      color: theme.colors.text,
    },
    actionGroup: {
      gap: theme.spacing.sm,
    },
    section: {
      gap: theme.spacing.md,
    },
    sectionTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    cardTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
      flex: 1,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    cardBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeOk: {
      backgroundColor: theme.colors.successSoft,
    },
    badgeWarn: {
      backgroundColor: theme.colors.warningSoft,
    },
    badgeErr: {
      backgroundColor: theme.colors.dangerSoft,
    },
    badgeIdle: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    badgeTextOk: {
      ...theme.typography.caption,
      color: theme.colors.success,
    },
    badgeTextErr: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    badgeTextIdle: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    flex: {
      flex: 1,
    },
  });
