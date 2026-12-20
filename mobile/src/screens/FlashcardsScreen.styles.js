import { StyleSheet } from 'react-native';

import {
  buildProgressWidthStyles,
  createStudyTopBarStyles,
  resolveStudyPalette,
} from './SyllabusTrackerScreen.styles';

export const createFlashcardsStyles = (theme) => {
  const palette = resolveStudyPalette(theme);
  const borderColor = theme.isHighContrast ? palette.controlBorder : palette.hairline;

  return StyleSheet.create({
    ...createStudyTopBarStyles(theme, palette),
    ...buildProgressWidthStyles(),
    content: {
      flexGrow: 1,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.lg,
      justifyContent: 'space-between',
      gap: theme.spacing.lg,
    },
    masteryGroup: {
      gap: theme.spacing.xs,
    },
    masteryHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    masteryTag: {
      ...theme.typography.mono,
      color: palette.primary,
    },
    masteryCount: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    progressTrack: {
      width: '100%',
      height: 8,
      borderRadius: theme.radii.full,
      backgroundColor: palette.sunken,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: palette.primary,
      borderRadius: theme.radii.full,
    },
    cardBox: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      padding: theme.spacing.lg,
      minHeight: theme.isElder ? 290 : 260,
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
    cardBoxPressed: {
      backgroundColor: palette.sunken,
    },
    cardTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    cardTag: {
      ...theme.typography.mono,
      color: palette.muted,
      flex: 1,
    },
    flipHint: {
      ...theme.typography.mono,
      color: palette.primary,
    },
    questionText: {
      ...theme.typography.title,
      color: palette.onSurface,
    },
    answerBox: {
      paddingTop: theme.spacing.md,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: borderColor,
    },
    answerText: {
      ...theme.typography.callout,
      color: palette.primary,
    },
    banner: {
      backgroundColor: palette.primarySoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    bannerText: {
      ...theme.typography.callout,
      color: palette.onPrimarySoft,
      flex: 1,
    },
    ratingRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    rateAgainBtn: {
      flex: 1,
      minHeight: theme.isElder ? theme.minTouchTarget : 52,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    rateGoodBtn: {
      flex: 1,
      minHeight: theme.isElder ? theme.minTouchTarget : 52,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.primary,
      backgroundColor: palette.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    rateEasyBtn: {
      flex: 1,
      minHeight: theme.isElder ? theme.minTouchTarget : 52,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.primary,
      backgroundColor: palette.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    rateBtnPressed: {
      opacity: 0.85,
    },
    rateAgainLabel: {
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    rateGoodLabel: {
      ...theme.typography.headline,
      color: palette.onPrimarySoft,
    },
    rateEasyLabel: {
      ...theme.typography.headline,
      color: palette.onPrimary,
    },
  });
};
