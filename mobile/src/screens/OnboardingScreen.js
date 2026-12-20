import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Activity,
  BookOpen,
  ChevronDown,
  Download,
  Languages,
  MemoryStick,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { NetworkDiskGateSheet } from '../components/NetworkDiskGateSheet';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../i18n';
import {
  fetchSignedManifestWithStatus,
  getCachedManifestWithStatus,
} from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { useTheme } from '../theme/ThemeProvider';
import { recommendOnboardingTiers } from '../utils/deviceGuard';
import { formatBytes, formatMb } from '../utils/formatters';
import { createOnboardingStyles } from './OnboardingScreen.styles';

function formatShortModelName(name) {
  return String(name || '').replace(/\s+Instruct$/i, '');
}

function formatEtaLabel(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds < 60) return `${Math.ceil(seconds)} sec`;
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} min`;
}

export function OnboardingScreen() {
  const router = useRouter();
  const {
    deviceRamMb,
    telemetryOptIn,
    updateTelemetryOptIn,
    refreshLocalState,
    ensureActiveModelLoaded,
  } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createOnboardingStyles(theme), [theme]);
  const { t, language, setLanguage, isRtl, currentLanguageMeta, languages } = useTranslation();

  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const initialCache = useMemo(() => getCachedManifestWithStatus(), []);
  const [manifest, setManifest] = useState(initialCache.envelope);
  const [catalogStatus, setCatalogStatus] = useState(
    initialCache.envelope ? initialCache.status : 'idle',
  );
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState({
    bytesWritten: 0,
    totalBytes: 0,
    ratio: 0,
    etaSeconds: null,
  });
  const [toastError, setToastError] = useState(null);
  const [pendingGate, setPendingGate] = useState(null);
  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);

  const recommendations = useMemo(
    () => recommendOnboardingTiers(manifest?.payload?.models || [], deviceRamMb),
    [manifest, deviceRamMb],
  );

  const modelChoices = useMemo(() => {
    const items = [];
    if (recommendations.fast) {
      items.push({
        tier: 'fast',
        model: recommendations.fast,
        title: t('onboarding.fastTitle'),
        description: t('onboarding.fastDesc'),
        badge: t('onboarding.recommendedBadge'),
      });
    }
    if (recommendations.smart && recommendations.smart.id !== recommendations.fast?.id) {
      items.push({
        tier: 'smart',
        model: recommendations.smart,
        title: t('onboarding.smartTitle'),
        description: t('onboarding.smartDesc'),
        badge: null,
      });
    }
    return items;
  }, [recommendations.fast, recommendations.smart, t]);

  const selectedModel = useMemo(() => {
    if (modelChoices.length === 0) return null;
    if (selectedModelId) {
      const found = modelChoices.find((item) => item.model.id === selectedModelId);
      if (found) return found.model;
    }
    return modelChoices[0].model;
  }, [modelChoices, selectedModelId]);

  const handleLoadOptions = useCallback(
    async ({ silentOffline = false } = {}) => {
      setLoadingCatalog(true);
      setToastError(null);
      try {
        const result = await fetchSignedManifestWithStatus();
        setManifest(result.envelope);
        setCatalogStatus(result.status);
        if (result.status === 'invalid_sig') {
          setToastError(result.reason || t('onboarding.invalidSigFallback'));
        }
      } catch (err) {
        setCatalogStatus((prev) => (prev === 'stale_offline' ? prev : 'offline'));
        if (!silentOffline && err?.message) {
          setToastError(err.message);
        }
      } finally {
        setLoadingCatalog(false);
      }
    },
    [t],
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!mounted) return;
      await handleLoadOptions({ silentOffline: true });
    })();
    return () => {
      mounted = false;
    };
  }, [handleLoadOptions]);

  const handleDownloadChoice = async (
    model,
    { allowCellular = false, allowWarned = false } = {},
  ) => {
    if (!model) return;
    setDownloadingId(model.id);
    setDownloadProgress({
      bytesWritten: 0,
      totalBytes: model.size_bytes || 0,
      ratio: 0,
      etaSeconds: null,
    });
    setToastError(null);
    try {
      const result = await modelDownloader.downloadModel(model, {
        envelope: catalogStatus === 'fresh' ? manifest : null,
        allowCellular,
        allowWarned,
        onProgress: (payload) => {
          setDownloadProgress({
            bytesWritten: payload?.bytesWritten ?? 0,
            totalBytes: payload?.totalBytes ?? model.size_bytes ?? 0,
            ratio: payload?.ratio ?? 0,
            etaSeconds: payload?.etaSeconds ?? null,
          });
        },
      });
      if (result?.canceled || result?.paused) {
        return;
      }
      const { current } = await refreshLocalState();
      if (current) ensureActiveModelLoaded(current);
      router.replace('/(tabs)/chat');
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
        setToastError(err?.message || 'Download failed.');
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCancelDownload = useCallback(async () => {
    if (!downloadingId) return;
    try {
      await modelDownloader.cancelDownload(downloadingId);
    } finally {
      setDownloadingId(null);
      setDownloadProgress({
        bytesWritten: 0,
        totalBytes: 0,
        ratio: 0,
        etaSeconds: null,
      });
    }
  }, [downloadingId]);

  const progressPct = Math.min(100, Math.max(0, Math.round((downloadProgress.ratio || 0) * 100)));

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="onboarding-screen" style={styles.root}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Quiet Brand Header */}
          <View
            testID="onboarding-brand-header"
            style={[styles.brandHeader, isRtl && styles.rtlRow]}
          >
            <Icon icon={BookOpen} size="lg" color={theme.colors.primary} />
            <Text style={styles.brandWordmark}>{t('onboarding.brand')}</Text>
          </View>

          {/* 2. Compact i18n Language Picker */}
          <Pressable
            testID="onboarding-language-picker"
            accessibilityRole="button"
            accessibilityLabel={t('onboarding.chooseLanguage')}
            onPress={() => setLanguageSheetOpen(true)}
            style={({ pressed }) => [
              styles.langPickerRow,
              isRtl && styles.rtlRow,
              pressed && styles.langPickerPressed,
            ]}
          >
            <View style={[styles.langPickerLeft, isRtl && styles.rtlRow]}>
              <Icon icon={Languages} size="sm" color={theme.colors.primary} />
              <Text style={[styles.langPickerLabel, isRtl && styles.rtlText]}>
                {t('onboarding.langLabel')}
              </Text>
            </View>
            <View style={[styles.langPickerRight, isRtl && styles.rtlRow]}>
              <Text testID="onboarding-language-value" style={styles.langPickerValue}>
                {currentLanguageMeta.label}
              </Text>
              <Icon icon={ChevronDown} size="sm" color={mutedColor} />
            </View>
          </Pressable>

          {/* 3. Title Block */}
          <View testID="onboarding-title-block" style={styles.titleBlock}>
            <Text
              testID="onboarding-hero-title"
              style={[styles.heroTitle, isRtl && styles.rtlText]}
            >
              {t('onboarding.heroTitle')}
            </Text>
            <Text testID="onboarding-hero-body" style={[styles.heroBody, isRtl && styles.rtlText]}>
              {t('onboarding.heroBody')}
            </Text>
            <View testID="onboarding-ram-line" style={[styles.memoryRow, isRtl && styles.rtlRow]}>
              <View style={styles.memoryIconWrap}>
                <Icon icon={MemoryStick} size="sm" color={mutedColor} />
              </View>
              <Text style={[styles.memoryText, isRtl && styles.rtlText]}>
                {t('onboarding.memoryNote', { ram: formatMb(deviceRamMb) })}
              </Text>
            </View>
          </View>

          {/* 4. Recommended Models Inset List or Offline/Loading State */}
          {modelChoices.length > 0 ? (
            <View style={styles.sectionBlock}>
              <GroupedList
                testID="onboarding-models-list"
                label={t('onboarding.recommendedHeading')}
              >
                {modelChoices.map((choice) => {
                  const isSelected = selectedModel?.id === choice.model.id;
                  const isDownloadingThis = downloadingId === choice.model.id;
                  const totalBytes = downloadProgress.totalBytes || choice.model.size_bytes || 0;
                  const etaLabel = formatEtaLabel(downloadProgress.etaSeconds);
                  const progressLabel = etaLabel
                    ? t('onboarding.downloadingEta', {
                        downloaded: formatBytes(downloadProgress.bytesWritten),
                        total: formatBytes(totalBytes),
                        eta: etaLabel,
                      })
                    : t('onboarding.downloadingProgress', {
                        downloaded: formatBytes(downloadProgress.bytesWritten),
                        total: formatBytes(totalBytes),
                      });

                  return (
                    <Pressable
                      key={choice.model.id}
                      testID={`onboarding-model-${choice.tier}`}
                      accessibilityRole="radio"
                      accessibilityState={{
                        checked: isSelected,
                        disabled: Boolean(downloadingId),
                      }}
                      disabled={Boolean(downloadingId)}
                      onPress={() => setSelectedModelId(choice.model.id)}
                      style={({ pressed }) => [
                        styles.modelRow,
                        isSelected && styles.modelRowSelected,
                        isRtl && styles.rtlRow,
                        pressed && !downloadingId && styles.modelRowPressed,
                      ]}
                    >
                      <View
                        style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}
                        accessibilityElementsHidden
                      >
                        {isSelected ? <View style={styles.radioInner} /> : null}
                      </View>
                      <View style={styles.modelContent}>
                        <View style={[styles.modelTitleRow, isRtl && styles.rtlRow]}>
                          <Text style={[styles.modelTitle, isRtl && styles.rtlText]}>
                            {choice.title}
                          </Text>
                          {choice.badge ? (
                            <View
                              style={[
                                styles.recommendedBadge,
                                !isSelected && styles.recommendedBadgeUnselected,
                              ]}
                            >
                              <Text style={styles.recommendedBadgeText}>{choice.badge}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={[styles.modelName, isRtl && styles.rtlText]}>
                          {choice.model.name}
                        </Text>
                        <Text style={[styles.modelDesc, isRtl && styles.rtlText]}>
                          {choice.description}
                        </Text>
                        {isDownloadingThis ? (
                          <View testID="onboarding-progress-wrap" style={styles.progressWrap}>
                            <View testID="onboarding-progress-track" style={styles.progressTrack}>
                              <View
                                testID="onboarding-progress-fill"
                                style={[styles.progressFill, styles[`fill${progressPct}`]]}
                              />
                            </View>
                            <Text
                              testID="onboarding-download-progress-text"
                              style={[styles.modelMeta, isRtl && styles.rtlText]}
                            >
                              {progressLabel}
                            </Text>
                          </View>
                        ) : (
                          <Text style={[styles.modelMeta, isRtl && styles.rtlText]}>
                            {t('onboarding.modelMeta', {
                              size: formatBytes(choice.model.size_bytes),
                              ram: formatMb(choice.model.estimated_ram_mb),
                            })}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </GroupedList>
            </View>
          ) : loadingCatalog ? (
            <View testID="onboarding-loading" style={styles.stateBlock}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.offlineBody}>{t('onboarding.checkingOptions')}</Text>
            </View>
          ) : (
            <View testID="onboarding-no-connection" style={styles.stateBlock}>
              <Icon icon={WifiOff} size="xl" color={mutedColor} />
              <Text style={[styles.offlineTitle, isRtl && styles.rtlText]}>
                {t('onboarding.offlineTitle')}
              </Text>
              <Text style={[styles.offlineBody, isRtl && styles.rtlText]}>
                {t('onboarding.offlineBody')}
              </Text>
              <AppButton
                testID="onboarding-try-again-btn"
                variant="secondary"
                title={t('onboarding.tryAgain')}
                icon={<Icon icon={RefreshCw} size="md" color={theme.colors.text} />}
                loading={loadingCatalog}
                onPress={() => handleLoadOptions()}
              />
            </View>
          )}

          {/* 5. Privacy Row */}
          <View style={styles.sectionBlock}>
            <GroupedList testID="onboarding-privacy-group">
              <ListRow
                testID="onboarding-telemetry-row"
                icon={Activity}
                title={t('onboarding.privacyTitle')}
                subtitle={t('onboarding.privacySubtitle')}
                switchProps={{
                  testID: 'onboarding-telemetry-switch',
                  value: telemetryOptIn,
                  onValueChange: updateTelemetryOptIn,
                  accessibilityLabel: t('onboarding.privacyTitle'),
                }}
              />
            </GroupedList>
          </View>
        </ScrollView>

        {/* 6. Bottom Pinned Action Area */}
        <View testID="onboarding-footer" style={styles.footer}>
          {downloadingId ? (
            <AppButton
              testID="onboarding-cancel-download-btn"
              variant="secondary"
              title={t('onboarding.cancelDownload')}
              onPress={handleCancelDownload}
              style={styles.fullWidthBtn}
            />
          ) : selectedModel ? (
            <AppButton
              testID="onboarding-download-btn"
              variant="primary"
              title={t('onboarding.downloadButton', {
                name: formatShortModelName(selectedModel.name),
                size: formatBytes(selectedModel.size_bytes),
              })}
              icon={<Icon icon={Download} size="md" color={onPrimaryColor} />}
              onPress={() => handleDownloadChoice(selectedModel)}
              style={styles.fullWidthBtn}
            />
          ) : null}

          <AppButton
            testID="onboarding-browse-models-btn"
            variant="ghost"
            title={t('onboarding.browseAllModels')}
            onPress={() => router.push('/(tabs)/library')}
            style={styles.tertiaryBtn}
          />

          <View testID="onboarding-sig-note" style={[styles.sigRow, isRtl && styles.rtlRow]}>
            <Icon icon={ShieldCheck} size={14} color={mutedColor} />
            <Text style={[styles.sigText, isRtl && styles.rtlText]}>{t('onboarding.sigNote')}</Text>
          </View>
        </View>

        <StatusToast
          visible={Boolean(toastError)}
          message={toastError}
          tone="warning"
          placement="bottom"
          onDismiss={() => setToastError(null)}
          testID="onboarding-status-toast"
        />
      </View>

      <AppSheet
        visible={languageSheetOpen}
        title={t('onboarding.chooseLanguage')}
        onClose={() => setLanguageSheetOpen(false)}
        testID="onboarding-language-sheet"
      >
        <GroupedList>
          {languages.map((item) => {
            const active = item.code === language;
            const subtitleText =
              item.code === 'en'
                ? t('languages.defaultBuiltIn')
                : item.isRtl
                  ? t('languages.appUiBuiltInRtl')
                  : t('languages.appUiBuiltIn');
            return (
              <ListRow
                key={item.code}
                testID={`onboarding-lang-${item.code}`}
                title={item.label}
                subtitle={subtitleText}
                selected={active}
                checkmark={active}
                onPress={() => {
                  setLanguage(item.code);
                  setLanguageSheetOpen(false);
                }}
              />
            );
          })}
        </GroupedList>
      </AppSheet>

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
