import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Award,
  Camera,
  CheckCircle2,
  ChevronRight,
  Mic,
  Sparkles,
  Sprout,
  WifiOff,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { CapturedNoteBox } from '../components/CapturedNoteBox';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import { subscribePendingToolInput } from '../services/ToolInputBridge';
import { useTheme } from '../theme/ThemeProvider';
import { CROP_INPUT_RATES, computeCropInputs, computeSprayDose } from '../utils/fieldMath';
import { triggerHaptic } from '../utils/haptics';
import { buildFarmerGuidanceTask } from '../utils/toolPrompts';
import { createFarmerCompanionStyles } from './FarmerCompanionScreen.styles';

const CROPS = Object.values(CROP_INPUT_RATES);
const AREA_UNITS = Object.freeze([
  { id: 'acre', label: 'Acre' },
  { id: 'hectare', label: 'Hectare' },
  { id: 'bigha', label: 'Bigha' },
]);

export function FarmerCompanionScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const styles = useMemo(() => createFarmerCompanionStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimary = theme.colors.onPrimary || theme.colors.textInverse;
  const onWarningSoft = theme.colors.onWarningSoft || theme.colors.warning;

  const [selectedCrop, setSelectedCrop] = useState('wheat');
  const [areaText, setAreaText] = useState('2');
  const [areaUnit, setAreaUnit] = useState('acre');
  const [dosePerLitreText, setDosePerLitreText] = useState('2');
  const [tankCapacityText, setTankCapacityText] = useState('16');
  const [fieldTaskDone, setFieldTaskDone] = useState(false);
  const [capturedNote, setCapturedNote] = useState({ kind: 'voice', text: '' });
  const toolAi = useLocalToolAi();

  useEffect(() => {
    return subscribePendingToolInput('farmer', (payload) => {
      setCapturedNote({ kind: payload.kind, text: payload.text });
    });
  }, []);

  useEffect(() => {
    if (typeof navigation?.setOptions === 'function') {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const parsedArea = useMemo(() => {
    const num = Number(areaText);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [areaText]);

  const cropInputs = useMemo(
    () => computeCropInputs(parsedArea, selectedCrop, areaUnit),
    [parsedArea, selectedCrop, areaUnit],
  );

  const sprayDose = useMemo(
    () =>
      computeSprayDose({
        areaValue: parsedArea,
        areaUnit,
        dosePerLitreMl: Number(dosePerLitreText) || 0,
        waterPerAcreLitres: cropInputs.waterPerAcreLitres,
        tankCapacityLitres: Number(tankCapacityText) || 16,
      }),
    [parsedArea, areaUnit, dosePerLitreText, cropInputs.waterPerAcreLitres, tankCapacityText],
  );

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/profession-tools');
    }
  }, [router]);

  const handleMarkDone = useCallback(() => {
    triggerHaptic('success');
    setFieldTaskDone(true);
  }, []);

  const handleGenerateGuidance = useCallback(async () => {
    triggerHaptic('selection');
    const cropMeta = CROP_INPUT_RATES[selectedCrop] || CROPS[0];
    const task = buildFarmerGuidanceTask({
      cropLabel: cropMeta.label,
      stageLabel: cropInputs.stageLabel,
      areaValue: parsedArea,
      areaUnit,
      ureaKg: cropInputs.ureaKg,
      dapKg: cropInputs.dapKg,
      sprayDose,
      fieldNote: capturedNote.text,
    });
    await toolAi.runTask(task);
  }, [areaUnit, capturedNote.text, cropInputs, parsedArea, selectedCrop, sprayDose, toolAi]);

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="farmer-top-bar" style={styles.topBar}>
        <Pressable
          testID="farmer-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Offline Tools"
          onPress={handleBack}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>

        <View style={styles.titleCenter}>
          <Text testID="farmer-header-title" style={styles.titleText}>
            Field Companion
          </Text>
          <View style={styles.subtitleRow}>
            <Icon icon={WifiOff} size={14} color={mutedColor} />
            <Text style={styles.subtitleText}>Farmer guide · Works in fields</Text>
          </View>
        </View>

        <Pressable
          testID="farmer-mic-btn"
          accessibilityRole="button"
          accessibilityLabel="Speak crop question"
          onPress={() => {
            triggerHaptic('light');
            router.push({
              pathname: '/voice-input',
              params: {
                returnTo: '/farmer-companion',
                returnTarget: 'farmer',
                returnLabel: 'Field Guide',
              },
            });
          }}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={Mic} size="md" color={theme.colors.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View testID="farmer-streak-card" style={styles.streakCard}>
          <View style={styles.streakLeft}>
            <View style={styles.streakIconCircle}>
              <Icon icon={Sprout} size="md" color={onPrimary} />
            </View>
            <View style={styles.streakTextBlock}>
              <Text testID="farmer-streak-title" style={styles.streakTitle}>
                {fieldTaskDone ? 'Day 7 Field Streak' : 'Day 6 Field Streak'}
              </Text>
              <Text style={styles.streakSubtitle}>{cropInputs.stageLabel}</Text>
            </View>
          </View>
          <View style={styles.streakBadge}>
            <Text style={styles.streakBadgeText}>{fieldTaskDone ? 'Done' : 'On track'}</Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipStrip}
          contentContainerStyle={styles.chipStripContent}
        >
          {CROPS.map((crop) => {
            const active = selectedCrop === crop.id;
            return (
              <Pressable
                key={crop.id}
                testID={`farmer-crop-${crop.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerHaptic('selection');
                  setSelectedCrop(crop.id);
                }}
                style={({ pressed }) => [
                  styles.cropChip,
                  active && styles.cropChipActive,
                  !active && pressed && styles.cropChipPressed,
                ]}
              >
                <Text style={[styles.cropChipText, active && styles.cropChipTextActive]}>
                  {crop.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View testID="farmer-calc-card" style={styles.calcCard}>
          <View style={styles.calcHeader}>
            <Text style={styles.calcTitle}>Instant Dose Calculator</Text>
            <Text style={styles.calcMeta}>Offline formula</Text>
          </View>

          <View style={styles.inputRow}>
            <Text style={styles.inputLabel}>Land size ({areaUnit})</Text>
            <TextInput
              testID="farmer-area-input"
              accessibilityLabel="Land size"
              keyboardType="decimal-pad"
              value={areaText}
              onChangeText={setAreaText}
              style={styles.numericInput}
            />
          </View>

          <View style={styles.unitRow}>
            {AREA_UNITS.map((u) => {
              const active = areaUnit === u.id;
              return (
                <Pressable
                  key={u.id}
                  testID={`farmer-unit-${u.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    triggerHaptic('selection');
                    setAreaUnit(u.id);
                  }}
                  style={[styles.unitPill, active && styles.unitPillActive]}
                >
                  <Text style={[styles.unitPillText, active && styles.unitPillTextActive]}>
                    {u.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.paramRow}>
            <View style={styles.paramCol}>
              <Text style={styles.paramLabel}>Dose (mL / L)</Text>
              <TextInput
                testID="farmer-dose-input"
                accessibilityLabel="Dose per litre in millilitres"
                keyboardType="decimal-pad"
                value={dosePerLitreText}
                onChangeText={setDosePerLitreText}
                style={styles.paramInput}
              />
            </View>
            <View style={styles.paramCol}>
              <Text style={styles.paramLabel}>Tank size (L)</Text>
              <TextInput
                testID="farmer-tank-input"
                accessibilityLabel="Tank capacity in litres"
                keyboardType="decimal-pad"
                value={tankCapacityText}
                onChangeText={setTankCapacityText}
                style={styles.paramInput}
              />
            </View>
          </View>

          <View style={styles.metricsGrid}>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>Urea</Text>
              <Text testID="farmer-urea-out" style={styles.metricValue}>
                {`${cropInputs.ureaKg} kg`}
              </Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>DAP</Text>
              <Text testID="farmer-dap-out" style={styles.metricValue}>
                {`${cropInputs.dapKg} kg`}
              </Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>Spray</Text>
              <Text testID="farmer-water-out" style={styles.metricValue}>
                {`${sprayDose.totalWaterLitres} L`}
              </Text>
            </View>
          </View>

          <View style={styles.metricsGrid}>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>Chemical</Text>
              <Text testID="farmer-chemical-out" style={styles.metricValue}>
                {`${sprayDose.totalChemicalMl} mL`}
              </Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>Tanks</Text>
              <Text testID="farmer-tanks-out" style={styles.metricValue}>
                {sprayDose.totalTanks}
              </Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>Per tank</Text>
              <Text testID="farmer-pertank-out" style={styles.metricValue}>
                {`${sprayDose.chemicalPerTankMl} mL`}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.actionSection}>
          <Pressable
            testID="farmer-scan-btn"
            accessibilityRole="button"
            accessibilityLabel="Scan Leaf or Soil Label"
            onPress={() => {
              triggerHaptic('light');
              router.push({
                pathname: '/scan-ocr',
                params: {
                  returnTo: '/farmer-companion',
                  returnTarget: 'farmer',
                  returnLabel: 'Field Guide',
                },
              });
            }}
            style={({ pressed }) => [styles.scanCard, pressed && styles.scanCardPressed]}
          >
            <View style={styles.scanLeft}>
              <View style={styles.scanIconBox}>
                <Icon icon={Camera} size="md" color={onWarningSoft} />
              </View>
              <View style={styles.streakTextBlock}>
                <Text style={styles.scanTitle}>Scan Leaf or Soil Label</Text>
                <Text style={styles.scanSubtitle}>Check pest symptoms & bottle doses</Text>
              </View>
            </View>
            <Icon icon={ChevronRight} size="md" color={mutedColor} />
          </Pressable>

          <CapturedNoteBox
            testID="farmer-captured-note"
            kind={capturedNote.kind}
            value={capturedNote.text}
            onChangeText={(text) => setCapturedNote((prev) => ({ ...prev, text }))}
            onClear={() => setCapturedNote({ kind: 'ocr', text: '' })}
          />

          <AppButton
            testID="farmer-ai-btn"
            title="Get Offline Field Guidance"
            variant="secondary"
            loading={toolAi.loading}
            icon={<Icon icon={Sparkles} size="md" color={theme.colors.text} />}
            onPress={handleGenerateGuidance}
          />

          {toolAi.loading || toolAi.result ? (
            <LocalAiResultCard
              testID="farmer-ai-card"
              title="Field Guidance"
              result={toolAi.result}
              streamText={toolAi.streamText}
              loading={toolAi.loading}
              hasModel={toolAi.hasModel}
              disclaimer="Double-check chemical brand labels before spraying."
              onCancel={toolAi.cancel}
              onOpenLibrary={toolAi.openLibrary}
            />
          ) : null}

          <AppButton
            testID="farmer-mark-done-btn"
            title={fieldTaskDone ? "Today's Field Task Logged" : "Mark Today's Field Task Done"}
            icon={<Icon icon={CheckCircle2} size="md" color={onPrimary} />}
            onPress={handleMarkDone}
          />

          {fieldTaskDone ? (
            <View testID="farmer-win-banner" style={styles.winBanner}>
              <Icon icon={Award} size="md" color={theme.colors.primary} />
              <Text style={styles.winBannerText}>
                Day 7 streak unlocked! Irrigation & dose logged offline.
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
