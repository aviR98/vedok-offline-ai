import { StyleSheet } from 'react-native';

export const createCapturedNoteBoxStyles = (theme) => {
  const hairline = theme.colors.hairline || theme.colors.border;
  const muted = theme.colors.muted || theme.colors.textSecondary;
  const sunken = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;

  return StyleSheet.create({
    box: {
      backgroundColor: theme.colors.surface,
      borderColor: hairline,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.xs,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    badge: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.full,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
    },
    badgeText: {
      ...theme.typography.footnote,
      color: onPrimarySoft,
      fontWeight: theme.typography.weights.medium,
    },
    clearBtn: {
      minHeight: 32,
      minWidth: 32,
      borderRadius: theme.radii.full,
      backgroundColor: sunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    input: {
      ...theme.typography.callout,
      color: theme.colors.text,
      minHeight: 44,
      textAlignVertical: 'top',
      paddingVertical: theme.spacing.xs,
    },
    hint: {
      ...theme.typography.footnote,
      color: muted,
    },
  });
};
