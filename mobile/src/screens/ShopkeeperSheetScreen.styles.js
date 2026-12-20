import { StyleSheet } from 'react-native';

export const createShopkeeperSheetStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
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
    topTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
      flex: 1,
    },
    offlineBadge: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.badge,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    offlineBadgeText: {
      ...theme.typography.mono,
      color: onPrimarySoft,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.section,
    },
    summaryCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: strongBorderColor,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    summaryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    summaryLabel: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    summaryHint: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    netProfitValue: {
      ...theme.typography.monoLg,
      color: theme.colors.primary,
    },
    netProfitNegative: {
      color: theme.colors.danger,
    },
    summaryMetricsRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.sm,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
    },
    summaryMetricCol: {
      flex: 1,
      gap: 2,
    },
    metricCaption: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    metricMono: {
      ...theme.typography.mono,
      color: theme.colors.text,
    },
    metricMonoWarning: {
      ...theme.typography.mono,
      color: theme.colors.warning,
    },
    quickActionsRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    quickActionBtn: {
      flex: 1,
      minHeight: Math.max(48, theme.minTouchTarget),
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.surface,
      borderWidth,
      borderColor: strongBorderColor,
      paddingHorizontal: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    quickActionPressed: {
      backgroundColor: sunkenColor,
    },
    quickActionText: {
      ...theme.typography.callout,
      fontFamily: theme.typography.headline.fontFamily,
      color: theme.colors.text,
    },
    tabsSection: {
      gap: theme.spacing.md,
    },
    listContainer: {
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
    ledgerRow: {
      minHeight: 68,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    rowTextCol: {
      flex: 1,
      gap: 2,
    },
    rowTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    rowMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    stockMono: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    stockMonoLow: {
      ...theme.typography.mono,
      color: theme.colors.warning,
    },
    marginText: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    udharStatusMono: {
      ...theme.typography.mono,
      color: theme.colors.warning,
    },
    udharSettledMono: {
      ...theme.typography.mono,
      color: theme.colors.primary,
    },
    sellBtn: {
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sellBtnEmpty: {
      backgroundColor: sunkenColor,
    },
    sellBtnText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.sectionLabel.fontFamily,
      color: onPrimarySoft,
    },
    sellBtnTextEmpty: {
      color: mutedColor,
    },
    paidBtn: {
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      borderWidth,
      borderColor: controlBorder,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    paidBtnSettled: {
      borderColor: theme.colors.primarySoft,
      backgroundColor: theme.colors.primarySoft,
    },
    paidBtnText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.sectionLabel.fontFamily,
      color: theme.colors.text,
    },
    paidBtnTextSettled: {
      color: onPrimarySoft,
    },
    footerNote: {
      ...theme.typography.footnote,
      color: mutedColor,
      paddingHorizontal: theme.spacing.xs,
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
