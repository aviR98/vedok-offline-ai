import { StyleSheet } from 'react-native';

export const createLimitsCapabilitiesStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.section,
    },
    engineSection: {
      gap: theme.spacing.sm,
    },
    engineHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    engineHeaderText: {
      ...theme.typography.sectionLabel,
      color: theme.colors.primary,
    },
    specsCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    specCol: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    specLabel: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    specValue: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
    specValuePrimary: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.primary,
    },
    supportRow: {
      gap: theme.spacing.sm,
    },
  });
};
