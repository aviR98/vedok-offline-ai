import { StyleSheet } from 'react-native';

export const createVoiceInputStyles = (theme) => {
  const hairline = theme.colors.hairline || theme.colors.border;
  const sunken = theme.colors.sunken || theme.colors.surfaceAlt;
  const muted = theme.colors.muted || theme.colors.textSecondary;
  const onBackground = theme.colors.onBackground || theme.colors.text;
  const onSurface = theme.colors.onSurface || theme.colors.text;
  const onWarningSoft = theme.colors.onWarningSoft || theme.colors.warning;

  return StyleSheet.create({
    topBar: {
      minHeight: 56,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.xs,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: hairline,
      backgroundColor: theme.colors.background,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    closeBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      marginLeft: -theme.spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    closeBtnPressed: {
      backgroundColor: sunken,
    },
    topCenter: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    topTitle: {
      ...theme.typography.headline,
      color: onBackground,
    },
    offlineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    offlineText: {
      ...theme.typography.footnote,
      color: muted,
    },
    timerText: {
      ...theme.typography.mono,
      color: theme.colors.primary,
      minWidth: theme.minTouchTarget,
      textAlign: 'right',
    },
    main: {
      flex: 1,
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.xxl,
      paddingBottom: theme.spacing.lg,
      justifyContent: 'space-between',
      gap: theme.spacing.xl,
    },
    transcriptSection: {
      gap: theme.spacing.md,
    },
    statusText: {
      ...theme.typography.mono,
      color: muted,
    },
    statusTextActive: {
      color: theme.colors.primary,
    },
    transcriptCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairline,
      padding: theme.spacing.base,
      minHeight: 160,
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
    transcriptInput: {
      ...theme.typography.title,
      color: onSurface,
      textAlignVertical: 'top',
      minHeight: 96,
      padding: 0,
      backgroundColor: 'transparent',
    },
    metaText: {
      ...theme.typography.mono,
      color: muted,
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
    controlsSection: {
      alignItems: 'center',
      gap: theme.spacing.xl,
      paddingBottom: theme.spacing.md,
    },
    barsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 40,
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
    },
    barIdle: {
      backgroundColor: theme.colors.primarySoft,
    },
    micBtn: {
      width: 64,
      height: 64,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    micBtnPressed: {
      backgroundColor: theme.colors.primaryPressed,
    },
    micBtnDisabled: {
      backgroundColor: sunken,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairline,
    },
    actionsRow: {
      width: '100%',
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    actionBtn: {
      flex: 1,
      minHeight: 48,
    },
  });
};
