import { StyleSheet } from 'react-native';

export const createVoiceModalStyles = (theme) => {
  const hairline = theme.colors.hairline || theme.colors.border;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;
  const sunken = theme.colors.sunken || theme.colors.surfaceAlt;
  const muted = theme.colors.muted || theme.colors.textSecondary;
  const onSurface = theme.colors.onSurface || theme.colors.text;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const onWarningSoft = theme.colors.onWarningSoft || theme.colors.warning;

  return StyleSheet.create({
    tabRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    tabBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.default,
      backgroundColor: sunken,
      borderColor: hairline,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    tabBtnActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    tabText: {
      ...theme.typography.sectionLabel,
      color: muted,
    },
    tabTextActive: {
      color: onPrimarySoft,
    },
    visualizerCard: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.lg,
      paddingHorizontal: theme.spacing.base,
      borderRadius: theme.radii.default,
      backgroundColor: sunken,
      borderColor: hairline,
      borderWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
    barsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 44,
      gap: theme.spacing.xs,
    },
    bar: {
      width: 6,
      height: 40,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primary,
    },
    barSoft: {
      backgroundColor: theme.colors.primarySoft,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: theme.colors.primary,
    },
    barIdle: {
      backgroundColor: controlBorder,
      borderWidth: 0,
    },
    statusLabel: {
      ...theme.typography.mono,
      color: muted,
      textAlign: 'center',
    },
    statusLabelActive: {
      color: theme.colors.primary,
    },
    noticeCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    noticeText: {
      flex: 1,
      ...theme.typography.footnote,
      color: onWarningSoft,
    },
    rateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    rateLabel: {
      ...theme.typography.sectionLabel,
      color: muted,
    },
    rateChip: {
      minHeight: theme.minTouchTarget,
      minWidth: 56,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.full,
      backgroundColor: sunken,
      borderColor: hairline,
      borderWidth: theme.metrics.borderWidth.hairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rateChipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    rateChipText: {
      ...theme.typography.mono,
      color: onSurface,
    },
    rateChipTextActive: {
      color: onPrimarySoft,
    },
    input: {
      minHeight: 96,
      textAlignVertical: 'top',
      ...theme.typography.body,
      color: onSurface,
      backgroundColor: theme.colors.surface,
      borderColor: controlBorder,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.md,
    },
    footerRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
  });
};
