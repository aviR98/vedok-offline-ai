import { StyleSheet } from 'react-native';

export const createAboutStyles = (theme) => {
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
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    brandLabel: {
      ...theme.typography.sectionLabel,
      color: theme.colors.primary,
    },
    headline: {
      ...theme.typography.largeTitle,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    faqItemWrap: {
      backgroundColor: theme.colors.surface,
    },
    faqAnswer: {
      ...theme.typography.callout,
      color: mutedColor,
      paddingHorizontal: theme.spacing.base,
      paddingBottom: theme.spacing.md,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
      paddingTop: theme.spacing.sm,
    },
  });
};
