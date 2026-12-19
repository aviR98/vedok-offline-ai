import { StyleSheet } from 'react-native';

function buildFillWidths() {
  const map = {};
  for (let pct = 0; pct <= 100; pct += 5) {
    map[`fill${pct}`] = { width: `${pct}%` };
  }
  return map;
}

export const createOnboardingStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.sm,
    },
    display: {
      ...theme.typography.display,
      color: theme.colors.text,
    },
    body: {
      ...theme.typography.body,
      color: theme.colors.textSecondary,
    },
    carouselCard: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    carouselTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    carouselIconWrap: {
      width: theme.minTouchTarget,
      height: theme.minTouchTarget,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    carouselStepText: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    carouselTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    carouselBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    carouselControls: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: theme.spacing.xs,
    },
    dotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.borderStrong,
    },
    dotActive: {
      width: 20,
      backgroundColor: theme.colors.primary,
    },
    carouselNavRow: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    carouselNavBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.md,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      backgroundColor: theme.colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    carouselNavDisabled: {
      opacity: 0.4,
    },
    ramBanner: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
    },
    ramText: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    sectionHeader: {
      gap: theme.spacing.xs,
    },
    sectionTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
    sectionSubtitle: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    profileList: {
      gap: theme.spacing.sm,
    },
    profileCard: {
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    profileCardActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    profileCardPressed: {
      opacity: 0.85,
    },
    profileInfo: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    profileLabel: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    profileLabelActive: {
      color: theme.colors.primary,
    },
    profileDesc: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    staleBanner: {
      backgroundColor: theme.colors.warningSoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    staleText: {
      ...theme.typography.label,
      color: theme.colors.warning,
    },
    staleCaption: {
      ...theme.typography.caption,
      color: theme.colors.text,
    },
    invalidBanner: {
      backgroundColor: theme.colors.dangerSoft,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    invalidText: {
      ...theme.typography.label,
      color: theme.colors.danger,
    },
    card: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    promptCard: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    cardTitle: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
      flex: 1,
    },
    badge: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    cardBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    progressTrack: {
      height: theme.spacing.sm,
      overflow: 'hidden',
      width: '100%',
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.radii.pill,
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.pill,
    },
    choicesGroup: {
      gap: theme.spacing.md,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.md,
    },
    toggleText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    toggleLabel: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    toggleCaption: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    errorText: {
      ...theme.typography.label,
      color: theme.colors.danger,
    },
    footerActions: {
      gap: theme.spacing.sm,
    },
    ...buildFillWidths(),
  });
