import { StyleSheet } from 'react-native';

export function resolveStoryFormPalette(theme) {
  return {
    background: theme.colors.background,
    onBackground: theme.colors.onBackground || theme.colors.text,
    surface: theme.colors.surface,
    onSurface: theme.colors.onSurface || theme.colors.text,
    sunken: theme.colors.sunken || theme.colors.surfaceAlt,
    onSunken: theme.colors.onSunken || theme.colors.text,
    muted: theme.colors.muted || theme.colors.textSecondary,
    hairline: theme.colors.hairline || theme.colors.border,
    controlBorder: theme.colors.controlBorder || theme.colors.borderStrong,
    primary: theme.colors.primary,
    onPrimary: theme.colors.onPrimary || theme.colors.textInverse,
    primaryPressed: theme.colors.primaryPressed,
    primarySoft: theme.colors.primarySoft,
    onPrimarySoft: theme.colors.onPrimarySoft || theme.colors.primary,
    danger: theme.colors.danger,
  };
}

export function createTopBarStyles(theme, palette) {
  return {
    topBar: {
      height: theme.isElder ? 64 : 56,
      paddingHorizontal: theme.spacing.gutter,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: theme.isHighContrast ? palette.controlBorder : palette.hairline,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: palette.background,
    },
    topIconBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    topIconBtnLeft: {
      marginLeft: -theme.spacing.sm,
    },
    topIconBtnRight: {
      marginRight: -theme.spacing.sm,
    },
    topIconBtnPressed: {
      backgroundColor: palette.sunken,
    },
    topCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xs,
    },
    topTitle: {
      ...theme.typography.headline,
      color: palette.onBackground,
    },
    topSubRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    topSubText: {
      ...theme.typography.footnote,
      color: palette.muted,
    },
  };
}

export const createBedtimeStoriesStyles = (theme) => {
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
    genreGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    genreCard: {
      width: '48%',
      flexGrow: 1,
      minHeight: theme.isElder ? 84 : 72,
      backgroundColor: palette.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    genreCardSelected: {
      backgroundColor: palette.primarySoft,
      borderColor: palette.primary,
    },
    genreCardPressed: {
      backgroundColor: palette.sunken,
    },
    genreTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    genreTitle: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: palette.onSurface,
      flexShrink: 1,
    },
    genreTitleSelected: {
      color: palette.onPrimarySoft,
    },
    genreSubtitle: {
      ...theme.typography.footnote,
      color: palette.muted,
    },
    genreSubtitleSelected: {
      color: palette.onPrimarySoft,
    },
    moreGenresStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
    },
    moreChip: {
      minHeight: theme.isElder ? theme.minTouchTarget : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: palette.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    moreChipSelected: {
      backgroundColor: palette.primarySoft,
      borderColor: palette.primary,
    },
    moreChipLabel: {
      ...theme.typography.footnote,
      color: palette.onSurface,
    },
    moreChipLabelSelected: {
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
      ...theme.typography.body,
      color: palette.onSurface,
    },
    savedActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    deleteBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    deleteBtnPressed: {
      backgroundColor: palette.sunken,
    },
  });
};
