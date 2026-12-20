import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Redirect } from 'expo-router';
import { BookOpen, WifiOff } from 'lucide-react-native';

import { Icon } from '../src/components/Icon';
import { resolveInitialRoute } from '../src/config/profiles';
import { useApp } from '../src/context/AppContext';
import { useTheme } from '../src/theme/ThemeProvider';

/**
 * True offline cold start gate (T5):
 * - While booting -> calm brand header (BookOpen + "Vedok") + WifiOff "On this phone" (no green box, no spinner).
 * - If a verified model is already installed locally -> boot into (tabs)/chat (or /elder for Elder Mode).
 * - Otherwise -> launch Zero-Jargon Auto-Pilot Onboarding.
 */
export default function IndexGate() {
  const { bootReady, installedModels, activeModel, activeProfileId } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const opacity = useSharedValue(theme.motion.reduceMotion ? 1 : 0);

  useEffect(() => {
    if (theme.motion.reduceMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withTiming(1, {
      duration: theme.motion.long.duration,
      easing: Easing.bezier(...theme.motion.ease.standard),
      reduceMotion: theme.motion.reduceMotionPolicy,
    });
  }, [
    opacity,
    theme.motion.ease.standard,
    theme.motion.long.duration,
    theme.motion.reduceMotion,
    theme.motion.reduceMotionPolicy,
  ]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!bootReady) {
    const modelLabel = activeModel?.name || installedModels[0]?.name || 'Preparing local runtime';
    return (
      <View testID="warmup-screen" style={styles.loader}>
        <Animated.View style={[styles.brandBlock, fadeStyle]}>
          <View style={styles.brandRow}>
            <Icon icon={BookOpen} size="xl" color={theme.colors.primary} />
            <Text style={styles.brandTitle}>Vedok</Text>
          </View>
          <Text testID="warmup-model-name" style={styles.modelLabel}>
            {modelLabel}
          </Text>
          <View testID="warmup-offline-row" style={styles.offlineRow}>
            <Icon icon={WifiOff} size="sm" color={mutedColor} />
            <Text style={styles.offlineText}>On this phone</Text>
          </View>
        </Animated.View>
      </View>
    );
  }

  const resolved = resolveInitialRoute({
    installedModelsCount: installedModels.length,
    activeProfileId,
  });
  const targetHref = resolved === '/chat' ? '/(tabs)/chat' : resolved;

  return <Redirect href={targetHref} />;
}

const createStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  return StyleSheet.create({
    loader: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.background,
      padding: theme.spacing.xl,
    },
    brandBlock: {
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    brandTitle: {
      ...theme.typography.largeTitle,
      color: theme.colors.text,
      textAlign: 'center',
    },
    modelLabel: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
    },
    offlineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    offlineText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
  });
};
