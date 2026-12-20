import { StyleSheet } from 'react-native';

export function resolveStudyPalette(theme) {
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
    warning: theme.colors.warning,
    warningSoft: theme.colors.warningSoft,
  };
}

export function buildProgressWidthStyles() {
  const map = {};
  for (let pct = 0; pct <= 100; pct += 1) {
    map[`progress${pct}`] = { width: `${pct}%` };
  }
  return map;
}

export function createStudyTopBarStyles(theme, palette) {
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
    topIconSpacer: {
      width: theme.minTouchTarget,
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

export const createSyllabusTrackerStyles = (theme) => {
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
    chipStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    examChip: {
      minHeight: theme.isElder ? theme.minTouchTarget : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: palette.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    examChipActive: {
      backgroundColor: palette.primarySoft,
      borderColor: theme.isHighContrast ? palette.primary : palette.primarySoft,
    },
    examChipLabel: {
      ...theme.typography.footnote,
      color: palette.onSurface,
    },
    examChipLabelActive: {
      ...theme.typography.sectionLabel,
      color: palette.onPrimarySoft,
    },
    progressCard: {
      backgroundColor: palette.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    progressHeaderRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    progressTitle: {
      ...theme.typography.headline,
      color: palette.onSurface,
      flex: 1,
    },
    progressPct: {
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
    progressFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    progressMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    filterChip: {
      minHeight: theme.isElder ? 44 : 32,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.badge,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: palette.sunken,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor,
    },
    filterLabel: {
      ...theme.typography.footnote,
      color: palette.muted,
    },
    filterLabelActive: {
      ...theme.typography.sectionLabel,
      color: palette.onSunken,
    },
    sectionGroup: {
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: palette.muted,
    },
    topicListCard: {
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
    topicRow: {
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      minHeight: theme.isElder ? 68 : 60,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    topicTouchArea: {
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
    topicTextCol: {
      flex: 1,
      gap: 2,
    },
    topicTitle: {
      ...theme.typography.callout,
      color: palette.onSurface,
    },
    topicTitleDone: {
      color: palette.muted,
      textDecorationLine: 'line-through',
    },
    topicMeta: {
      ...theme.typography.mono,
      color: palette.muted,
    },
    topicMetaWarning: {
      color: palette.warning,
    },
    qaBadge: {
      minHeight: theme.isElder ? theme.minTouchTarget : 32,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.badge,
      backgroundColor: palette.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qaBadgePressed: {
      opacity: 0.8,
    },
    qaBadgeText: {
      ...theme.typography.mono,
      color: palette.onPrimarySoft,
    },
    emptyState: {
      padding: theme.spacing.lg,
      alignItems: 'center',
    },
    emptyText: {
      ...theme.typography.callout,
      color: palette.muted,
      textAlign: 'center',
    },
  });
};
