import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Delete, LockKeyhole } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { formatLockoutRemaining } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { Icon } from './Icon';
import { createPinModalStyles } from './PinModal.styles';

export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 8;
export const PIN_SHAKE_AMPLITUDE = 6;
export const PIN_SHAKE_CYCLES = 3;
export const PIN_SHAKE_DURATION_MS = 300;
export const PIN_REDUCE_MOTION_FLASH_MS = 200;
export const PIN_DOT_START_SCALE = 0.6;

const KEYPAD_ROWS = Object.freeze([
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  [null, '0', 'delete'],
]);

function PinDot({ index, filled, dangerFlash, theme, styles }) {
  const scale = useSharedValue(filled ? 1 : PIN_DOT_START_SCALE);

  useEffect(() => {
    if (filled) {
      if (theme.motion.reduceMotion) {
        scale.value = 1;
      } else {
        scale.value = PIN_DOT_START_SCALE;
        scale.value = withTiming(1, {
          duration: theme.motion.micro.duration,
          easing: Easing.bezier(...theme.motion.ease.standard),
          reduceMotion: theme.motion.reduceMotionPolicy,
        });
      }
    } else {
      scale.value = 1;
    }
  }, [
    filled,
    theme.motion.reduceMotion,
    theme.motion.micro.duration,
    theme.motion.ease.standard,
    theme.motion.reduceMotionPolicy,
    scale,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      testID={`pin-modal-dot-${index}`}
      style={[
        styles.dot,
        filled && styles.dotFilled,
        dangerFlash && styles.dotDanger,
        animatedStyle,
      ]}
    />
  );
}

function PinModalBody({ mode, onClose, onSubmit, title, subtitle, initialLockoutMs }) {
  const theme = useTheme();
  const styles = useMemo(() => createPinModalStyles(theme), [theme]);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dangerFlash, setDangerFlash] = useState(false);
  const [remainingMs, setRemainingMs] = useState(initialLockoutMs);

  const shakeX = useSharedValue(0);
  const feedbackTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (remainingMs <= 0) return undefined;
    const id = setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [remainingMs]);

  const triggerWrongPinFeedback = () => {
    triggerHaptic('warning');
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }

    if (theme.motion.reduceMotion) {
      setDangerFlash(true);
      feedbackTimerRef.current = setTimeout(() => {
        setDangerFlash(false);
        setPin('');
      }, PIN_REDUCE_MOTION_FLASH_MS);
      return;
    }

    const halfCycleMs = Math.round(PIN_SHAKE_DURATION_MS / (PIN_SHAKE_CYCLES * 2));
    const step = (target) =>
      withTiming(target, {
        duration: halfCycleMs,
        easing: Easing.linear,
        reduceMotion: theme.motion.reduceMotionPolicy,
      });

    shakeX.value = withSequence(
      step(PIN_SHAKE_AMPLITUDE),
      step(-PIN_SHAKE_AMPLITUDE),
      step(PIN_SHAKE_AMPLITUDE),
      step(-PIN_SHAKE_AMPLITUDE),
      step(PIN_SHAKE_AMPLITUDE),
      step(0),
    );
    feedbackTimerRef.current = setTimeout(() => {
      setPin('');
    }, PIN_SHAKE_DURATION_MS);
  };

  const handleDigit = (digit) => {
    if (remainingMs > 0 || busy || dangerFlash) return;
    if (pin.length >= PIN_MAX_LENGTH) return;
    triggerHaptic('selection');
    setError('');
    setPin((prev) => `${prev}${digit}`);
  };

  const handleDelete = () => {
    if (remainingMs > 0 || busy || dangerFlash) return;
    if (!pin.length) return;
    triggerHaptic('selection');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleConfirm = async () => {
    if (remainingMs > 0 || busy) return;
    if (!/^\d{4,8}$/.test(pin)) {
      setError('Enter 4 to 8 digits.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await onSubmit(pin);
      if (result && result.ok === false) {
        if (result.remainingMs > 0) {
          setRemainingMs(result.remainingMs);
          setError(`Too many tries. Try again in ${formatLockoutRemaining(result.remainingMs)}.`);
          triggerHaptic('warning');
          setPin('');
        } else if (result.reason === 'corrupt') {
          setError('Stored PIN record is corrupted. Locked for safety.');
          triggerWrongPinFeedback();
        } else if (result.reason === 'mismatch') {
          setError(`${result.attemptsLeft} ${result.attemptsLeft === 1 ? 'try' : 'tries'} left`);
          triggerWrongPinFeedback();
        } else {
          setError('Could not verify PIN.');
          triggerWrongPinFeedback();
        }
      }
    } catch (err) {
      setError(err?.message || 'PIN action failed.');
      triggerWrongPinFeedback();
    } finally {
      setBusy(false);
    }
  };

  const dotsShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const isLockedOut = remainingMs > 0;
  const dotCount = Math.max(PIN_MIN_LENGTH, pin.length);
  const keypadDisabled = isLockedOut || busy;

  return (
    <View testID="pin-modal-card" style={styles.container}>
      <View style={styles.header}>
        <Icon icon={LockKeyhole} size="xl" color={theme.colors.text} />
        <Text testID="pin-modal-title" style={styles.title}>
          {title || (mode === 'setup' ? 'Set Parent PIN' : 'Enter Parent PIN')}
        </Text>
        <Text style={styles.subtitle}>
          {subtitle ||
            (mode === 'setup'
              ? 'Choose a 4–8 digit PIN stored securely on this device to exit Kid Mode.'
              : 'Kid Mode is locked. Enter the parent PIN to switch profiles.')}
        </Text>
      </View>

      {isLockedOut ? (
        <Text testID="pin-modal-lockout" style={styles.lockoutText}>
          Too many tries. Try again in {formatLockoutRemaining(remainingMs)}
        </Text>
      ) : (
        <Animated.View testID="pin-modal-dots" style={[styles.dotsRow, dotsShakeStyle]}>
          {Array.from({ length: dotCount }, (_, index) => (
            <PinDot
              key={`dot-${index}`}
              index={index}
              filled={index < pin.length}
              dangerFlash={dangerFlash}
              theme={theme}
              styles={styles}
            />
          ))}
        </Animated.View>
      )}

      {!isLockedOut && error ? (
        <Text testID="pin-modal-error" style={styles.errorText}>
          {error}
        </Text>
      ) : !isLockedOut ? (
        <Text style={styles.hintText}>
          {mode === 'setup' ? 'Enter 4–8 digits' : 'Enter your parent PIN'}
        </Text>
      ) : null}

      <View
        testID="pin-modal-keypad"
        style={[styles.keypad, keypadDisabled && styles.keypadDisabled]}
      >
        {KEYPAD_ROWS.map((row, rowIndex) => (
          <View key={`row-${rowIndex}`} style={styles.keypadRow}>
            {row.map((cell, colIndex) => {
              if (cell === null) {
                return <View key={`spacer-${colIndex}`} style={styles.keySpacer} />;
              }
              if (cell === 'delete') {
                return (
                  <Pressable
                    key="delete"
                    testID="pin-key-delete"
                    accessibilityRole="button"
                    accessibilityLabel="Delete digit"
                    disabled={keypadDisabled || pin.length === 0}
                    onPress={handleDelete}
                    style={({ pressed }) => [
                      styles.key,
                      theme.isHighContrast && styles.keyHighContrast,
                      pressed && !keypadDisabled && styles.keyPressed,
                    ]}
                  >
                    <Icon icon={Delete} size="lg" color={theme.colors.text} />
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={cell}
                  testID={`pin-key-${cell}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Digit ${cell}`}
                  disabled={keypadDisabled}
                  onPress={() => handleDigit(cell)}
                  style={({ pressed }) => [
                    styles.key,
                    theme.isHighContrast && styles.keyHighContrast,
                    pressed && !keypadDisabled && styles.keyPressed,
                  ]}
                >
                  <Text style={styles.keyLabel}>{cell}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <AppButton
          testID="pin-modal-cancel"
          title="Cancel"
          variant="secondary"
          onPress={onClose}
          style={styles.flexBtn}
        />
        <AppButton
          testID="pin-modal-submit"
          title={mode === 'setup' ? 'Save PIN' : 'Unlock'}
          variant="primary"
          loading={busy}
          disabled={isLockedOut || pin.length < PIN_MIN_LENGTH}
          onPress={handleConfirm}
          style={styles.flexBtn}
        />
      </View>
    </View>
  );
}

export function PinModal({
  visible,
  mode = 'verify',
  onClose,
  onSubmit,
  title,
  subtitle,
  lockoutRemainingMs = 0,
}) {
  return (
    <AppSheet
      testID="pin-modal-sheet"
      visible={Boolean(visible)}
      onClose={onClose}
      showHeaderDivider={false}
      closeLabel="Close PIN sheet"
    >
      {visible ? (
        <PinModalBody
          key={`${mode}-${lockoutRemainingMs}`}
          mode={mode}
          onClose={onClose}
          onSubmit={onSubmit}
          title={title}
          subtitle={subtitle}
          initialLockoutMs={lockoutRemainingMs}
        />
      ) : null}
    </AppSheet>
  );
}
