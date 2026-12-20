import { StyleSheet } from 'react-native';

export const createElderMedicineStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const borderWidth = theme.isHighContrast
    ? theme.metrics.borderWidth.emphasis
    : theme.metrics.borderWidth.hairline;
  const strongBorderColor = theme.isHighContrast ? theme.colors.borderStrong : hairlineColor;

  return StyleSheet.create({
    topBar: {
      minHeight: 64,
      paddingHorizontal: theme.spacing.gutter,
      borderBottomWidth: borderWidth,
      borderBottomColor: strongBorderColor,
      backgroundColor: theme.colors.background,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    navBtn: {
      minWidth: Math.max(48, theme.minTouchTarget),
      minHeight: Math.max(48, theme.minTouchTarget),
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navBtnPressed: {
      backgroundColor: sunkenColor,
    },
    titleText: {
      ...theme.typography.title,
      color: theme.colors.text,
      textAlign: 'center',
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.section,
      gap: theme.spacing.lg,
    },
    statsCard: {
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: strongBorderColor,
      backgroundColor: theme.colors.surface,
      padding: theme.spacing.base,
      gap: theme.spacing.sm,
    },
    statsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    statsTitle: {
      ...theme.typography.sectionLabel,
      color: mutedColor,
    },
    statsPercent: {
      ...theme.typography.monoSemibold,
      color: theme.colors.primary,
    },
    statsGrid: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    statBox: {
      flex: 1,
      backgroundColor: sunkenColor,
      borderRadius: theme.radii.badge,
      padding: theme.spacing.sm,
      gap: 2,
    },
    statLabel: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    statValue: {
      ...theme.typography.headline,
      fontFamily: theme.typography.monoSemibold.fontFamily,
      fontVariant: ['tabular-nums'],
      color: theme.colors.text,
    },
    identityCard: {
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: strongBorderColor,
      backgroundColor: theme.colors.surface,
      padding: theme.spacing.base,
      gap: theme.spacing.xs,
    },
    verifiedMeta: {
      ...theme.typography.mono,
      color: theme.colors.primary,
    },
    medicineName: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    medicinePurpose: {
      ...theme.typography.headline,
      fontFamily: theme.typography.body.fontFamily,
      color: theme.colors.text,
    },
    instructionsBlock: {
      gap: theme.spacing.sm,
    },
    instructionCardPrimary: {
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: theme.isHighContrast ? theme.colors.borderStrong : theme.colors.primarySoft,
      backgroundColor: theme.colors.primarySoft,
      padding: theme.spacing.base,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    instructionCardSunken: {
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: strongBorderColor,
      backgroundColor: sunkenColor,
      padding: theme.spacing.base,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    instructionTextCol: {
      flex: 1,
      gap: 2,
    },
    instructionTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    instructionTitlePrimary: {
      ...theme.typography.headline,
      color: onPrimarySoft,
    },
    instructionBody: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    slotsCard: {
      borderRadius: theme.radii.default,
      borderWidth,
      borderColor: strongBorderColor,
      backgroundColor: theme.colors.surface,
      overflow: 'hidden',
    },
    slotRow: {
      minHeight: Math.max(56, theme.minTouchTarget),
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    slotDivider: {
      height: theme.metrics.borderWidth.hairline,
      backgroundColor: hairlineColor,
    },
    slotTextCol: {
      flex: 1,
      gap: 2,
    },
    slotLabel: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    slotTime: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    slotBadge: {
      minHeight: 32,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    slotBadgeTaken: {
      backgroundColor: theme.colors.primarySoft,
    },
    slotBadgeText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.sectionLabel.fontFamily,
      color: mutedColor,
    },
    slotBadgeTextTaken: {
      color: onPrimarySoft,
    },
    doseButton: {
      minHeight: 60,
    },
    doneBanner: {
      borderRadius: theme.radii.default,
      borderWidth: theme.metrics.borderWidth.emphasis,
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
      padding: theme.spacing.base,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    doneBannerText: {
      ...theme.typography.headline,
      color: onPrimarySoft,
      flex: 1,
    },
  });
};
