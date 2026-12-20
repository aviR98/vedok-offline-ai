import { StyleSheet } from 'react-native';

export const createPinModalStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const controlBorderColor = theme.colors.controlBorder || theme.colors.borderStrong;
  const keyMinHeight = Math.max(64, theme.minTouchTarget);

  return StyleSheet.create({
    container: {
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xs,
    },
    header: {
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.text,
      textAlign: 'center',
    },
    subtitle: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    dotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.md,
      minHeight: 32,
      paddingVertical: theme.spacing.xs,
    },
    dot: {
      width: 14,
      height: 14,
      borderRadius: theme.radii.full,
      borderWidth: theme.metrics.borderWidth.emphasis,
      borderColor: controlBorderColor,
      backgroundColor: 'transparent',
    },
    dotFilled: {
      borderColor: theme.colors.text,
      backgroundColor: theme.colors.text,
    },
    dotDanger: {
      borderColor: theme.colors.danger,
      backgroundColor: theme.colors.danger,
    },
    lockoutText: {
      ...theme.typography.callout,
      color: theme.colors.danger,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    errorText: {
      ...theme.typography.footnote,
      color: theme.colors.danger,
      textAlign: 'center',
      minHeight: 18,
    },
    hintText: {
      ...theme.typography.footnote,
      color: mutedColor,
      textAlign: 'center',
      minHeight: 18,
    },
    keypad: {
      width: '100%',
      maxWidth: 320,
      gap: theme.spacing.sm,
    },
    keypadDisabled: {
      opacity: 0.35,
    },
    keypadRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    keySpacer: {
      flex: 1,
      minHeight: keyMinHeight,
    },
    key: {
      flex: 1,
      minHeight: keyMinHeight,
      borderRadius: theme.radii.default,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    keyHighContrast: {
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: hairlineColor,
    },
    keyPressed: {
      backgroundColor: hairlineColor,
    },
    keyLabel: {
      ...theme.typography.title,
      fontFamily: theme.typography.families.sansRegular,
      color: theme.colors.text,
    },
    actions: {
      flexDirection: 'row',
      width: '100%',
      maxWidth: 320,
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    flexBtn: {
      flex: 1,
    },
  });
};
