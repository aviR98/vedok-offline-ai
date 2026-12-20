import { StyleSheet } from 'react-native';

import {
  buildProgressWidthStyles,
  createStudyTopBarStyles,
  resolveStudyPalette,
} from './SyllabusTrackerScreen.styles';

export const createExamMockQuizStyles = (theme) => {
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
    modeTabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    modeTabChip: {
      minHeight: theme.isElder ? theme.minTouchTarget : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: palette.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeTabChipActive: {
      backgroundColor: palette.primarySoft,
      borderColor: theme.isHighContrast ? palette.primary : palette.primarySoft,
    },
    modeTabLabel: {
      ...theme.typography.footnote,
      color: palette.onSurface,
    },
    modeTabLabelActive: {
      ...theme.typography.sectionLabel,
      color: palette.onPrimarySoft,
    },
    panelWrap: {
      gap: theme.spacing.base,
    },
    statusStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    statusMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    statusTimerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    statusScore: {
      ...theme.typography.monoSemibold,
      color: palette.primary,
    },
    progressTrack: {
      width: '100%',
      height: 4,
      borderRadius: theme.radii.full,
      backgroundColor: palette.sunken,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: palette.primary,
      borderRadius: theme.radii.full,
    },
    questionCard: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    sourceRef: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    questionText: {
      ...theme.typography.headline,
      color: palette.onSurface,
    },
    optionsList: {
      gap: theme.spacing.sm,
    },
    optionBtn: {
      minHeight: theme.isElder ? theme.minTouchTarget : 48,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      backgroundColor: palette.surface,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    optionBtnSelected: {
      borderColor: palette.primary,
      backgroundColor: palette.primarySoft,
    },
    optionLetter: {
      ...theme.typography.monoSemibold,
      color: palette.muted,
      minWidth: 18,
    },
    optionLetterSelected: {
      color: palette.onPrimarySoft,
    },
    optionText: {
      ...theme.typography.callout,
      color: palette.onSurface,
      flex: 1,
    },
    optionTextSelected: {
      color: palette.onPrimarySoft,
    },
    explanationBox: {
      backgroundColor: palette.sunken,
      borderRadius: theme.radii.default,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    explanationHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    explanationHeaderText: {
      ...theme.typography.sectionLabel,
      color: palette.primary,
    },
    explanationBody: {
      ...theme.typography.callout,
      color: palette.onSunken,
    },
    navRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    navBtnSlot: {
      flex: 1,
    },
    testHeaderCard: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    testHeaderLeft: {
      flex: 1,
      gap: 2,
    },
    testTitle: {
      ...theme.typography.headline,
      color: palette.onSurface,
    },
    testMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    marksBadge: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.primarySoft,
    },
    marksBadgeText: {
      ...theme.typography.monoSemibold,
      color: palette.onPrimarySoft,
    },
    sectionsListCard: {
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
    sectionItemRow: {
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    sectionItemLabel: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    sectionItemPrompt: {
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    drillTag: {
      ...theme.typography.mono,
      color: palette.primary,
    },
    drillInput: {
      minHeight: 96,
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: palette.controlBorder,
      backgroundColor: palette.background,
      padding: theme.spacing.sm,
      ...theme.typography.body,
      color: palette.onSurface,
      textAlignVertical: 'top',
    },
  });
};
