import { StyleSheet } from 'react-native';

export const createAppSheetStyles = (theme) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const elevatedColor = theme.colors.elevated || theme.colors.sheetSurface;

  return StyleSheet.create({
    modalRoot: {
      flex: 1,
    },
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: theme.colors.scrim,
    },
    backdropPress: {
      ...StyleSheet.absoluteFillObject,
    },
    sheetOuter: {
      maxHeight: '88%',
      flexShrink: 1,
      width: '100%',
      alignItems: 'center',
    },
    sheet: {
      width: '100%',
      maxHeight: '100%',
      flexShrink: 1,
      maxWidth: theme.metrics.maxContentWidth,
      backgroundColor: elevatedColor,
      borderTopLeftRadius: theme.radii.sheet,
      borderTopRightRadius: theme.radii.sheet,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderTopColor: hairlineColor,
      overflow: 'hidden',
    },
    safeArea: {
      maxHeight: '100%',
      flexShrink: 1,
    },
    dragHeader: {
      flexShrink: 0,
    },
    sheetHighContrast: {
      borderLeftWidth: theme.metrics.borderWidth.hairline,
      borderRightWidth: theme.metrics.borderWidth.hairline,
      borderLeftColor: hairlineColor,
      borderRightColor: hairlineColor,
    },
    handleWrap: {
      alignItems: 'center',
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: theme.radii.full,
      backgroundColor: controlBorderColor,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    headerBorder: {
      borderBottomColor: hairlineColor,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
    },
    headerText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
    closeBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeBtnPressed: {
      backgroundColor: sunkenColor,
    },
    bodyScroll: {
      flexGrow: 0,
      flexShrink: 1,
    },
    bodyContent: {
      paddingHorizontal: theme.spacing.gutter,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    footer: {
      flexShrink: 0,
      paddingHorizontal: theme.spacing.gutter,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
      borderTopColor: hairlineColor,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
  });
};
