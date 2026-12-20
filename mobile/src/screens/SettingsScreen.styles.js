import { StyleSheet } from 'react-native';

export const createSettingsStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.section,
    },
    header: {
      paddingTop: theme.spacing.sm,
    },
    largeTitle: {
      ...theme.typography.largeTitle,
      color: theme.colors.text,
    },
    themeBlock: {
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
      backgroundColor: theme.colors.surface,
    },
    themeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    themeTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    footerStack: {
      gap: theme.spacing.xs,
    },
    footerText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    warningText: {
      ...theme.typography.footnote,
      color: theme.colors.warning,
    },
    versionBox: {
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    versionText: {
      ...theme.typography.footnote,
      color: mutedColor,
      textAlign: 'center',
    },
    confirmBody: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    confirmActions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    confirmBtn: {
      flex: 1,
    },
  });
};
