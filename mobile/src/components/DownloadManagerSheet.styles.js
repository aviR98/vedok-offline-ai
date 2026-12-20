import { StyleSheet } from 'react-native';

function buildFillWidths() {
  const map = {};
  for (let pct = 0; pct <= 100; pct += 5) {
    map[`fill${pct}`] = { width: `${pct}%` };
  }
  return map;
}

export const createDownloadManagerStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    list: {
      gap: theme.spacing.md,
    },
    emptyBox: {
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.default,
      padding: theme.spacing.xl,
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    emptyTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
      textAlign: 'center',
    },
    emptyBody: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    itemCard: {
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
      gap: theme.spacing.sm,
    },
    itemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    itemTitleWrap: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    itemTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    itemMeta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    statusBadge: {
      borderRadius: theme.radii.badge,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      backgroundColor: sunkenColor,
    },
    statusDownloading: {
      backgroundColor: theme.colors.primarySoft,
    },
    statusPaused: {
      backgroundColor: theme.colors.warningSoft,
    },
    statusFailed: {
      backgroundColor: theme.colors.dangerSoft,
    },
    statusCompleted: {
      backgroundColor: theme.colors.primarySoft,
    },
    statusText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
    progressTrack: {
      height: 4,
      width: '100%',
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.full,
      overflow: 'hidden',
    },
    progressFillBase: {
      height: '100%',
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.full,
    },
    errorText: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
    },
    actionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    iconBtn: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorder,
      backgroundColor: theme.colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    iconBtnPrimary: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    iconBtnDanger: {
      borderColor: theme.colors.danger,
      backgroundColor: theme.colors.dangerSoft,
    },
    iconBtnPressed: {
      backgroundColor: sunkenColor,
    },
    btnLabel: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
    btnLabelInverse: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.onPrimary || theme.colors.textInverse,
    },
    btnLabelDanger: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.onDangerSoft || theme.colors.danger,
    },
    screenScroll: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxxl,
    },
    screenHeading: {
      ...theme.typography.title,
      color: theme.colors.onBackground || theme.colors.text,
    },
    screenSubtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    ...buildFillWidths(),
  });
};
