import { StyleSheet } from 'react-native';

import { createTopBarStyles, resolveStoryFormPalette } from './BedtimeStoriesScreen.styles';

export const createFormGeneratorStyles = (theme) => {
  const palette = resolveStoryFormPalette(theme);
  const borderColor = theme.isHighContrast ? palette.controlBorder : palette.hairline;

  return StyleSheet.create({
    ...createTopBarStyles(theme, palette),
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.lg,
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxxl,
    },
    kidBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.default,
      backgroundColor: palette.primarySoft,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor: palette.primary,
    },
    kidBannerText: {
      ...theme.typography.footnote,
      color: palette.onPrimarySoft,
      flex: 1,
    },
    sectionGroup: {
      gap: theme.spacing.sm,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: palette.muted,
    },
    sectionMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    presetWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    presetChip: {
      minHeight: theme.isElder ? theme.minTouchTarget : 38,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: palette.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetChipSelected: {
      backgroundColor: palette.primarySoft,
      borderColor: palette.primary,
    },
    presetChipLabel: {
      ...theme.typography.footnote,
      color: palette.onSurface,
    },
    presetChipLabelSelected: {
      ...theme.typography.sectionLabel,
      color: palette.onPrimarySoft,
    },
    formCard: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    cardTitle: {
      ...theme.typography.headline,
      color: palette.onSurface,
    },
    fieldGroup: {
      gap: theme.spacing.xs,
    },
    fieldLabel: {
      ...theme.typography.footnote,
      color: palette.muted,
    },
    textInput: {
      minHeight: theme.isElder ? theme.minTouchTarget : 44,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.background,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    textArea: {
      minHeight: theme.isElder ? 104 : 88,
      textAlignVertical: 'top',
    },
    typeChipStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    typeChip: {
      minHeight: theme.isElder ? 44 : 34,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.sunken,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    typeChipSelected: {
      backgroundColor: palette.primarySoft,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.primary,
    },
    typeChipLabel: {
      ...theme.typography.footnote,
      color: palette.onSunken,
    },
    typeChipLabelSelected: {
      ...theme.typography.sectionLabel,
      color: palette.onPrimarySoft,
    },
    requiredToggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.default,
      backgroundColor: palette.sunken,
    },
    requiredLabel: {
      ...theme.typography.callout,
      color: palette.onSunken,
    },
    addFieldBtn: {
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.default,
      backgroundColor: palette.primarySoft,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor: palette.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.base,
    },
    addFieldBtnPressed: {
      opacity: 0.85,
    },
    addFieldText: {
      ...theme.typography.headline,
      color: palette.onPrimarySoft,
    },
    removeFieldBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    removeFieldBtnPressed: {
      backgroundColor: palette.sunken,
    },
  });
};
