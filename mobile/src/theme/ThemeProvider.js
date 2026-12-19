import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';

import { PALETTES } from './colors';
import { buildTypography, FONT_SCALE_ELDER, FONT_SCALE_STANDARD } from './typography';
import { getLayoutMetrics } from './metrics';

export const MIN_FONT_SCALE = 0.9;
export const MAX_FONT_SCALE = 1.6;

const ThemeContext = createContext(null);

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
}) {
  const colors = PALETTES[themeMode] || PALETTES.light;
  const isElder = activeProfileId === 'elder' || themeMode === 'elderHighContrast';
  const clampedOverride = clampFontScale(fontScaleOverride);
  const fontScale =
    clampedOverride !== null ? clampedOverride : isElder ? FONT_SCALE_ELDER : FONT_SCALE_STANDARD;
  const typography = buildTypography(fontScale);
  const metrics = getLayoutMetrics(width, height);

  return {
    mode: themeMode,
    isDark: themeMode === 'dark',
    isHighContrast: themeMode === 'elderHighContrast',
    isElder,
    fontScale,
    fontScaleOverride: clampedOverride,
    setFontScaleOverride,
    highContrastEnabled: Boolean(highContrastEnabled),
    setHighContrastEnabled,
    minTouchTarget: isElder ? metrics.touchTargets.elder : metrics.touchTargets.standard,
    colors,
    typography,
    metrics,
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
