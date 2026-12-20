import { StyleSheet } from 'react-native';

export const createPackReaderStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    container: {
      flex: 1,
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    packLabel: {
      ...theme.typography.sectionLabel,
      color: theme.colors.primary,
      flex: 1,
    },
    offlineTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    badge: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surface,
      borderColor: controlBorder,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.md,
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
      alignItems: 'center',
      justifyContent: 'center',
    },
    scrollContent: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxxl,
    },
    articleContainer: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.md,
    },
    articleTitle: {
      ...theme.typography.title,
      color: theme.colors.onBackground || theme.colors.text,
    },
    articleSource: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    articleBodyBox: {
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.gutter,
    },
    articleBody: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    emptyWrap: {
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.gutter,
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
  });
};
