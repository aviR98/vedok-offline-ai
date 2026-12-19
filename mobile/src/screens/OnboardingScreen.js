import React, { useMemo, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { fetchSignedManifest, getCachedManifest } from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { recommendOnboardingTiers } from '../utils/deviceGuard';
import { formatBytes, formatMb } from '../utils/formatters';
import { createOnboardingStyles } from './OnboardingScreen.styles';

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

  const [manifest, setManifest] = useState(() => getCachedManifest());
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const progressPct = Math.min(100, Math.max(0, Math.round(progress * 100)));
  const progressFillWidth = useMemo(() => ({ width: `${progressPct}%` }), [progressPct]);

  const recommendations = useMemo(
    () => recommendOnboardingTiers(manifest?.payload?.models || [], deviceRamMb),
    [manifest, deviceRamMb],
  );

  const handleLoadOptions = async () => {
    setLoadingCatalog(true);
    setError(null);
    try {
      const signed = await fetchSignedManifest();
      setManifest(signed);
    } catch (err) {
      setError(err?.message || 'Unable to reach catalog. Check connection and try again.');
    } finally {
      setLoadingCatalog(false);
    }
  };

  const handleDownloadChoice = async (model) => {
    if (!model) return;
    setDownloadingId(model.id);
    setProgress(0);
    setError(null);
    try {
      await modelDownloader.downloadModel(model, {
        envelope: manifest,
        onProgress: ({ ratio }) => setProgress(ratio),
      });
      const { current } = await refreshLocalState();
      if (current) ensureActiveModelLoaded(current);
      router.replace('/chat');
    } catch (err) {
      setError(err?.message || 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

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
        {isBusy && (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, progressFillWidth]} />
          </View>
        )}
        <AppButton
          title={isBusy ? `Downloading ${progressPct}%` : `Choose ${title}`}
          loading={isBusy}
          disabled={Boolean(downloadingId) && !isBusy}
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
            No accounts, no cloud chats, works in airplane mode once one brain is saved on your
            device.
          </Text>
          <View testID="onboarding-ram-banner" style={styles.ramBanner}>
            <Text style={styles.ramText}>Detected phone memory: {formatMb(deviceRamMb)}</Text>
          </View>
        </View>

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
          </View>
        )}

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
    </ScreenContainer>
  );
}
