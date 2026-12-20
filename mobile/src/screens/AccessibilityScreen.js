import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { useApp } from '../context/AppContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { MAX_FONT_SCALE, MIN_FONT_SCALE, useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createAccessibilityStyles } from './AccessibilityScreen.styles';

const PRESETS = [0.9, 1.0, 1.15, 1.35, 1.6];

export function AccessibilityScreen() {
  const { fontScaleOverride, updateFontScaleOverride, highContrastPref, updateHighContrastPref } =
    useApp();
  const reduceMotion = useReduceMotion();
  const theme = useTheme();
  const styles = useMemo(() => createAccessibilityStyles(theme), [theme]);

  const effectiveScale = fontScaleOverride ?? theme.fontScale;

  const stepScale = (delta) => {
    triggerHaptic('selection');
    const next = Math.min(
      MAX_FONT_SCALE,
      Math.max(MIN_FONT_SCALE, Math.round((effectiveScale + delta) * 100) / 100),
    );
    updateFontScaleOverride(next);
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headline}>Accessibility & Reading</Text>
          <Text style={styles.subtitle}>
            Adjust text scale independently of your Family Profile, enable high contrast, and
            inspect motion preferences.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Reading Text Size</Text>
          <View style={styles.scaleRow}>
            <AppButton
              testID="a11y-scale-minus"
              title="- 0.1x"
              variant="secondary"
              disabled={effectiveScale <= MIN_FONT_SCALE}
              onPress={() => stepScale(-0.1)}
            />
            <Text testID="a11y-scale-value" style={styles.scaleValue}>
              {effectiveScale.toFixed(2)}x
            </Text>
            <AppButton
              testID="a11y-scale-plus"
              title="+ 0.1x"
              variant="secondary"
              disabled={effectiveScale >= MAX_FONT_SCALE}
              onPress={() => stepScale(0.1)}
            />
          </View>
          <View style={styles.presetsRow}>
            {PRESETS.map((p) => {
              const active = Math.abs(effectiveScale - p) < 0.01;
              return (
                <Pressable
                  key={p}
                  testID={`a11y-preset-${p}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    triggerHaptic('selection');
                    updateFontScaleOverride(p);
                  }}
                  style={[styles.presetBtn, active && styles.presetActive]}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>{p}x</Text>
                </Pressable>
              );
            })}
          </View>
          <AppButton
            title="Reset to Profile Default"
            variant="ghost"
            onPress={() => updateFontScaleOverride(null)}
          />
          <View style={styles.previewBox}>
            <Text style={styles.caption}>Live preview</Text>
            <Text style={styles.previewText}>
              Keep emergency steps simple, calm, and readable even without internet signal.
            </Text>
          </View>
        </View>

        <GroupedList
          label="Contrast & motion"
          footer={
            <View style={styles.footerMeta}>
              <Text style={styles.caption}>
                System Reduce Motion: {reduceMotion ? 'Enabled (animations minimized)' : 'Off'}
              </Text>
              <Text style={styles.caption}>
                Active touch target floor: {theme.minTouchTarget}dp
              </Text>
            </View>
          }
        >
          <ListRow
            title="High Contrast Mode"
            subtitle="Uses WCAG AAA contrast borders and 56dp minimum touch targets."
            switchProps={{
              testID: 'a11y-high-contrast-switch',
              value: highContrastPref,
              onValueChange: updateHighContrastPref,
              accessibilityLabel: 'High contrast mode',
            }}
          />
        </GroupedList>
      </ScrollView>
    </ScreenContainer>
  );
}
