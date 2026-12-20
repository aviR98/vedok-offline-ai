import { StyleSheet } from 'react-native';

export const createChatStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const elevatedColor =
    theme.colors.elevated || theme.colors.surfaceElevated || theme.colors.surface;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const actionSize = theme.isElder ? theme.metrics.touchTargets.elder : 38;
  const composerSurface = theme.isDark
    ? elevatedColor
    : theme.isHighContrast
      ? theme.colors.background
      : theme.colors.surface;
  const composerBorder = theme.isHighContrast
    ? theme.colors.borderStrong
    : theme.isDark
      ? hairlineColor
      : controlBorderColor;

  return StyleSheet.create({
    flex: {
      flex: 1,
    },
    headerTitleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      maxWidth: 220,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
    },
    headerTitleBtnPressed: {
      backgroundColor: sunkenColor,
    },
    headerTitleCol: {
      flexShrink: 1,
      alignItems: 'center',
    },
    headerProfileText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    headerModelText: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    headerRightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingRight: theme.spacing.xs,
    },
    iconBtn: {
      justifyContent: 'center',
      alignItems: 'center',
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
    },
    iconBtnPressed: {
      backgroundColor: sunkenColor,
    },
    modelError: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.xs,
    },
    contextRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    contextPackChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingLeft: theme.spacing.md,
      paddingRight: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
      minHeight: 36,
      maxWidth: '62%',
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
    },
    contextPackText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: onPrimarySoft,
      flexShrink: 1,
    },
    contextClearBtn: {
      width: 28,
      height: 28,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    contextClearBtnPressed: {
      backgroundColor: theme.colors.surface,
    },
    docContextStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      borderBottomColor: hairlineColor,
      backgroundColor: theme.colors.background,
      gap: theme.spacing.sm,
    },
    docContextChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingLeft: theme.spacing.md,
      paddingRight: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
      minHeight: 32,
      maxWidth: '64%',
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
    },
    docContextChipText: {
      ...theme.typography.callout,
      color: onPrimarySoft,
      flexShrink: 1,
    },
    docModeBadgeBtn: {
      minHeight: 32,
      paddingHorizontal: theme.spacing.xs,
      justifyContent: 'center',
      borderRadius: theme.radii.default,
      flexShrink: 0,
    },
    docModeBadgeText: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    emergencyLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.xs,
      flexShrink: 0,
    },
    emergencyLinkPressed: {
      opacity: 0.75,
    },
    emergencyLinkText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.warning,
    },
    incognitoBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      backgroundColor: sunkenColor,
      borderBottomColor: hairlineColor,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.xs,
    },
    incognitoText: {
      ...theme.typography.footnote,
      color: mutedColor,
      flex: 1,
    },
    listWrap: {
      flex: 1,
      position: 'relative',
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
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    listContent: {
      paddingVertical: theme.spacing.base,
    },
    timestampWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
    },
    timestampText: {
      ...theme.typography.mono,
      color: mutedColor,
    },
    branchRow: {
      paddingHorizontal: theme.spacing.gutter,
      marginTop: -theme.spacing.sm,
      marginBottom: theme.spacing.md,
    },
    jumpBottomBtn: {
      position: 'absolute',
      right: theme.spacing.gutter,
      bottom: theme.spacing.md,
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      backgroundColor: elevatedColor,
      borderColor: controlBorderColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    jumpBottomBtnPressed: {
      backgroundColor: sunkenColor,
    },
    composerSection: {
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    strip: {
      flexGrow: 0,
    },
    quickStripContent: {
      gap: theme.spacing.sm,
      alignItems: 'center',
    },
    elderChipsCol: {
      gap: theme.spacing.sm,
    },
    quickChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: 38,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.surface,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    quickChipSoft: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primarySoft,
    },
    quickChipElder: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.metrics.touchTargets.elder,
      paddingHorizontal: theme.spacing.base,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    quickChipPressed: {
      backgroundColor: sunkenColor,
    },
    quickChipText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
    },
    quickChipTextSoft: {
      color: onPrimarySoft,
      fontFamily: theme.typography.families.sansSemiBold,
    },
    quickChipTextElder: {
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    attachmentBar: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      minHeight: 32,
      maxWidth: '100%',
      backgroundColor: sunkenColor,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.default,
      paddingLeft: theme.spacing.sm,
      paddingRight: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
    },
    attachmentBarText: {
      ...theme.typography.footnote,
      color: theme.colors.text,
      flexShrink: 1,
    },
    attachmentBarMeta: {
      ...theme.typography.mono,
      color: mutedColor,
      flexShrink: 0,
    },
    attachmentClearBtn: {
      minWidth: 28,
      minHeight: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    composerCard: {
      backgroundColor: composerSurface,
      borderColor: composerBorder,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.sheet,
      paddingHorizontal: theme.spacing.base,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    input: {
      width: '100%',
      minHeight: theme.isElder ? 56 : 44,
      maxHeight: 120,
      ...theme.typography.body,
      color: theme.colors.text,
      paddingHorizontal: 0,
      paddingVertical: 0,
      textAlignVertical: 'top',
    },
    composerToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    toolbarLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flexShrink: 1,
    },
    toolbarRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flexShrink: 0,
    },
    attachCircleBtn: {
      width: actionSize,
      height: actionSize,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    attachCircleBtnActive: {
      backgroundColor: theme.colors.primarySoft,
    },
    packPillBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.isHighContrast ? theme.colors.borderStrong : 'transparent',
      borderWidth: theme.isHighContrast ? theme.metrics.borderWidth.hairline : 0,
      maxWidth: 180,
    },
    packPillBtnNeutral: {
      backgroundColor: sunkenColor,
    },
    packPillText: {
      ...theme.typography.footnote,
      fontFamily: theme.typography.families.sansSemiBold,
      color: onPrimarySoft,
      flexShrink: 1,
    },
    packPillTextNeutral: {
      color: mutedColor,
    },
    micCircleBtn: {
      width: actionSize,
      height: actionSize,
      borderRadius: theme.radii.full,
      backgroundColor: theme.isElder ? sunkenColor : 'transparent',
      borderColor: theme.isElder ? theme.colors.borderStrong : 'transparent',
      borderWidth: theme.isElder ? theme.metrics.borderWidth.hairline : 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendCircleBtn: {
      width: actionSize,
      height: actionSize,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendCircleBtnMuted: {
      opacity: 0.45,
    },
    sendCircleBtnPressed: {
      backgroundColor: theme.colors.primaryPressed,
    },
    streamingTpsText: {
      ...theme.typography.mono,
      color: mutedColor,
      paddingHorizontal: theme.spacing.xs,
    },
    iconButtonPressed: {
      backgroundColor: sunkenColor,
    },
    emergencyIntro: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
    },
    emergencyIntroText: {
      flex: 1,
      ...theme.typography.callout,
      color: theme.colors.text,
    },
    emergencyBtns: {
      gap: theme.spacing.sm,
    },
  });
};
