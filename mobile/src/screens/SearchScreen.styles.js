import { StyleSheet } from 'react-native';

export const createSearchStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surface,
      borderColor: theme.isDark ? hairlineColor : controlBorderColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.base,
    },
    input: {
      flex: 1,
      minHeight: theme.minTouchTarget,
      ...theme.typography.body,
      color: theme.colors.text,
    },
    clearBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    clearBtnPressed: {
      backgroundColor: sunkenColor,
    },
    scrollContent: {
      gap: theme.spacing.section,
      paddingBottom: theme.spacing.xxl,
    },
    emptyWrap: {
      paddingVertical: theme.spacing.xl,
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    emptyTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
      textAlign: 'center',
    },
    emptyBody: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    statusText: {
      ...theme.typography.footnote,
      color: mutedColor,
      marginBottom: theme.spacing.sm,
    },
  });
};
