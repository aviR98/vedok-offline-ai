import { StyleSheet } from 'react-native';

export const createProfilesStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xl,
      gap: theme.spacing.lg,
    },
    header: {
      gap: theme.spacing.xs,
    },
    title: {
      ...theme.typography.largeTitle,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
  });
};
