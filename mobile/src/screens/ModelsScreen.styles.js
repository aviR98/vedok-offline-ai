import { StyleSheet } from 'react-native';

function buildProgressWidths() {
  const map = {};
  for (let pct = 0; pct <= 100; pct += 1) {
    map[`progress${pct}`] = { width: `${pct}%` };
  }
  return map;
}

export const createModelsStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    root: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.lg,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    largeTitle: {
      ...theme.typography.largeTitle,
      color: theme.colors.onBackground || theme.colors.text,
      flex: 1,
    },
    headerIcons: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    headerIconBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerIconBtnPressed: {
      backgroundColor: sunkenColor,
    },
    controlsBlock: {
      gap: theme.spacing.md,
    },
    factRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    factText: {
      ...theme.typography.mono,
      color: mutedColor,
      flex: 1,
    },
    staleNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.full,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    staleNoticeText: {
      ...theme.typography.footnote,
      color: theme.colors.onWarningSoft || theme.colors.warning,
    },
    sectionsStack: {
      gap: theme.spacing.section,
    },
    rowWrap: {
      position: 'relative',
    },
    metaStack: {
      gap: theme.spacing.xs,
    },
    metaMono: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    sourceText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    crowdText: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    guardLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    guardTextAllow: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    guardTextWarn: {
      ...theme.typography.footnote,
      color: theme.colors.warning,
    },
    guardTextBlock: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
    },
    trailingCluster: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    inUsePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.full,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    inUseText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    usePillBtn: {
      minHeight: theme.isElder ? theme.metrics.touchTargets.standard : 32,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.full,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    usePillBtnPressed: {
      backgroundColor: sunkenColor,
    },
    usePillText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
    iconActionBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconActionBtnPressed: {
      backgroundColor: sunkenColor,
    },
    iconActionBtnDisabled: {
      opacity: 0.3,
    },
    downloadBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    downloadBtnPressed: {
      backgroundColor: theme.colors.primarySoft,
    },
    downloadBtnDisabled: {
      opacity: 0.3,
    },
    progressTrack: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 2,
      backgroundColor: sunkenColor,
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.colors.primary,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.xs,
    },
    footerText: {
      ...theme.typography.footnote,
      color: mutedColor,
      flex: 1,
    },
    sheetBody: {
      gap: theme.spacing.sm,
    },
    sheetText: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    sheetNote: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    sheetFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
    ...buildProgressWidths(),
  });
};
