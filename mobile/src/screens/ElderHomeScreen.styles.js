import { StyleSheet } from 'react-native';

export const createElderHomeStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.body,
      color: theme.colors.textSecondary,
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
      borderWidth: theme.metrics.borderWidth.emphasis,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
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
      backgroundColor: theme.colors.surfaceAlt,
    },
    tileIcon: {
      width: 56,
      height: 56,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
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
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    section: {
      gap: theme.spacing.sm,
    },
    sectionTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    recentRow: {
      minHeight: theme.metrics.touchTargets.elder,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    recentTitle: {
      ...theme.typography.body,
      color: theme.colors.text,
      flex: 1,
    },
  });
