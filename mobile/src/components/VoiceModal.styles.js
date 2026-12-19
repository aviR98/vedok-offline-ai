import { StyleSheet } from 'react-native';

export const createVoiceModalStyles = (theme) =>
  StyleSheet.create({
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
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    tabBtnActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    tabText: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    tabTextActive: {
      color: theme.colors.primary,
    },
    visualizerCard: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.lg,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
    barsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 56,
      gap: theme.spacing.sm,
    },
    bar: {
      width: 8,
      height: 44,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.primary,
    },
    barIdle: {
      backgroundColor: theme.colors.borderStrong,
    },
    statusLabel: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
    noticeCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    noticeText: {
      flex: 1,
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    rateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    rateLabel: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    rateChip: {
      minHeight: theme.minTouchTarget,
      minWidth: 56,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rateChipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    rateChipText: {
      ...theme.typography.caption,
      color: theme.colors.text,
    },
    rateChipTextActive: {
      color: theme.colors.primary,
    },
    input: {
      minHeight: 88,
      textAlignVertical: 'top',
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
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
