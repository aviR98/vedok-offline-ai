export const FONT_SCALE_STANDARD = 1.0;
export const FONT_SCALE_ELDER = 1.35;

const BASE_SIZES = Object.freeze({
  caption: 12,
  label: 13,
  bodySmall: 14,
  body: 16,
  subtitle: 18,
  title: 22,
  headline: 28,
  display: 34,
  mono: 14,
});

const LINE_HEIGHT_RATIO = Object.freeze({
  caption: 1.35,
  label: 1.35,
  bodySmall: 1.4,
  body: 1.45,
  subtitle: 1.35,
  title: 1.25,
  headline: 1.2,
  display: 1.15,
  mono: 1.45,
});

export const FONT_WEIGHTS = Object.freeze({
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
});

export function buildTypography(scale = FONT_SCALE_STANDARD) {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : FONT_SCALE_STANDARD;
  const scaled = (key) => {
    const fontSize = Math.round(BASE_SIZES[key] * safeScale * 10) / 10;
    const lineHeight = Math.round(fontSize * LINE_HEIGHT_RATIO[key]);
    return Object.freeze({ fontSize, lineHeight });
  };

  return Object.freeze({
    scale: safeScale,
    weights: FONT_WEIGHTS,
    caption: Object.freeze({ ...scaled('caption'), fontWeight: FONT_WEIGHTS.regular }),
    label: Object.freeze({ ...scaled('label'), fontWeight: FONT_WEIGHTS.semibold }),
    bodySmall: Object.freeze({ ...scaled('bodySmall'), fontWeight: FONT_WEIGHTS.regular }),
    body: Object.freeze({ ...scaled('body'), fontWeight: FONT_WEIGHTS.regular }),
    bodyMedium: Object.freeze({ ...scaled('body'), fontWeight: FONT_WEIGHTS.medium }),
    subtitle: Object.freeze({ ...scaled('subtitle'), fontWeight: FONT_WEIGHTS.semibold }),
    title: Object.freeze({ ...scaled('title'), fontWeight: FONT_WEIGHTS.bold }),
    headline: Object.freeze({ ...scaled('headline'), fontWeight: FONT_WEIGHTS.bold }),
    display: Object.freeze({ ...scaled('display'), fontWeight: FONT_WEIGHTS.bold }),
    mono: Object.freeze({
      ...scaled('mono'),
      fontWeight: FONT_WEIGHTS.regular,
      fontFamily: 'monospace',
    }),
  });
}

export const STANDARD_TYPOGRAPHY = buildTypography(FONT_SCALE_STANDARD);
export const ELDER_TYPOGRAPHY = buildTypography(FONT_SCALE_ELDER);
