import { StyleSheet } from 'react-native';

export const createProfessionToolsStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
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
    navSpacer: {
      width: theme.minTouchTarget,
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
    winBanner: {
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
    winLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    winText: {
      ...theme.typography.callout,
      fontFamily: theme.typography.headline.fontFamily,
      color: onPrimarySoft,
      flexShrink: 1,
    },
    winMeta: {
      ...theme.typography.mono,
      color: theme.colors.primary,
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
      borderWidth,
      borderColor: theme.isHighContrast ? theme.colors.borderStrong : hairlineColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.isHighContrast ? theme.colors.primary : theme.colors.primarySoft,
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
  });
};
