import { StyleSheet } from 'react-native';

export const createPrivacyTrustStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.section,
    },
    summarySection: {
      gap: theme.spacing.sm,
    },
    summaryBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    summaryLabel: {
      ...theme.typography.sectionLabel,
      color: theme.colors.primary,
    },
    summaryBody: {
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    pinHintRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    pinHintText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    sheetBody: {
      gap: theme.spacing.md,
    },
    sheetParagraph: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    sheetMeta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    inspectorSection: {
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.sm,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
    },
    inspectorHeading: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    keyItem: {
      backgroundColor: theme.colors.sunken || theme.colors.surfaceAlt,
      borderRadius: theme.radii.sm,
      padding: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    keyTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    jsonBox: {
      backgroundColor: theme.colors.codeBackground || theme.colors.sunken,
      borderRadius: theme.radii.sm,
      padding: theme.spacing.sm,
      maxHeight: 200,
    },
    jsonText: {
      ...theme.typography.mono,
      color: theme.colors.codeText || theme.colors.text,
    },
    inspectorActions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flexBtn: {
      flex: 1,
    },
  });
};
