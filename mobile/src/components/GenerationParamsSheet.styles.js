import { StyleSheet } from 'react-native';

export const createGenerationParamsStyles = (theme) =>
  StyleSheet.create({
    section: {
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    presetGrid: {
      gap: theme.spacing.sm,
    },
    presetCard: {
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    presetCardActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    presetCardPressed: {
      opacity: 0.85,
    },
    presetTitle: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    presetTitleActive: {
      color: theme.colors.primary,
    },
    presetDesc: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    advancedToggle: {
      minHeight: theme.minTouchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceAlt,
    },
    advancedToggleLabel: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: theme.spacing.xs,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: theme.colors.border,
      gap: theme.spacing.sm,
    },
    stepperLabelWrap: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    stepperLabel: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
    stepperHint: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    stepperControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    stepBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.md,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    stepValue: {
      ...theme.typography.mono,
      color: theme.colors.text,
      minWidth: 52,
      textAlign: 'center',
    },
    footerRow: {
      gap: theme.spacing.sm,
    },
  });
