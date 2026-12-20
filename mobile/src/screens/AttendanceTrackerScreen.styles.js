import { StyleSheet } from 'react-native';

export const createAttendanceTrackerStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimary = theme.colors.onPrimary || theme.colors.textInverse;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const onDanger = theme.colors.onDanger || theme.colors.textInverse;
  const onSunken = theme.colors.onSunken || theme.colors.text;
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
    syncRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    syncText: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    summaryStrip: {
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      borderBottomWidth: borderWidth,
      borderBottomColor: strongBorderColor,
      backgroundColor: theme.colors.surface,
      gap: theme.spacing.sm,
    },
    dateBarRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    dateStepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    dateStepBtn: {
      width: theme.isElder ? 44 : 32,
      height: theme.isElder ? 44 : 32,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateLabel: {
      ...theme.typography.callout,
      fontFamily: theme.typography.headline.fontFamily,
      color: theme.colors.text,
      paddingHorizontal: theme.spacing.xs,
    },
    allPresentBtn: {
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    allPresentText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.sectionLabel.fontFamily,
      color: onPrimarySoft,
    },
    countsGrid: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    countCardPresent: {
      flex: 1,
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    countCardAbsent: {
      flex: 1,
      backgroundColor: theme.colors.dangerSoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    countCardLate: {
      flex: 1,
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    countLabelPresent: {
      ...theme.typography.footnote,
      color: onPrimarySoft,
    },
    countValuePresent: {
      ...theme.typography.mono,
      color: onPrimarySoft,
    },
    countLabelAbsent: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
    },
    countValueAbsent: {
      ...theme.typography.mono,
      color: theme.colors.danger,
    },
    countLabelLate: {
      ...theme.typography.footnote,
      color: theme.colors.warning,
    },
    countValueLate: {
      ...theme.typography.mono,
      color: theme.colors.warning,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.surface,
      borderWidth,
      borderColor: strongBorderColor,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.md,
      minHeight: theme.minTouchTarget,
    },
    searchInput: {
      flex: 1,
      ...theme.typography.callout,
      color: theme.colors.text,
      paddingVertical: theme.spacing.xs,
    },
    percentText: {
      ...theme.typography.mono,
      color: theme.colors.primary,
    },
    rosterList: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: strongBorderColor,
      overflow: 'hidden',
    },
    rowDivider: {
      height: theme.metrics.borderWidth.hairline,
      backgroundColor: hairlineColor,
    },
    rosterRow: {
      minHeight: 60,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    studentInfo: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    rollMono: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    studentName: {
      ...theme.typography.body,
      color: theme.colors.text,
      flex: 1,
    },
    statusBtnGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    statusBtn: {
      width: theme.isElder ? 44 : 36,
      height: theme.isElder ? 44 : 36,
      borderRadius: theme.radii.badge,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusBtnActiveP: {
      backgroundColor: theme.colors.primary,
    },
    statusBtnActiveA: {
      backgroundColor: theme.colors.danger,
    },
    statusBtnActiveL: {
      backgroundColor: theme.colors.warningSoft,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: theme.colors.warning,
    },
    statusBtnText: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    statusBtnTextActiveP: {
      color: onPrimary,
    },
    statusBtnTextActiveA: {
      color: onDanger,
    },
    statusBtnTextActiveL: {
      color: theme.colors.warning,
    },
    emptyRoster: {
      padding: theme.spacing.lg,
      alignItems: 'center',
    },
    emptyRosterText: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    footerBar: {
      backgroundColor: theme.colors.surface,
      borderTopWidth: borderWidth,
      borderTopColor: strongBorderColor,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    footerInfo: {
      flex: 1,
      gap: 2,
    },
    footerTitle: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    footerMeta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    footerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    exportBtn: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: strongBorderColor,
      backgroundColor: sunkenColor,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    exportBtnText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.sectionLabel.fontFamily,
      color: onSunken,
    },
    doneBtn: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.base,
    },
    toastPosition: {
      bottom: theme.spacing.xl,
    },
    aiActionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    aiActionBtn: {
      flexGrow: 1,
      paddingHorizontal: theme.spacing.sm,
    },
  });
};
