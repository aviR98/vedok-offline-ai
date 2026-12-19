import { getProfile, isValidProfileId, PROFILE_LIST, PROFILES } from '../src/config/profiles';
import { FONT_SCALE_ELDER, FONT_SCALE_STANDARD } from '../src/theme/typography';

describe('profiles', () => {
  it('exposes exactly 3 family profiles', () => {
    expect(PROFILE_LIST.map((p) => p.id)).toEqual(['standard', 'elder', 'kid']);
  });

  it('configures Elder Mode with 1.35x scale, high contrast, and scam checker action', () => {
    expect(PROFILES.elder.fontScale).toBe(FONT_SCALE_ELDER);
    expect(PROFILES.elder.forceHighContrast).toBe(true);
    expect(PROFILES.elder.quickActions.some((a) => a.id === 'scam_check')).toBe(true);
  });

  it('configures Kid Mode with PIN lock and Socratic tutor prompt', () => {
    expect(PROFILES.kid.requiresPinToExit).toBe(true);
    expect(PROFILES.kid.systemPrompt.toLowerCase()).toContain('socratic');
    expect(PROFILES.standard.fontScale).toBe(FONT_SCALE_STANDARD);
  });

  it('falls back safely to standard profile for unknown ids', () => {
    expect(isValidProfileId('kid')).toBe(true);
    expect(isValidProfileId('unknown')).toBe(false);
    expect(getProfile('unknown').id).toBe('standard');
  });
});
