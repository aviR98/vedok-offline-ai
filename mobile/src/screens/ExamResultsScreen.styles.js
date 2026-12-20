import { StyleSheet } from 'react-native';

import {
  buildProgressWidthStyles,
  createStudyTopBarStyles,
  resolveStudyPalette,
} from './SyllabusTrackerScreen.styles';

export const createExamResultsStyles = (theme) => {
  const palette = resolveStudyPalette(theme);
  const borderColor = theme.isHighContrast ? palette.controlBorder : palette.hairline;

  return StyleSheet.create({
    ...createStudyTopBarStyles(theme, palette),
    ...buildProgressWidthStyles(),
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.base,
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxxl,
    },
    scoreCard: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    elapsedLabel: {
      ...theme.typography.mono,
      color: palette.primary,
    },
    scoreRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    scoreValue: {
      ...theme.typography.monoLg,
      color: palette.onSurface,
    },
    pctBadge: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.primarySoft,
    },
    pctBadgeText: {
      ...theme.typography.headline,
      color: palette.onPrimarySoft,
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
    summaryText: {
      ...theme.typography.footnote,
      color: palette.muted,
    },
    sectionGroup: {
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: palette.muted,
    },
    weakListCard: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      overflow: 'hidden',
    },
    rowDivider: {
      height: theme.metrics.borderWidth.hairline,
      backgroundColor: borderColor,
    },
    weakRow: {
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      minHeight: theme.isElder ? 68 : 60,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    weakLeft: {
      flex: 1,
      gap: 2,
    },
    weakTopicTitle: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: palette.onSurface,
    },
    weakTopicMeta: {
      ...theme.typography.mono,
      color: palette.warning,
    },
    explainBtn: {
      minHeight: theme.isElder ? theme.minTouchTarget : 36,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    explainBtnText: {
      ...theme.typography.mono,
      color: palette.onPrimarySoft,
    },
    allStrongCard: {
      backgroundColor: palette.primarySoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    allStrongText: {
      ...theme.typography.callout,
      color: palette.onPrimarySoft,
      flex: 1,
    },
    actionsStack: {
      gap: theme.spacing.sm,
    },
  });
};
