import { StyleSheet } from 'react-native';

export const createModelDetailStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    root: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.section,
    },
    hero: {
      gap: theme.spacing.sm,
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.onBackground || theme.colors.text,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      borderRadius: theme.radii.full,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      backgroundColor: sunkenColor,
    },
    badgeAllow: {
      backgroundColor: theme.colors.primarySoft,
    },
    badgeWarn: {
      backgroundColor: theme.colors.warningSoft,
    },
    badgeBlock: {
      backgroundColor: theme.colors.dangerSoft,
    },
    badgeText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
    badgeTextAllow: {
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    badgeTextWarn: {
      color: theme.colors.onWarningSoft || theme.colors.warning,
    },
    badgeTextBlock: {
      color: theme.colors.onDangerSoft || theme.colors.danger,
    },
    crowdContainer: {
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.base,
      gap: theme.spacing.md,
    },
    kpiGrid: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    kpiBox: {
      flex: 1,
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.default,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    kpiLabel: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    kpiValue: {
      ...theme.typography.monoLg,
      color: theme.colors.primary,
    },
    note: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    divider: {
      height: theme.metrics.borderWidth.hairline,
      backgroundColor: hairlineColor,
    },
    actions: {
      gap: theme.spacing.sm,
    },
  });
};
