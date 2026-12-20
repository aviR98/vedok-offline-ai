import { StyleSheet } from 'react-native';

export const createNetworkDiskGateStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  return StyleSheet.create({
    container: {
      gap: theme.spacing.base,
    },
    noticeBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      borderRadius: theme.radii.default,
      padding: theme.spacing.md,
    },
    warnBox: {
      backgroundColor: theme.colors.warningSoft,
    },
    blockBox: {
      backgroundColor: theme.colors.dangerSoft,
    },
    noticeContent: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    warnTitle: {
      ...theme.typography.headline,
      color: theme.colors.onWarningSoft || theme.colors.warning,
    },
    blockTitle: {
      ...theme.typography.headline,
      color: theme.colors.onDangerSoft || theme.colors.danger,
    },
    noticeBody: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    footerStack: {
      gap: theme.spacing.sm,
    },
  });
};
