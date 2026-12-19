import { StyleSheet } from 'react-native';

export const createPackReaderStyles = (theme) =>
  StyleSheet.create({
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.sm,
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
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    packLabel: {
      ...theme.typography.label,
      color: theme.colors.primary,
      flex: 1,
    },
    badge: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    scrollContent: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.xxl,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
    },
    cardPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    cardTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    cardSnippet: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    articleContainer: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
    },
    articleTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    articleSource: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    articleBodyBox: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
    },
    articleBody: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    emptyWrap: {
      paddingVertical: theme.spacing.xl,
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    emptyTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    emptyBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
  });
