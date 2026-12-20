import { StyleSheet } from 'react-native';

import { createTopBarStyles, resolveStoryFormPalette } from './BedtimeStoriesScreen.styles';

export const createFormPreviewStyles = (theme) => {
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
    documentSurface: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    documentHeader: {
      gap: theme.spacing.xs,
      paddingBottom: theme.spacing.md,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: borderColor,
    },
    documentBadge: {
      ...theme.typography.mono,
      color: palette.primary,
    },
    documentTitle: {
      ...theme.typography.title,
      color: palette.onSurface,
    },
    letterBody: {
      ...theme.typography.body,
      color: palette.onSurface,
    },
    fieldsSurface: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    fieldsHeader: {
      ...theme.typography.sectionLabel,
      color: palette.muted,
    },
    fieldGroup: {
      gap: theme.spacing.xs,
    },
    fieldLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    fieldLabel: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: palette.onSurface,
    },
    requiredMark: {
      ...theme.typography.callout,
      color: palette.danger,
    },
    textInput: {
      minHeight: theme.isElder ? theme.minTouchTarget : 44,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.background,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      ...theme.typography.body,
      color: palette.onSurface,
    },
    monoInput: {
      ...theme.typography.mono,
    },
    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.background,
    },
    checkboxText: {
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    footerBar: {
      backgroundColor: palette.surface,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: borderColor,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    footerActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    secondaryBtn: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.default,
      backgroundColor: palette.sunken,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    secondaryBtnPressed: {
      opacity: 0.8,
    },
    secondaryBtnText: {
      ...theme.typography.callout,
      color: palette.onSunken,
    },
    primaryBtn: {
      flex: 1,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.base,
      borderRadius: theme.radii.default,
      backgroundColor: palette.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    primaryBtnPressed: {
      backgroundColor: palette.primaryPressed,
    },
    primaryBtnText: {
      ...theme.typography.headline,
      color: palette.onPrimary,
    },
  });
};
