import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { ArrowUp, Mic, MicOff, Square, WifiOff, X } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  canTriggerOfflineSpeechPackDownload,
  isOfflineSttAvailable,
  mapSpeechErrorMessage,
  resolveInstalledSpeechLocale,
  resolveSpeechLocale,
  triggerOfflineSpeechPackDownload,
  VoiceWaveform,
} from '../components/VoiceModal';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTranslation } from '../i18n';
import { setPendingToolInput } from '../services/ToolInputBridge';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { logger } from '../utils/logger';
import { createVoiceInputStyles } from './VoiceInputScreen.styles';

const SCREEN_BARS = Object.freeze([
  { id: 'v0', peak: 0.4, duration: 300, soft: true },
  { id: 'v1', peak: 0.7, duration: 360, soft: false },
  { id: 'v2', peak: 1.0, duration: 420, soft: false },
  { id: 'v3', peak: 0.6, duration: 340, soft: false },
  { id: 'v4', peak: 0.9, duration: 390, soft: false },
  { id: 'v5', peak: 0.5, duration: 320, soft: true },
]);

export function formatElapsedTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function VoiceInputScreen({
  sttAvailable: sttAvailableOverride = null,
  initialTranscript = '',
}) {
  const router = useRouter();
  const params = useLocalSearchParams?.() || {};
  const returnTo = Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo;
  const returnTarget = Array.isArray(params.returnTarget)
    ? params.returnTarget[0]
    : params.returnTarget;
  const returnLabel = Array.isArray(params.returnLabel)
    ? params.returnLabel[0]
    : params.returnLabel;
  const hasToolReturn = Boolean(returnTo && returnTarget);
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const { language, currentLanguageMeta } = useTranslation();
  const styles = useMemo(() => createVoiceInputStyles(theme), [theme]);

  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onBackgroundColor = theme.colors.onBackground || theme.colors.text;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const onWarningSoftColor = theme.colors.onWarningSoft || theme.colors.warning;

  const sttReady =
    typeof sttAvailableOverride === 'boolean' ? sttAvailableOverride : isOfflineSttAvailable();

  const [transcript, setTranscript] = useState(initialTranscript);
  const [isListening, setIsListening] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [sttError, setSttError] = useState('');
  const [missingPackLocale, setMissingPackLocale] = useState('');
  const [downloadingPack, setDownloadingPack] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const isListeningRef = useRef(false);
  const sessionBaseTextRef = useRef('');
  const activeLocaleRef = useRef(resolveSpeechLocale(language));
  const keyboardWrapRef = useRef(null);

  const handleKeyboardWrapLayout = useCallback(() => {
    if (Platform.OS !== 'android') return;
    keyboardWrapRef.current?.measureInWindow?.((_x, y) => {
      if (Number.isFinite(y) && y >= 0) {
        setKeyboardOffset((prev) => (prev === y ? prev : y));
      }
    });
  }, []);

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
      logger.warn('VoiceInputScreen', { action: 'stop', error: err?.message });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (isListeningRef.current) {
        isListeningRef.current = false;
        try {
          ExpoSpeechRecognitionModule?.stop?.();
        } catch {
          // Ignore cleanup errors on unmount.
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!isListening) return undefined;
    const timerId = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timerId);
  }, [isListening]);

  useSpeechRecognitionEvent('result', (event) => {
    if (!isListeningRef.current) return;
    const nextChunk = event?.results?.[0]?.transcript;
    if (typeof nextChunk !== 'string') return;
    const trimmed = nextChunk.trim();
    if (!trimmed) return;
    const base = sessionBaseTextRef.current;
    const combined = base ? `${base} ${trimmed}` : trimmed;
    setTranscript(combined);
    if (event?.isFinal) {
      sessionBaseTextRef.current = combined;
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!isListeningRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
    const activeLocale = activeLocaleRef.current || resolveSpeechLocale(language);
    const notice = mapSpeechErrorMessage(event?.error, event?.message, activeLocale);
    if (notice) {
      logger.warn('VoiceInputScreen', { action: 'event_error', error: event?.error });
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

  const handleToggleMic = useCallback(async () => {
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
      sessionBaseTextRef.current = transcript.trim();
      setElapsedSeconds(0);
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
      logger.warn('VoiceInputScreen', { action: 'start', error: err?.message });
      setSttError(mapSpeechErrorMessage(err?.code, err?.message, activeLocaleRef.current));
    }
  }, [language, stopRecognition, sttReady, transcript]);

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

  const handleCancel = useCallback(() => {
    stopRecognition();
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [router, stopRecognition]);

  const handleSendToChat = useCallback(() => {
    const trimmed = transcript.trim();
    if (!trimmed) return;
    stopRecognition();
    triggerHaptic('success');
    if (hasToolReturn) {
      setPendingToolInput({ target: returnTarget, kind: 'voice', text: trimmed });
      if (router.canGoBack?.()) {
        router.back();
      } else {
        router.replace(returnTo);
      }
      return;
    }
    router.replace({
      pathname: '/(tabs)/chat',
      params: { prefill: trimmed },
    });
  }, [hasToolReturn, returnTarget, returnTo, router, stopRecognition, transcript]);

  const statusText = isListening
    ? 'Listening offline…'
    : !sttReady
      ? 'On-device voice unavailable'
      : transcript.trim()
        ? 'Ready to send'
        : 'Tap microphone to listen offline';

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="voice-input-close-btn"
          accessibilityRole="button"
          accessibilityLabel="Cancel voice input"
          onPress={handleCancel}
          style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
        >
          <Icon icon={X} size="lg" color={onBackgroundColor} />
        </Pressable>

        <View style={styles.topCenter}>
          <Text testID="voice-input-title" style={styles.topTitle}>
            Voice Input
          </Text>
          <View style={styles.offlineRow}>
            <Icon icon={WifiOff} size="sm" color={mutedColor} />
            <Text testID="voice-input-offline-label" style={styles.offlineText}>
              On this phone
            </Text>
          </View>
        </View>

        <Text testID="voice-input-timer" style={styles.timerText}>
          {formatElapsedTime(elapsedSeconds)}
        </Text>
      </View>

      <View ref={keyboardWrapRef} style={styles.main} onLayout={handleKeyboardWrapLayout}>
        <KeyboardAvoidingView
          testID="voice-input-keyboard-avoiding-view"
          style={styles.main}
          behavior="padding"
          keyboardVerticalOffset={keyboardOffset}
        >
          <View style={styles.transcriptSection}>
            <Text
              testID="voice-input-status"
              style={[styles.statusText, isListening && styles.statusTextActive]}
            >
              {statusText}
            </Text>

            <View style={styles.transcriptCard}>
              <TextInput
                testID="voice-input-transcript-input"
                value={transcript}
                onChangeText={setTranscript}
                multiline
                placeholder="Speak offline or type your prompt here…"
                placeholderTextColor={mutedColor}
                accessibilityLabel="Voice transcript"
                style={styles.transcriptInput}
              />
              <Text testID="voice-input-meta" style={styles.metaText}>
                {currentLanguageMeta.name} · 0 audio uploaded
              </Text>
            </View>

            {!sttReady ? (
              <View testID="voice-input-fallback-notice" style={styles.noticeCard}>
                <Icon icon={WifiOff} size="sm" color={onWarningSoftColor} />
                <Text style={styles.noticeText}>
                  On-device speech recognition is unavailable on this device. You can type or use
                  your keyboard&apos;s offline microphone above.
                </Text>
              </View>
            ) : null}

            {sttReady && sttError ? (
              <>
                <View testID="voice-input-error-notice" style={styles.noticeCard}>
                  <Icon icon={MicOff} size="sm" color={onWarningSoftColor} />
                  <Text style={styles.noticeText}>{sttError}</Text>
                </View>
                {missingPackLocale ? (
                  <AppButton
                    testID="voice-input-download-pack"
                    title="Download Speech Pack"
                    variant="secondary"
                    loading={downloadingPack}
                    onPress={handleDownloadSpeechPack}
                  />
                ) : null}
              </>
            ) : null}
          </View>

          <View style={styles.controlsSection}>
            <VoiceWaveform
              testID="voice-input-waveform"
              bars={SCREEN_BARS}
              active={isListening}
              reduceMotion={reduceMotion}
              rowStyle={styles.barsRow}
              barStyle={styles.bar}
              softBarStyle={styles.barSoft}
              idleBarStyle={styles.barIdle}
            />

            <Pressable
              testID="voice-input-mic-btn"
              accessibilityRole="button"
              accessibilityLabel={isListening ? 'Pause listening' : 'Start listening'}
              accessibilityState={{ disabled: !sttReady, busy: isListening }}
              disabled={!sttReady}
              onPress={handleToggleMic}
              style={({ pressed }) => [
                styles.micBtn,
                !sttReady && styles.micBtnDisabled,
                sttReady && pressed && styles.micBtnPressed,
              ]}
            >
              {!sttReady ? (
                <Icon icon={MicOff} size={28} color={mutedColor} />
              ) : isListening ? (
                <Icon icon={Square} size="lg" color={onPrimaryColor} />
              ) : (
                <Icon icon={Mic} size={28} color={onPrimaryColor} />
              )}
            </Pressable>

            <View style={styles.actionsRow}>
              <AppButton
                testID="voice-input-cancel-btn"
                title="Cancel"
                variant="secondary"
                onPress={handleCancel}
                style={styles.actionBtn}
              />
              <AppButton
                testID="voice-input-send-btn"
                title={
                  hasToolReturn
                    ? returnLabel
                      ? `Use in ${returnLabel}`
                      : 'Use in Tool'
                    : 'Send to Chat'
                }
                variant="primary"
                disabled={!transcript.trim()}
                icon={<Icon icon={ArrowUp} size="sm" color={onPrimaryColor} />}
                onPress={handleSendToChat}
                style={styles.actionBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </ScreenContainer>
  );
}
