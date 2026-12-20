import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CircleCheck, Gauge, TriangleAlert } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useApp } from '../context/AppContext';
import { getModelSourceLabel } from '../services/ByomService';
import { getCachedManifest } from '../services/CatalogService';
import { useTheme } from '../theme/ThemeProvider';
import { unwrapCatalogResult } from '../utils/catalogCompat';
import { fetchTelemetrySummary, pickModelCrowdMetrics } from '../utils/crowdTelemetry';
import { evaluateRamGuard } from '../utils/deviceGuard';
import { formatBytes, formatDurationMs, formatMb, formatTokPerSec } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { createModelDetailStyles } from './ModelDetailScreen.styles';

const GUARD_BADGES = {
  allow: { bgKey: 'badgeAllow', fgKey: 'badgeTextAllow', icon: CircleCheck, label: 'Fits well' },
  warn: { bgKey: 'badgeWarn', fgKey: 'badgeTextWarn', icon: Gauge, label: 'May slow your phone' },
  block: {
    bgKey: 'badgeBlock',
    fgKey: 'badgeTextBlock',
    icon: TriangleAlert,
    label: 'Too large for this phone',
  },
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
      <ScreenContainer>
        <View style={styles.scrollContent}>
          <View style={styles.hero}>
            <Text style={styles.title}>Model not found</Text>
            <Text style={styles.subtitle}>
              Refresh the signed catalog in Library to inspect this model.
            </Text>
            <AppButton title="Back to Library" onPress={() => router.back()} />
          </View>
        </View>
      </ScreenContainer>
    );
  }

  const guard = evaluateRamGuard(model.estimated_ram_mb, deviceRamMb);
  const badge = GUARD_BADGES[guard.status] || GUARD_BADGES.block;
  const guardIconColor =
    guard.status === 'allow'
      ? theme.colors.onPrimarySoft || theme.colors.primary
      : guard.status === 'warn'
        ? theme.colors.onWarningSoft || theme.colors.warning
        : theme.colors.onDangerSoft || theme.colors.danger;
  const isActive = activeModel?.id === model.id;
  const shaPreview = model.sha256 ? `${String(model.sha256).slice(0, 12)}…` : 'Verified locally';
  const lifecycleStatus = model.status || 'active';
  const sourceLabel =
    typeof getModelSourceLabel === 'function'
      ? getModelSourceLabel(model)
      : model?.source_label || 'Verified catalog';

  const handleUseModel = async () => {
    triggerHaptic('selection');
    await selectModel(model.id);
    setStatusMessage(`${model.name || model.id} is now in use.`);
  };

  return (
    <ScreenContainer>
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <Text testID="model-detail-title" style={styles.title}>
              {model.name || model.id}
            </Text>
            <Text style={styles.subtitle}>
              {model.description ||
                'On-device quantized GGUF model signature-checked before Vedok uses it.'}
            </Text>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, styles[badge.bgKey]]}>
                <Icon icon={badge.icon} size="sm" color={guardIconColor} />
                <Text style={[styles.badgeText, styles[badge.fgKey]]}>{badge.label}</Text>
              </View>
              {isActive ? (
                <View style={[styles.badge, styles.badgeAllow]}>
                  <Text style={[styles.badgeText, styles.badgeTextAllow]}>In use</Text>
                </View>
              ) : null}
              {lifecycleStatus !== 'active' ? (
                <View style={[styles.badge, styles.badgeWarn]}>
                  <Text style={[styles.badgeText, styles.badgeTextWarn]}>{lifecycleStatus}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <GroupedList label="Crowd Speed (Anonymous, Opt-In)" testID="model-detail-crowd-card">
            <View style={styles.crowdContainer}>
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
                    {crowdState.metrics.ramBucket}).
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
          </GroupedList>

          <GroupedList label="Specifications & Integrity">
            <ListRow title="Source" value={sourceLabel} />
            <ListRow title="Model ID" value={model.id} valueMono />
            <ListRow title="Quantization" value={model.quant || 'Q4_K_M'} valueMono />
            <ListRow title="Download Size" value={formatBytes(model.size_bytes)} valueMono />
            <ListRow title="Estimated Memory" value={formatMb(model.estimated_ram_mb)} valueMono />
            <ListRow
              title="Max Context"
              value={`${model.context_length || 2048} tokens`}
              valueMono
            />
            <ListRow title="License" value={model.license || 'See catalog metadata'} />
            <ListRow title="Min App Version" value={model.min_app_version || '1.0.0'} valueMono />
            <ListRow title="Fingerprint" value={shaPreview} valueMono />
          </GroupedList>

          <View style={styles.actions}>
            {installedModel ? (
              <AppButton
                testID="model-detail-use-btn"
                title={isActive ? 'Currently In Use' : 'Use This Model'}
                disabled={isActive}
                variant={isActive ? 'secondary' : 'primary'}
                onPress={handleUseModel}
              />
            ) : (
              <AppButton
                testID="model-detail-manage-btn"
                title="Back to Library to Download"
                variant="primary"
                onPress={() => router.back()}
              />
            )}
          </View>
        </ScrollView>

        <StatusToast
          placement="bottom"
          visible={Boolean(statusMessage)}
          message={statusMessage}
          tone="success"
          onDismiss={() => setStatusMessage('')}
        />
      </View>
    </ScreenContainer>
  );
}
