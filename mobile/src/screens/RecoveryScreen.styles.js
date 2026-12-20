import { StyleSheet } from 'react-native';

export const createRecoveryStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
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
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.xl,
      gap: theme.spacing.section,
    },
    heroCard: {
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.gutter,
      gap: theme.spacing.md,
    },
    iconWrap: {
      width: theme.minTouchTarget,
      height: theme.minTouchTarget,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badge: {
      alignSelf: 'flex-start',
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.badge,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.onWarningSoft || theme.colors.warning,
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    metaBox: {
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.default,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    metaLabel: {
      ...theme.typography.footnote,
      color: mutedColor,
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
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      paddingHorizontal: theme.spacing.gutter,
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
      borderColor: controlBorderColor,
    },
    secondaryBtnPressed: {
      backgroundColor: sunkenColor,
    },
    primaryLabel: {
      ...theme.typography.headline,
      color: onPrimaryColor,
    },
    secondaryLabel: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    btnDisabled: {
      opacity: 0.5,
    },
    statusBanner: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.default,
      padding: theme.spacing.md,
    },
    statusText: {
      ...theme.typography.callout,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    errorBanner: {
      backgroundColor: theme.colors.dangerSoft,
      borderRadius: theme.radii.default,
      padding: theme.spacing.md,
    },
    errorText: {
      ...theme.typography.callout,
      color: theme.colors.onDangerSoft || theme.colors.danger,
    },
  });
};
