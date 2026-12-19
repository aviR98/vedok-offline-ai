import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { NetworkDiskGateSheet } from '../components/NetworkDiskGateSheet';
import { PROFILE_LIST } from '../config/profiles';
import {
  fetchSignedManifestWithStatus,
  fetchSignedPacksWithStatus,
  formatCatalogAge,
  getCachedManifestWithStatus,
  getCachedPacksWithStatus,
} from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { recommendOnboardingTiers } from '../utils/deviceGuard';
import { formatBytes, formatMb } from '../utils/formatters';
import { createOnboardingStyles } from './OnboardingScreen.styles';

const WELCOME_SLIDES = [
  {
    id: 'offline',
    title: 'Works in Airplane Mode',
    body: 'Download one compact AI model once. Ask questions, check messages, and read Life Packs with zero signal.',
    Icon: WifiOff,
  },
  {
    id: 'verified',
    title: 'Signed & Integrity Checked',
    body: 'Every catalog is Ed25519-verified and every file passes SHA-256 checks before saving on your device.',
    Icon: ShieldCheck,
  },
  {
    id: 'family',
    title: 'Built for the Whole Family',
    body: 'Switch between Standard, high-contrast Elder Mode with scam checks, and PIN-protected Kid Tutor.',
    Icon: Users,
  },
];

function roundProgressStep(pct) {
  return Math.round(Math.min(100, Math.max(0, pct)) / 5) * 5;
}

export function OnboardingScreen() {
  const router = useRouter();
  const {
    deviceRamMb,
    activeProfileId,
    switchProfile,
    telemetryOptIn,
    updateTelemetryOptIn,
    refreshLocalState,
    ensureActiveModelLoaded,
  } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createOnboardingStyles(theme), [theme]);

  const initialCache = useMemo(() => getCachedManifestWithStatus(), []);
  const initialPacksCache = useMemo(() => getCachedPacksWithStatus(), []);
  const [slideIndex, setSlideIndex] = useState(0);
  const [manifest, setManifest] = useState(initialCache.envelope);
  const [packsEnvelope, setPacksEnvelope] = useState(initialPacksCache.envelope);
  const [selectedStarterPackId, setSelectedStarterPackId] = useState(null);
  const [catalogStatus, setCatalogStatus] = useState(
    initialCache.envelope ? initialCache.status : 'idle',
  );
  const [catalogFetchedAt, setCatalogFetchedAt] = useState(initialCache.fetchedAt);
  const [catalogReason, setCatalogReason] = useState(initialCache.reason);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [pendingGate, setPendingGate] = useState(null);

  const progressPct = Math.min(100, Math.max(0, Math.round(progress * 100)));
  const progressStep = roundProgressStep(progressPct);

  const recommendations = useMemo(
    () => recommendOnboardingTiers(manifest?.payload?.models || [], deviceRamMb),
    [manifest, deviceRamMb],
  );

  const handleLoadOptions = useCallback(async () => {
    setLoadingCatalog(true);
    setError(null);
    try {
      const result = await fetchSignedManifestWithStatus();
      setManifest(result.envelope);
      setCatalogStatus(result.status);
      setCatalogFetchedAt(result.fetchedAt);
      setCatalogReason(result.reason);
      if (result.status === 'invalid_sig') {
        setError(result.reason || 'Catalog signature could not be verified.');
      }
      fetchSignedPacksWithStatus()
        .then((packRes) => {
          if (packRes?.envelope) setPacksEnvelope(packRes.envelope);
        })
        .catch(() => {});
    } catch (err) {
      setCatalogStatus((prev) => (prev === 'stale_offline' ? prev : 'offline'));
      setError(err?.message || 'Offline right now. You can explore the app and retry later.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  // Auto-fetch signed catalog once on mount (10s AbortController inside CatalogService).
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!mounted) return;
      await handleLoadOptions();
    })();
    return () => {
      mounted = false;
    };
  }, [handleLoadOptions]);

  const handleSelectProfile = async (profileId) => {
    setError(null);
    const result = await switchProfile(profileId);
    if (!result?.ok) {
      setError('Enter your parent PIN in Profiles to leave Kid Mode.');
    }
  };

  const handleDownloadChoice = async (
    model,
    { allowCellular = false, allowWarned = false } = {},
  ) => {
    if (!model) return;
    setDownloadingId(model.id);
    setProgress(0);
    setError(null);
    try {
      await modelDownloader.downloadModel(model, {
        envelope: catalogStatus === 'fresh' ? manifest : null,
        allowCellular,
        allowWarned,
        onProgress: ({ ratio }) => setProgress(ratio),
      });
      const starterPacks = packsEnvelope?.payload?.packs || [];
      const chosenPack = starterPacks.find((p) => p.id === selectedStarterPackId);
      if (chosenPack) {
        try {
          await modelDownloader.downloadPack(chosenPack, {
            envelope: packsEnvelope,
            allowCellular,
          });
        } catch (packErr) {
          setError(packErr?.message || 'Starter pack skipped — download it later in Models.');
        }
      }
      const { current } = await refreshLocalState();
      if (current) ensureActiveModelLoaded(current);
      router.replace('/chat');
    } catch (err) {
      if (
        err?.code === 'CELLULAR_CONFIRM_REQUIRED' ||
        err?.code === 'RAM_WARN_CONFIRM_REQUIRED' ||
        err?.code === 'DISK_INSUFFICIENT' ||
        err?.code === 'OFFLINE_NETWORK'
      ) {
        setPendingGate({
          entry: model,
          guard: err.guard || null,
          networkState: err.network || null,
        });
      } else {
        setError(err?.message || 'Download failed.');
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const currentSlide = WELCOME_SLIDES[slideIndex];
  const SlideIcon = currentSlide.Icon;

  const renderChoiceCard = (title, tagline, model, badgeLabel) => {
    if (!model) return null;
    const isBusy = downloadingId === model.id;
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{title}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        </View>
        <Text style={styles.cardBody}>{tagline}</Text>
        <Text style={styles.cardMeta}>
          Download size: {formatBytes(model.size_bytes)} · Memory needed: ~
          {formatMb(model.estimated_ram_mb)}
        </Text>
        {isBusy ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, styles[`fill${progressStep}`]]} />
          </View>
        ) : null}
        <AppButton
          title={isBusy ? `Downloading ${progressPct}%` : `Choose ${title}`}
          loading={isBusy}
          disabled={(Boolean(downloadingId) && !isBusy) || catalogStatus === 'stale_offline'}
          onPress={() => handleDownloadChoice(model)}
        />
      </View>
    );
  };

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.display}>Private AI, on your phone</Text>
          <Text style={styles.body}>
            No accounts, no cloud chats, works offline once one model is saved on your device.
          </Text>
          <View testID="onboarding-ram-banner" style={styles.ramBanner}>
            <Text style={styles.ramText}>Detected phone memory: {formatMb(deviceRamMb)}</Text>
          </View>
        </View>

        <View testID="onboarding-welcome-carousel" style={styles.carouselCard}>
          <View style={styles.carouselTopRow}>
            <View style={styles.carouselIconWrap}>
              <SlideIcon size={22} color={theme.colors.primary} />
            </View>
            <Text style={styles.carouselStepText}>
              {slideIndex + 1} / {WELCOME_SLIDES.length}
            </Text>
          </View>
          <Text style={styles.carouselTitle}>{currentSlide.title}</Text>
          <Text style={styles.carouselBody}>{currentSlide.body}</Text>
          <View style={styles.carouselControls}>
            <View style={styles.dotsRow}>
              {WELCOME_SLIDES.map((slide, idx) => (
                <View key={slide.id} style={[styles.dot, idx === slideIndex && styles.dotActive]} />
              ))}
            </View>
            <View style={styles.carouselNavRow}>
              <Pressable
                testID="onboarding-carousel-prev"
                accessibilityRole="button"
                accessibilityLabel="Previous highlight"
                disabled={slideIndex === 0}
                onPress={() => setSlideIndex((i) => Math.max(0, i - 1))}
                style={[styles.carouselNavBtn, slideIndex === 0 && styles.carouselNavDisabled]}
              >
                <ChevronLeft size={18} color={theme.colors.text} />
              </Pressable>
              <Pressable
                testID="onboarding-carousel-next"
                accessibilityRole="button"
                accessibilityLabel="Next highlight"
                disabled={slideIndex === WELCOME_SLIDES.length - 1}
                onPress={() => setSlideIndex((i) => Math.min(WELCOME_SLIDES.length - 1, i + 1))}
                style={[
                  styles.carouselNavBtn,
                  slideIndex === WELCOME_SLIDES.length - 1 && styles.carouselNavDisabled,
                ]}
              >
                <ChevronRight size={18} color={theme.colors.text} />
              </Pressable>
            </View>
          </View>
        </View>

        <View testID="onboarding-profile-picker" style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Who&apos;s using Vedok?</Text>
          <Text style={styles.sectionSubtitle}>
            You can switch profiles anytime from the Profiles screen.
          </Text>
          <View style={styles.profileList}>
            {PROFILE_LIST.map((profile) => {
              const selected = profile.id === activeProfileId;
              return (
                <Pressable
                  key={profile.id}
                  testID={`onboarding-profile-${profile.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectProfile(profile.id)}
                  style={({ pressed }) => [
                    styles.profileCard,
                    selected && styles.profileCardActive,
                    pressed && styles.profileCardPressed,
                  ]}
                >
                  <View style={styles.profileInfo}>
                    <Text style={[styles.profileLabel, selected && styles.profileLabelActive]}>
                      {profile.label}
                    </Text>
                    <Text style={styles.profileDesc}>{profile.description}</Text>
                  </View>
                  {selected ? (
                    <CheckCircle2 size={20} color={theme.colors.primary} />
                  ) : profile.requiresPinToExit ? (
                    <Lock size={18} color={theme.colors.textSecondary} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {catalogStatus === 'stale_offline' ? (
          <View testID="onboarding-stale-banner" style={styles.staleBanner}>
            <Text style={styles.staleText}>
              Offline · verified {formatCatalogAge(catalogFetchedAt)}
            </Text>
            <Text style={styles.staleCaption}>
              Showing your last verified catalog read-only. Reconnect to start new downloads.
            </Text>
          </View>
        ) : null}

        {catalogStatus === 'invalid_sig' ? (
          <View testID="onboarding-invalid-sig-banner" style={styles.invalidBanner}>
            <Text style={styles.invalidText}>Catalog signature rejected</Text>
            <Text style={styles.staleCaption}>
              {catalogReason || 'Cached list did not pass Ed25519 verification.'}
            </Text>
          </View>
        ) : null}

        {!manifest ? (
          <View style={styles.promptCard}>
            <Text style={styles.cardTitle}>Find your best offline assistant</Text>
            <Text style={styles.cardBody}>
              We verify a signed list of free models so you only see options safe for your phone.
            </Text>
            <AppButton
              testID="onboarding-check-options-btn"
              title="Check Recommended Options"
              loading={loadingCatalog}
              onPress={handleLoadOptions}
            />
          </View>
        ) : (
          <View style={styles.choicesGroup}>
            {renderChoiceCard(
              'Fast & Light',
              'Snappy replies and gentle on battery. Best for quick everyday answers.',
              recommendations.fast,
              'Recommended',
            )}
            {recommendations.smart && recommendations.smart.id !== recommendations.fast?.id
              ? renderChoiceCard(
                  'Smart & Detailed',
                  'Richer explanations for study notes, scams, and long checklists.',
                  recommendations.smart,
                  'Higher Quality',
                )
              : null}
            {catalogStatus === 'stale_offline' ? (
              <AppButton
                testID="onboarding-check-options-btn"
                title="Retry Catalog Refresh"
                variant="secondary"
                loading={loadingCatalog}
                onPress={handleLoadOptions}
              />
            ) : null}
          </View>
        )}

        <View testID="onboarding-starter-packs" style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Optional Starter Life Pack</Text>
          <Text style={styles.sectionSubtitle}>
            Pick one verified offline reference pack to download alongside your model, or skip for
            now.
          </Text>
          <View style={styles.profileList}>
            <Pressable
              testID="onboarding-pack-skip"
              accessibilityRole="button"
              accessibilityState={{ selected: !selectedStarterPackId }}
              onPress={() => setSelectedStarterPackId(null)}
              style={[styles.profileCard, !selectedStarterPackId && styles.profileCardActive]}
            >
              <View style={styles.profileInfo}>
                <Text
                  style={[styles.profileLabel, !selectedStarterPackId && styles.profileLabelActive]}
                >
                  Skip for now
                </Text>
                <Text style={styles.profileDesc}>You can add Life Packs anytime in Models.</Text>
              </View>
              {!selectedStarterPackId ? (
                <CheckCircle2 size={20} color={theme.colors.primary} />
              ) : null}
            </Pressable>
            {(packsEnvelope?.payload?.packs || []).slice(0, 3).map((pack) => {
              const selected = selectedStarterPackId === pack.id;
              return (
                <Pressable
                  key={pack.id}
                  testID={`onboarding-pack-${pack.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedStarterPackId(pack.id)}
                  style={[styles.profileCard, selected && styles.profileCardActive]}
                >
                  <View style={styles.profileInfo}>
                    <Text style={[styles.profileLabel, selected && styles.profileLabelActive]}>
                      {pack.title}
                    </Text>
                    <Text numberOfLines={2} style={styles.profileDesc}>
                      {pack.summary || 'Verified offline reference pack'} ·{' '}
                      {formatBytes(pack.size_bytes || 0)}
                    </Text>
                  </View>
                  {selected ? <CheckCircle2 size={20} color={theme.colors.primary} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.toggleLabel}>Share anonymous speed numbers</Text>
            <Text style={styles.toggleCaption}>
              Optional (off by default). Never shares chats, prompts, or personal info.
            </Text>
          </View>
          <Switch
            testID="onboarding-telemetry-switch"
            value={telemetryOptIn}
            onValueChange={updateTelemetryOptIn}
            accessibilityLabel="Share anonymous speed numbers"
            trackColor={{ false: theme.colors.borderStrong, true: theme.colors.primary }}
            thumbColor={theme.colors.surface}
          />
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.footerActions}>
          <AppButton
            title="Browse All Models & Packs"
            variant="secondary"
            onPress={() => router.push('/models')}
          />
          <AppButton
            testID="onboarding-explore-chat-btn"
            title="Explore App Offline First"
            variant="ghost"
            onPress={() => router.replace('/chat')}
          />
        </View>
      </ScrollView>

      <NetworkDiskGateSheet
        visible={Boolean(pendingGate)}
        entry={pendingGate?.entry || null}
        guard={pendingGate?.guard || null}
        networkState={pendingGate?.networkState || null}
        onClose={() => setPendingGate(null)}
        onConfirm={({ allowCellular, allowWarned }) => {
          const target = pendingGate?.entry;
          setPendingGate(null);
          if (target) {
            handleDownloadChoice(target, { allowCellular, allowWarned });
          }
        }}
      />
    </ScreenContainer>
  );
}
