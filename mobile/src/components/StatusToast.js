import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { CircleCheck, TriangleAlert } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { createStatusToastStyles } from './StatusToast.styles';

const DEFAULT_DURATION_MS = 3000;
const EXIT_DURATION_MS = 150;

/**
 * Pill toast positioned above the tab bar with CircleCheck / TriangleAlert icon,
 * 8pt rise + fade over motion.short (fade-only in Elder/ReduceMotion), 3s auto-dismiss,
 * and AccessibilityInfo.announceForAccessibility.
 */
export function StatusToast({
  visible,
  message,
  tone = 'success',
  duration = DEFAULT_DURATION_MS,
  onDismiss,
  placement = 'aboveTabBar',
  testID = 'status-toast',
  style,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStatusToastStyles(theme), [theme]);

  const isActive = visible !== undefined ? Boolean(visible && message) : Boolean(message);
  const [dismissed, setDismissed] = useState(false);
  const [prevKey, setPrevKey] = useState(`${isActive}:${message || ''}`);
  const currentKey = `${isActive}:${message || ''}`;
  if (prevKey !== currentKey) {
    setPrevKey(currentKey);
    setDismissed(false);
  }

  const lastAnnouncedRef = useRef(null);
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  const opacity = useSharedValue(0);
  const translateY = useSharedValue(theme.motion.fadeOnly ? 0 : theme.motion.offset.enter);

  useEffect(() => {
    if (!isActive || dismissed) {
      lastAnnouncedRef.current = null;
      opacity.value = 0;
      translateY.value = theme.motion.fadeOnly ? 0 : theme.motion.offset.enter;
      return undefined;
    }

    if (message && lastAnnouncedRef.current !== message) {
      lastAnnouncedRef.current = message;
      AccessibilityInfo.announceForAccessibility?.(message);
    }

    const startOffset = theme.motion.fadeOnly ? 0 : theme.motion.offset.enter;
    opacity.value = 0;
    translateY.value = startOffset;

    if (theme.motion.reduceMotion) {
      opacity.value = 1;
      translateY.value = 0;
    } else {
      const enterTiming = {
        duration: theme.motion.short.duration,
        easing: Easing.bezier(...theme.motion.ease.standard),
        reduceMotion: theme.motion.reduceMotionPolicy,
      };
      opacity.value = withTiming(1, enterTiming);
      if (!theme.motion.fadeOnly) {
        translateY.value = withTiming(0, enterTiming);
      }
    }

    if (!duration || duration <= 0) {
      return undefined;
    }

    let exitTimer = null;
    const dismissTimer = setTimeout(() => {
      const exitMs = theme.motion.reduceMotion ? 0 : EXIT_DURATION_MS;
      if (exitMs === 0) {
        opacity.value = 0;
        setDismissed(true);
        onDismissRef.current?.();
      } else {
        opacity.value = withTiming(0, {
          duration: exitMs,
          easing: Easing.bezier(...theme.motion.ease.exit),
          reduceMotion: theme.motion.reduceMotionPolicy,
        });
        exitTimer = setTimeout(() => {
          setDismissed(true);
          onDismissRef.current?.();
        }, exitMs);
      }
    }, duration);

    return () => {
      clearTimeout(dismissTimer);
      if (exitTimer) clearTimeout(exitTimer);
    };
  }, [
    isActive,
    dismissed,
    message,
    duration,
    theme.motion.fadeOnly,
    theme.motion.offset.enter,
    theme.motion.reduceMotion,
    theme.motion.short.duration,
    theme.motion.ease.standard,
    theme.motion.ease.exit,
    theme.motion.reduceMotionPolicy,
    opacity,
    translateY,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!isActive || dismissed || !message) return null;

  const isAlert = tone === 'warning' || tone === 'danger' || tone === 'error';
  const isDanger = tone === 'danger' || tone === 'error';
  const ToastIcon = isAlert ? TriangleAlert : CircleCheck;
  const iconColor = isDanger
    ? theme.colors.danger
    : tone === 'warning'
      ? theme.colors.warning
      : theme.colors.primary;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, placement === 'bottom' && styles.wrapperBottom, style]}
    >
      <Animated.View
        testID={testID}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          styles.pill,
          tone === 'warning' && styles.pillWarning,
          isDanger && styles.pillDanger,
          animatedStyle,
        ]}
      >
        <Icon icon={ToastIcon} size="md" color={iconColor} />
        <Text testID={`${testID}-message`} numberOfLines={2} style={styles.message}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}
