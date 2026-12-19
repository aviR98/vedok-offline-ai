import { StyleSheet } from 'react-native';

export const createPrivacyTrustStyles = (theme) =>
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
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flex: 1,
    },
    cardTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    body: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    caption: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    badgeOk: {
      backgroundColor: theme.colors.successSoft,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeOkText: {
      ...theme.typography.caption,
      color: theme.colors.success,
    },
    badgeWarn: {
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeWarnText: {
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    keyBox: {
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.sm,
      padding: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    mono: {
      ...theme.typography.mono,
      color: theme.colors.codeText,
    },
    jsonBox: {
      backgroundColor: theme.colors.codeBackground,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.sm,
      padding: theme.spacing.sm,
      maxHeight: 240,
    },
  });
