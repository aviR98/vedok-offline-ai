import { StyleSheet } from 'react-native';

function buildPercentWidths() {
  const map = {};
  for (let pct = 0; pct <= 100; pct += 1) {
    map[`pct${pct}`] = { width: `${pct}%` };
  }
  return map;
}

export const createStorageStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
    root: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.section,
    },
    usageSection: {
      gap: theme.spacing.md,
    },
    usageBaseline: {
      flexDirection: 'row',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    usageNumber: {
      ...theme.typography.monoLg,
      color: theme.colors.onBackground || theme.colors.text,
    },
    usageLabel: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    usageBarTrack: {
      width: '100%',
      height: theme.spacing.sm,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      overflow: 'hidden',
      flexDirection: 'row',
      gap: 2,
    },
    usageBarModels: {
      height: '100%',
      backgroundColor: theme.colors.primary,
    },
    usageBarPacks: {
      height: '100%',
      backgroundColor: theme.colors.primarySoft,
    },
    usageLegend: {
      ...theme.typography.mono,
      color: mutedColor,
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
    redownloadBtn: {
      alignSelf: 'flex-start',
      minHeight: theme.isElder ? theme.metrics.touchTargets.standard : 32,
      justifyContent: 'center',
      paddingVertical: theme.spacing.xs,
    },
    redownloadText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.primary,
    },
    trailingCluster: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    statusCluster: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    statusTextOk: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    statusTextIdle: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    statusTextErr: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
    },
    trashBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    trashBtnPressed: {
      backgroundColor: sunkenColor,
    },
    verifyProgressTrack: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 2,
      backgroundColor: sunkenColor,
    },
    verifyProgressFill: {
      height: '100%',
      backgroundColor: theme.colors.primary,
    },
    sheetBody: {
      ...theme.typography.callout,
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
    ...buildPercentWidths(),
  });
};
