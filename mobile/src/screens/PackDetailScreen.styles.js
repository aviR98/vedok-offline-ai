import { StyleSheet } from 'react-native';

export const createPackDetailStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.section,
    },
    hero: {
      gap: theme.spacing.sm,
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.onBackground || theme.colors.text,
    },
    summary: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    actions: {
      gap: theme.spacing.sm,
    },
    note: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
  });
};
