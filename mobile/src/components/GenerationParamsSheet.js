import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react-native';

import {
  DEFAULT_GENERATION_PARAMS,
  GENERATION_PRESETS,
  inferenceService,
  MAX_TOKENS_CEILING,
} from '../services/InferenceService';
import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { createGenerationParamsStyles } from './GenerationParamsSheet.styles';

const PRESET_LIST = Object.values(GENERATION_PRESETS);

const PARAM_SPECS = [
  {
    key: 'maxTokens',
    label: 'Max reply tokens',
    hint: `Higher lets long answers finish (max ${MAX_TOKENS_CEILING})`,
    min: 128,
    max: MAX_TOKENS_CEILING,
    step: 128,
    decimals: 0,
  },
  {
    key: 'temperature',
    label: 'Temperature',
    hint: 'Lower = focused, higher = creative',
    min: 0,
    max: 1.2,
    step: 0.1,
    decimals: 2,
  },
  {
    key: 'topP',
    label: 'Top-P',
    hint: 'Nucleus sampling probability cutoff',
    min: 0.5,
    max: 1.0,
    step: 0.05,
    decimals: 2,
  },
  {
    key: 'topK',
    label: 'Top-K',
    hint: 'Candidate tokens per step',
    min: 10,
    max: 80,
    step: 10,
    decimals: 0,
  },
  {
    key: 'repeatPenalty',
    label: 'Repeat penalty',
    hint: 'Reduces looping phrases',
    min: 1.0,
    max: 1.3,
    step: 0.05,
    decimals: 2,
  },
];

function matchPresetId(params) {
  const found = PRESET_LIST.find(
    (p) =>
      p.maxTokens === params.maxTokens &&
      Math.abs(p.temperature - params.temperature) < 0.01 &&
      Math.abs(p.topP - params.topP) < 0.01 &&
      p.topK === params.topK &&
      Math.abs(p.repeatPenalty - params.repeatPenalty) < 0.01,
  );
  return found ? found.id : null;
}

function GenerationParamsForm({ onClose, initialParams, onApply, service }) {
  const theme = useTheme();
  const styles = useMemo(() => createGenerationParamsStyles(theme), [theme]);
  const [params, setParams] = useState(
    () => initialParams || service.getGenerationParams?.() || { ...DEFAULT_GENERATION_PARAMS },
  );
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activePresetId = useMemo(() => matchPresetId(params), [params]);

  const adjustParam = (spec, direction) => {
    setParams((prev) => {
      const next = Number((prev[spec.key] + spec.step * direction).toFixed(spec.decimals));
      const clamped = Math.min(spec.max, Math.max(spec.min, next));
      return { ...prev, [spec.key]: clamped };
    });
  };

  const handleSave = () => {
    const saved = service.setGenerationParams ? service.setGenerationParams(params) : params;
    if (onApply) onApply(saved);
    if (onClose) onClose();
  };

  return (
    <AppSheet
      visible
      title="Reply Style & Length"
      subtitle="Choose a preset or tune local sampling parameters."
      onClose={onClose}
      testID="generation-params-sheet"
      footer={
        <View style={styles.footerRow}>
          <AppButton testID="gen-params-save-btn" title="Apply Settings" onPress={handleSave} />
          <AppButton
            testID="gen-params-reset-btn"
            title="Reset to Balanced"
            variant="ghost"
            onPress={() => setParams({ ...DEFAULT_GENERATION_PARAMS })}
          />
        </View>
      }
    >
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Presets</Text>
        <View style={styles.presetGrid}>
          {PRESET_LIST.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <Pressable
                key={preset.id}
                testID={`gen-preset-${preset.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() =>
                  setParams({
                    temperature: preset.temperature,
                    topP: preset.topP,
                    topK: preset.topK,
                    repeatPenalty: preset.repeatPenalty,
                    maxTokens: preset.maxTokens,
                  })
                }
                style={({ pressed }) => [
                  styles.presetCard,
                  active && styles.presetCardActive,
                  pressed && styles.presetCardPressed,
                ]}
              >
                <Text style={[styles.presetTitle, active && styles.presetTitleActive]}>
                  {preset.label} · {preset.maxTokens} tok
                </Text>
                <Text style={styles.presetDesc}>{preset.description}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        testID="gen-params-advanced-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: showAdvanced }}
        onPress={() => setShowAdvanced((v) => !v)}
        style={styles.advancedToggle}
      >
        <Text style={styles.advancedToggleLabel}>Advanced Controls</Text>
        {showAdvanced ? (
          <ChevronUp size={18} color={theme.colors.text} />
        ) : (
          <ChevronDown size={18} color={theme.colors.text} />
        )}
      </Pressable>

      {showAdvanced ? (
        <View style={styles.section}>
          {PARAM_SPECS.map((spec) => (
            <View key={spec.key} style={styles.stepperRow}>
              <View style={styles.stepperLabelWrap}>
                <Text style={styles.stepperLabel}>{spec.label}</Text>
                <Text style={styles.stepperHint}>{spec.hint}</Text>
              </View>
              <View style={styles.stepperControls}>
                <Pressable
                  testID={`gen-param-${spec.key}-dec`}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease ${spec.label}`}
                  onPress={() => adjustParam(spec, -1)}
                  style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
                >
                  <Minus size={16} color={theme.colors.text} />
                </Pressable>
                <Text testID={`gen-param-${spec.key}-val`} style={styles.stepValue}>
                  {spec.decimals > 0 ? params[spec.key].toFixed(spec.decimals) : params[spec.key]}
                </Text>
                <Pressable
                  testID={`gen-param-${spec.key}-inc`}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase ${spec.label}`}
                  onPress={() => adjustParam(spec, 1)}
                  style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
                >
                  <Plus size={16} color={theme.colors.text} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </AppSheet>
  );
}

export function GenerationParamsSheet({
  visible,
  onClose,
  initialParams = null,
  onApply = null,
  service = inferenceService,
}) {
  if (!visible) return null;
  return (
    <GenerationParamsForm
      onClose={onClose}
      initialParams={initialParams}
      onApply={onApply}
      service={service}
    />
  );
}
