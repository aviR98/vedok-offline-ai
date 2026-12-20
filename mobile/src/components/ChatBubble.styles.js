import { StyleSheet } from 'react-native';

export const createChatBubbleStyles = (theme) => {
  const maxProseWidth = theme.metrics.isTablet ? 640 : undefined;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;

  return StyleSheet.create({
    rowUser: {
      flexDirection: 'row',
      width: '100%',
      justifyContent: 'flex-end',
      paddingHorizontal: theme.spacing.gutter,
      marginBottom: theme.spacing.lg,
    },
    bubbleUser: {
      maxWidth: theme.metrics.isTablet ? 520 : theme.isElder ? '85%' : '80%',
      backgroundColor: theme.colors.userBubble,
      borderRadius: theme.radii.bubble,
      paddingHorizontal: theme.spacing.base,
      paddingVertical: theme.spacing.md,
    },
    userBody: {
      ...theme.typography.body,
      color: theme.colors.userBubbleText,
    },
    rowAssistant: {
      width: '100%',
      paddingHorizontal: theme.spacing.gutter,
      marginBottom: theme.spacing.lg,
      alignItems: theme.metrics.isTablet ? 'center' : 'stretch',
    },
    proseContainer: {
      width: '100%',
      maxWidth: maxProseWidth,
      gap: theme.spacing.sm,
    },
    thinkingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
    },
    thinkingDot: {
      width: 10,
      height: 10,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primary,
    },
    thinkingText: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    streamingCaretRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: -theme.spacing.xs,
    },
    streamingCaret: {
      width: 2,
      height: Math.round((theme.typography.body.lineHeight || 24) * 0.8),
      backgroundColor: theme.colors.primary,
      borderRadius: 1,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
    },
    metaLink: {
      flex: 1,
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      justifyContent: 'center',
    },
    metaText: {
      ...theme.typography.mono,
      color: theme.isHighContrast ? theme.colors.text : mutedColor,
    },
    metaTextInteractive: {
      color: theme.isHighContrast ? theme.colors.primary : mutedColor,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flexShrink: 0,
    },
    actionBtn: {
      minWidth: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      minHeight: theme.isElder ? theme.metrics.touchTargets.elder : 36,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionBtnPressed: {
      backgroundColor: sunkenColor,
    },
    citationList: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    citationChip: {
      justifyContent: 'center',
      minHeight: 34,
      maxWidth: '100%',
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    citationChipPressed: {
      opacity: 0.8,
    },
    citationText: {
      ...theme.typography.mono,
      color: theme.colors.primary,
    },
    urlList: {
      flexDirection: 'column',
      gap: theme.spacing.xs,
    },
    urlChip: {
      justifyContent: 'center',
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.default,
      borderColor: hairlineColor,
      borderWidth: theme.metrics.borderWidth.hairline,
      backgroundColor: sunkenColor,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    urlText: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    continueChip: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.full,
      backgroundColor: theme.colors.primarySoft,
    },
    continueText: {
      ...theme.typography.sectionLabel,
      color: theme.colors.onPrimarySoft || theme.colors.primary,
    },
  });
};
