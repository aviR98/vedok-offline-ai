import React from 'react';

import { ICON } from '../theme/metrics';
import { useTheme } from '../theme/ThemeProvider';

const SIZE_KEYS = new Set(['sm', 'md', 'lg', 'xl']);

/**
 * Wraps lucide-react-native icons with fixed strokeWidth (ICON.stroke = 1.75),
 * tokenized sizes (sm: 16, md: 20, lg: 24, xl: 32), and theme text color fallback.
 */
export function Icon({
  icon: IconComponent,
  size = 'md',
  color,
  testID,
  accessibilityLabel,
  style,
}) {
  const theme = useTheme();
  if (!IconComponent) return null;

  const resolvedSize = typeof size === 'number' ? size : SIZE_KEYS.has(size) ? ICON[size] : ICON.md;
  const resolvedColor = color || theme.colors.text;

  const extraProps = {
    ...(testID ? { testID } : null),
    ...(accessibilityLabel ? { accessibilityLabel } : null),
    ...(style ? { style } : null),
  };

  if (React.isValidElement(IconComponent)) {
    return React.cloneElement(IconComponent, {
      size: resolvedSize,
      color: resolvedColor,
      strokeWidth: ICON.stroke,
      ...extraProps,
    });
  }

  return (
    <IconComponent
      size={resolvedSize}
      color={resolvedColor}
      strokeWidth={ICON.stroke}
      {...extraProps}
    />
  );
}
