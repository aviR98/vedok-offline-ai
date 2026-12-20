import React from 'react';
import { Platform, AccessibilityInfo } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';

import {
  VoiceModal,
  isOfflineSttAvailable,
  mapSpeechErrorMessage,
  pickInstalledSpeechLocale,
  resolveSpeechLocale,
} from '../src/components/VoiceModal';
import { VoiceInputScreen, formatElapsedTime } from '../src/screens/VoiceInputScreen';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    back: mockBack,
    canGoBack: mockCanGoBack,
  }),
  Stack: {
    Screen: () => null,
  },
}));

async function renderWrapped(element) {
  let tree;
  await act(async () => {
    tree = renderer.create(
      React.createElement(ThemeProvider, { initialPreference: 'light' }, element),
    );
  });
  return tree;
}

function findOptionalByTestId(tree, testID) {
  try {
    return tree.root.findByProps({ testID });
  } catch {
    return null;
  }
}

function getRegisteredSpeechListeners() {
  const listeners = {};
  for (const [eventName, fn] of useSpeechRecognitionEvent.mock.calls) {
    listeners[eventName] = fn;
  }
  return listeners;
}

describe('M2 Offline Voice Input (VoiceModal & VoiceInputScreen)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(true);
    ExpoSpeechRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(false);
    ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(false);
    ExpoSpeechRecognitionModule.requestPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
    });
    ExpoSpeechRecognitionModule.getSupportedLocales.mockResolvedValue({
      locales: [],
      installedLocales: [],
    });
    ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload.mockResolvedValue({
      status: 'download_scheduled',
      message: 'Offline model download has been scheduled.',
    });
  });

  it('checks both supportsOnDeviceRecognition and isRecognitionAvailable', () => {
    expect(isOfflineSttAvailable()).toBe(false);

    ExpoSpeechRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(true);
    ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(false);
    expect(isOfflineSttAvailable()).toBe(false);

    ExpoSpeechRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(true);
    ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(true);
    expect(isOfflineSttAvailable()).toBe(true);

    expect(resolveSpeechLocale('en')).toBe('en-US');
    expect(resolveSpeechLocale('hi')).toBe('hi-IN');
    expect(resolveSpeechLocale('fr-CA')).toBe('fr-CA');
    expect(formatElapsedTime(8)).toBe('0:08');
    expect(formatElapsedTime(65)).toBe('1:05');
  });

  it('VoiceModal handles on-device STT start, interim/final results, stop, and insert', async () => {
    ExpoSpeechRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(true);
    ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(true);

    const onInsertText = jest.fn();
    const onClose = jest.fn();
    const tree = await renderWrapped(
      React.createElement(VoiceModal, {
        visible: true,
        initialText: 'Previous assistant reply',
        onInsertText,
        onClose,
      }),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-modal-tab-stt' }).props.onPress();
    });

    expect(findOptionalByTestId(tree, 'voice-modal-stt-fallback')).toBeNull();
    expect(tree.root.findByProps({ testID: 'voice-modal-stt-toggle' }).props.disabled).toBe(false);

    await act(async () => {
      await tree.root.findByProps({ testID: 'voice-modal-stt-toggle' }).props.onPress();
    });

    expect(ExpoSpeechRecognitionModule.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith({
      lang: 'en-US',
      interimResults: true,
      requiresOnDeviceRecognition: true,
    });
    expect(tree.root.findByProps({ testID: 'voice-modal-status' }).props.children).toBe(
      'Listening offline…',
    );

    const listeners = getRegisteredSpeechListeners();
    await act(async () => {
      listeners.result({
        isFinal: false,
        results: [{ transcript: 'Quiz me on', confidence: 0.7, segments: [] }],
      });
    });
    expect(tree.root.findByProps({ testID: 'voice-modal-text-input' }).props.value).toBe(
      'Quiz me on',
    );

    await act(async () => {
      listeners.result({
        isFinal: true,
        results: [{ transcript: 'Quiz me on SN1 reactions.', confidence: 0.95, segments: [] }],
      });
    });
    expect(tree.root.findByProps({ testID: 'voice-modal-text-input' }).props.value).toBe(
      'Quiz me on SN1 reactions.',
    );

    await act(async () => {
      await tree.root.findByProps({ testID: 'voice-modal-stt-toggle' }).props.onPress();
    });
    expect(ExpoSpeechRecognitionModule.stop).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-modal-insert' }).props.onPress();
    });
    expect(onInsertText).toHaveBeenCalledWith('Quiz me on SN1 reactions.');
    expect(onClose).toHaveBeenCalled();
  });

  it('VoiceModal shows calm fallback when STT unavailable or permission denied and runs TTS controls', async () => {
    const tree = await renderWrapped(
      React.createElement(VoiceModal, {
        visible: true,
        initialText: 'Offline pocket guide ready.',
        sttAvailable: false,
        onInsertText: jest.fn(),
        onClose: jest.fn(),
      }),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-modal-rate-slow' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ testID: 'voice-modal-play-tts' }).props.onPress();
    });
    expect(Speech.speak).toHaveBeenCalledWith(
      'Offline pocket guide ready.',
      expect.objectContaining({ rate: 0.85 }),
    );
    expect(tree.root.findByProps({ testID: 'voice-modal-stop-tts' })).toBeTruthy();

    await act(async () => {
      await tree.root.findByProps({ testID: 'voice-modal-stop-tts' }).props.onPress();
    });
    expect(Speech.stop).toHaveBeenCalled();

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-modal-tab-stt' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'voice-modal-stt-fallback' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'voice-modal-stt-toggle' }).props.disabled).toBe(true);

    // Permission denied handling when STT hardware is available
    ExpoSpeechRecognitionModule.requestPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      status: 'denied',
    });
    const permTree = await renderWrapped(
      React.createElement(VoiceModal, {
        visible: true,
        sttAvailable: true,
        onInsertText: jest.fn(),
        onClose: jest.fn(),
      }),
    );
    await act(async () => {
      permTree.root.findByProps({ testID: 'voice-modal-tab-stt' }).props.onPress();
    });
    await act(async () => {
      await permTree.root.findByProps({ testID: 'voice-modal-stt-toggle' }).props.onPress();
    });
    expect(ExpoSpeechRecognitionModule.start).not.toHaveBeenCalled();
    expect(permTree.root.findByProps({ testID: 'voice-modal-stt-error' })).toBeTruthy();
  });

  it('VoiceInputScreen renders Field-Guide layout, records timer, handles STT, and sends prefill to Chat', async () => {
    jest.useFakeTimers();
    ExpoSpeechRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(true);
    ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(true);

    const tree = await renderWrapped(React.createElement(VoiceInputScreen));

    expect(tree.root.findByProps({ testID: 'voice-input-title' }).props.children).toBe(
      'Voice Input',
    );
    expect(tree.root.findByProps({ testID: 'voice-input-offline-label' }).props.children).toBe(
      'On this phone',
    );
    expect(tree.root.findByProps({ testID: 'voice-input-timer' }).props.children).toBe('0:00');
    expect(tree.root.findByProps({ testID: 'voice-input-waveform' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'voice-input-send-btn' }).props.disabled).toBe(true);

    await act(async () => {
      await tree.root.findByProps({ testID: 'voice-input-mic-btn' }).props.onPress();
    });
    expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith({
      lang: 'en-US',
      interimResults: true,
      requiresOnDeviceRecognition: true,
    });

    await act(async () => {
      jest.advanceTimersByTime(8000);
    });
    expect(tree.root.findByProps({ testID: 'voice-input-timer' }).props.children).toBe('0:08');

    const listeners = getRegisteredSpeechListeners();
    await act(async () => {
      listeners.result({
        isFinal: true,
        results: [
          {
            transcript: 'Quiz me on SN1 and SN2 reaction mechanisms.',
            confidence: 0.94,
            segments: [],
          },
        ],
      });
    });

    expect(tree.root.findByProps({ testID: 'voice-input-send-btn' }).props.disabled).toBe(false);

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-input-send-btn' }).props.onPress();
    });

    expect(ExpoSpeechRecognitionModule.stop).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(tabs)/chat',
      params: { prefill: 'Quiz me on SN1 and SN2 reaction mechanisms.' },
    });

    jest.useRealTimers();
  });

  it('VoiceInputScreen shows calm offline fallback when STT unavailable, supports manual entry, and cancels cleanly', async () => {
    const reduceSpy = jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValueOnce(true);

    const tree = await renderWrapped(
      React.createElement(VoiceInputScreen, { sttAvailable: false }),
    );

    expect(tree.root.findByProps({ testID: 'voice-input-fallback-notice' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'voice-input-mic-btn' }).props.disabled).toBe(true);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'voice-input-transcript-input' })
        .props.onChangeText('Manual offline question');
    });
    expect(tree.root.findByProps({ testID: 'voice-input-send-btn' }).props.disabled).toBe(false);

    await act(async () => {
      tree.root.findByProps({ testID: 'voice-input-cancel-btn' }).props.onPress();
    });
    expect(mockBack).toHaveBeenCalledTimes(1);

    mockCanGoBack.mockReturnValue(false);
    await act(async () => {
      tree.root.findByProps({ testID: 'voice-input-close-btn' }).props.onPress();
    });
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)/chat');

    reduceSpy.mockRestore();
  });

  it('prefers installed regional speech locale and offers Android offline pack download', async () => {
    expect(pickInstalledSpeechLocale('en-US', ['hi-IN', 'en-IN'])).toBe('en-IN');
    expect(pickInstalledSpeechLocale('en-US', ['en-IN', 'en-US'])).toBe('en-US');
    expect(pickInstalledSpeechLocale('hi-IN', ['en-IN'])).toBe('hi-IN');

    expect(mapSpeechErrorMessage('service-not-allowed', '')).toMatch(/permission or service/i);
    expect(
      mapSpeechErrorMessage(
        'language-not-supported',
        'Requested language is supported, but not yet downloaded.',
        'en-US',
      ),
    ).toMatch(/not downloaded yet/i);
    expect(
      mapSpeechErrorMessage(
        'language-not-supported',
        'Requested language is not available to be used with the current recognizer.',
        'en-US',
      ),
    ).toMatch(/unavailable on this phone/i);

    const originalOS = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    try {
      ExpoSpeechRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(true);
      ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(true);
      ExpoSpeechRecognitionModule.getSupportedLocales.mockResolvedValueOnce({
        locales: ['en-US', 'en-IN'],
        installedLocales: ['en-IN'],
      });

      const tree = await renderWrapped(
        React.createElement(VoiceModal, {
          visible: true,
          onInsertText: jest.fn(),
          onClose: jest.fn(),
        }),
      );
      await act(async () => {
        tree.root.findByProps({ testID: 'voice-modal-tab-stt' }).props.onPress();
      });
      await act(async () => {
        await tree.root.findByProps({ testID: 'voice-modal-stt-toggle' }).props.onPress();
      });
      expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith({
        lang: 'en-IN',
        interimResults: true,
        requiresOnDeviceRecognition: true,
      });

      const listeners = getRegisteredSpeechListeners();
      await act(async () => {
        listeners.error({
          error: 'language-not-supported',
          message: 'Requested language is supported, but not yet downloaded.',
        });
      });
      const downloadBtn = tree.root.findByProps({ testID: 'voice-modal-download-pack' });
      expect(downloadBtn).toBeTruthy();

      await act(async () => {
        await downloadBtn.props.onPress();
      });
      expect(ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload).toHaveBeenCalledWith({
        locale: 'en-IN',
      });
    } finally {
      Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    }
  });
});
