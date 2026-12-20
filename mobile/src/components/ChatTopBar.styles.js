import { StyleSheet } from 'react-native';

export const createChatTopBarStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const borderColor = theme.isHighContrast ? theme.colors.borderStrong : hairlineColor;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const avatarSize = theme.isElder ? 36 : 28;
  const barHeight = theme.isElder ? 64 : 56;
  const barWidth = Math.round((theme.metrics.width || 390) * 0.45);

  return StyleSheet.create({
    safeTop: {
      backgroundColor: theme.colors.background,
    },
    container: {
      backgroundColor: theme.colors.background,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: borderColor,
    },
    bar: {
      minHeight: barHeight,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.gutter,
      gap: theme.spacing.sm,
    },
    profileBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radii.full,
    },
    avatarCircle: {
      width: avatarSize,
      height: avatarSize,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      ...theme.typography.sectionLabel,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    centerBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radii.md,
    },
    modelTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
      textAlign: 'center',
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    statusText: {
      ...theme.typography.footnote,
      color: theme.isHighContrast ? theme.colors.text : mutedColor,
    },
    statusTextActive: {
      color: theme.colors.primary,
    },
    rightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    iconBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    pressed: {
      backgroundColor: sunkenColor,
    },
    loadingTrack: {
      height: 2,
      width: '100%',
      backgroundColor: hairlineColor,
      overflow: 'hidden',
    },
    loadingLine: {
      height: 2,
      width: barWidth,
      backgroundColor: theme.colors.primary,
    },
    loadingLineStatic: {
      height: 2,
      width: '100%',
      backgroundColor: theme.colors.primary,
      opacity: 0.3,
    },
  });
};
