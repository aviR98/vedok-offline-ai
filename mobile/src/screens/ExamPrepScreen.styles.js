import { StyleSheet } from 'react-native';

import {
  buildProgressWidthStyles,
  createStudyTopBarStyles,
  resolveStudyPalette,
} from './SyllabusTrackerScreen.styles';

export const createExamPrepStyles = (theme) => {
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
    card: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    setupRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    subjectCol: {
      flex: 2,
      gap: theme.spacing.xs,
    },
    marksCol: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    fieldLabel: {
      ...theme.typography.footnote,
      color: palette.muted,
    },
    textInput: {
      minHeight: theme.isElder ? theme.minTouchTarget : 44,
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.background,
      paddingHorizontal: theme.spacing.sm,
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    marksInput: {
      minHeight: theme.isElder ? theme.minTouchTarget : 44,
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.background,
      paddingHorizontal: theme.spacing.sm,
      ...theme.typography.mono,
      color: palette.onSurface,
    },
    notesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.sm,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: borderColor,
    },
    notesLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    notesIconWrap: {
      width: 36,
      height: 36,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    notesTextCol: {
      flex: 1,
      gap: 2,
    },
    notesFileName: {
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    notesMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    changeBtn: {
      minHeight: theme.isElder ? theme.minTouchTarget : 36,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.sunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    changeBtnPressed: {
      opacity: 0.8,
    },
    changeBtnText: {
      ...theme.typography.footnote,
      color: palette.onSunken,
    },
    readinessHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    readinessTitle: {
      ...theme.typography.headline,
      color: palette.onSurface,
    },
    readinessPct: {
      ...theme.typography.monoSemibold,
      color: palette.primary,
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
    readinessMarks: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    sectionGroup: {
      gap: theme.spacing.sm,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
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
    checklistCard: {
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
    unitRow: {
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      minHeight: theme.isElder ? 68 : 60,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    unitTouchArea: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
    },
    checkbox: {
      width: theme.isElder ? 26 : 22,
      height: theme.isElder ? 26 : 22,
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: palette.primary,
      borderColor: palette.primary,
    },
    unitTextCol: {
      flex: 1,
      gap: 2,
    },
    unitTitle: {
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    unitTitleDone: {
      color: palette.muted,
      textDecorationLine: 'line-through',
    },
    unitMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    unitMetaWarning: {
      color: palette.warning,
    },
    quizBadge: {
      minHeight: theme.isElder ? theme.minTouchTarget : 36,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quizBadgeText: {
      ...theme.typography.mono,
      color: palette.onPrimarySoft,
    },
    modeRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    modeCard: {
      flex: 1,
      padding: theme.spacing.sm,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      backgroundColor: palette.surface,
      gap: theme.spacing.xs,
      minHeight: theme.isElder ? 96 : 82,
      justifyContent: 'center',
    },
    modeCardActive: {
      borderColor: palette.primary,
      backgroundColor: palette.primarySoft,
    },
    modeTitle: {
      ...theme.typography.footnote,
      color: palette.onSurface,
    },
    modeTitleActive: {
      ...theme.typography.sectionLabel,
      color: palette.onPrimarySoft,
    },
    modeMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    kidBanner: {
      backgroundColor: palette.sunken,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    kidBannerText: {
      ...theme.typography.footnote,
      color: palette.onSunken,
      flex: 1,
    },
  });
};
