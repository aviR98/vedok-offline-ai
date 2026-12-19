import { StyleSheet } from 'react-native';

export const createModelsStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.sm,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    staleBadge: {
      alignSelf: 'flex-start',
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    staleBadgeText: {
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    statusText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    headerActions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    section: {
      gap: theme.spacing.md,
    },
    sectionTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    card: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    cardActive: {
      borderColor: theme.colors.primary,
      borderWidth: theme.metrics.borderWidth.emphasis,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    cardTitleFlex: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
      flex: 1,
    },
    cardTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    cardBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    crowdText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    badge: {
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeAllow: {
      backgroundColor: theme.colors.successSoft,
    },
    badgeWarn: {
      backgroundColor: theme.colors.warningSoft,
    },
    badgeBlock: {
      backgroundColor: theme.colors.dangerSoft,
    },
    badgeText: {
      ...theme.typography.caption,
    },
    badgeTextAllow: {
      color: theme.colors.success,
    },
    badgeTextWarn: {
      color: theme.colors.warning,
    },
    badgeTextBlock: {
      color: theme.colors.danger,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    flex: {
      flex: 1,
    },
  });
