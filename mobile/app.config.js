const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'https://api.vedok.app';

module.exports = {
  expo: {
    name: 'Vedok Offline AI',
    slug: 'vedok-offline-ai',
    version: '1.0.0',
    scheme: 'vedok',
    orientation: 'default',
    userInterfaceStyle: 'automatic',
    icon: './assets/icon.png',
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#0F6A4F',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'app.vedok.offlineai',
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: 'app.vedok.offlineai',
      allowBackup: false,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#0F6A4F',
      },
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 160,
          resizeMode: 'contain',
          backgroundColor: '#0F6A4F',
          dark: {
            image: './assets/splash-icon.png',
            backgroundColor: '#0E1311',
          },
        },
      ],
      [
        'expo-build-properties',
        {
          android: {
            minSdkVersion: 26,
          },
          ios: {
            deploymentTarget: '16.4',
          },
        },
      ],
      'llama.rn',
      'expo-secure-store',
      'expo-sqlite',
      './plugins/withNoBackup',
    ],
    experiments: {
      typedRoutes: false,
    },
    extra: {
      apiBaseUrl: API_BASE_URL,
    },
  },
};
