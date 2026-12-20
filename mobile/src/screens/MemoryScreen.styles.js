import { StyleSheet } from 'react-native';

export const createMemoryStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.lg,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
      gap: theme.spacing.md,
    },
    cardTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    caption: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    input: {
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
      borderColor: controlBorderColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
    },
    catRow: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
      flexWrap: 'wrap',
    },
    chip: {
      minHeight: theme.minTouchTarget,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.base,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
    },
    chipActive: {
      backgroundColor: theme.colors.primarySoft,
    },
    chipText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    chipTextActive: {
      ...theme.typography.sectionLabel,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    rowTrailing: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    delBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.badge,
    },
    delBtnPressed: {
      backgroundColor: theme.colors.dangerSoft,
    },
  });
};
