import { StyleSheet } from 'react-native';

export const createRecoveryStyles = (theme) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
    },
    scrollContent: {
      flexGrow: 1,
      width: '100%',
      maxWidth: theme.metrics.maxContentWidth,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xl,
      gap: theme.spacing.lg,
    },
    heroCard: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    iconWrap: {
      width: theme.minTouchTarget,
      height: theme.minTouchTarget,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.body,
      color: theme.colors.textSecondary,
    },
    badge: {
      alignSelf: 'flex-start',
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeText: {
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    metaBox: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    metaLabel: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    metaValue: {
      ...theme.typography.mono,
      color: theme.colors.text,
    },
    actions: {
      gap: theme.spacing.sm,
    },
    actionBtn: {
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.md,
      borderWidth: theme.metrics.borderWidth.hairline,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    primaryBtn: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    primaryBtnPressed: {
      backgroundColor: theme.colors.primaryPressed,
    },
    secondaryBtn: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
    },
    secondaryBtnPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    primaryLabel: {
      ...theme.typography.bodyMedium,
      color: theme.colors.textInverse,
    },
    secondaryLabel: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    btnDisabled: {
      opacity: 0.5,
    },
    statusBanner: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
    },
    statusText: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    errorBanner: {
      backgroundColor: theme.colors.dangerSoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
    },
    errorText: {
      ...theme.typography.label,
      color: theme.colors.danger,
    },
  });
