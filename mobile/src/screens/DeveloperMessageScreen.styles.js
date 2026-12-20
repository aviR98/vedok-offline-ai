import { StyleSheet } from 'react-native';

export const createDeveloperMessageStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.section,
    },
    headerSection: {
      gap: theme.spacing.sm,
    },
    versionLabel: {
      ...theme.typography.mono,
      color: theme.colors.primary,
    },
    headline: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    letterCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    letterParagraph: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    signatureBlock: {
      paddingTop: theme.spacing.sm,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
      gap: theme.spacing.xs,
    },
    signatureLead: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
    signatureName: {
      ...theme.typography.mono,
      color: mutedColor,
    },
  });
};
