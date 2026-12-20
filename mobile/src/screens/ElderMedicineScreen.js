import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Droplets,
  Sparkles,
  Utensils,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { CapturedNoteBox } from '../components/CapturedNoteBox';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import { subscribePendingToolInput } from '../services/ToolInputBridge';
import { getPrefsStorage } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { computeMedicineScheduleStats } from '../utils/fieldMath';
import { triggerHaptic } from '../utils/haptics';
import { buildMedicineExplainTask, MEDICAL_DISCLAIMER } from '../utils/toolPrompts';
import { createElderMedicineStyles } from './ElderMedicineScreen.styles';

const ELDER_MEDS_KEY = 'elder_medicine_schedule_json';

export const DEFAULT_ELDER_MEDS = Object.freeze([
  {
    id: 'metformin-500',
    name: 'Metformin 500 mg',
    purpose: 'Helps keep blood sugar steady after meals.',
    slots: [
      { id: 'morning', label: 'Morning dose', timing: 'After breakfast', taken: false },
      { id: 'evening', label: 'Evening dose', timing: 'After dinner', taken: false },
    ],
  },
]);

function loadSavedMeds() {
  try {
    const raw = getPrefsStorage()?.getString?.(ELDER_MEDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to defaults.
  }
  return DEFAULT_ELDER_MEDS.map((m) => ({
    ...m,
    slots: m.slots.map((s) => ({ ...s })),
  }));
}

function persistMeds(meds) {
  try {
    getPrefsStorage()?.set?.(ELDER_MEDS_KEY, JSON.stringify(meds));
  } catch {
    // Safe no-op in memory-only environment.
  }
}

export function ElderMedicineScreen({ initialMeds }) {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const styles = useMemo(() => createElderMedicineStyles(theme), [theme]);
  const onPrimary = theme.colors.onPrimary || theme.colors.textInverse;

  const [meds, setMeds] = useState(() =>
    Array.isArray(initialMeds) && initialMeds.length > 0 ? initialMeds : loadSavedMeds(),
  );
  const [capturedScan, setCapturedScan] = useState({ kind: 'ocr', text: '' });
  const toolAi = useLocalToolAi();

  useEffect(() => {
    return subscribePendingToolInput('elder-medicine', (payload) => {
      setCapturedScan({ kind: payload.kind, text: payload.text });
    });
  }, []);

  useEffect(() => {
    if (typeof navigation?.setOptions === 'function') {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const stats = useMemo(() => computeMedicineScheduleStats(meds), [meds]);
  const primaryMed = meds[0] || DEFAULT_ELDER_MEDS[0];
  const morningSlot = primaryMed.slots?.find((s) => s.id === 'morning') || primaryMed.slots?.[0];
  const morningTaken = Boolean(morningSlot?.taken);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/tools');
    }
  }, [router]);

  const handleToggleSlot = useCallback((medId, slotId) => {
    triggerHaptic('selection');
    setMeds((prev) => {
      const next = prev.map((med) => {
        if (med.id !== medId) return med;
        return {
          ...med,
          slots: (med.slots || []).map((slot) =>
            slot.id === slotId ? { ...slot, taken: !slot.taken } : slot,
          ),
        };
      });
      persistMeds(next);
      return next;
    });
  }, []);

  const handleMarkMorningTaken = useCallback(() => {
    triggerHaptic('success');
    setMeds((prev) => {
      const next = prev.map((med, idx) => {
        if (idx !== 0) return med;
        return {
          ...med,
          slots: (med.slots || []).map((slot, slotIdx) =>
            slot.id === 'morning' || slotIdx === 0 ? { ...slot, taken: true } : slot,
          ),
        };
      });
      persistMeds(next);
      return next;
    });
  }, []);

  const handleExplainMedicine = useCallback(async () => {
    triggerHaptic('selection');
    const task = buildMedicineExplainTask({
      medicineName: primaryMed.name,
      purpose: primaryMed.purpose,
      scannedText: capturedScan.text,
    });
    await toolAi.runTask({ ...task, profileId: 'elder' });
  }, [capturedScan.text, primaryMed.name, primaryMed.purpose, toolAi]);

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="elder-med-top-bar" style={styles.topBar}>
        <Pressable
          testID="elder-med-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={handleBack}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>

        <Text testID="elder-med-header-title" style={styles.titleText}>
          Medicine Guide
        </Text>

        <Pressable
          testID="elder-med-scan-btn"
          accessibilityRole="button"
          accessibilityLabel="Scan medicine strip"
          onPress={() => {
            triggerHaptic('light');
            router.push({
              pathname: '/scan-ocr',
              params: {
                returnTo: '/elder-medicine',
                returnTarget: 'elder-medicine',
                returnLabel: 'Medicine Guide',
              },
            });
          }}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={Camera} size="lg" color={theme.colors.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View testID="elder-med-identity-card" style={styles.identityCard}>
          <Text style={styles.verifiedMeta}>Scanned strip · Verified offline</Text>
          <Text style={styles.medicineName}>{primaryMed.name}</Text>
          <Text style={styles.medicinePurpose}>{primaryMed.purpose}</Text>
        </View>

        <View testID="elder-med-stats-card" style={styles.statsCard}>
          <View style={styles.statsHeader}>
            <Text style={styles.statsTitle}>Today&apos;s schedule</Text>
            <Text testID="elder-med-adherence" style={styles.statsPercent}>
              {`${stats.adherencePercent}%`}
            </Text>
          </View>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Daily doses</Text>
              <Text testID="elder-med-daily" style={styles.statValue}>
                {stats.dailyDoses}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Taken</Text>
              <Text testID="elder-med-taken" style={styles.statValue}>
                {stats.takenCount}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Remaining</Text>
              <Text testID="elder-med-remaining" style={styles.statValue}>
                {stats.remainingCount}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.instructionsBlock}>
          <View style={styles.instructionCardPrimary}>
            <Icon icon={Utensils} size={28} color={theme.colors.primary} />
            <View style={styles.instructionTextCol}>
              <Text style={styles.instructionTitlePrimary}>Take AFTER food</Text>
              <Text style={styles.instructionBody}>1 tablet after breakfast, 1 after dinner</Text>
            </View>
          </View>

          <View style={styles.instructionCardSunken}>
            <Icon icon={Droplets} size={28} color={theme.colors.text} />
            <View style={styles.instructionTextCol}>
              <Text style={styles.instructionTitle}>Swallow with full glass of water</Text>
              <Text style={styles.instructionBody}>Do not crush or chew the tablet</Text>
            </View>
          </View>
        </View>

        <View style={styles.slotsCard}>
          {(primaryMed.slots || []).map((slot, idx) => (
            <React.Fragment key={slot.id}>
              {idx > 0 ? <View style={styles.slotDivider} /> : null}
              <Pressable
                testID={`elder-med-slot-${slot.id}`}
                accessibilityRole="button"
                accessibilityState={{ checked: Boolean(slot.taken) }}
                onPress={() => handleToggleSlot(primaryMed.id, slot.id)}
                style={styles.slotRow}
              >
                <View style={styles.slotTextCol}>
                  <Text style={styles.slotLabel}>{slot.label}</Text>
                  <Text style={styles.slotTime}>{slot.timing}</Text>
                </View>
                <View style={[styles.slotBadge, slot.taken && styles.slotBadgeTaken]}>
                  <Text style={[styles.slotBadgeText, slot.taken && styles.slotBadgeTextTaken]}>
                    {slot.taken ? 'Taken' : 'Pending'}
                  </Text>
                </View>
              </Pressable>
            </React.Fragment>
          ))}
        </View>

        <CapturedNoteBox
          testID="elder-med-captured-scan"
          kind={capturedScan.kind}
          value={capturedScan.text}
          onChangeText={(text) => setCapturedScan((prev) => ({ ...prev, text }))}
          onClear={() => setCapturedScan({ kind: 'ocr', text: '' })}
        />

        <AppButton
          testID="elder-med-ai-btn"
          title="Explain Label in Plain Words"
          variant="secondary"
          loading={toolAi.loading}
          icon={<Icon icon={Sparkles} size="lg" color={theme.colors.text} />}
          onPress={handleExplainMedicine}
          style={styles.doseButton}
        />

        {toolAi.loading || toolAi.result ? (
          <LocalAiResultCard
            testID="elder-med-ai-card"
            title="Plain-language explanation"
            result={toolAi.result}
            streamText={toolAi.streamText}
            loading={toolAi.loading}
            hasModel={toolAi.hasModel}
            disclaimer={MEDICAL_DISCLAIMER}
            largeType
            onCancel={toolAi.cancel}
            onOpenLibrary={toolAi.openLibrary}
          />
        ) : null}

        <AppButton
          testID="elder-med-take-btn"
          title={morningTaken ? 'Morning Dose Logged' : 'Mark Morning Dose Taken'}
          icon={<Icon icon={CheckCircle2} size="lg" color={onPrimary} />}
          onPress={handleMarkMorningTaken}
          style={styles.doseButton}
        />

        {morningTaken ? (
          <View testID="elder-med-done-banner" style={styles.doneBanner}>
            <Icon icon={Check} size="lg" color={theme.colors.primary} />
            <Text style={styles.doneBannerText}>Great! Morning dose logged for today.</Text>
          </View>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}
