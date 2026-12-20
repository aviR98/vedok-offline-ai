import { StyleSheet } from 'react-native';

export const createAccessibilityStyles = (theme) => {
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
    scaleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    scaleValue: {
      ...theme.typography.monoLg,
      color: theme.colors.primary,
    },
    presetsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    presetBtn: {
      minHeight: theme.minTouchTarget,
      minWidth: 58,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
    },
    presetActive: {
      backgroundColor: theme.colors.primarySoft,
    },
    presetText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    presetTextActive: {
      ...theme.typography.sectionLabel,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    previewBox: {
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.default,
      padding: theme.spacing.base,
      gap: theme.spacing.xs,
    },
    previewText: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    caption: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    footerMeta: {
      gap: theme.spacing.xs,
    },
  });
};
