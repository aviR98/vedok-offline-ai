import { StyleSheet } from 'react-native';

export const createThreadDrawerStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.surface,
    },
    header: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    brandTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    profileBadge: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.primarySoft,
    },
    profileBadgeText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    searchBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    searchBtnText: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.md,
    },
    section: {
      gap: theme.spacing.xs,
    },
    sectionTitle: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
      paddingHorizontal: theme.spacing.xs,
    },
    threadRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surface,
      paddingLeft: theme.spacing.sm,
      paddingRight: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    threadRowPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    threadPressArea: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: theme.minTouchTarget,
      gap: theme.spacing.xs,
    },
    threadTitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
      flex: 1,
    },
    menuBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.sm,
    },
    emptyWrap: {
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.md,
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    emptyTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    emptyBody: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
    footer: {
      borderTopColor: theme.colors.border,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.md,
    },
    navRowPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    navRowLabel: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
      flex: 1,
    },
    sheetActions: {
      gap: theme.spacing.sm,
    },
    sheetInput: {
      minHeight: theme.minTouchTarget,
      ...theme.typography.body,
      color: theme.colors.text,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    sheetBtnRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flex: {
      flex: 1,
    },
  });
