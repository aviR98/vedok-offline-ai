import { StyleSheet } from 'react-native';

export const createStatusToastStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const elevatedColor = theme.colors.elevated || theme.colors.surfaceElevated;

  return StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: theme.spacing.gutter,
      right: theme.spacing.gutter,
      bottom: 72,
      alignItems: 'center',
      zIndex: 50,
    },
    wrapperBottom: {
      bottom: theme.spacing.xl,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      maxWidth: theme.metrics.maxContentWidth,
      backgroundColor: elevatedColor,
      borderRadius: theme.radii.full,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      minHeight: theme.minTouchTarget,
    },
    pillWarning: {
      borderColor: theme.colors.warning,
    },
    pillDanger: {
      borderColor: theme.colors.danger,
    },
    message: {
      flexShrink: 1,
      ...theme.typography.callout,
      color: theme.colors.text,
    },
  });
};
