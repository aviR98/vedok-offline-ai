import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from './AppButton';

export function DisclaimerBanner({ text, acknowledged, onAcknowledge }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <Text style={styles.title}>Important Safety Notice</Text>
      <Text style={styles.body}>{text}</Text>
      {!acknowledged && onAcknowledge && (
        <AppButton
          title="I Understand (Informational Only)"
          onPress={onAcknowledge}
          variant="primary"
        />
      )}
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    banner: {
      width: 'auto',
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.emphasis,
      borderRadius: theme.radii.md,
      marginHorizontal: theme.spacing.md,
      marginTop: theme.spacing.sm,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    title: {
      ...theme.typography.label,
      color: theme.colors.warning,
    },
    body: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
  });
