import { Platform, StyleSheet } from 'react-native';

import { createTopBarStyles, resolveStoryFormPalette } from './BedtimeStoriesScreen.styles';

const READING_SERIF_FONT = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: undefined,
});

export const createStoryReaderStyles = (theme) => {
  const palette = resolveStoryFormPalette(theme);
  const borderColor = theme.isHighContrast ? palette.controlBorder : palette.hairline;
  const baseBodySize = theme.typography.body.fontSize;
  const baseBodyLine = theme.typography.body.lineHeight;
  const serifFamily = READING_SERIF_FONT || theme.typography.families.sansRegular;

  return StyleSheet.create({
    ...createTopBarStyles(theme, palette),
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.lg,
      gap: theme.spacing.base,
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
    readerToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    metaBadgeText: {
      ...theme.typography.mono,
      color: palette.primary,
      flexShrink: 1,
    },
    fontSizeGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: palette.sunken,
      borderRadius: theme.radii.badge,
      padding: 2,
      gap: 2,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor,
    },
    fontSizeBtn: {
      minWidth: theme.isElder ? theme.minTouchTarget : 38,
      minHeight: theme.isElder ? 44 : 32,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fontSizeBtnActive: {
      backgroundColor: palette.surface,
    },
    fontSizeLabel: {
      ...theme.typography.footnote,
      color: palette.muted,
    },
    fontSizeLabelActive: {
      ...theme.typography.sectionLabel,
      color: palette.onSurface,
    },
    article: {
      gap: theme.spacing.base,
    },
    storyTitle: {
      ...theme.typography.title,
      fontFamily: serifFamily,
      color: palette.onBackground,
    },
    paragraph: {
      fontFamily: serifFamily,
      color: palette.onBackground,
    },
    paragraphSm: {
      fontSize: Math.round(baseBodySize * 0.94),
      lineHeight: Math.round(baseBodyLine * 0.96),
    },
    paragraphMd: {
      fontSize: baseBodySize,
      lineHeight: Math.round(baseBodyLine * 1.12),
    },
    paragraphLg: {
      fontSize: Math.round(baseBodySize * 1.18),
      lineHeight: Math.round(baseBodyLine * 1.28),
    },
    thoughtBox: {
      backgroundColor: palette.primarySoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.xs,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor: palette.primary,
    },
    thoughtLabel: {
      ...theme.typography.sectionLabel,
      color: palette.onPrimarySoft,
    },
    thoughtBody: {
      ...theme.typography.callout,
      color: palette.onPrimarySoft,
    },
    footerBar: {
      backgroundColor: palette.surface,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: borderColor,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    readAloudBtn: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.base,
      borderRadius: theme.radii.default,
      backgroundColor: palette.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    readAloudBtnActive: {
      backgroundColor: palette.primaryPressed,
    },
    readAloudBtnPressed: {
      backgroundColor: palette.primaryPressed,
    },
    readAloudText: {
      ...theme.typography.headline,
      color: palette.onPrimary,
    },
    footerSecondaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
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
      ...theme.typography.footnote,
      color: palette.onSunken,
    },
    outlineBtn: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    outlineBtnPressed: {
      backgroundColor: palette.sunken,
    },
    outlineBtnText: {
      ...theme.typography.footnote,
      color: palette.onSurface,
    },
  });
};
