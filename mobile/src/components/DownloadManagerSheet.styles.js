import { StyleSheet } from 'react-native';

function buildFillWidths() {
  const map = {};
  for (let pct = 0; pct <= 100; pct += 5) {
    map[`fill${pct}`] = { width: `${pct}%` };
  }
  return map;
}

export const createDownloadManagerStyles = (theme) =>
  StyleSheet.create({
    list: {
      gap: theme.spacing.md,
    },
    emptyBox: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.md,
      padding: theme.spacing.lg,
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    emptyTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
      textAlign: 'center',
    },
    emptyBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
    itemCard: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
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
      ...theme.typography.label,
      color: theme.colors.text,
    },
    itemMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    statusBadge: {
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.surfaceAlt,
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
      backgroundColor: theme.colors.successSoft,
    },
    statusText: {
      ...theme.typography.caption,
      color: theme.colors.text,
    },
    progressTrack: {
      height: theme.spacing.sm,
      width: '100%',
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.pill,
      overflow: 'hidden',
    },
    progressFillBase: {
      height: '100%',
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.pill,
    },
    errorText: {
      ...theme.typography.caption,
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
      borderRadius: theme.radii.md,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: theme.colors.borderStrong,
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
      opacity: 0.8,
    },
    btnLabel: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    btnLabelInverse: {
      ...theme.typography.label,
      color: theme.colors.textInverse,
    },
    btnLabelDanger: {
      ...theme.typography.label,
      color: theme.colors.danger,
    },
    screenScroll: {
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
    },
    screenHeading: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    screenSubtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    ...buildFillWidths(),
  });
