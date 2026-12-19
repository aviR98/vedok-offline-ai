import { StyleSheet } from 'react-native';

export const createNetworkDiskGateStyles = (theme) =>
  StyleSheet.create({
    summaryBox: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    rowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      flex: 1,
    },
    rowLabel: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    rowValue: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    warnBox: {
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    warnTitle: {
      ...theme.typography.label,
      color: theme.colors.warning,
    },
    warnBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
    blockBox: {
      backgroundColor: theme.colors.dangerSoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    blockTitle: {
      ...theme.typography.label,
      color: theme.colors.danger,
    },
    blockBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
    footerStack: {
      gap: theme.spacing.sm,
    },
  });
