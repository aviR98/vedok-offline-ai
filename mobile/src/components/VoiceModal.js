import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, Text, TextInput, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Speech from 'expo-speech';
import { Mic, MicOff, Square, Volume2 } from 'lucide-react-native';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { createVoiceModalStyles } from './VoiceModal.styles';

const SPEED_OPTIONS = Object.freeze([
  { id: 'slow', label: '0.85x', rate: 0.85 },
  { id: 'normal', label: '1.0x', rate: 1.0 },
  { id: 'fast', label: '1.2x', rate: 1.2 },
]);

const BAR_TARGETS = [0.45, 0.9, 0.65, 1.0, 0.55];

export function isOfflineSttAvailable() {
  try {
    return Boolean(requireOptionalNativeModule('VedokSpeechToText'));
  } catch {
    return false;
  }
}

export function VoiceModal({
  visible,
  initialText = '',
  sttAvailable: sttAvailableOverride = null,
  onInsertText,
  onClose,
  testID = 'voice-modal',
}) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const styles = useMemo(() => createVoiceModalStyles(theme), [theme]);

  const sttReady =
    typeof sttAvailableOverride === 'boolean' ? sttAvailableOverride : isOfflineSttAvailable();

  const [mode, setMode] = useState('tts');
  const [draftText, setDraftText] = useState(null);
  const [rate, setRate] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [barScales] = useState(() => BAR_TARGETS.map(() => new Animated.Value(0.3)));

  const speechText = draftText ?? initialText ?? '';

  useEffect(() => {
    if (!visible) {
      Speech.stop?.().catch?.(() => {});
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      Speech.stop?.().catch?.(() => {});
    };
  }, []);

  const activePulse = visible && (isSpeaking || isListening);

  useEffect(() => {
    if (!activePulse || reduceMotion) {
      barScales.forEach((val, idx) => {
        val.setValue(activePulse ? BAR_TARGETS[idx] : 0.25);
      });
      return undefined;
    }

    const loops = barScales.map((val, idx) => {
      const peak = BAR_TARGETS[idx];
      return Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: peak,
            duration: 320 + idx * 70,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0.22,
            duration: 320 + idx * 70,
            useNativeDriver: true,
          }),
        ]),
      );
    });
    loops.forEach((loop) => loop.start());
    return () => {
      loops.forEach((loop) => loop.stop());
    };
  }, [activePulse, barScales, reduceMotion]);

  const barAnimatedStyles = useMemo(
    () =>
      barScales.map((val) => [
        styles.bar,
        !activePulse && styles.barIdle,
        { transform: [{ scaleY: val }] },
      ]),
    [activePulse, barScales, styles.bar, styles.barIdle],
  );

  const handleStopSpeech = async () => {
    triggerHaptic('light');
    await Speech.stop?.().catch?.(() => {});
    setIsSpeaking(false);
  };

  const handleStartSpeech = async () => {
    const content = speechText.trim();
    if (!content) return;
    triggerHaptic('selection');
    await Speech.stop?.().catch?.(() => {});
    setIsSpeaking(true);
    Speech.speak(content, {
      rate,
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleToggleListening = () => {
    if (!sttReady) return;
    triggerHaptic('selection');
    setIsListening((prev) => !prev);
  };

  const handleInsert = () => {
    const content = speechText.trim();
    if (!content) return;
    triggerHaptic('success');
    onInsertText?.(content);
    setDraftText(null);
    onClose?.();
  };

  const handleClose = () => {
    Speech.stop?.().catch?.(() => {});
    setDraftText(null);
    setIsSpeaking(false);
    setIsListening(false);
    onClose?.();
  };

  const statusCopy = isSpeaking
    ? 'Speaking offline via device voice…'
    : isListening
      ? 'Listening offline…'
      : mode === 'stt'
        ? sttReady
          ? 'Tap Start Listening to dictate offline.'
          : 'Offline STT native module unavailable — use keyboard mic or type below.'
        : 'Ready to read replies aloud offline.';

  return (
    <AppSheet
      testID={testID}
      visible={visible}
      title="Offline Voice"
      subtitle="On-device text-to-speech & dictation controls."
      onClose={handleClose}
      footer={
        <View style={styles.footerRow}>
          {mode === 'tts' ? (
            isSpeaking ? (
              <AppButton
                testID={`${testID}-stop-tts`}
                title="Stop Speech"
                variant="danger"
                icon={<Square size={16} color={theme.colors.textInverse} />}
                onPress={handleStopSpeech}
                style={styles.flex}
              />
            ) : (
              <AppButton
                testID={`${testID}-play-tts`}
                title="Speak Aloud"
                variant="primary"
                disabled={!speechText.trim()}
                icon={<Volume2 size={16} color={theme.colors.textInverse} />}
                onPress={handleStartSpeech}
                style={styles.flex}
              />
            )
          ) : (
            <>
              <AppButton
                testID={`${testID}-stt-toggle`}
                title={isListening ? 'Stop' : 'Start Listening'}
                variant={isListening ? 'danger' : 'secondary'}
                disabled={!sttReady}
                icon={
                  sttReady ? (
                    <Mic
                      size={16}
                      color={isListening ? theme.colors.textInverse : theme.colors.text}
                    />
                  ) : (
                    <MicOff size={16} color={theme.colors.textSecondary} />
                  )
                }
                onPress={handleToggleListening}
                style={styles.flex}
              />
              <AppButton
                testID={`${testID}-insert`}
                title="Use Text"
                variant="primary"
                disabled={!speechText.trim()}
                onPress={handleInsert}
                style={styles.flex}
              />
            </>
          )}
        </View>
      }
    >
      <View style={styles.tabRow}>
        <Pressable
          testID={`${testID}-tab-tts`}
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === 'tts' }}
          onPress={() => {
            triggerHaptic('selection');
            setIsListening(false);
            setMode('tts');
          }}
          style={[styles.tabBtn, mode === 'tts' && styles.tabBtnActive]}
        >
          <Volume2
            size={16}
            color={mode === 'tts' ? theme.colors.primary : theme.colors.textSecondary}
          />
          <Text style={[styles.tabText, mode === 'tts' && styles.tabTextActive]}>Read Aloud</Text>
        </Pressable>
        <Pressable
          testID={`${testID}-tab-stt`}
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === 'stt' }}
          onPress={() => {
            triggerHaptic('selection');
            handleStopSpeech();
            setMode('stt');
          }}
          style={[styles.tabBtn, mode === 'stt' && styles.tabBtnActive]}
        >
          <Mic
            size={16}
            color={mode === 'stt' ? theme.colors.primary : theme.colors.textSecondary}
          />
          <Text style={[styles.tabText, mode === 'stt' && styles.tabTextActive]}>Dictate</Text>
        </Pressable>
      </View>

      <View testID={`${testID}-visualizer`} style={styles.visualizerCard}>
        <View style={styles.barsRow}>
          {barAnimatedStyles.map((barStyle, idx) => (
            <Animated.View key={BAR_TARGETS[idx]} style={barStyle} />
          ))}
        </View>
        <Text testID={`${testID}-status`} style={styles.statusLabel}>
          {statusCopy}
        </Text>
      </View>

      {mode === 'stt' && !sttReady ? (
        <View testID={`${testID}-stt-fallback`} style={styles.noticeCard}>
          <MicOff size={18} color={theme.colors.warning} />
          <Text style={styles.noticeText}>
            Native offline speech recognition (VedokSpeechToText) is not bundled in this build. You
            can use your device keyboard&apos;s offline microphone or type a message below.
          </Text>
        </View>
      ) : null}

      {mode === 'tts' ? (
        <View style={styles.rateRow}>
          <Text style={styles.rateLabel}>Speed:</Text>
          {SPEED_OPTIONS.map((opt) => {
            const active = rate === opt.rate;
            return (
              <Pressable
                key={opt.id}
                testID={`${testID}-rate-${opt.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerHaptic('selection');
                  setRate(opt.rate);
                }}
                style={[styles.rateChip, active && styles.rateChipActive]}
              >
                <Text style={[styles.rateChipText, active && styles.rateChipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <TextInput
        testID={`${testID}-text-input`}
        value={speechText}
        onChangeText={setDraftText}
        multiline
        placeholder={
          mode === 'stt'
            ? 'Type or use keyboard offline dictation…'
            : 'Paste or edit text to read aloud offline…'
        }
        placeholderTextColor={theme.colors.textSecondary}
        accessibilityLabel="Voice text input"
        style={styles.input}
      />
    </AppSheet>
  );
}
