import { StyleSheet } from 'react-native';

export const createElderHomeStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.section,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.largeTitle,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    grid: {
      gap: theme.spacing.md,
    },
    tile: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 84,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
      gap: theme.spacing.base,
    },
    tileAccent: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    tileDanger: {
      backgroundColor: theme.colors.dangerSoft,
      borderColor: theme.colors.danger,
    },
    tilePressed: {
      backgroundColor: sunkenColor,
    },
    tileIcon: {
      width: 56,
      height: 56,
      borderRadius: theme.radii.default,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileIconAccent: {
      backgroundColor: theme.colors.surface,
    },
    tileIconDanger: {
      backgroundColor: theme.colors.surface,
    },
    tileText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    tileTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    tileSub: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    footerActions: {
      gap: theme.spacing.md,
    },
  });
};
