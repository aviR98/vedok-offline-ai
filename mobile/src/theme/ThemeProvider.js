import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import { isLoaded, loadAsync } from 'expo-font';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { PALETTES } from './colors';
import { getLayoutMetrics } from './metrics';
import { buildMotion } from './motion';
import {
  buildTypography,
  FONT_ASSETS,
  FONT_FAMILIES,
  FONT_SCALE_ELDER,
  FONT_SCALE_STANDARD,
} from './typography';

export const MIN_FONT_SCALE = 0.9;
export const MAX_FONT_SCALE = 1.6;

const ThemeContext = createContext(null);

function areBundledFontsLoaded() {
  try {
    return Object.keys(FONT_ASSETS).every((family) => isLoaded(family));
  } catch {
    return false;
  }
}

export function clampFontScale(scale) {
  if (scale === null || scale === undefined || scale === '') return null;
  const num = Number(scale);
  if (!Number.isFinite(num)) return null;
  return Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, Math.round(num * 100) / 100));
}

export function resolveThemeMode({
  themePreference,
  activeProfileId,
  systemScheme,
  highContrastEnabled = false,
}) {
  if (activeProfileId === 'elder' || highContrastEnabled) {
    return 'elderHighContrast';
  }
  if (
    themePreference === 'light' ||
    themePreference === 'dark' ||
    themePreference === 'elderHighContrast'
  ) {
    return themePreference;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function buildThemeValue({
  themeMode,
  activeProfileId,
  width,
  height,
  setThemePreference,
  themePreference,
  fontScaleOverride = null,
  setFontScaleOverride = () => {},
  highContrastEnabled = false,
  setHighContrastEnabled = () => {},
  reduceMotion = false,
  fontsLoaded = true,
  fontError = null,
}) {
  const colors = PALETTES[themeMode] || PALETTES.light;
  const isElder = activeProfileId === 'elder' || themeMode === 'elderHighContrast';
  const clampedOverride = clampFontScale(fontScaleOverride);
  const fontScale =
    clampedOverride !== null ? clampedOverride : isElder ? FONT_SCALE_ELDER : FONT_SCALE_STANDARD;
  const typography = buildTypography(fontScale);
  const metrics = getLayoutMetrics(width, height);
  const motion = buildMotion({ isElder, reduceMotion });

  return {
    mode: themeMode,
    isDark: themeMode === 'dark',
    isHighContrast: themeMode === 'elderHighContrast',
    isElder,
    reduceMotion: Boolean(reduceMotion),
    fontsLoaded: Boolean(fontsLoaded),
    fontError: fontError ?? null,
    fontMap: FONT_ASSETS,
    fontFamilies: FONT_FAMILIES,
    fontScale,
    fontScaleOverride: clampedOverride,
    setFontScaleOverride,
    highContrastEnabled: Boolean(highContrastEnabled),
    setHighContrastEnabled,
    minTouchTarget: isElder ? metrics.touchTargets.elder : metrics.touchTargets.standard,
    colors,
    typography,
    metrics,
    motion,
    icon: metrics.icon,
    spacing: metrics.spacing,
    radii: metrics.radii,
    themePreference,
    setThemePreference,
  };
}

export function ThemeProvider({
  children,
  initialPreference = 'system',
  initialFontScaleOverride = null,
  initialHighContrast = false,
  activeProfileId = 'standard',
}) {
  const systemScheme = useColorScheme();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const [fontsLoaded, setFontsLoaded] = useState(() => areBundledFontsLoaded());
  const [fontError, setFontError] = useState(null);

  useEffect(() => {
    if (areBundledFontsLoaded()) {
      return undefined;
    }
    let active = true;
    try {
      Promise.resolve(loadAsync(FONT_ASSETS))
        .then(() => {
          if (active) setFontsLoaded(true);
        })
        .catch((err) => {
          if (active) setFontError(err);
        });
    } catch {
      // expo-font relies on expo-modules-core Platform.OS which is absent in Jest's minimal mock.
    }
    return () => {
      active = false;
    };
  }, []);

  const [themePreference, setThemePreferenceState] = useState(initialPreference);
  const [prevInitialPref, setPrevInitialPref] = useState(initialPreference);
  if (prevInitialPref !== initialPreference) {
    setPrevInitialPref(initialPreference);
    setThemePreferenceState(initialPreference);
  }

  const [fontScaleOverride, setFontScaleOverrideState] = useState(() =>
    clampFontScale(initialFontScaleOverride),
  );
  const [prevInitialScale, setPrevInitialScale] = useState(initialFontScaleOverride);
  if (prevInitialScale !== initialFontScaleOverride) {
    setPrevInitialScale(initialFontScaleOverride);
    setFontScaleOverrideState(clampFontScale(initialFontScaleOverride));
  }

  const [highContrastEnabled, setHighContrastEnabledState] = useState(Boolean(initialHighContrast));
  const [prevInitialContrast, setPrevInitialContrast] = useState(initialHighContrast);
  if (prevInitialContrast !== initialHighContrast) {
    setPrevInitialContrast(initialHighContrast);
    setHighContrastEnabledState(Boolean(initialHighContrast));
  }

  const setThemePreference = useCallback((nextPref) => {
    setThemePreferenceState(nextPref);
  }, []);

  const setFontScaleOverride = useCallback((nextScale) => {
    setFontScaleOverrideState(clampFontScale(nextScale));
  }, []);

  const setHighContrastEnabled = useCallback((enabled) => {
    setHighContrastEnabledState(Boolean(enabled));
  }, []);

  const themeMode = useMemo(
    () =>
      resolveThemeMode({
        themePreference,
        activeProfileId,
        systemScheme,
        highContrastEnabled,
      }),
    [themePreference, activeProfileId, systemScheme, highContrastEnabled],
  );

  const value = useMemo(
    () =>
      buildThemeValue({
        themeMode,
        activeProfileId,
        width,
        height,
        setThemePreference,
        themePreference,
        fontScaleOverride,
        setFontScaleOverride,
        highContrastEnabled,
        setHighContrastEnabled,
        reduceMotion,
        fontsLoaded,
        fontError,
      }),
    [
      themeMode,
      activeProfileId,
      width,
      height,
      setThemePreference,
      themePreference,
      fontScaleOverride,
      setFontScaleOverride,
      highContrastEnabled,
      setHighContrastEnabled,
      reduceMotion,
      fontsLoaded,
      fontError,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider.');
  }
  return ctx;
}
