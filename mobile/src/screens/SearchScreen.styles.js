import { StyleSheet } from 'react-native';

export const createSearchStyles = (theme) =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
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
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    section: {
      gap: theme.spacing.sm,
    },
    sectionTitle: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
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
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    cardTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
      flex: 1,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    cardSnippet: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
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
    statusText: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
      marginBottom: theme.spacing.sm,
    },
  });
