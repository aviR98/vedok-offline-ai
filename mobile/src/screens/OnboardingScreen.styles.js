import { StyleSheet } from 'react-native';

function buildFillWidths() {
  const map = {};
  for (let pct = 0; pct <= 100; pct += 1) {
    map[`fill${pct}`] = { width: `${pct}%` };
  }
  return map;
}

export const createOnboardingStyles = (theme) => {
  const onBackground = theme.colors.onBackground || theme.colors.text;
  const onSurface = theme.colors.onSurface || theme.colors.text;
  const onPrimary = theme.colors.onPrimary || theme.colors.textInverse;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const wordmarkSize = Math.round(20 * theme.typography.scale * 10) / 10;
  const wordmarkLineHeight = Math.round(26 * theme.typography.scale);

  return StyleSheet.create({
    root: {
      flex: 1,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.lg,
    },
    brandHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xl,
    },
    brandWordmark: {
      fontFamily: theme.typography.families.sansSemiBold,
      fontSize: wordmarkSize,
      lineHeight: wordmarkLineHeight,
      color: onBackground,
      letterSpacing: -0.2,
    },
    langPickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surface,
      borderColor: theme.isHighContrast ? controlBorderColor : hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      marginBottom: theme.spacing.section,
    },
    langPickerPressed: {
      backgroundColor: sunkenColor,
    },
    langPickerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    langPickerLabel: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    langPickerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flexShrink: 1,
    },
    langPickerValue: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: onSurface,
    },
    titleBlock: {
      gap: theme.spacing.md,
    },
    heroTitle: {
      ...theme.typography.largeTitle,
      color: onBackground,
    },
    heroBody: {
      ...theme.typography.body,
      color: mutedColor,
    },
    memoryRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
    },
    memoryIconWrap: {
      paddingTop: 3,
    },
    memoryText: {
      ...theme.typography.callout,
      color: mutedColor,
      flex: 1,
    },
    sectionBlock: {
      marginTop: theme.spacing.section,
    },
    modelRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.md,
      padding: theme.spacing.gutter,
      backgroundColor: theme.colors.surface,
      minHeight: theme.minTouchTarget,
    },
    modelRowSelected: {
      backgroundColor: theme.colors.primarySoft,
    },
    modelRowPressed: {
      backgroundColor: sunkenColor,
    },
    radioOuter: {
      marginTop: 2,
      width: 20,
      height: 20,
      borderRadius: theme.radii.full,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorderColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOuterSelected: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    radioInner: {
      width: 8,
      height: 8,
      borderRadius: theme.radii.full,
      backgroundColor: onPrimary,
    },
    modelContent: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    modelTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    modelTitle: {
      ...theme.typography.headline,
      color: onSurface,
    },
    recommendedBadge: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.badge,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor: theme.colors.primary,
    },
    recommendedBadgeUnselected: {
      backgroundColor: theme.colors.primarySoft,
    },
    recommendedBadgeText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.primary,
    },
    modelName: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    modelDesc: {
      ...theme.typography.callout,
      color: onSurface,
    },
    modelMeta: {
      ...theme.typography.mono,
      color: mutedColor,
      paddingTop: theme.spacing.xs,
    },
    progressWrap: {
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.xs,
    },
    progressTrack: {
      height: 4,
      width: '100%',
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.full,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.full,
    },
    stateBlock: {
      marginTop: theme.spacing.section,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      padding: theme.spacing.xl,
      alignItems: 'center',
      gap: theme.spacing.md,
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      borderColor: hairlineColor,
    },
    offlineTitle: {
      ...theme.typography.title,
      color: onSurface,
      textAlign: 'center',
    },
    offlineBody: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    footer: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.lg,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    fullWidthBtn: {
      width: '100%',
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 52,
    },
    tertiaryBtn: {
      minHeight: theme.minTouchTarget,
    },
    sigRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
    },
    sigText: {
      ...theme.typography.footnote,
      color: mutedColor,
      textAlign: 'center',
      flexShrink: 1,
    },
    rtlRow: {
      flexDirection: 'row-reverse',
    },
    rtlText: {
      writingDirection: 'rtl',
      textAlign: 'right',
    },
    ...buildFillWidths(),
  });
};
