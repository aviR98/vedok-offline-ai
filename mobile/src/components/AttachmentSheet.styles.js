import { StyleSheet } from 'react-native';

export const createAttachmentSheetStyles = (theme) =>
  StyleSheet.create({
    introText: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      minHeight: theme.minTouchTarget,
      padding: theme.spacing.md,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    optionCardPressed: {
      backgroundColor: theme.colors.border,
    },
    optionIconWrap: {
      width: 40,
      height: 40,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionTextCol: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    optionTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    optionSubtitle: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    noticeCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    noticeText: {
      flex: 1,
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    errorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    previewCard: {
      padding: theme.spacing.md,
      borderRadius: theme.radii.lg,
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
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
      flexShrink: 1,
    },
    previewMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    previewExcerpt: {
      ...theme.typography.caption,
      color: theme.colors.codeText,
      backgroundColor: theme.colors.codeBackground,
      padding: theme.spacing.sm,
      borderRadius: theme.radii.sm,
    },
    clearBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.surfaceAlt,
    },
    footerRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
  });
