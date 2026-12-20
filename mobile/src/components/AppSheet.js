import React, { useCallback, useEffect, useMemo } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createAppSheetStyles } from './AppSheet.styles';
import { Icon } from './Icon';

export const DISMISS_VELOCITY_Y = 800;
export const DISMISS_HEIGHT_RATIO = 0.35;
const FALLBACK_SHEET_HEIGHT = 400;
const noop = () => {};

export function shouldDismissSheet({
  translationY = 0,
  velocityY = 0,
  sheetHeight = FALLBACK_SHEET_HEIGHT,
}) {
  const effectiveHeight = sheetHeight > 0 ? sheetHeight : FALLBACK_SHEET_HEIGHT;
  return velocityY > DISMISS_VELOCITY_Y || translationY > effectiveHeight * DISMISS_HEIGHT_RATIO;
}

export function AppSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer = null,
  testID = 'app-sheet',
  closeLabel = 'Close sheet',
  dismissible = true,
  showHeaderDivider = true,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createAppSheetStyles(theme), [theme]);
  const isVisible = Boolean(visible);

  const translateY = useSharedValue(0);
  const scrimOpacity = useSharedValue(isVisible ? 1 : 0);
  const sheetOpacity = useSharedValue(isVisible ? 1 : 0);
  const sheetHeightSV = useSharedValue(FALLBACK_SHEET_HEIGHT);

  const handleClose = useCallback(() => {
    if (!dismissible) return;
    triggerHaptic('light');
    if (onClose) onClose();
  }, [dismissible, onClose]);

  const sheetSpringConfig = theme.motion.spring.sheet;

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(dismissible)
        .activeOffsetY(10)
        .onUpdate((event) => {
          'worklet';
          if (event.translationY > 0) {
            translateY.set(event.translationY);
          }
        })
        .onEnd((event) => {
          'worklet';
          const measured = sheetHeightSV.get();
          const height = measured > 0 ? measured : FALLBACK_SHEET_HEIGHT;
          const shouldClose =
            event.velocityY > DISMISS_VELOCITY_Y ||
            event.translationY > height * DISMISS_HEIGHT_RATIO;
          if (shouldClose) {
            runOnJS(handleClose)();
          } else {
            translateY.set(withSpring(0, sheetSpringConfig));
          }
        }),
    [dismissible, handleClose, sheetHeightSV, sheetSpringConfig, translateY],
  );

  const handleSheetLayout = (event) => {
    const height = event?.nativeEvent?.layout?.height ?? 0;
    if (height > 0) {
      sheetHeightSV.set(height);
    }
  };

  useEffect(() => {
    if (!isVisible) {
      scrimOpacity.set(0);
      sheetOpacity.set(0);
      return;
    }

    const enterMs = theme.motion.reduceMotion
      ? Math.min(150, theme.motion.short.duration)
      : theme.motion.short.duration;
    const timingConfig = {
      duration: enterMs,
      easing: Easing.bezier(...theme.motion.ease.standard),
      reduceMotion: theme.motion.reduceMotionPolicy,
    };

    if (theme.motion.fadeOnly) {
      translateY.set(0);
      scrimOpacity.set(0);
      sheetOpacity.set(0);
      scrimOpacity.set(withTiming(1, timingConfig));
      sheetOpacity.set(withTiming(1, timingConfig));
    } else {
      sheetOpacity.set(1);
      scrimOpacity.set(0);
      scrimOpacity.set(withTiming(1, timingConfig));
      const measured = sheetHeightSV.get();
      translateY.set(measured > 0 ? measured : FALLBACK_SHEET_HEIGHT);
      translateY.set(withSpring(0, theme.motion.spring.sheet));
    }
  }, [
    isVisible,
    theme.motion.fadeOnly,
    theme.motion.reduceMotion,
    theme.motion.short.duration,
    theme.motion.ease.standard,
    theme.motion.reduceMotionPolicy,
    theme.motion.spring.sheet,
    translateY,
    scrimOpacity,
    sheetOpacity,
    sheetHeightSV,
  ]);

  const scrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: scrimOpacity.get(),
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    opacity: sheetOpacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  const hasHeaderContent = Boolean(title || subtitle || dismissible);
  const showDivider = Boolean(showHeaderDivider && (title || subtitle));

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="none"
      onRequestClose={dismissible ? handleClose : noop}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        <KeyboardAvoidingView
          testID={`${testID}-keyboard-avoiding-view`}
          behavior="padding"
          keyboardVerticalOffset={0}
          style={styles.overlay}
        >
          <Animated.View style={[styles.backdrop, scrimAnimatedStyle]} pointerEvents="none" />
          <Pressable
            testID={`${testID}-backdrop`}
            accessibilityRole="button"
            accessibilityLabel={dismissible ? 'Dismiss dialog' : 'Dialog backdrop'}
            disabled={!dismissible}
            style={styles.backdropPress}
            onPress={dismissible ? handleClose : undefined}
          />
          <View style={styles.sheetOuter} pointerEvents="box-none">
            <Animated.View
              testID={testID}
              accessibilityViewIsModal
              accessibilityRole="menu"
              onLayout={handleSheetLayout}
              style={[
                styles.sheet,
                theme.isHighContrast && styles.sheetHighContrast,
                sheetAnimatedStyle,
              ]}
            >
              <SafeAreaView edges={['bottom']} style={styles.safeArea}>
                <GestureDetector gesture={panGesture}>
                  <View
                    testID={`${testID}-drag-header`}
                    collapsable={false}
                    style={styles.dragHeader}
                  >
                    {dismissible ? (
                      <View style={styles.handleWrap}>
                        <View testID={`${testID}-handle`} style={styles.handle} />
                      </View>
                    ) : null}

                    {hasHeaderContent ? (
                      <View style={[styles.header, showDivider && styles.headerBorder]}>
                        <View style={styles.headerText}>
                          {title ? <Text style={styles.title}>{title}</Text> : null}
                          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
                        </View>
                        {dismissible ? (
                          <Pressable
                            testID={`${testID}-close`}
                            accessibilityRole="button"
                            accessibilityLabel={closeLabel}
                            onPress={handleClose}
                            style={({ pressed }) => [
                              styles.closeBtn,
                              pressed && styles.closeBtnPressed,
                            ]}
                          >
                            <Icon icon={X} size="lg" color={theme.colors.text} />
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                </GestureDetector>

                <ScrollView
                  testID={`${testID}-scroll`}
                  style={styles.bodyScroll}
                  contentContainerStyle={styles.bodyContent}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  {children}
                </ScrollView>
                {footer ? <View style={styles.footer}>{footer}</View> : null}
              </SafeAreaView>
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
