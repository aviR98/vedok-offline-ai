import { StyleSheet } from 'react-native';

export const createDisclaimerStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const onDangerColor = theme.colors.onDanger || theme.colors.textInverse;
  const callBtnHeight = theme.isElder ? 72 : 64;
  const monoDigitSize = Math.round(22 * theme.fontScale);

  return StyleSheet.create({
    banner: {
      width: 'auto',
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      marginHorizontal: theme.spacing.gutter,
      marginTop: theme.spacing.sm,
      padding: theme.spacing.base,
      gap: theme.spacing.md,
    },
    noticeRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.md,
    },
    noticeIconWrap: {
      marginTop: 2,
    },
    noticeBody: {
      flex: 1,
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    bannerActions: {
      gap: theme.spacing.sm,
    },
    quickCardLink: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      minHeight: theme.minTouchTarget,
      gap: theme.spacing.xs,
    },
    quickCardLinkText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.warning,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.pill,
      marginHorizontal: theme.spacing.gutter,
      marginTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
    },
    pillPressed: {
      backgroundColor: theme.colors.sunken || theme.colors.surfaceAlt,
    },
    pillText: {
      flex: 1,
      ...theme.typography.footnote,
      color: theme.colors.warning,
    },
    sheetContent: {
      gap: theme.spacing.base,
    },
    callStack: {
      gap: theme.spacing.md,
    },
    callBtnBase: {
      width: '100%',
      minHeight: callBtnHeight,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radii.default,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.base,
    },
    callDangerBtn: {
      backgroundColor: theme.colors.danger,
    },
    callDangerPressed: {
      backgroundColor: theme.colors.dangerPressed || theme.colors.danger,
    },
    callOutlineBtn: {
      backgroundColor: theme.colors.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorderColor,
    },
    callOutlinePressed: {
      backgroundColor: theme.colors.sunken || theme.colors.surfaceAlt,
    },
    callTextCol: {
      flex: 1,
      gap: 2,
    },
    callTitleRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: theme.spacing.xs,
    },
    callDangerLabel: {
      ...theme.typography.headline,
      color: onDangerColor,
    },
    callDangerDigits: {
      fontFamily: theme.typography.families.monoSemiBold,
      fontSize: monoDigitSize,
      lineHeight: Math.round(monoDigitSize * 1.2),
      fontVariant: ['tabular-nums'],
      color: onDangerColor,
    },
    callDangerSub: {
      ...theme.typography.footnote,
      color: onDangerColor,
      opacity: 0.85,
    },
    callOutlineLabel: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    callOutlineDigits: {
      fontFamily: theme.typography.families.monoSemiBold,
      fontSize: monoDigitSize,
      lineHeight: Math.round(monoDigitSize * 1.2),
      fontVariant: ['tabular-nums'],
      color: theme.colors.text,
    },
    callOutlineSub: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    waitSection: {
      gap: theme.spacing.md,
      paddingTop: theme.spacing.xs,
    },
    waitHeading: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    waitList: {
      gap: theme.spacing.md,
    },
    waitItem: {
      ...theme.typography.body,
      color: theme.colors.onElevated || theme.colors.text,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.xs,
    },
    footerText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    gateFooter: {
      gap: theme.spacing.md,
    },
    ackButton: {
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 52,
    },
  });
};
