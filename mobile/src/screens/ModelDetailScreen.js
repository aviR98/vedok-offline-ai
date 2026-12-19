import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useApp } from '../context/AppContext';
import { getCachedManifest } from '../services/CatalogService';
import { useTheme } from '../theme/ThemeProvider';
import { unwrapCatalogResult } from '../utils/catalogCompat';
import { fetchTelemetrySummary, pickModelCrowdMetrics } from '../utils/crowdTelemetry';
import { evaluateRamGuard } from '../utils/deviceGuard';
import { formatBytes, formatDurationMs, formatMb, formatTokPerSec } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { createModelDetailStyles } from './ModelDetailScreen.styles';

const GUARD_BADGES = {
  allow: { bgKey: 'badgeAllow', fgKey: 'badgeTextAllow', label: 'Fits well' },
  warn: { bgKey: 'badgeWarn', fgKey: 'badgeTextWarn', label: 'May slow phone' },
  block: { bgKey: 'badgeBlock', fgKey: 'badgeTextBlock', label: 'Too large' },
};

export function ModelDetailScreen() {
  const { id } = useLocalSearchParams();
  const modelId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { deviceRamMb, installedModels, activeModel, selectModel } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createModelDetailStyles(theme), [theme]);

  const [crowdState, setCrowdState] = useState({ loading: true, status: 'offline', metrics: null });
  const [statusMessage, setStatusMessage] = useState('');

  const { envelope } = useMemo(() => unwrapCatalogResult(getCachedManifest()), []);
  const catalogModel = useMemo(
    () => (envelope?.payload?.models || []).find((m) => m.id === modelId) || null,
    [envelope, modelId],
  );
  const installedModel = useMemo(
    () => installedModels.find((m) => m.id === modelId) || null,
    [installedModels, modelId],
  );
  const model = catalogModel || installedModel;

  useEffect(() => {
    let active = true;
    if (!model?.id) {
      return undefined;
    }
    fetchTelemetrySummary({ modelId: model.id })
      .then((res) => {
        if (!active) return;
        const picked =
          res.status === 'ok' ? pickModelCrowdMetrics(res.buckets, model.id, model.quant) : null;
        setCrowdState({ loading: false, status: res.status, metrics: picked });
      })
      .catch(() => {
        if (active) setCrowdState({ loading: false, status: 'offline', metrics: null });
      });
    return () => {
      active = false;
    };
  }, [model?.id, model?.quant]);

  if (!model) {
    return (
      <ScreenContainer padded>
        <View style={styles.hero}>
          <Text style={styles.title}>Model not found</Text>
          <Text style={styles.subtitle}>
            Refresh the signed catalog in Models & Packs to inspect this model.
          </Text>
          <AppButton title="Back to Models" onPress={() => router.back()} />
        </View>
      </ScreenContainer>
    );
  }

  const guard = evaluateRamGuard(model.estimated_ram_mb, deviceRamMb);
  const badge = GUARD_BADGES[guard.status] || GUARD_BADGES.block;
  const isActive = activeModel?.id === model.id;
  const shaPreview = model.sha256 ? `${String(model.sha256).slice(0, 12)}…` : 'Verified locally';
  const lifecycleStatus = model.status || 'active';

  const handleUseModel = async () => {
    triggerHaptic('selection');
    await selectModel(model.id);
    setStatusMessage(`${model.name || model.id} is now active.`);
  };

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text testID="model-detail-title" style={styles.title}>
            {model.name || model.id}
          </Text>
          <Text style={styles.subtitle}>
            {model.description ||
              'On-device quantized GGUF model verified with Ed25519 signature and SHA-256 checksum.'}
          </Text>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, styles[badge.bgKey]]}>
              <Text style={[styles.badgeText, styles[badge.fgKey]]}>{badge.label}</Text>
            </View>
            {isActive ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>Active</Text>
              </View>
            ) : null}
            {lifecycleStatus !== 'active' ? (
              <View style={[styles.badge, styles.badgeWarn]}>
                <Text style={[styles.badgeText, styles.badgeTextWarn]}>{lifecycleStatus}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View testID="model-detail-crowd-card" style={styles.card}>
          <Text style={styles.cardTitle}>Crowd Speed (Anonymous, Opt-In)</Text>
          {crowdState.loading ? (
            <Text style={styles.note}>Checking anonymous telemetry summary…</Text>
          ) : crowdState.metrics ? (
            <>
              <View style={styles.kpiGrid}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Median Speed</Text>
                  <Text testID="model-detail-crowd-tps" style={styles.kpiValue}>
                    {formatTokPerSec(crowdState.metrics.medianTokensPerSec)}
                  </Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Median TTFT</Text>
                  <Text testID="model-detail-crowd-ttft" style={styles.kpiValue}>
                    {formatDurationMs(crowdState.metrics.medianTtftMs)}
                  </Text>
                </View>
              </View>
              <Text style={styles.note}>
                Based on {crowdState.metrics.sampleCount} anonymous runs (
                {crowdState.metrics.ramBucket}
                ).
              </Text>
            </>
          ) : (
            <Text testID="model-detail-crowd-fallback" style={styles.note}>
              {crowdState.status === 'offline'
                ? 'Offline or unreachable — crowd benchmarks unavailable.'
                : 'Not enough anonymous samples yet for this model.'}
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Specifications & Integrity</Text>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Model ID</Text>
            <Text style={styles.specValue}>{model.id}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Quantization</Text>
            <Text style={styles.specValue}>{model.quant || 'Q4_K_M'}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Download Size</Text>
            <Text style={styles.specValue}>{formatBytes(model.size_bytes)}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Estimated RAM</Text>
            <Text style={styles.specValue}>{formatMb(model.estimated_ram_mb)}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Max Context</Text>
            <Text style={styles.specValue}>{model.context_length || 2048} tokens</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>License</Text>
            <Text style={styles.specValue}>{model.license || 'See catalog metadata'}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Min App Version</Text>
            <Text style={styles.specValue}>{model.min_app_version || '1.0.0'}</Text>
          </View>
          <View style={styles.specRowLast}>
            <Text style={styles.specLabel}>SHA-256</Text>
            <Text style={styles.specValue}>{shaPreview}</Text>
          </View>
        </View>

        {statusMessage ? <Text style={styles.statusText}>{statusMessage}</Text> : null}

        <View style={styles.actions}>
          {installedModel ? (
            <AppButton
              testID="model-detail-use-btn"
              title={isActive ? 'Currently Active' : 'Use This Model'}
              disabled={isActive}
              variant={isActive ? 'secondary' : 'primary'}
              onPress={handleUseModel}
            />
          ) : (
            <AppButton
              testID="model-detail-manage-btn"
              title="Go to Models & Packs to Download"
              variant="primary"
              onPress={() => router.back()}
            />
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
