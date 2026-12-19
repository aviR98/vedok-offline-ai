import { StyleSheet } from 'react-native';

export const createOnboardingStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.sm,
    },
    display: {
      ...theme.typography.display,
      color: theme.colors.text,
    },
    body: {
      ...theme.typography.body,
      color: theme.colors.textSecondary,
    },
    ramBanner: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
    },
    ramText: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    card: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    promptCard: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    badge: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    cardBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    progressTrack: {
      height: theme.spacing.sm,
      overflow: 'hidden',
      width: '100%',
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.pill,
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.pill,
    },
    choicesGroup: {
      gap: theme.spacing.md,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.md,
    },
    toggleText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    toggleLabel: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    toggleCaption: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    errorText: {
      ...theme.typography.label,
      color: theme.colors.danger,
    },
    footerActions: {
      gap: theme.spacing.sm,
    },
  });
