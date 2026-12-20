import { StyleSheet } from 'react-native';

export const createLanguagesStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;

  return StyleSheet.create({
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: hairlineColor,
      backgroundColor: theme.colors.background,
    },
    backBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      marginLeft: -theme.spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    backBtnPressed: {
      backgroundColor: sunkenColor,
    },
    topTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
      flex: 1,
    },
    countBadge: {
      ...theme.typography.mono,
      color: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.badge,
      overflow: 'hidden',
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.section,
    },
    summaryCard: {
      backgroundColor: theme.colors.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.md,
    },
    summaryIconWrap: {
      paddingTop: 2,
    },
    summaryTextWrap: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    summaryTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    summaryBody: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorderColor,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.md,
      minHeight: theme.minTouchTarget,
    },
    searchInput: {
      flex: 1,
      ...theme.typography.body,
      color: theme.colors.text,
      paddingVertical: theme.spacing.sm,
    },
    clearSearchBtn: {
      minWidth: 32,
      minHeight: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
    },
    sectionBlock: {
      gap: theme.spacing.md,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.xs,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    activeBadgeText: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    pillActive: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
    },
    pillActiveText: {
      ...theme.typography.sectionLabel,
      color: onPrimarySoft,
    },
    pillSelect: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorderColor,
      backgroundColor: theme.colors.surface,
    },
    pillSelectText: {
      ...theme.typography.sectionLabel,
      color: theme.colors.text,
    },
    noMatchText: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
      paddingVertical: theme.spacing.md,
    },
  });
};
