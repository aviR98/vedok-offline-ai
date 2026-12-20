// Minimal Jest mocks for native modules absent in Node/jsdom.
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: jest.fn(() => null),
  requireNativeModule: jest.fn(() => ({})),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { apiBaseUrl: 'https://api.vedok.app' } } },
}));

jest.mock('expo-device', () => ({
  totalMemory: 6 * 1024 * 1024 * 1024,
}));

jest.mock('expo-file-system', () => ({
  Paths: {
    document: { uri: 'file:///mock-documents' },
    availableDiskSpace: 10 * 1024 * 1024 * 1024,
  },
  Directory: jest.fn().mockImplementation((uri) => ({
    uri,
    exists: true,
    create: jest.fn(),
    list: jest.fn(() => []),
  })),
  File: jest.fn().mockImplementation((uri) => ({
    uri,
    exists: false,
    size: 0,
    delete: jest.fn(),
    move: jest.fn(),
  })),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///mock-documents/',
  cacheDirectory: 'file:///mock-cache/',
  getFreeDiskStorageAsync: jest.fn(async () => 10 * 1024 * 1024 * 1024),
  createDownloadResumable: jest.fn(),
  writeAsStringAsync: jest.fn(async () => {}),
  readAsStringAsync: jest.fn(async () => ''),
}));

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key);
    }),
    __store: store,
  };
});

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(async (n) => {
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) out[i] = (i * 17 + 42) & 0xff;
    return out;
  }),
}));

jest.mock('react-native-mmkv', () => ({
  createMMKV: jest.fn(() => {
    const map = new Map();
    return {
      getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
      getString: (k) => (map.has(k) ? map.get(k) : undefined),
      set: (k, v) => map.set(k, v),
      remove: (k) => map.delete(k),
      __map: map,
    };
  }),
}));

jest.mock('llama.rn', () => ({
  initLlama: jest.fn(),
}));

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  selectionAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
  getStringAsync: jest.fn(async () => ''),
}));

jest.mock('expo-network', () => ({
  NetworkStateType: {
    NONE: 'NONE',
    UNKNOWN: 'UNKNOWN',
    CELLULAR: 'CELLULAR',
    WIFI: 'WIFI',
    BLUETOOTH: 'BLUETOOTH',
    ETHERNET: 'ETHERNET',
    WIMAX: 'WIMAX',
    VPN: 'VPN',
    OTHER: 'OTHER',
  },
  getNetworkStateAsync: jest.fn(async () => ({
    type: 'WIFI',
    isConnected: true,
    isInternetReachable: true,
  })),
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(async () => {}),
  pause: jest.fn(async () => {}),
  resume: jest.fn(async () => {}),
  isSpeakingAsync: jest.fn(async () => false),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: {
    FINGERPRINT: 1,
    FACIAL_RECOGNITION: 2,
    IRIS: 3,
  },
  SecurityLevel: {
    NONE: 0,
    SECRET: 1,
    BIOMETRIC_WEAK: 2,
    BIOMETRIC_STRONG: 3,
  },
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => [1]),
  getEnrolledLevelAsync: jest.fn(async () => 3),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View, ScrollView, FlatList, Switch, TextInput } = require('react-native');
  const passthrough = ({ children, ...props }) => React.createElement(View, props, children);
  return {
    GestureHandlerRootView: passthrough,
    Swipeable: passthrough,
    DrawerLayout: passthrough,
    State: { UNDETERMINED: 0, FAILED: 1, BEGAN: 2, CANCELLED: 3, ACTIVE: 4, END: 5 },
    Directions: { RIGHT: 1, LEFT: 2, UP: 4, DOWN: 8 },
    ScrollView,
    FlatList,
    Switch,
    TextInput,
    PanGestureHandler: passthrough,
    TapGestureHandler: passthrough,
    LongPressGestureHandler: passthrough,
    FlingGestureHandler: passthrough,
    PinchGestureHandler: passthrough,
    RotationGestureHandler: passthrough,
    NativeViewGestureHandler: passthrough,
    RectButton: passthrough,
    BorderlessButton: passthrough,
    BaseButton: passthrough,
    GestureDetector: passthrough,
    Gesture: {
      Pan: () => {
        const pan = {
          enabled: () => pan,
          activeOffsetY: () => pan,
          failOffsetX: () => pan,
          onBegin: () => pan,
          onStart: () => pan,
          onUpdate: (cb) => {
            pan._onUpdate = cb;
            return pan;
          },
          onEnd: (cb) => {
            pan._onEnd = cb;
            return pan;
          },
          onFinalize: () => pan,
        };
        return pan;
      },
      Tap: () => {
        const tap = {
          enabled: () => tap,
          onEnd: (cb) => {
            tap._onEnd = cb;
            return tap;
          },
        };
        return tap;
      },
    },
    gestureHandlerRootHOC: (Component) => Component,
    enableExperimentalWebImplementation: jest.fn(),
  };
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text, ScrollView, Image } = require('react-native');
  const makeLayoutAnim = () => {
    const anim = {
      duration: () => anim,
      delay: () => anim,
      easing: () => anim,
      springify: () => anim,
      damping: () => anim,
      stiffness: () => anim,
      reduceMotion: () => anim,
    };
    return anim;
  };
  const Animated = {
    View,
    Text,
    ScrollView,
    Image,
    createAnimatedComponent: (Component) => Component,
  };
  return {
    __esModule: true,
    default: Animated,
    Animated,
    createAnimatedComponent: (Component) => Component,
    useSharedValue: (init) => {
      const ref = React.useRef(null);
      if (ref.current === null) {
        const box = {
          value: init,
          get() {
            return box.value;
          },
          set(next) {
            box.value = typeof next === 'function' ? next(box.value) : next;
          },
        };
        ref.current = box;
      }
      return ref.current;
    },
    useAnimatedStyle: (updater) => updater(),
    useDerivedValue: (updater) => ({ value: updater() }),
    useAnimatedReaction: jest.fn(),
    useAnimatedRef: () => ({ current: null }),
    useReducedMotion: () => false,
    withTiming: jest.fn((toValue, _config, cb) => {
      if (typeof cb === 'function') cb(true);
      return toValue;
    }),
    withSpring: jest.fn((toValue, _config, cb) => {
      if (typeof cb === 'function') cb(true);
      return toValue;
    }),
    withSequence: jest.fn((...values) => values[values.length - 1]),
    withDelay: jest.fn((_delay, val) => val),
    withRepeat: jest.fn((val) => val),
    cancelAnimation: jest.fn(),
    runOnJS:
      (fn) =>
      (...args) =>
        fn(...args),
    Easing: {
      bezier: jest.fn(() => jest.fn()),
      linear: jest.fn(),
      ease: jest.fn(),
      inOut: jest.fn((x) => x),
      out: jest.fn((x) => x),
      in: jest.fn((x) => x),
    },
    ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
    Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },
    interpolate: (val, _input, output) => output[0],
    LinearTransition: makeLayoutAnim(),
    FadeIn: makeLayoutAnim(),
    FadeOut: makeLayoutAnim(),
    SlideInDown: makeLayoutAnim(),
    SlideOutDown: makeLayoutAnim(),
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return function MockIcon(props) {
          return React.createElement(View, { accessibilityLabel: String(prop), ...props });
        };
      },
    },
  );
});

jest.mock('expo-image-picker', () => ({
  MediaTypeOptions: { Images: 'Images', All: 'All', Videos: 'Videos' },
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

jest.mock('expo-pdf-text-extract', () => ({
  isAvailable: jest.fn(() => true),
  getPageCount: jest.fn(async () => 0),
  extractText: jest.fn(async () => ''),
  extractTextFromPage: jest.fn(async () => ''),
  isPasswordProtected: jest.fn(async () => false),
  extractTextWithInfo: jest.fn(async () => ({
    text: '',
    pageCount: 0,
    success: true,
    isEncrypted: false,
  })),
}));

jest.mock('expo-ocr-kit', () => ({
  recognizeText: jest.fn(async () => ({ text: '', blocks: [] })),
}));

jest.mock('expo-speech-recognition', () => ({
  useSpeechRecognitionEvent: jest.fn(),
  ExpoSpeechRecognitionModule: {
    supportsOnDeviceRecognition: jest.fn(() => false),
    isRecognitionAvailable: jest.fn(() => false),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
    getSupportedLocales: jest.fn(async () => ({ locales: [], installedLocales: [] })),
    androidTriggerOfflineModelDownload: jest.fn(async () => ({
      status: 'download_scheduled',
      message: 'Offline model download has been scheduled.',
    })),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  },
}));
