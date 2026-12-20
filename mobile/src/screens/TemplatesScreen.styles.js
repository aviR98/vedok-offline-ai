import { StyleSheet } from 'react-native';

export const createTemplatesStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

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
    strip: {
      flexGrow: 0,
    },
    stripContent: {
      gap: theme.spacing.xs,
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
    listWrap: {
      gap: theme.spacing.sm,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
      gap: theme.spacing.xs,
    },
    cardPressed: {
      backgroundColor: sunkenColor,
    },
    cardTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    cardSummary: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: theme.spacing.xs,
    },
    badge: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
  });
};
