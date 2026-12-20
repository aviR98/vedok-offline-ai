import { StyleSheet } from 'react-native';

export const createScanOcrStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    topBar: {
      height: 56,
      paddingHorizontal: theme.spacing.gutter,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: hairlineColor,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.background,
    },
    backBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      marginLeft: -theme.spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    backBtnPressed: {
      backgroundColor: sunkenColor,
    },
    topCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    topSubRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    topSubText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    pageCounter: {
      ...theme.typography.mono,
      color: theme.colors.primary,
      minWidth: 52,
      textAlign: 'right',
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.base,
      gap: theme.spacing.base,
      paddingBottom: theme.spacing.xxl,
    },
    emptyCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      padding: theme.spacing.lg,
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    emptyIconWrap: {
      width: 56,
      height: 56,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
      textAlign: 'center',
    },
    emptySubtitle: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    emptyActions: {
      width: '100%',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    pageCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      padding: theme.spacing.base,
      gap: theme.spacing.sm,
    },
    pageHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    pageMeta: {
      ...theme.typography.mono,
      color: mutedColor,
      flex: 1,
    },
    retakeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: 36,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      backgroundColor: sunkenColor,
    },
    retakeBtnPressed: {
      opacity: 0.75,
    },
    retakeText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    recognizedBox: {
      borderRadius: theme.radii.badge,
      backgroundColor: sunkenColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorder,
      padding: theme.spacing.base,
      gap: theme.spacing.xs,
    },
    recognizedEyebrow: {
      ...theme.typography.mono,
      color: theme.colors.primary,
    },
    recognizedBody: {
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    busyCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      padding: theme.spacing.md,
    },
    busyText: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    errorCard: {
      backgroundColor: theme.colors.dangerSoft,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: theme.colors.danger,
      padding: theme.spacing.md,
    },
    errorText: {
      ...theme.typography.footnote,
      color: theme.colors.onDangerSoft || theme.colors.danger,
    },
    sectionBlock: {
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    modeGrid: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    modeCard: {
      flex: 1,
      minHeight: 72,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    modeCardSelected: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    modeCardPressed: {
      backgroundColor: sunkenColor,
    },
    modeHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    modeTitle: {
      ...theme.typography.headline,
      fontSize: theme.typography.callout.fontSize,
      lineHeight: theme.typography.callout.lineHeight,
      color: theme.colors.text,
    },
    modeTitleSelected: {
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    modeSubtitle: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    actionsBlock: {
      gap: theme.spacing.sm,
    },
  });
};
