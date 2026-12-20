import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createSegmentedControlStyles, TRACK_PADDING } from './SegmentedControl.styles';

/**
 * Accessible segmented control (tablist/tabs) with sunken track and
 * surface indicator sliding over motion.short (instant on ReduceMotion).
 */
export function SegmentedControl({
  options = [],
  value,
  onChange,
  disabled = false,
  accessibilityLabel = 'Segmented control',
  testID = 'segmented-control',
  style,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createSegmentedControlStyles(theme), [theme]);
  const [trackWidth, setTrackWidth] = useState(0);
  const hasMeasuredRef = useRef(false);

  const count = options.length;
  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => (opt.value ?? opt.id) === value),
  );

  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2);
  const segmentWidth = count > 0 ? innerWidth / count : 0;

  const translateX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);

  useEffect(() => {
    indicatorWidth.value = segmentWidth;
    const targetX = selectedIndex * segmentWidth;

    if (!hasMeasuredRef.current || segmentWidth <= 0 || theme.motion.reduceMotion) {
      translateX.value = targetX;
      if (segmentWidth > 0) {
        hasMeasuredRef.current = true;
      }
      return;
    }

    translateX.value = withTiming(targetX, {
      duration: theme.motion.short.duration,
      easing: Easing.bezier(...theme.motion.ease.standard),
      reduceMotion: theme.motion.reduceMotionPolicy,
    });
  }, [
    selectedIndex,
    segmentWidth,
    theme.motion.reduceMotion,
    theme.motion.short.duration,
    theme.motion.ease.standard,
    theme.motion.reduceMotionPolicy,
    translateX,
    indicatorWidth,
  ]);

  const indicatorAnimatedStyle = useAnimatedStyle(() => ({
    width: indicatorWidth.value,
    transform: [{ translateX: translateX.value }],
  }));

  const handleLayout = (event) => {
    const nextWidth = event?.nativeEvent?.layout?.width ?? 0;
    if (nextWidth > 0 && nextWidth !== trackWidth) {
      setTrackWidth(nextWidth);
    }
  };

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={handleLayout}
      style={[
        styles.track,
        theme.isHighContrast && styles.trackHighContrast,
        disabled && styles.trackDisabled,
        style,
      ]}
    >
      {trackWidth > 0 && count > 0 ? (
        <Animated.View
          pointerEvents="none"
          testID={`${testID}-indicator`}
          style={[
            styles.indicator,
            theme.isHighContrast && styles.indicatorHighContrast,
            indicatorAnimatedStyle,
          ]}
        />
      ) : null}

      {options.map((opt) => {
        const optValue = opt.value ?? opt.id;
        const isSelected = optValue === value;
        const isDisabled = disabled || Boolean(opt.disabled);

        return (
          <Pressable
            key={String(optValue)}
            testID={opt.testID || `${testID}-tab-${optValue}`}
            accessibilityRole="tab"
            accessibilityLabel={opt.accessibilityLabel || opt.label}
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => {
              if (!isDisabled && !isSelected) {
                triggerHaptic('selection');
                onChange?.(optValue);
              }
            }}
            style={[
              styles.tab,
              isSelected && trackWidth === 0 && styles.tabSelectedFallback,
              isSelected &&
                trackWidth === 0 &&
                theme.isHighContrast &&
                styles.indicatorHighContrast,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, isSelected && styles.tabLabelSelected]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
