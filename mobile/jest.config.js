// Use RN fetch polyfill in Jest where ExpoFetchModule.NativeResponse is absent.
process.env.EXPO_PUBLIC_USE_RN_FETCH = '1';

module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testMatch: ['**/__tests__/**/*.test.js'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|expo-.*|@expo(nent)?/.*|@expo/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|@noble/.*|canonicalize|@shopify/flash-list|llama\\.rn|react-native-mmkv|react-native-marked|marked|github-slugger|@jsamr/.*|react-native-reanimated-table|svg-parser)/)',
  ],
};
