import { StyleSheet } from 'react-native';

export const createSupportRequestStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    flex: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.base,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.lg,
    },
    noticeBanner: {
      backgroundColor: theme.colors.sunken || theme.colors.surfaceAlt,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
    },
    noticeIconWrap: {
      marginTop: 2,
    },
    noticeText: {
      flex: 1,
      ...theme.typography.footnote,
      color: theme.colors.onSunken || theme.colors.text,
    },
    section: {
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    chip: {
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      justifyContent: 'center',
      alignItems: 'center',
    },
    chipSelected: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primarySoft,
    },
    chipText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    chipTextSelected: {
      color: theme.colors.onPrimarySoft || theme.colors.primary,
      fontFamily: theme.typography.families.sansSemiBold,
    },
    formCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    fieldGroup: {
      gap: theme.spacing.xs,
    },
    fieldLabel: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: mutedColor,
    },
    input: {
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorderColor,
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    textarea: {
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorderColor,
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      minHeight: 108,
      textAlignVertical: 'top',
      ...theme.typography.body,
      color: theme.colors.text,
    },
    specsRow: {
      paddingTop: theme.spacing.sm,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: theme.radii.badge / 2,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorderColor,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    specsTextCol: {
      flex: 1,
      gap: 2,
    },
    specsTitle: {
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    specsMeta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    stackSection: {
      paddingTop: theme.spacing.sm,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
      gap: theme.spacing.sm,
    },
    stackHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    stackToggleBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
    },
    clearStackBtn: {
      minHeight: theme.minTouchTarget,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.sm,
    },
    clearStackText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: mutedColor,
    },
    stackPreview: {
      ...theme.typography.mono,
      color: mutedColor,
      backgroundColor: theme.colors.background,
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      padding: theme.spacing.sm,
    },
    draftBanner: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.default,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    draftBannerText: {
      flex: 1,
      ...theme.typography.callout,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    actions: {
      gap: theme.spacing.sm,
    },
    secondaryRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flexBtn: {
      flex: 1,
    },
    kidHintRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
    },
    kidHintText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
  });
};
