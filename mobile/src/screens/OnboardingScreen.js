import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { fetchSignedManifest, getCachedManifest } from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { recommendOnboardingTiers } from '../utils/deviceGuard';
import { formatBytes, formatMb } from '../utils/formatters';

export function OnboardingScreen() {
  const router = useRouter();
  const {
    deviceRamMb,
    telemetryOptIn,
    updateTelemetryOptIn,
    refreshLocalState,
    ensureActiveModelLoaded,
  } = useApp();
  const { colors, typography, spacing, radii, metrics } = useTheme();

  const [manifest, setManifest] = useState(() => getCachedManifest());
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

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
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.borderStrong,
            borderWidth: metrics.borderWidth.hairline,
            borderRadius: radii.lg,
            padding: spacing.lg,
            gap: spacing.sm,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <Text style={[typography.subtitle, { color: colors.text }]}>{title}</Text>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: colors.primarySoft,
                borderRadius: radii.pill,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
              },
            ]}
          >
            <Text style={[typography.caption, { color: colors.primary }]}>{badgeLabel}</Text>
          </View>
        </View>
        <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>{tagline}</Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Download size: {formatBytes(model.size_bytes)} · Memory needed: ~
          {formatMb(model.estimated_ram_mb)}
        </Text>
        {isBusy && (
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: colors.surfaceAlt, borderRadius: radii.pill },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(100, Math.round(progress * 100))}%`,
                  backgroundColor: colors.primary,
                  borderRadius: radii.pill,
                },
              ]}
            />
          </View>
        )}
        <AppButton
          title={isBusy ? `Downloading ${Math.round(progress * 100)}%` : `Choose ${title}`}
          loading={isBusy}
          disabled={Boolean(downloadingId) && !isBusy}
          onPress={() => handleDownloadChoice(model)}
        />
      </View>
    );
  };

  return (
    <ScreenContainer padded>
      <ScrollView
        contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.display, { color: colors.text }]}>
            Private AI, on your phone
          </Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            No accounts, no cloud chats, works in airplane mode once one brain is saved on your
            device.
          </Text>
          <View
            testID="onboarding-ram-banner"
            style={[
              styles.pill,
              {
                backgroundColor: colors.primarySoft,
                borderRadius: radii.md,
                padding: spacing.md,
              },
            ]}
          >
            <Text style={[typography.label, { color: colors.primary }]}>
              Detected phone memory: {formatMb(deviceRamMb)}
            </Text>
          </View>
        </View>

        {!manifest ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: metrics.borderWidth.hairline,
                borderRadius: radii.lg,
                padding: spacing.lg,
                gap: spacing.md,
              },
            ]}
          >
            <Text style={[typography.subtitle, { color: colors.text }]}>
              Find your best offline assistant
            </Text>
            <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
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
          <View style={{ gap: spacing.md }}>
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

        <View
          style={[
            styles.toggleRow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: metrics.borderWidth.hairline,
              borderRadius: radii.md,
              padding: spacing.md,
            },
          ]}
        >
          <View style={styles.toggleText}>
            <Text style={[typography.label, { color: colors.text }]}>
              Share anonymous speed numbers
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Optional (off by default). Never shares chats, prompts, or personal info.
            </Text>
          </View>
          <Switch
            testID="onboarding-telemetry-switch"
            value={telemetryOptIn}
            onValueChange={updateTelemetryOptIn}
            accessibilityLabel="Share anonymous speed numbers"
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>

        {error ? <Text style={[typography.label, { color: colors.danger }]}>{error}</Text> : null}

        <View style={{ gap: spacing.sm }}>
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

const styles = StyleSheet.create({
  card: {
    width: '100%',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {},
  pill: {},
  progressTrack: {
    height: 8,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleText: {
    flex: 1,
    gap: 4,
  },
});
