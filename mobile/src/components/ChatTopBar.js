import React, { useEffect, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, History, SquarePen, WifiOff } from 'lucide-react-native';

import { PROFILE_IDS } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createChatTopBarStyles } from './ChatTopBar.styles';
import { Icon } from './Icon';

const PROFILE_INITIALS = Object.freeze({
  [PROFILE_IDS.STANDARD]: 'S',
  [PROFILE_IDS.ELDER]: 'E',
  [PROFILE_IDS.KID]: 'K',
});

export function getProfileInitial(profile) {
  if (profile?.id && PROFILE_INITIALS[profile.id]) {
    return PROFILE_INITIALS[profile.id];
  }
  const source = profile?.shortLabel || profile?.label || 'S';
  return String(source).charAt(0).toUpperCase();
}

function WarmupBar({ visible, theme, styles }) {
  const trackWidth = theme.metrics.width || 390;
  const barWidth = Math.round(trackWidth * 0.45);
  const translateX = useSharedValue(-barWidth);

  useEffect(() => {
    if (!visible || theme.motion.reduceMotion) {
      cancelAnimation(translateX);
      translateX.set(-barWidth);
      return undefined;
    }
    translateX.set(-barWidth);
    translateX.set(
      withRepeat(
        withTiming(trackWidth, {
          duration: Math.max(700, theme.motion.long.duration * 2),
          easing: Easing.bezier(...theme.motion.ease.standard),
          reduceMotion: theme.motion.reduceMotionPolicy,
        }),
        -1,
        false,
      ),
    );
    return () => {
      cancelAnimation(translateX);
    };
  }, [
    barWidth,
    theme.motion.ease.standard,
    theme.motion.long.duration,
    theme.motion.reduceMotion,
    theme.motion.reduceMotionPolicy,
    trackWidth,
    translateX,
    visible,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  if (!visible) return null;

  if (theme.motion.reduceMotion) {
    return (
      <View testID="chat-topbar-warmup-line" style={styles.loadingTrack}>
        <View style={styles.loadingLineStatic} />
      </View>
    );
  }

  return (
    <View testID="chat-topbar-warmup-line" style={styles.loadingTrack}>
      <Animated.View style={[styles.loadingLine, animatedStyle]} />
    </View>
  );
}

/**
 * Sticky Chat top bar matching Field-Guide Utility design:
 * - Left: profile initial circle (S/E/K) + ChevronDown, no name label
 * - Center: active model title + WifiOff "Offline · On this phone"
 * - Right: Recent Chats access + SquarePen new chat (plain icon buttons)
 */
export function ChatTopBar({
  activeProfile: profileProp,
  activeModel: modelProp,
  modelLoading: loadingProp,
  isGenerating = false,
  onPressProfile,
  onPressModel,
  onPressNewChat,
  onPressRecentChats,
  includeTopSafeArea = false,
}) {
  const app = useApp();
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useMemo(() => createChatTopBarStyles(theme), [theme]);

  const activeProfile = profileProp ?? app.activeProfile;
  const activeModel = modelProp !== undefined ? modelProp : app.activeModel;
  const modelLoading = loadingProp !== undefined ? Boolean(loadingProp) : Boolean(app.modelLoading);

  const initial = getProfileInitial(activeProfile);
  const profileLabel = activeProfile?.label || activeProfile?.shortLabel || 'Standard';
  const modelName =
    activeModel?.name || (modelLoading ? t('chat.loadingModel') : t('chat.selectModel'));
  const statusLabel = modelLoading
    ? `Loading ${activeModel?.name || 'model'}…`
    : isGenerating
      ? t('chat.generatingOffline')
      : t('chat.offlineStatus');
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const statusColor = isGenerating && !modelLoading ? theme.colors.primary : mutedColor;
  const topIconSize = theme.isElder ? 28 : theme.icon.lg;

  const content = (
    <View testID="chat-top-bar" style={styles.container}>
      <View style={styles.bar}>
        <Pressable
          testID="chat-profile-btn"
          accessibilityRole="button"
          accessibilityLabel={`Switch profile, currently ${profileLabel}`}
          onPress={() => {
            triggerHaptic('light');
            onPressProfile?.();
          }}
          style={({ pressed }) => [styles.profileBtn, pressed && styles.pressed]}
        >
          <View style={styles.avatarCircle}>
            <Text testID="chat-profile-initial" style={styles.avatarInitial}>
              {initial}
            </Text>
          </View>
          <Icon
            icon={ChevronDown}
            size="sm"
            color={theme.isElder ? theme.colors.text : mutedColor}
          />
        </Pressable>

        <Pressable
          testID="chat-model-pill"
          accessibilityRole="button"
          accessibilityLabel={
            modelLoading
              ? `Loading ${modelName}`
              : `Active model ${modelName}. Offline, on this phone. Tap to switch.`
          }
          onPress={() => {
            triggerHaptic('light');
            onPressModel?.();
          }}
          style={({ pressed }) => [styles.centerBtn, pressed && styles.pressed]}
        >
          <Text testID="chat-topbar-model-name" numberOfLines={1} style={styles.modelTitle}>
            {modelName}
          </Text>
          <View style={styles.statusRow}>
            <Icon icon={WifiOff} size={14} color={statusColor} />
            <Text
              testID="chat-topbar-status"
              numberOfLines={1}
              style={[styles.statusText, isGenerating && !modelLoading && styles.statusTextActive]}
            >
              {statusLabel}
            </Text>
          </View>
        </Pressable>

        <View style={styles.rightRow}>
          <Pressable
            testID="chat-nav-recent"
            accessibilityRole="button"
            accessibilityLabel="Recent chats"
            onPress={() => {
              triggerHaptic('light');
              onPressRecentChats?.();
            }}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          >
            <Icon icon={History} size={topIconSize} color={theme.colors.text} />
          </Pressable>
          <Pressable
            testID="chat-nav-new"
            accessibilityRole="button"
            accessibilityLabel="New chat"
            onPress={() => {
              triggerHaptic('selection');
              onPressNewChat?.();
            }}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          >
            <Icon icon={SquarePen} size={topIconSize} color={theme.colors.text} />
          </Pressable>
        </View>
      </View>
      <WarmupBar visible={modelLoading} theme={theme} styles={styles} />
    </View>
  );

  if (includeTopSafeArea) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeTop}>
        {content}
      </SafeAreaView>
    );
  }

  return content;
}
