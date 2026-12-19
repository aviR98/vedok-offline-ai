import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from './AppButton';

export function DisclaimerBanner({ text, acknowledged, onAcknowledge }) {
  const { colors, typography, spacing, radii, metrics } = useTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: colors.warningSoft,
          borderColor: colors.warning,
          borderWidth: metrics.borderWidth.emphasis,
          borderRadius: radii.md,
          marginHorizontal: spacing.md,
          marginTop: spacing.sm,
          padding: spacing.md,
          gap: spacing.sm,
        },
      ]}
    >
      <Text style={[typography.label, { color: colors.warning }]}>
        Important Safety Notice
      </Text>
      <Text style={[typography.bodySmall, { color: colors.text }]}>{text}</Text>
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

const styles = StyleSheet.create({
  banner: {
    width: 'auto',
  },
});
