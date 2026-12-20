import { StyleSheet } from 'react-native';

export const createAttendanceImportStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const onSunken = theme.colors.onSunken || theme.colors.text;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;
  const borderWidth = theme.isHighContrast
    ? theme.metrics.borderWidth.emphasis
    : theme.metrics.borderWidth.hairline;
  const strongBorderColor = theme.isHighContrast ? theme.colors.borderStrong : hairlineColor;

  return StyleSheet.create({
    topBar: {
      minHeight: 56,
      paddingHorizontal: theme.spacing.gutter,
      borderBottomWidth: borderWidth,
      borderBottomColor: strongBorderColor,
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
    uploadCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.sheet,
      borderWidth,
      borderStyle: 'dashed',
      borderColor: controlBorder,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.xl,
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    uploadIconBox: {
      width: 48,
      height: 48,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    uploadTextGroup: {
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    uploadTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
      textAlign: 'center',
    },
    uploadBody: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    formatsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    formatPill: {
      minHeight: 28,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    formatPillText: {
      ...theme.typography.mono,
      color: onSunken,
    },
    uploadBtn: {
      width: '100%',
    },
    recentMeta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    footerText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    errorText: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
      textAlign: 'center',
    },
    toastPosition: {
      bottom: theme.spacing.lg,
    },
    iconColorPrimarySoft: {
      color: onPrimarySoft,
    },
  });
};
