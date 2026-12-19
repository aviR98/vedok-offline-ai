import { StyleSheet } from 'react-native';

export const createChatStyles = (theme) =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
    navBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    navLeft: {
      flex: 1,
    },
    navTitle: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    navSubtitle: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    navActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    iconBtn: {
      justifyContent: 'center',
      alignItems: 'center',
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.sm,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    iconBtnPressed: {
      backgroundColor: theme.colors.border,
    },
    modelError: {
      ...theme.typography.caption,
      color: theme.colors.danger,
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
    },
    strip: {
      flexGrow: 0,
    },
    packStripContent: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    packChip: {
      justifyContent: 'center',
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    packChipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    packChipText: {
      ...theme.typography.caption,
      color: theme.colors.text,
    },
    packChipTextActive: {
      color: theme.colors.primary,
    },
    emptyState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: theme.spacing.xl,
      gap: theme.spacing.md,
    },
    emptyTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
      textAlign: 'center',
    },
    emptyBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
    listContent: {
      paddingVertical: theme.spacing.md,
    },
    statusNote: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.xs,
    },
    quickStripContent: {
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    quickChip: {
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.accentSoft,
      borderColor: theme.colors.accent,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.md,
      justifyContent: 'center',
    },
    quickChipText: {
      ...theme.typography.caption,
      color: theme.colors.accent,
    },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      backgroundColor: theme.colors.surface,
      borderTopColor: theme.colors.border,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      padding: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    input: {
      flex: 1,
      maxHeight: 120,
      ...theme.typography.body,
      minHeight: theme.minTouchTarget,
      color: theme.colors.text,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
  });
