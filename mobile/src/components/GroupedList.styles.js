import { StyleSheet } from 'react-native';

export const createGroupedListStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    wrapper: {
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
      paddingHorizontal: theme.spacing.xs,
    },
    container: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      overflow: 'hidden',
    },
    containerHighContrast: {
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
    },
    divider: {
      height: theme.metrics.borderWidth.hairline,
      backgroundColor: hairlineColor,
    },
    footerText: {
      ...theme.typography.footnote,
      color: mutedColor,
      paddingHorizontal: theme.spacing.xs,
    },
    footerNode: {
      paddingHorizontal: theme.spacing.xs,
    },
  });
};
