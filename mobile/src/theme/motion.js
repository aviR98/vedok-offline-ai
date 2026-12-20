/**
 * Motion & micro-interaction tokens (§3.8 of docs/DESIGN.md & docs/STITCH_REDESIGN_PROMPTS.md).
 *
 * - Calm, short, non-overshooting transitions (`overshootClamping: true`).
 * - Respects OS Reduce Motion via `ReduceMotion.System` (`'system'`) and caps fallback crossfades <= 150ms.
 * - Elder Mode runs 1.25x slower with fade-only transitions (`offset.enter = 0`).
 */

export const ELDER_DURATION_MULTIPLIER = 1.25;
export const REDUCE_MOTION_CROSSFADE_MS = 150;

/** Matches Reanimated's `ReduceMotion.System` ('system') without crashing ESM-untransformed Jest. */
export const REDUCE_MOTION_SYSTEM = (() => {
  try {
    const reanimated = require('react-native-reanimated');
    if (reanimated?.ReduceMotion?.System) {
      return reanimated.ReduceMotion.System;
    }
  } catch {
    // Jest environment without reanimated transform falls back to the exact enum value.
  }
  return 'system';
})();

export const BASE_DURATIONS = Object.freeze({
  micro: 120,
  short: 200,
  medium: 280,
  long: 400,
  stateChange: 120,
  surfaceEnter: 280,
  surfaceExit: 200,
});

export const MOTION_EASING = Object.freeze({
  standard: Object.freeze([0.2, 0, 0, 1]),
  exit: Object.freeze([0.3, 0, 1, 1]),
  standardCss: 'cubic-bezier(0.2, 0, 0, 1)',
  exitCss: 'cubic-bezier(0.3, 0, 1, 1)',
});

export const BASE_OFFSETS = Object.freeze({
  enter: 8,
});

function scaleDuration(baseMs, { isElder, reduceMotion }) {
  const elderAdjusted = isElder ? Math.round(baseMs * ELDER_DURATION_MULTIPLIER) : baseMs;
  if (reduceMotion) {
    return Math.min(elderAdjusted, REDUCE_MOTION_CROSSFADE_MS);
  }
  return elderAdjusted;
}

/** Build the resolved motion token object for the active profile and accessibility state. */
export function buildMotion({ isElder = false, reduceMotion = false } = {}) {
  const fadeOnly = Boolean(isElder || reduceMotion);
  const durationMultiplier = isElder ? ELDER_DURATION_MULTIPLIER : 1;
  const resolveMs = (baseMs) => scaleDuration(baseMs, { isElder, reduceMotion });

  const durations = Object.freeze({
    micro: resolveMs(BASE_DURATIONS.micro),
    short: resolveMs(BASE_DURATIONS.short),
    medium: resolveMs(BASE_DURATIONS.medium),
    long: resolveMs(BASE_DURATIONS.long),
    stateChange: resolveMs(BASE_DURATIONS.stateChange),
    surfaceEnter: resolveMs(BASE_DURATIONS.surfaceEnter),
    surfaceExit: resolveMs(BASE_DURATIONS.surfaceExit),
    reduceMotionCrossfade: REDUCE_MOTION_CROSSFADE_MS,
  });

  const makeSpec = (duration, isExit = false) =>
    Object.freeze({
      duration,
      delay: 0,
      easing: isExit ? MOTION_EASING.exit : MOTION_EASING.standard,
      timingFunction: isExit ? MOTION_EASING.exitCss : MOTION_EASING.standardCss,
      reduceMotion: REDUCE_MOTION_SYSTEM,
    });

  return Object.freeze({
    isElder: Boolean(isElder),
    reduceMotion: Boolean(reduceMotion),
    fadeOnly,
    durationMultiplier,
    reduceMotionPolicy: REDUCE_MOTION_SYSTEM,
    durations,
    ease: MOTION_EASING,
    offset: Object.freeze({
      enter: fadeOnly ? 0 : BASE_OFFSETS.enter,
    }),
    spring: Object.freeze({
      sheet: Object.freeze({
        damping: 26,
        stiffness: 260,
        mass: 1,
        overshootClamping: true,
        reduceMotion: REDUCE_MOTION_SYSTEM,
      }),
    }),
    micro: makeSpec(durations.micro),
    short: makeSpec(durations.short),
    medium: makeSpec(durations.medium),
    long: makeSpec(durations.long),
    stateChange: makeSpec(durations.stateChange),
    surfaceEnter: makeSpec(durations.surfaceEnter),
    surfaceExit: makeSpec(durations.surfaceExit, true),
  });
}

export const STANDARD_MOTION = buildMotion({ isElder: false, reduceMotion: false });
export const ELDER_MOTION = buildMotion({ isElder: true, reduceMotion: false });
