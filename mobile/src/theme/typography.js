import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';

export const FONT_SCALE_STANDARD = 1.0;
export const FONT_SCALE_ELDER = 1.35;

export const FONT_FAMILIES = Object.freeze({
  sansRegular: 'IBMPlexSans_400Regular',
  sansMedium: 'IBMPlexSans_500Medium',
  sansSemiBold: 'IBMPlexSans_600SemiBold',
  monoRegular: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
  monoSemiBold: 'IBMPlexMono_600SemiBold',
});

/** Bundled offline font asset map for expo-font `useFonts` / `loadAsync`. */
export const FONT_ASSETS = Object.freeze({
  [FONT_FAMILIES.sansRegular]: IBMPlexSans_400Regular,
  [FONT_FAMILIES.sansMedium]: IBMPlexSans_500Medium,
  [FONT_FAMILIES.sansSemiBold]: IBMPlexSans_600SemiBold,
  [FONT_FAMILIES.monoRegular]: IBMPlexMono_400Regular,
  [FONT_FAMILIES.monoMedium]: IBMPlexMono_500Medium,
  [FONT_FAMILIES.monoSemiBold]: IBMPlexMono_600SemiBold,
});

const BASE_SIZES = Object.freeze({
  largeTitle: 30,
  title: 22,
  headline: 17,
  body: 16,
  callout: 15,
  footnote: 13,
  sectionLabel: 13,
  tabLabel: 12,
  mono: 13,
  monoLg: 30,
});

const BASE_LINE_HEIGHTS = Object.freeze({
  largeTitle: 36,
  title: 28,
  headline: 24,
  body: 24,
  callout: 22,
  footnote: 18,
  sectionLabel: 18,
  tabLabel: 13,
  mono: 18,
  monoLg: 36,
});

export const FONT_WEIGHTS = Object.freeze({
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '600',
});

export function buildTypography(scale = FONT_SCALE_STANDARD) {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : FONT_SCALE_STANDARD;
  const scaled = (key) => {
    const fontSize = Math.round(BASE_SIZES[key] * safeScale * 10) / 10;
    const lineHeight = Math.round(BASE_LINE_HEIGHTS[key] * safeScale);
    return Object.freeze({ fontSize, lineHeight });
  };

  const largeTitle = Object.freeze({
    ...scaled('largeTitle'),
    fontFamily: FONT_FAMILIES.sansSemiBold,
    letterSpacing: -0.3,
  });
  const title = Object.freeze({
    ...scaled('title'),
    fontFamily: FONT_FAMILIES.sansSemiBold,
    letterSpacing: -0.2,
  });
  const headline = Object.freeze({
    ...scaled('headline'),
    fontFamily: FONT_FAMILIES.sansSemiBold,
  });
  const body = Object.freeze({
    ...scaled('body'),
    fontFamily: FONT_FAMILIES.sansRegular,
  });
  const bodyMedium = Object.freeze({
    ...scaled('body'),
    fontFamily: FONT_FAMILIES.sansMedium,
  });
  const callout = Object.freeze({
    ...scaled('callout'),
    fontFamily: FONT_FAMILIES.sansRegular,
  });
  const footnote = Object.freeze({
    ...scaled('footnote'),
    fontFamily: FONT_FAMILIES.sansRegular,
  });
  const sectionLabel = Object.freeze({
    ...scaled('sectionLabel'),
    fontFamily: FONT_FAMILIES.sansSemiBold,
  });
  const tabLabel = Object.freeze({
    ...scaled('tabLabel'),
    fontFamily: FONT_FAMILIES.sansMedium,
  });
  const mono = Object.freeze({
    ...scaled('mono'),
    fontFamily: FONT_FAMILIES.monoRegular,
    fontVariant: ['tabular-nums'],
  });
  const monoMedium = Object.freeze({
    ...scaled('mono'),
    fontFamily: FONT_FAMILIES.monoMedium,
    fontVariant: ['tabular-nums'],
  });
  const monoSemibold = Object.freeze({
    ...scaled('mono'),
    fontFamily: FONT_FAMILIES.monoSemiBold,
    fontVariant: ['tabular-nums'],
  });
  const monoLg = Object.freeze({
    ...scaled('monoLg'),
    fontFamily: FONT_FAMILIES.monoSemiBold,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  });

  return Object.freeze({
    scale: safeScale,
    weights: FONT_WEIGHTS,
    families: FONT_FAMILIES,
    // Field-Guide Utility tokens (DESIGN.md)
    largeTitle,
    title,
    headline,
    body,
    bodyMedium,
    callout,
    footnote,
    sectionLabel,
    tabLabel,
    mono,
    monoMedium,
    monoSemibold,
    monoLg,
    // Legacy aliases preserved for un-migrated screens
    caption: footnote,
    label: sectionLabel,
    bodySmall: callout,
    subtitle: headline,
    display: largeTitle,
  });
}

export const STANDARD_TYPOGRAPHY = buildTypography(FONT_SCALE_STANDARD);
export const ELDER_TYPOGRAPHY = buildTypography(FONT_SCALE_ELDER);
