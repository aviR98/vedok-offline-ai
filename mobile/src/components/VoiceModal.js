import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { Mic, MicOff, Square, Volume2, WifiOff } from 'lucide-react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTranslation } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { logger } from '../utils/logger';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { Icon } from './Icon';
import { createVoiceModalStyles } from './VoiceModal.styles';

const SPEED_OPTIONS = Object.freeze([
  { id: 'slow', label: '0.85x', rate: 0.85 },
  { id: 'normal', label: '1.0x', rate: 1.0 },
  { id: 'fast', label: '1.2x', rate: 1.2 },
]);

const MODAL_BARS = Object.freeze([
  { id: 'b0', peak: 0.45, duration: 320, soft: true },
  { id: 'b1', peak: 0.9, duration: 390, soft: false },
  { id: 'b2', peak: 0.65, duration: 460, soft: false },
  { id: 'b3', peak: 1.0, duration: 410, soft: false },
  { id: 'b4', peak: 0.55, duration: 350, soft: true },
]);

const SPEECH_LOCALE_MAP = Object.freeze({
  en: 'en-US',
  hi: 'hi-IN',
  bn: 'bn-IN',
  ta: 'ta-IN',
  mr: 'mr-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  es: 'es-ES',
  fr: 'fr-FR',
  ar: 'ar-SA',
  sw: 'sw-KE',
});

export function resolveSpeechLocale(languageCode) {
  if (typeof languageCode !== 'string' || !languageCode.trim()) {
    return 'en-US';
  }
  const normalized = languageCode.trim().toLowerCase();
  if (SPEECH_LOCALE_MAP[normalized]) {
    return SPEECH_LOCALE_MAP[normalized];
  }
  return normalized.includes('-') ? languageCode.trim() : 'en-US';
}

export function isOfflineSttAvailable() {
  try {
    const supportsOnDevice =
      typeof ExpoSpeechRecognitionModule?.supportsOnDeviceRecognition === 'function'
        ? Boolean(ExpoSpeechRecognitionModule.supportsOnDeviceRecognition())
        : false;
    const isAvailable =
      typeof ExpoSpeechRecognitionModule?.isRecognitionAvailable === 'function'
        ? Boolean(ExpoSpeechRecognitionModule.isRecognitionAvailable())
        : false;
    return supportsOnDevice && isAvailable;
  } catch {
    return false;
  }
}

export function pickInstalledSpeechLocale(preferredLocale, installedLocales = []) {
  if (!Array.isArray(installedLocales) || installedLocales.length === 0) {
    return preferredLocale;
  }
  const normalized = String(preferredLocale || 'en-US').toLowerCase();
  const baseLang = normalized.split('-')[0];
  const exact = installedLocales.find((item) => String(item || '').toLowerCase() === normalized);
  if (exact) return exact;
  const sameLang = installedLocales.find(
    (item) =>
      String(item || '')
        .toLowerCase()
        .split('-')[0] === baseLang,
  );
  return sameLang || preferredLocale;
}

export async function resolveInstalledSpeechLocale(languageCode) {
  const preferred = resolveSpeechLocale(languageCode);
  try {
    if (typeof ExpoSpeechRecognitionModule?.getSupportedLocales !== 'function') {
      return preferred;
    }
    const supported = await ExpoSpeechRecognitionModule.getSupportedLocales({});
    return pickInstalledSpeechLocale(preferred, supported?.installedLocales);
  } catch {
    return preferred;
  }
}

export function isMissingSpeechPackError(errorCode, errorMessage) {
  if (errorCode !== 'language-not-supported') return false;
  return !/not available to be used/i.test(String(errorMessage || ''));
}

export function canTriggerOfflineSpeechPackDownload(errorCode, errorMessage) {
  return (
    Platform.OS === 'android' &&
    isMissingSpeechPackError(errorCode, errorMessage) &&
    typeof ExpoSpeechRecognitionModule?.androidTriggerOfflineModelDownload === 'function'
  );
}

export async function triggerOfflineSpeechPackDownload(locale) {
  if (typeof ExpoSpeechRecognitionModule?.androidTriggerOfflineModelDownload !== 'function') {
    return { ok: false, message: 'Offline speech pack download is unavailable on this device.' };
  }
  try {
    const res = await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({
      locale: locale || 'en-US',
    });
    if (res?.status === 'download_success') {
      return { ok: true, message: 'Speech pack downloaded. Tap Start Listening to try again.' };
    }
    if (res?.status === 'download_scheduled') {
      return {
        ok: true,
        message: 'Speech pack download scheduled. Wait a moment, then tap Start Listening again.',
      };
    }
    return {
      ok: true,
      message: 'Speech pack download prompt opened. Finish installing, then try again.',
    };
  } catch (err) {
    logger.warn('VoiceModal', { action: 'download_pack', locale, error: err?.message });
    return {
      ok: false,
      message: 'Could not start speech pack download. Check device settings or use keyboard mic.',
    };
  }
}

export function mapSpeechErrorMessage(errorCode, fallbackMessage, locale = '') {
  switch (errorCode) {
    case 'aborted':
      return '';
    case 'not-allowed':
      return 'Microphone or speech recognition permission is denied. Enable it in Settings or type below.';
    case 'service-not-allowed':
      return 'On-device speech permission or service is blocked on this phone. Check Microphone permissions in Settings or type below.';
    case 'language-not-supported':
      if (/not yet downloaded/i.test(String(fallbackMessage || ''))) {
        return `On-device speech pack (${locale || 'selected language'}) is not downloaded yet. Download it below, use your keyboard mic, or type.`;
      }
      return 'On-device speech pack is unavailable on this phone. Use your keyboard mic or type below.';
    case 'no-speech':
    case 'speech-timeout':
      return 'No speech detected. Tap the microphone to try again.';
    default:
      return fallbackMessage || 'Offline speech recognition stopped. You can type or try again.';
  }
}

function WaveformBar({ active, peak, duration, reduceMotion, barStyle, softStyle, idleStyle }) {
  const scale = useSharedValue(active ? peak : 0.28);

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(scale);
      scale.set(active ? peak : 0.28);
      return undefined;
    }

    scale.set(
      withRepeat(
        withSequence(withTiming(peak, { duration }), withTiming(0.24, { duration })),
        -1,
        true,
      ),
    );
    return () => {
      cancelAnimation(scale);
    };
  }, [active, duration, peak, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: scale.get() }],
  }));

  return (
    <Animated.View
      style={[barStyle, softStyle && active && softStyle, !active && idleStyle, animatedStyle]}
    />
  );
}

export function VoiceWaveform({
  bars = MODAL_BARS,
  active,
  reduceMotion,
  rowStyle,
  barStyle,
  softBarStyle,
  idleBarStyle,
  testID,
}) {
  return (
    <View
      testID={testID}
      style={rowStyle}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {bars.map((bar) => (
        <WaveformBar
          key={bar.id}
          active={active}
          peak={bar.peak}
          duration={bar.duration}
          reduceMotion={reduceMotion}
          barStyle={barStyle}
          softStyle={bar.soft ? softBarStyle : null}
          idleStyle={idleBarStyle}
        />
      ))}
    </View>
  );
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
  const { language } = useTranslation();
  const styles = useMemo(() => createVoiceModalStyles(theme), [theme]);

  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onSurfaceColor = theme.colors.onSurface || theme.colors.text;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const onWarningSoftColor = theme.colors.onWarningSoft || theme.colors.warning;

  const sttReady =
    typeof sttAvailableOverride === 'boolean' ? sttAvailableOverride : isOfflineSttAvailable();

  const [mode, setMode] = useState('tts');
  const [draftText, setDraftText] = useState(null);
  const [rate, setRate] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [sttError, setSttError] = useState('');
  const [missingPackLocale, setMissingPackLocale] = useState('');
  const [downloadingPack, setDownloadingPack] = useState(false);

  const isListeningRef = useRef(false);
  const visibleRef = useRef(Boolean(visible));
  const sessionBaseTextRef = useRef('');
  const activeLocaleRef = useRef(resolveSpeechLocale(language));
  const [prevVisible, setPrevVisible] = useState(Boolean(visible));

  if (prevVisible !== Boolean(visible)) {
    const nextVisible = Boolean(visible);
    setPrevVisible(nextVisible);
    if (!nextVisible) {
      setIsSpeaking(false);
      setIsListening(false);
    }
  }

  const speechText = draftText ?? initialText ?? '';

  const stopRecognition = useCallback(() => {
    if (!isListeningRef.current) {
      setIsListening(false);
      return;
    }
    isListeningRef.current = false;
    setIsListening(false);
    try {
      ExpoSpeechRecognitionModule?.stop?.();
    } catch (err) {
      logger.warn('VoiceModal', { action: 'stop', error: err?.message });
    }
  }, []);

  useEffect(() => {
    visibleRef.current = Boolean(visible);
    if (!visible) {
      Speech.stop?.().catch?.(() => {});
      if (isListeningRef.current) {
        isListeningRef.current = false;
        try {
          ExpoSpeechRecognitionModule?.stop?.();
        } catch (err) {
          logger.warn('VoiceModal', { action: 'stop', error: err?.message });
        }
      }
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      Speech.stop?.().catch?.(() => {});
      if (isListeningRef.current) {
        isListeningRef.current = false;
        try {
          ExpoSpeechRecognitionModule?.stop?.();
        } catch {
          // Ignore unmount stop errors.
        }
      }
    };
  }, []);

  useSpeechRecognitionEvent('result', (event) => {
    if (!visibleRef.current || !isListeningRef.current) return;
    const transcript = event?.results?.[0]?.transcript;
    if (typeof transcript !== 'string') return;
    const trimmed = transcript.trim();
    if (!trimmed) return;
    const base = sessionBaseTextRef.current;
    const nextText = base ? `${base} ${trimmed}` : trimmed;
    setDraftText(nextText);
    if (event?.isFinal) {
      sessionBaseTextRef.current = nextText;
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!visibleRef.current || !isListeningRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
    const activeLocale = activeLocaleRef.current || resolveSpeechLocale(language);
    const notice = mapSpeechErrorMessage(event?.error, event?.message, activeLocale);
    if (notice) {
      logger.warn('VoiceModal', { action: 'event_error', error: event?.error });
      setSttError(notice);
      setMissingPackLocale(
        canTriggerOfflineSpeechPackDownload(event?.error, event?.message) ? activeLocale : '',
      );
    }
  });

  useSpeechRecognitionEvent('end', () => {
    if (!isListeningRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
  });

  const activePulse = Boolean(visible) && (isSpeaking || isListening);

  const handleStopSpeech = useCallback(async () => {
    triggerHaptic('light');
    await Speech.stop?.().catch?.(() => {});
    setIsSpeaking(false);
  }, []);

  const handleStartSpeech = useCallback(async () => {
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
  }, [rate, speechText]);

  const handleToggleListening = useCallback(async () => {
    if (!sttReady) return;
    if (isListeningRef.current) {
      triggerHaptic('light');
      stopRecognition();
      return;
    }

    setSttError('');
    setMissingPackLocale('');
    try {
      const perm = await ExpoSpeechRecognitionModule?.requestPermissionsAsync?.();
      if (perm && perm.granted === false) {
        setSttError(mapSpeechErrorMessage('not-allowed'));
        return;
      }

      const activeLocale = await resolveInstalledSpeechLocale(language);
      activeLocaleRef.current = activeLocale;

      triggerHaptic('selection');
      sessionBaseTextRef.current = draftText ? draftText.trim() : '';
      isListeningRef.current = true;
      setIsListening(true);

      ExpoSpeechRecognitionModule?.start?.({
        lang: activeLocale,
        interimResults: true,
        requiresOnDeviceRecognition: true,
      });
    } catch (err) {
      isListeningRef.current = false;
      setIsListening(false);
      logger.warn('VoiceModal', { action: 'start', error: err?.message });
      setSttError(mapSpeechErrorMessage(err?.code, err?.message, activeLocaleRef.current));
    }
  }, [draftText, language, stopRecognition, sttReady]);

  const handleDownloadSpeechPack = useCallback(async () => {
    if (!missingPackLocale || downloadingPack) return;
    triggerHaptic('selection');
    setDownloadingPack(true);
    const outcome = await triggerOfflineSpeechPackDownload(missingPackLocale);
    setDownloadingPack(false);
    setSttError(outcome.message);
    if (outcome.ok) {
      setMissingPackLocale('');
    }
  }, [downloadingPack, missingPackLocale]);

  const handleInsert = () => {
    const content = speechText.trim();
    if (!content) return;
    stopRecognition();
    triggerHaptic('success');
    onInsertText?.(content);
    setDraftText(null);
    setSttError('');
    onClose?.();
  };

  const handleClose = () => {
    Speech.stop?.().catch?.(() => {});
    stopRecognition();
    setDraftText(null);
    setSttError('');
    setMissingPackLocale('');
    setDownloadingPack(false);
    setIsSpeaking(false);
    onClose?.();
  };

  const statusCopy = isSpeaking
    ? 'Speaking offline via device voice…'
    : isListening
      ? 'Listening offline…'
      : mode === 'stt'
        ? sttReady
          ? 'Tap Start Listening to dictate offline.'
          : 'On-device speech unavailable — use keyboard mic or type below.'
        : 'Ready to read replies aloud offline.';

  return (
    <AppSheet
      testID={testID}
      visible={visible}
      title="Offline Voice"
      subtitle="On this phone · zero audio leaves your device."
      onClose={handleClose}
      footer={
        <View style={styles.footerRow}>
          {mode === 'tts' ? (
            isSpeaking ? (
              <AppButton
                testID={`${testID}-stop-tts`}
                title="Stop Speech"
                variant="danger"
                icon={<Icon icon={Square} size="sm" color={onPrimaryColor} />}
                onPress={handleStopSpeech}
                style={styles.flex}
              />
            ) : (
              <AppButton
                testID={`${testID}-play-tts`}
                title="Speak Aloud"
                variant="primary"
                disabled={!speechText.trim()}
                icon={<Icon icon={Volume2} size="sm" color={onPrimaryColor} />}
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
                    <Icon
                      icon={isListening ? Square : Mic}
                      size="sm"
                      color={isListening ? onPrimaryColor : onSurfaceColor}
                    />
                  ) : (
                    <Icon icon={MicOff} size="sm" color={mutedColor} />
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
            stopRecognition();
            setMode('tts');
          }}
          style={[styles.tabBtn, mode === 'tts' && styles.tabBtnActive]}
        >
          <Icon
            icon={Volume2}
            size="sm"
            color={mode === 'tts' ? theme.colors.primary : mutedColor}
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
          <Icon icon={Mic} size="sm" color={mode === 'stt' ? theme.colors.primary : mutedColor} />
          <Text style={[styles.tabText, mode === 'stt' && styles.tabTextActive]}>Dictate</Text>
        </Pressable>
      </View>

      <View testID={`${testID}-visualizer`} style={styles.visualizerCard}>
        <VoiceWaveform
          active={activePulse}
          reduceMotion={reduceMotion}
          rowStyle={styles.barsRow}
          barStyle={styles.bar}
          softBarStyle={styles.barSoft}
          idleBarStyle={styles.barIdle}
        />
        <Text
          testID={`${testID}-status`}
          style={[styles.statusLabel, activePulse && styles.statusLabelActive]}
        >
          {statusCopy}
        </Text>
      </View>

      {mode === 'stt' && !sttReady ? (
        <View testID={`${testID}-stt-fallback`} style={styles.noticeCard}>
          <Icon icon={WifiOff} size="sm" color={onWarningSoftColor} />
          <Text style={styles.noticeText}>
            On-device speech recognition is not available on this phone. You can still use your
            device keyboard&apos;s offline microphone or type below.
          </Text>
        </View>
      ) : null}

      {mode === 'stt' && sttReady && sttError ? (
        <>
          <View testID={`${testID}-stt-error`} style={styles.noticeCard}>
            <Icon icon={MicOff} size="sm" color={onWarningSoftColor} />
            <Text style={styles.noticeText}>{sttError}</Text>
          </View>
          {missingPackLocale ? (
            <AppButton
              testID={`${testID}-download-pack`}
              title="Download Speech Pack"
              variant="secondary"
              loading={downloadingPack}
              onPress={handleDownloadSpeechPack}
            />
          ) : null}
        </>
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
            ? 'Speak offline or type a message below…'
            : 'Paste or edit text to read aloud offline…'
        }
        placeholderTextColor={mutedColor}
        accessibilityLabel="Voice text input"
        style={styles.input}
      />
    </AppSheet>
  );
}
