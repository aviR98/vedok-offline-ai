import React, { useMemo } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { createGroupedListStyles } from './GroupedList.styles';

/**
 * Inset grouped list container: surface fill, 12px radius, 1px hairline dividers,
 * optional sentence-case 13pt 600 muted section label, and optional muted footer.
 */
export function GroupedList({
  label,
  footer,
  children,
  testID,
  labelTestID,
  footerTestID,
  accessibilityLabel,
  style,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createGroupedListStyles(theme), [theme]);
  const items = React.Children.toArray(children).filter(Boolean);

  return (
    <View testID={testID} accessibilityLabel={accessibilityLabel} style={[styles.wrapper, style]}>
      {label ? (
        <Text testID={labelTestID} accessibilityRole="header" style={styles.sectionLabel}>
          {label}
        </Text>
      ) : null}
      <View style={[styles.container, theme.isHighContrast && styles.containerHighContrast]}>
        {items.map((child, index) => (
          <React.Fragment key={child.key ?? `row-${index}`}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {child}
          </React.Fragment>
        ))}
      </View>
      {footer ? (
        typeof footer === 'string' ? (
          <Text testID={footerTestID} style={styles.footerText}>
            {footer}
          </Text>
        ) : (
          <View testID={footerTestID} style={styles.footerNode}>
            {footer}
          </View>
        )
      ) : null}
    </View>
  );
}
