import { StyleSheet } from 'react-native';

export const createListRowStyles = (theme) => {
  const minHeight = theme.isElder ? theme.metrics.touchTargets.elder : theme.metrics.rowMinHeight;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
      backgroundColor: theme.colors.surface,
    },
    rowSelected: {
      backgroundColor: theme.colors.primarySoft,
    },
    rowPressed: {
      backgroundColor: sunkenColor,
    },
    rowDisabled: {
      opacity: 0.45,
    },
    leading: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: theme.icon.md,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    title: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    titlePrimary: {
      color: theme.colors.primary,
    },
    titleDanger: {
      color: theme.colors.danger,
    },
    titleMuted: {
      color: mutedColor,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    meta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    trailing: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    value: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    valueMono: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      borderRadius: theme.radii.badge,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgePrimary: {
      backgroundColor: theme.colors.primarySoft,
    },
    badgeWarning: {
      backgroundColor: theme.colors.warningSoft,
    },
    badgeDanger: {
      backgroundColor: theme.colors.dangerSoft,
    },
    badgeNeutral: {
      backgroundColor: sunkenColor,
    },
    badgeText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
    },
    badgeTextPrimary: {
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    badgeTextWarning: {
      color: theme.colors.onWarningSoft || theme.colors.warning,
    },
    badgeTextDanger: {
      color: theme.colors.onDangerSoft || theme.colors.danger,
    },
    badgeTextNeutral: {
      color: theme.colors.text,
    },
  });
};
