import { StyleSheet } from 'react-native';

export const TRACK_PADDING = 4;

export const createSegmentedControlStyles = (theme) => {
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const minHeight = theme.isElder ? theme.metrics.touchTargets.elder : theme.minTouchTarget;

  return StyleSheet.create({
    track: {
      position: 'relative',
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.default,
      padding: TRACK_PADDING,
      minHeight,
    },
    trackHighContrast: {
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
    },
    trackDisabled: {
      opacity: 0.5,
    },
    indicator: {
      position: 'absolute',
      top: TRACK_PADDING,
      bottom: TRACK_PADDING,
      left: TRACK_PADDING,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.badge,
    },
    indicatorHighContrast: {
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: theme.colors.text,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      zIndex: 1,
    },
    tabSelectedFallback: {
      backgroundColor: theme.colors.surface,
    },
    tabLabel: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansRegular,
      color: mutedColor,
      textAlign: 'center',
    },
    tabLabelSelected: {
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
  });
};
