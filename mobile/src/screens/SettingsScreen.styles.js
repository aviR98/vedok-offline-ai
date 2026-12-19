import { StyleSheet } from 'react-native';

export const createSettingsStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    section: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    sectionTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    warningText: {
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    row: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.md,
    },
    toggleText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    caption: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    versionBox: {
      alignItems: 'center',
      padding: theme.spacing.md,
    },
    versionText: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
  });
