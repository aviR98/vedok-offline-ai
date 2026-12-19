import React, { createContext, useContext, useMemo, useState, useCallback } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';

import { PALETTES } from './colors';
import { buildTypography, FONT_SCALE_STANDARD, FONT_SCALE_ELDER } from './typography';
import { getLayoutMetrics } from './metrics';

const ThemeContext = createContext(null);

export function resolveThemeMode({ themePreference, activeProfileId, systemScheme }) {
  if (activeProfileId === 'elder') {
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
}) {
  const colors = PALETTES[themeMode] || PALETTES.light;
  const isElder = activeProfileId === 'elder' || themeMode === 'elderHighContrast';
  const fontScale = isElder ? FONT_SCALE_ELDER : FONT_SCALE_STANDARD;
  const typography = buildTypography(fontScale);
  const metrics = getLayoutMetrics(width, height);

  return {
    mode: themeMode,
    isDark: themeMode === 'dark',
    isHighContrast: themeMode === 'elderHighContrast',
    isElder,
    fontScale,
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
  activeProfileId = 'standard',
}) {
  const systemScheme = useColorScheme();
  const { width, height } = useWindowDimensions();
  const [themePreference, setThemePreferenceState] = useState(initialPreference);

  const setThemePreference = useCallback((nextPref) => {
    setThemePreferenceState(nextPref);
  }, []);

  const themeMode = useMemo(
    () => resolveThemeMode({ themePreference, activeProfileId, systemScheme }),
    [themePreference, activeProfileId, systemScheme],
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
      }),
    [themeMode, activeProfileId, width, height, setThemePreference, themePreference],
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
