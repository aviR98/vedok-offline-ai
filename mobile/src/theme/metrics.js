import { Dimensions, PixelRatio } from 'react-native';

const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;

export const TABLET_BREAKPOINT = 768;
export const LARGE_TABLET_BREAKPOINT = 1024;

export const SPACING = Object.freeze({
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 16,
  gutter: 20,
  xl: 24,
  xxl: 32,
  section: 32,
  xxxl: 48,
});

export const RADII = Object.freeze({
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
  badge: 8,
  default: 12,
  bubble: 18,
  sheet: 20,
  full: 9999,
});

export const ICON = Object.freeze({
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  stroke: 1.75,
});

export const TOUCH_TARGETS = Object.freeze({
  standard: 44,
  elder: 56,
});

export const ROW_MIN_HEIGHT = 52;

function getWindow() {
  const { width, height } = Dimensions.get('window');
  return {
    width: width > 0 ? width : BASE_WIDTH,
    height: height > 0 ? height : BASE_HEIGHT,
  };
}

export function wp(percentage, widthOverride) {
  const width = widthOverride ?? getWindow().width;
  return PixelRatio.roundToNearestPixel((width * percentage) / 100);
}

export function hp(percentage, heightOverride) {
  const height = heightOverride ?? getWindow().height;
  return PixelRatio.roundToNearestPixel((height * percentage) / 100);
}

export function moderateScale(size, factor = 0.5, widthOverride) {
  const width = widthOverride ?? getWindow().width;
  const scaled = (width / BASE_WIDTH) * size;
  return Math.round(size + (scaled - size) * factor);
}

export function getLayoutMetrics(widthOverride, heightOverride) {
  const win = getWindow();
  const width = widthOverride ?? win.width;
  const height = heightOverride ?? win.height;
  const isTablet = width >= TABLET_BREAKPOINT;
  const isLargeTablet = width >= LARGE_TABLET_BREAKPOINT;
  const maxContentWidth = isLargeTablet ? 920 : isTablet ? 720 : width;

  return Object.freeze({
    width,
    height,
    isTablet,
    isLargeTablet,
    maxContentWidth,
    spacing: SPACING,
    radii: RADII,
    icon: ICON,
    touchTargets: TOUCH_TARGETS,
    rowMinHeight: ROW_MIN_HEIGHT,
    borderWidth: Object.freeze({
      hairline: 1,
      emphasis: 2,
    }),
  });
}
