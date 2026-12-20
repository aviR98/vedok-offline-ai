import { StyleSheet } from 'react-native';

export const createProfileSwitcherStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
    avatarCircle: {
      width: 40,
      height: 40,
      borderRadius: theme.radii.full,
      backgroundColor: sunkenColor,
      alignItems: 'center',
      justifyContent: 'center',
    },
    trailingWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    aaPreview: {
      fontSize: 22,
      lineHeight: 28,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.text,
    },
    footerText: {
      ...theme.typography.footnote,
      color: mutedColor,
      textAlign: 'center',
      paddingTop: theme.spacing.sm,
    },
  });
};
