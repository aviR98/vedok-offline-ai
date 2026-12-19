import { StyleSheet } from 'react-native';

export const createPersonasStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    cardActive: {
      borderColor: theme.colors.primary,
      borderWidth: theme.metrics.borderWidth.emphasis,
    },
    rowBetween: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    cardTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
      flex: 1,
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
    body: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    promptPreview: {
      ...theme.typography.caption,
      color: theme.colors.text,
      backgroundColor: theme.colors.surfaceAlt,
      padding: theme.spacing.sm,
      borderRadius: theme.radii.sm,
    },
    btnRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
    input: {
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
    },
    inputTall: {
      minHeight: 110,
      textAlignVertical: 'top',
    },
    sheetForm: {
      gap: theme.spacing.sm,
    },
    label: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
  });
