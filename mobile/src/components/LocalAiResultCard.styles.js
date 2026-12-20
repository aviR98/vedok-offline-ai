import { StyleSheet } from 'react-native';

export const createLocalAiResultCardStyles = (theme) => {
  const hairline = theme.colors.hairline || theme.colors.border;
  const muted = theme.colors.muted || theme.colors.textSecondary;
  const sunken = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const onWarningSoft = theme.colors.onWarningSoft || theme.colors.warning;

  return StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: hairline,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.base,
      gap: theme.spacing.sm,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      flexWrap: 'wrap',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.full,
    },
    chipAi: {
      backgroundColor: theme.colors.primarySoft,
    },
    chipDownload: {
      backgroundColor: theme.colors.warningSoft,
    },
    chipTemplate: {
      backgroundColor: sunken,
    },
    chipText: {
      ...theme.typography.footnote,
      fontWeight: theme.typography.weights.medium,
    },
    chipTextAi: {
      color: onPrimarySoft,
    },
    chipTextDownload: {
      color: onWarningSoft,
    },
    chipTextTemplate: {
      color: muted,
    },
    title: {
      ...theme.typography.sectionLabel,
      color: theme.colors.text,
    },
    body: {
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    bodyLarge: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    reasonText: {
      ...theme.typography.footnote,
      color: muted,
    },
    disclaimerBox: {
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    disclaimerText: {
      ...theme.typography.footnote,
      color: onWarningSoft,
    },
    cancelBtn: {
      minHeight: 36,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.full,
      backgroundColor: sunken,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    cancelBtnText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
      fontWeight: theme.typography.weights.medium,
    },
    actionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    ctaBtn: {
      flexGrow: 1,
    },
  });
};
