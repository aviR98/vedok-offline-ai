import { StyleSheet } from 'react-native';

export const createByomImportStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.md,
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
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    modeRow: {
      flexDirection: 'row',
      padding: theme.spacing.xs,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.sunken,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.xs,
    },
    modeButton: {
      flex: 1,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
    },
    modeButtonActive: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    modeText: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    modeTextActive: {
      color: theme.colors.text,
    },
    warningCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    warningCol: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    warningTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.warning,
    },
    warningBody: {
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    card: {
      padding: theme.spacing.md,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    sourceBadge: {
      borderRadius: theme.radii.badge,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    sourceBadgeText: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    fileMeta: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    fileSub: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    input: {
      minHeight: theme.minTouchTarget,
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    chipRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    chip: {
      flex: 1,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
    },
    chipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    chipText: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    chipTextActive: {
      color: theme.colors.primary,
    },
    guardBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      alignSelf: 'flex-start',
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    guardAllow: {
      backgroundColor: theme.colors.successSoft,
    },
    guardWarn: {
      backgroundColor: theme.colors.warningSoft,
    },
    guardBlock: {
      backgroundColor: theme.colors.dangerSoft,
    },
    guardTextAllow: {
      ...theme.typography.caption,
      color: theme.colors.success,
    },
    guardTextWarn: {
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    guardTextBlock: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    confirmRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      paddingVertical: theme.spacing.xs,
    },
    confirmText: {
      flex: 1,
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
    errorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    statusText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    footerRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
  });
