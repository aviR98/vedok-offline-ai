import { buildThemeValue, resolveThemeMode } from '../src/theme/ThemeProvider';
import { PALETTES } from '../src/theme/colors';
import { FONT_SCALE_ELDER, FONT_SCALE_STANDARD } from '../src/theme/typography';
import { getLayoutMetrics, moderateScale, wp, hp } from '../src/theme/metrics';

describe('ThemeProvider helpers', () => {
  it('forces elderHighContrast and 1.35x scale in Elder profile', () => {
    const mode = resolveThemeMode({
      themePreference: 'dark',
      activeProfileId: 'elder',
      systemScheme: 'dark',
    });
    expect(mode).toBe('elderHighContrast');
    const theme = buildThemeValue({
      themeMode: mode,
      activeProfileId: 'elder',
      width: 390,
      height: 844,
      themePreference: 'dark',
      setThemePreference: () => {},
    });
    expect(theme.colors).toBe(PALETTES.elderHighContrast);
    expect(theme.fontScale).toBe(FONT_SCALE_ELDER);
    expect(theme.minTouchTarget).toBe(56);
    expect(theme.typography.body.fontSize).toBeCloseTo(21.6, 1);
  });

  it('uses system scheme and 1.0x scale in Standard profile', () => {
    const mode = resolveThemeMode({
      themePreference: 'system',
      activeProfileId: 'standard',
      systemScheme: 'dark',
    });
    expect(mode).toBe('dark');
    const theme = buildThemeValue({
      themeMode: mode,
      activeProfileId: 'standard',
      width: 390,
      height: 844,
      themePreference: 'system',
      setThemePreference: () => {},
    });
    expect(theme.fontScale).toBe(FONT_SCALE_STANDARD);
    expect(theme.minTouchTarget).toBe(44);
  });

  it('computes responsive metrics and tablet breakpoints', () => {
    expect(wp(50, 400)).toBe(200);
    expect(hp(25, 800)).toBe(200);
    expect(moderateScale(16, 0.5, 390)).toBe(16);
    expect(getLayoutMetrics(390, 844).isTablet).toBe(false);
    expect(getLayoutMetrics(820, 1180).isTablet).toBe(true);
    expect(getLayoutMetrics(1100, 1366).isLargeTablet).toBe(true);
  });
});
