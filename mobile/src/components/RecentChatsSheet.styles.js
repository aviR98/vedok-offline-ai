import { StyleSheet } from 'react-native';

export const createRecentChatsStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    body: {
      gap: theme.spacing.lg,
    },
    emptyWrap: {
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.md,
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
    menuBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    menuBtnPressed: {
      backgroundColor: sunkenColor,
    },
    optionsPanel: {
      gap: theme.spacing.md,
    },
    optionsTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    sheetInput: {
      minHeight: theme.minTouchTarget,
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: sunkenColor,
      borderColor: controlBorderColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    sheetBtnRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
  });
};
