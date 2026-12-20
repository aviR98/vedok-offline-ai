import { StyleSheet } from 'react-native';

export const createFarmerCompanionStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const onPrimary = theme.colors.onPrimary || theme.colors.textInverse;
  const onSunken = theme.colors.onSunken || theme.colors.text;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;
  const borderWidth = theme.isHighContrast
    ? theme.metrics.borderWidth.emphasis
    : theme.metrics.borderWidth.hairline;

  return StyleSheet.create({
    topBar: {
      minHeight: 56,
      paddingHorizontal: theme.spacing.gutter,
      borderBottomWidth: borderWidth,
      borderBottomColor: theme.isHighContrast ? theme.colors.borderStrong : hairlineColor,
      backgroundColor: theme.colors.background,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    navBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navBtnPressed: {
      backgroundColor: sunkenColor,
    },
    titleCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    titleText: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    subtitleText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.lg,
    },
    streakCard: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      borderWidth: theme.isHighContrast ? borderWidth : 0,
      borderColor: theme.colors.primary,
    },
    streakLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    streakIconCircle: {
      width: 40,
      height: 40,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakTextBlock: {
      flex: 1,
      gap: 2,
    },
    streakTitle: {
      ...theme.typography.headline,
      color: onPrimarySoft,
    },
    streakSubtitle: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    streakBadge: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.badge,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    streakBadgeText: {
      ...theme.typography.mono,
      color: theme.colors.primary,
    },
    chipStrip: {
      flexGrow: 0,
    },
    chipStripContent: {
      gap: theme.spacing.xs,
      alignItems: 'center',
    },
    cropChip: {
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.surface,
      borderWidth,
      borderColor: theme.isHighContrast ? theme.colors.borderStrong : hairlineColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cropChipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.isHighContrast ? theme.colors.primary : theme.colors.primarySoft,
    },
    cropChipPressed: {
      backgroundColor: sunkenColor,
    },
    cropChipText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    cropChipTextActive: {
      ...theme.typography.sectionLabel,
      color: onPrimarySoft,
    },
    calcCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: theme.isHighContrast ? theme.colors.borderStrong : hairlineColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    calcHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    calcTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    calcMeta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
    inputLabel: {
      ...theme.typography.callout,
      color: theme.colors.text,
      flex: 1,
    },
    numericInput: {
      minWidth: 96,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.badge,
      borderWidth,
      borderColor: controlBorder,
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.sm,
      ...theme.typography.mono,
      fontSize: theme.typography.callout.fontSize,
      color: theme.colors.text,
      textAlign: 'center',
    },
    unitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    unitPill: {
      minHeight: theme.isElder ? 44 : 32,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unitPillActive: {
      backgroundColor: theme.colors.primarySoft,
    },
    unitPillText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    unitPillTextActive: {
      ...theme.typography.sectionLabel,
      color: onPrimarySoft,
    },
    paramRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    paramCol: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    paramLabel: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    paramInput: {
      minHeight: theme.isElder ? 48 : 40,
      borderRadius: theme.radii.badge,
      borderWidth,
      borderColor: controlBorder,
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.sm,
      ...theme.typography.mono,
      color: theme.colors.text,
      textAlign: 'center',
    },
    metricsGrid: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.sm,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
    },
    metricTile: {
      flex: 1,
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.badge,
      padding: theme.spacing.sm,
      gap: 2,
    },
    metricLabel: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    metricValue: {
      ...theme.typography.callout,
      fontFamily: theme.typography.monoSemibold.fontFamily,
      fontVariant: ['tabular-nums'],
      color: onSunken,
    },
    actionSection: {
      gap: theme.spacing.sm,
    },
    scanCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: theme.isHighContrast ? theme.colors.borderStrong : hairlineColor,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
    scanCardPressed: {
      backgroundColor: sunkenColor,
    },
    scanLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    scanIconBox: {
      width: 40,
      height: 40,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.warningSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scanTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    scanSubtitle: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    winBanner: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderWidth: theme.isHighContrast ? borderWidth : 0,
      borderColor: theme.colors.primary,
    },
    winBannerText: {
      ...theme.typography.callout,
      color: onPrimarySoft,
      flex: 1,
    },
    primaryBtnIconColor: {
      color: onPrimary,
    },
  });
};
