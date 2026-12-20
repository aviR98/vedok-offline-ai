import { StyleSheet } from 'react-native';

export const createAttachmentSheetStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorder = theme.colors.controlBorder || theme.colors.borderStrong;

  return StyleSheet.create({
    sectionBlock: {
      gap: theme.spacing.sm,
    },
    sectionLabel: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
      paddingHorizontal: theme.spacing.xs,
    },
    leadingBoxPrimary: {
      width: 40,
      height: 40,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    leadingBoxSunken: {
      width: 40,
      height: 40,
      borderRadius: theme.radii.default,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pasteBox: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    pasteInput: {
      minHeight: 88,
      maxHeight: 160,
      borderRadius: theme.radii.badge,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: controlBorder,
      backgroundColor: sunkenColor,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      ...theme.typography.callout,
      color: theme.colors.text,
      textAlignVertical: 'top',
    },
    pasteActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: theme.spacing.sm,
    },
    modeGrid: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    modeCard: {
      flex: 1,
      minHeight: 68,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    modeCardSelected: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    modeCardPressed: {
      backgroundColor: sunkenColor,
    },
    modeHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    modeTitle: {
      ...theme.typography.headline,
      fontSize: theme.typography.callout.fontSize,
      lineHeight: theme.typography.callout.lineHeight,
      color: theme.colors.text,
    },
    modeTitleSelected: {
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
    modeSubtitle: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    noticeCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    noticeText: {
      flex: 1,
      ...theme.typography.footnote,
      color: theme.colors.onWarningSoft || theme.colors.warning,
    },
    errorText: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
    },
    previewCard: {
      padding: theme.spacing.md,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.primary,
      borderWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
    previewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    previewTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flex: 1,
    },
    previewName: {
      ...theme.typography.headline,
      fontSize: theme.typography.callout.fontSize,
      color: theme.colors.text,
      flexShrink: 1,
    },
    previewMeta: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    previewNotice: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    previewExcerpt: {
      ...theme.typography.footnote,
      color: theme.colors.codeText,
      backgroundColor: theme.colors.codeBackground,
      padding: theme.spacing.sm,
      borderRadius: theme.radii.badge,
    },
    clearBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
    },
    privacyFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.xs,
    },
    privacyText: {
      ...theme.typography.footnote,
      color: mutedColor,
      flex: 1,
    },
    footerRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
  });
};
