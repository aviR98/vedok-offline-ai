import { StyleSheet } from 'react-native';

export const createFeaturesHubStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const onWarningSoft = theme.colors.onWarningSoft || theme.colors.warning;

  return StyleSheet.create({
    topBar: {
      minHeight: 56,
      paddingHorizontal: theme.spacing.gutter,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: hairlineColor,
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
    navSpacer: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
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
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.lg,
    },
    filterStrip: {
      flexGrow: 0,
    },
    filterStripContent: {
      gap: theme.spacing.xs,
      alignItems: 'center',
    },
    filterChip: {
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primarySoft,
    },
    filterChipPressed: {
      backgroundColor: sunkenColor,
    },
    filterChipText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    filterChipTextActive: {
      ...theme.typography.sectionLabel,
      color: onPrimarySoft,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: theme.radii.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBoxPrimary: {
      backgroundColor: theme.colors.primarySoft,
    },
    iconBoxDefault: {
      backgroundColor: sunkenColor,
    },
    iconBoxWarning: {
      backgroundColor: theme.colors.warningSoft,
    },
    iconColorPrimary: {
      color: onPrimarySoft,
    },
    iconColorWarning: {
      color: onWarningSoft,
    },
    toastPosition: {
      bottom: theme.spacing.lg,
    },
  });
};
