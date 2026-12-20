import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import {
  BookOpen,
  Check,
  CircleCheck,
  Cpu,
  Download,
  FileUp,
  Gauge,
  HardDrive,
  HeartPulse,
  Info,
  MemoryStick,
  RefreshCw,
  ShieldCheck,
  Sigma,
  Square,
  Trash2,
  TriangleAlert,
  WifiOff,
  Wrench,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { DownloadManagerSheet } from '../components/DownloadManagerSheet';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { NetworkDiskGateSheet } from '../components/NetworkDiskGateSheet';
import { ScreenContainer } from '../components/ScreenContainer';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatusToast } from '../components/StatusToast';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../i18n';
import { getModelSourceLabel } from '../services/ByomService';
import {
  fetchSignedManifestWithStatus,
  fetchSignedPacksWithStatus,
  formatCatalogAge,
  getCachedManifestWithStatus,
  getCachedPacksWithStatus,
} from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { ICON } from '../theme/metrics';
import { useTheme } from '../theme/ThemeProvider';
import { fetchTelemetrySummary, pickModelCrowdMetrics } from '../utils/crowdTelemetry';
import { evaluateRamGuard } from '../utils/deviceGuard';
import { formatBytes, formatDurationMs, formatMb, formatTokPerSec } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { createModelsStyles } from './ModelsScreen.styles';

const GUARD_META = {
  allow: { icon: CircleCheck, label: 'Fits well', textStyle: 'guardTextAllow' },
  warn: { icon: Gauge, label: 'May slow your phone', textStyle: 'guardTextWarn' },
  block: { icon: TriangleAlert, label: 'Too large for this phone', textStyle: 'guardTextBlock' },
};

function getPackIcon(pack) {
  const id = String(pack?.id || '').toLowerCase();
  const title = String(pack?.title || '').toLowerCase();
  if (id.includes('first-aid') || id === 'fa' || title.includes('first aid')) {
    return HeartPulse;
  }
  if (id.includes('student') || id.includes('formula') || title.includes('formula')) {
    return Sigma;
  }
  if (id.includes('basics') || id.includes('offline') || title.includes('basics')) {
    return Wrench;
  }
  return BookOpen;
}

function clampPct(ratio) {
  const pct = Math.round((Number.isFinite(ratio) ? ratio : 0) * 100);
  return Math.min(100, Math.max(0, pct));
}

function resolveModelSourceLabel(model) {
  if (typeof getModelSourceLabel === 'function') {
    return getModelSourceLabel(model);
  }
  return model?.source_label || 'Verified catalog';
}

export function ModelsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const {
    deviceRamMb,
    installedModels,
    activeModel,
    installedPacks,
    refreshLocalState,
    selectModel,
    deleteArtifact,
  } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createModelsStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const segmentOptions = useMemo(
    () => [
      { value: 'models', label: t('library.modelsTab') },
      { value: 'packs', label: t('library.packsTab') },
    ],
    [t],
  );

  const [activeSegment, setActiveSegment] = useState('models');
  const [manifestState, setManifestState] = useState(() => getCachedManifestWithStatus());
  const [packsState, setPacksState] = useState(() => getCachedPacksWithStatus());
  const [crowdBuckets, setCrowdBuckets] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState({
    ratio: 0,
    bytesWritten: 0,
    totalBytes: 0,
  });
  const [toast, setToast] = useState({ message: '', tone: 'success' });
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [downloadsVisible, setDownloadsVisible] = useState(false);
  const [gateState, setGateState] = useState({
    visible: false,
    entry: null,
    kind: 'model',
    guard: null,
    networkState: null,
  });

  const manifest = manifestState?.envelope || null;
  const packsEnvelope = packsState?.envelope || null;
  const isStaleCatalog =
    manifestState?.status === 'stale_offline' || packsState?.status === 'stale_offline';
  const staleAgeLabel = formatCatalogAge(
    manifestState?.status === 'stale_offline'
      ? manifestState?.fetchedAt
      : packsState?.status === 'stale_offline'
        ? packsState?.fetchedAt
        : manifestState?.fetchedAt || packsState?.fetchedAt,
  );

  useEffect(() => {
    let active = true;
    fetchTelemetrySummary()
      .then((res) => {
        if (active && res.status === 'ok') {
          setCrowdBuckets(res.buckets);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const installedModelIds = useMemo(
    () => new Set(installedModels.map((m) => m.id)),
    [installedModels],
  );
  const installedPackIds = useMemo(
    () => new Set(installedPacks.map((p) => p.id)),
    [installedPacks],
  );

  const catalogModels = useMemo(() => manifest?.payload?.models || [], [manifest]);
  const catalogById = useMemo(() => {
    const map = new Map();
    for (const entry of catalogModels) {
      map.set(entry.id, entry);
    }
    return map;
  }, [catalogModels]);

  const installedModelsView = useMemo(() => {
    return installedModels.map((model) => {
      const cat = catalogById.get(model.id);
      return cat ? { ...cat, ...model } : model;
    });
  }, [installedModels, catalogById]);

  const availableModelsView = useMemo(
    () => catalogModels.filter((model) => !installedModelIds.has(model.id)),
    [catalogModels, installedModelIds],
  );

  const packsList = useMemo(
    () => packsEnvelope?.payload?.packs || installedPacks,
    [packsEnvelope, installedPacks],
  );

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone });
  };

  const handleRefreshCatalog = async () => {
    setRefreshing(true);
    triggerHaptic('light');
    try {
      const [m, p] = await Promise.all([
        fetchSignedManifestWithStatus({ forceRefresh: true }),
        fetchSignedPacksWithStatus({ forceRefresh: true }),
      ]);
      setManifestState(m);
      setPacksState(p);
      if (m.status === 'stale_offline' || p.status === 'stale_offline') {
        const staleAt = m.status === 'stale_offline' ? m.fetchedAt : p.fetchedAt;
        showToast(`Offline · showing verified cache (${formatCatalogAge(staleAt)}).`, 'warning');
      } else {
        showToast('Signed catalogs verified.', 'success');
      }
    } catch (err) {
      showToast(err?.message || 'Could not refresh catalogs (offline?).', 'warning');
    } finally {
      setRefreshing(false);
    }
  };

  const runDownload = async (entry, kind, { allowWarned = false, allowCellular = false } = {}) => {
    setBusyId(entry.id);
    setDownloadProgress({ ratio: 0, bytesWritten: 0, totalBytes: entry.size_bytes || 0 });
    try {
      const res = await modelDownloader.downloadArtifact({
        entry,
        kind,
        envelope: kind === 'pack' ? packsEnvelope : manifest,
        allowWarned,
        allowCellular,
        onProgress: ({ ratio, bytesWritten, totalBytes }) =>
          setDownloadProgress({
            ratio: ratio || 0,
            bytesWritten: bytesWritten || 0,
            totalBytes: totalBytes || entry.size_bytes || 0,
          }),
      });
      if (res?.canceled) {
        showToast(`Canceled ${entry.name || entry.title}.`, 'warning');
        return;
      }
      await refreshLocalState();
      triggerHaptic('success');
      showToast(`${entry.name || entry.title} verified and saved offline.`, 'success');
    } catch (err) {
      if (err?.code === 'RAM_WARN_CONFIRM_REQUIRED' || err?.code === 'CELLULAR_CONFIRM_REQUIRED') {
        setGateState({
          visible: true,
          entry,
          kind,
          guard: err.guard || null,
          networkState: err.network || null,
        });
      } else {
        showToast(err?.message || 'Download failed.', 'danger');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleStopDownload = async (id) => {
    triggerHaptic('warning');
    try {
      await modelDownloader.cancelDownload(id);
      setBusyId(null);
      showToast('Download stopped.', 'warning');
    } catch (err) {
      showToast(err?.message || 'Unable to stop download.', 'danger');
    }
  };

  const handleGateConfirm = async ({ allowCellular, allowWarned }) => {
    const target = gateState;
    setGateState({ visible: false, entry: null, kind: 'model', guard: null, networkState: null });
    if (target.entry) {
      await runDownload(target.entry, target.kind, { allowCellular, allowWarned });
    }
  };

  const requestDelete = (entry, kind) => {
    triggerHaptic('warning');
    setPendingDelete({
      id: entry.id,
      kind,
      label: entry.name || entry.title || entry.id,
      sizeBytes: entry.diskBytes || entry.size_bytes || 0,
      isActive: kind === 'model' && activeModel?.id === entry.id,
    });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteArtifact({ id: pendingDelete.id, kind: pendingDelete.kind });
      triggerHaptic('success');
      const fallbackNote = result?.fallbackModel
        ? ` Switched active model to ${result.fallbackModel.name}.`
        : '';
      showToast(`Removed ${pendingDelete.label}.${fallbackNote}`, 'success');
      setPendingDelete(null);
    } catch (err) {
      showToast(err?.message || 'Unable to delete artifact.', 'danger');
    } finally {
      setDeleting(false);
    }
  };

  const freeDiskBytes =
    typeof Paths?.availableDiskSpace === 'number' ? Paths.availableDiskSpace : null;
  const memoryFact = `${formatMb(deviceRamMb)} memory · ${
    freeDiskBytes !== null ? formatBytes(freeDiskBytes) : '—'
  } free on this phone`;

  const verifiedFooter = (
    <View style={styles.footerRow}>
      <Icon icon={ShieldCheck} size="sm" color={mutedColor} />
      <Text style={styles.footerText}>
        Every download is signature-checked and verified before Vedok uses it.
      </Text>
    </View>
  );

  return (
    <ScreenContainer edges={['left', 'right']}>
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefreshCatalog}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
        >
          <View style={styles.headerRow}>
            <Text accessibilityRole="header" testID="library-title" style={styles.largeTitle}>
              {t('library.title')}
            </Text>
            <View style={styles.headerIcons}>
              <Pressable
                testID="models-refresh-btn"
                accessibilityRole="button"
                accessibilityLabel="Check for updates"
                accessibilityState={{ busy: refreshing }}
                disabled={refreshing}
                onPress={handleRefreshCatalog}
                style={({ pressed }) => [
                  styles.headerIconBtn,
                  pressed && styles.headerIconBtnPressed,
                ]}
              >
                <Icon icon={RefreshCw} size="lg" color={theme.colors.text} />
              </Pressable>
              <Pressable
                testID="models-open-storage-btn"
                accessibilityRole="button"
                accessibilityLabel="Storage"
                onPress={() => router.push('/storage')}
                style={({ pressed }) => [
                  styles.headerIconBtn,
                  pressed && styles.headerIconBtnPressed,
                ]}
              >
                <Icon icon={HardDrive} size="lg" color={theme.colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={styles.controlsBlock}>
            <SegmentedControl
              testID="library-segment-control"
              accessibilityLabel="Library sections"
              options={segmentOptions}
              value={activeSegment}
              onChange={setActiveSegment}
            />

            <View style={styles.factRow}>
              <Icon icon={MemoryStick} size="sm" color={mutedColor} />
              <Text testID="library-memory-fact" style={styles.factText}>
                {memoryFact}
              </Text>
            </View>

            {isStaleCatalog ? (
              <View testID="models-stale-badge" style={styles.staleNotice}>
                <Icon
                  icon={WifiOff}
                  size="sm"
                  color={theme.colors.onWarningSoft || theme.colors.warning}
                />
                <Text style={styles.staleNoticeText}>Offline · verified {staleAgeLabel}</Text>
              </View>
            ) : null}
          </View>

          {activeSegment === 'models' ? (
            <View style={styles.sectionsStack}>
              <GroupedList label={t('library.onThisPhone')} testID="models-installed-group">
                {installedModelsView.length === 0 ? (
                  <ListRow
                    icon={Cpu}
                    iconColor={mutedColor}
                    title="No models on this phone"
                    subtitle="Download a model below to run Vedok offline."
                    titleTone="muted"
                  />
                ) : (
                  installedModelsView.map((model) => {
                    const isActive = activeModel?.id === model.id;
                    const sourceLabel = resolveModelSourceLabel(model);
                    const crowd = pickModelCrowdMetrics(crowdBuckets, model.id, model.quant);

                    return (
                      <ListRow
                        key={model.id}
                        testID={`model-detail-link-${model.id}`}
                        icon={Cpu}
                        title={model.name || model.id}
                        onPress={() => router.push(`/models/${model.id}`)}
                        trailing={
                          isActive ? (
                            <View testID={`model-in-use-${model.id}`} style={styles.inUsePill}>
                              <Icon
                                icon={Check}
                                size="sm"
                                color={theme.colors.onPrimarySoft || theme.colors.primary}
                              />
                              <Text style={styles.inUseText}>In use</Text>
                            </View>
                          ) : (
                            <View style={styles.trailingCluster}>
                              <Pressable
                                testID={`use-model-${model.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`Use ${model.name || model.id}`}
                                onPress={() => {
                                  triggerHaptic('selection');
                                  selectModel(model.id);
                                }}
                                style={({ pressed }) => [
                                  styles.usePillBtn,
                                  pressed && styles.usePillBtnPressed,
                                ]}
                              >
                                <Text style={styles.usePillText}>Use</Text>
                              </Pressable>
                              <Pressable
                                testID={`delete-model-${model.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`Remove ${model.name || model.id}`}
                                onPress={() => requestDelete(model, 'model')}
                                style={({ pressed }) => [
                                  styles.iconActionBtn,
                                  pressed && styles.iconActionBtnPressed,
                                ]}
                              >
                                <Icon icon={Trash2} size="md" color={mutedColor} />
                              </Pressable>
                            </View>
                          )
                        }
                      >
                        <View style={styles.metaStack}>
                          <Text style={styles.metaMono}>
                            {model.quant || 'Q4_K_M'} · {formatBytes(model.size_bytes)} · ~
                            {formatMb(model.estimated_ram_mb)} memory
                          </Text>
                          <Text testID={`model-source-${model.id}`} style={styles.sourceText}>
                            {sourceLabel}
                          </Text>
                          {crowd ? (
                            <Text testID={`model-crowd-${model.id}`} style={styles.crowdText}>
                              Crowd median: {formatTokPerSec(crowd.medianTokensPerSec)} · TTFT{' '}
                              {formatDurationMs(crowd.medianTtftMs)} ({crowd.sampleCount} runs)
                            </Text>
                          ) : null}
                        </View>
                      </ListRow>
                    );
                  })
                )}
              </GroupedList>

              <GroupedList
                label={t('library.available')}
                footer={verifiedFooter}
                testID="models-available-group"
              >
                {availableModelsView.length === 0 ? (
                  <ListRow
                    icon={CircleCheck}
                    iconColor={theme.colors.primary}
                    title="All catalog models installed"
                    subtitle="Check for updates or add a model from a URL below."
                  />
                ) : (
                  availableModelsView.map((model) => {
                    const guard = evaluateRamGuard(model.estimated_ram_mb, deviceRamMb);
                    const guardInfo = GUARD_META[guard.status] || GUARD_META.block;
                    const isBlocked = guard.status === 'block';
                    const isBusy = busyId === model.id;
                    const pct = clampPct(downloadProgress.ratio);
                    const guardIconColor =
                      guard.status === 'allow'
                        ? theme.colors.primary
                        : guard.status === 'warn'
                          ? theme.colors.warning
                          : theme.colors.danger;
                    const otherDownloadBusy = Boolean(busyId) && !isBusy;
                    const downloadDisabled = isBlocked || otherDownloadBusy;

                    return (
                      <View key={model.id} style={styles.rowWrap}>
                        <ListRow
                          testID={`model-detail-link-${model.id}`}
                          icon={Cpu}
                          iconColor={isBlocked ? mutedColor : theme.colors.text}
                          title={model.name || model.id}
                          titleTone={isBlocked ? 'muted' : 'default'}
                          onPress={() => router.push(`/models/${model.id}`)}
                          trailing={
                            isBusy ? (
                              <Pressable
                                testID={`stop-download-${model.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`Stop downloading ${model.name || model.id}`}
                                onPress={() => handleStopDownload(model.id)}
                                style={({ pressed }) => [
                                  styles.iconActionBtn,
                                  pressed && styles.iconActionBtnPressed,
                                ]}
                              >
                                <Square
                                  size={ICON.md}
                                  color={theme.colors.text}
                                  fill={theme.colors.text}
                                  strokeWidth={ICON.stroke}
                                />
                              </Pressable>
                            ) : (
                              <Pressable
                                testID={`download-model-${model.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={
                                  isBlocked
                                    ? `${model.name || model.id} too large`
                                    : `Download ${model.name || model.id}`
                                }
                                disabled={downloadDisabled}
                                onPress={() => runDownload(model, 'model')}
                                style={({ pressed }) => [
                                  styles.downloadBtn,
                                  pressed && !downloadDisabled && styles.downloadBtnPressed,
                                  downloadDisabled && styles.downloadBtnDisabled,
                                ]}
                              >
                                <Icon
                                  icon={Download}
                                  size="lg"
                                  color={isBlocked ? mutedColor : theme.colors.primary}
                                />
                              </Pressable>
                            )
                          }
                        >
                          <View style={styles.metaStack}>
                            <Text style={styles.metaMono}>
                              {formatBytes(model.size_bytes)} · ~{formatMb(model.estimated_ram_mb)}{' '}
                              memory
                            </Text>
                            {isBusy ? (
                              <Text
                                testID={`download-progress-text-${model.id}`}
                                style={styles.metaMono}
                              >
                                {formatBytes(downloadProgress.bytesWritten)} of{' '}
                                {formatBytes(downloadProgress.totalBytes || model.size_bytes)}
                              </Text>
                            ) : (
                              <View style={styles.guardLine}>
                                <Icon icon={guardInfo.icon} size="sm" color={guardIconColor} />
                                <Text style={styles[guardInfo.textStyle]}>{guardInfo.label}</Text>
                              </View>
                            )}
                          </View>
                        </ListRow>
                        {isBusy ? (
                          <View
                            testID={`download-progress-bar-${model.id}`}
                            style={styles.progressTrack}
                          >
                            <View style={[styles.progressFill, styles[`progress${pct}`]]} />
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </GroupedList>

              <GroupedList label="Custom & queue" testID="models-custom-group">
                <ListRow
                  testID="models-open-byom-btn"
                  icon={FileUp}
                  title="Download from URL / Import .gguf"
                  subtitle="Bring your own HTTPS model link or local GGUF file"
                  chevron
                  onPress={() => router.push('/models/import')}
                />
                <ListRow
                  testID="models-open-downloads-btn"
                  icon={Download}
                  title="Downloads & Queue"
                  subtitle="Pause, resume, or inspect interrupted downloads"
                  chevron
                  onPress={() => setDownloadsVisible(true)}
                />
              </GroupedList>
            </View>
          ) : (
            <View style={styles.sectionsStack}>
              <GroupedList
                label={t('library.packsTab')}
                footer={verifiedFooter}
                testID="packs-group"
              >
                {packsList.length === 0 ? (
                  <ListRow
                    icon={BookOpen}
                    iconColor={mutedColor}
                    title="No Life Packs loaded"
                    subtitle="Check for updates to load verified offline knowledge packs."
                    titleTone="muted"
                  />
                ) : (
                  packsList.map((pack) => {
                    const installed = installedPackIds.has(pack.id);
                    const isBusy = busyId === pack.id;
                    const pct = clampPct(downloadProgress.ratio);
                    const PackIcon = getPackIcon(pack);
                    const otherDownloadBusy = Boolean(busyId) && !isBusy;

                    return (
                      <View key={pack.id} style={styles.rowWrap}>
                        <ListRow
                          testID={
                            installed ? `pack-browse-btn-${pack.id}` : `pack-detail-link-${pack.id}`
                          }
                          icon={PackIcon}
                          title={pack.title || pack.id}
                          subtitle={pack.summary}
                          onPress={() =>
                            installed
                              ? router.push({
                                  pathname: '/packs/reader',
                                  params: { packId: pack.id },
                                })
                              : router.push(`/packs/${pack.id}`)
                          }
                          trailing={
                            installed ? (
                              <View style={styles.trailingCluster}>
                                <View
                                  testID={`pack-installed-badge-${pack.id}`}
                                  style={styles.inUsePill}
                                >
                                  <Text style={styles.inUseText}>Installed</Text>
                                </View>
                                <Pressable
                                  testID={`pack-detail-link-${pack.id}`}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${pack.title || pack.id} details`}
                                  onPress={() => router.push(`/packs/${pack.id}`)}
                                  style={({ pressed }) => [
                                    styles.iconActionBtn,
                                    pressed && styles.iconActionBtnPressed,
                                  ]}
                                >
                                  <Icon icon={Info} size="md" color={mutedColor} />
                                </Pressable>
                                <Pressable
                                  testID={`delete-pack-${pack.id}`}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Remove ${pack.title || pack.id}`}
                                  onPress={() => requestDelete(pack, 'pack')}
                                  style={({ pressed }) => [
                                    styles.iconActionBtn,
                                    pressed && styles.iconActionBtnPressed,
                                  ]}
                                >
                                  <Icon icon={Trash2} size="md" color={mutedColor} />
                                </Pressable>
                              </View>
                            ) : isBusy ? (
                              <Pressable
                                testID={`stop-download-${pack.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`Stop downloading ${pack.title || pack.id}`}
                                onPress={() => handleStopDownload(pack.id)}
                                style={({ pressed }) => [
                                  styles.iconActionBtn,
                                  pressed && styles.iconActionBtnPressed,
                                ]}
                              >
                                <Square
                                  size={ICON.md}
                                  color={theme.colors.text}
                                  fill={theme.colors.text}
                                  strokeWidth={ICON.stroke}
                                />
                              </Pressable>
                            ) : (
                              <Pressable
                                testID={`download-pack-${pack.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`Download ${pack.title || pack.id}`}
                                disabled={otherDownloadBusy}
                                onPress={() => runDownload(pack, 'pack')}
                                style={({ pressed }) => [
                                  styles.downloadBtn,
                                  pressed && !otherDownloadBusy && styles.downloadBtnPressed,
                                  otherDownloadBusy && styles.downloadBtnDisabled,
                                ]}
                              >
                                <Icon icon={Download} size="lg" color={theme.colors.primary} />
                              </Pressable>
                            )
                          }
                        >
                          <View style={styles.metaStack}>
                            <Text style={styles.metaMono}>
                              {formatBytes(pack.size_bytes)}
                              {pack.recommended_model_id
                                ? ` · Best with ${pack.recommended_model_id}`
                                : ''}
                            </Text>
                            {isBusy ? (
                              <Text
                                testID={`download-progress-text-${pack.id}`}
                                style={styles.metaMono}
                              >
                                {formatBytes(downloadProgress.bytesWritten)} of{' '}
                                {formatBytes(downloadProgress.totalBytes || pack.size_bytes)}
                              </Text>
                            ) : null}
                          </View>
                        </ListRow>
                        {isBusy ? (
                          <View
                            testID={`download-progress-bar-${pack.id}`}
                            style={styles.progressTrack}
                          >
                            <View style={[styles.progressFill, styles[`progress${pct}`]]} />
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </GroupedList>
            </View>
          )}
        </ScrollView>

        <StatusToast
          testID="models-status-toast"
          visible={Boolean(toast.message)}
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast({ message: '', tone: 'success' })}
        />

        <DownloadManagerSheet
          visible={downloadsVisible}
          onClose={() => setDownloadsVisible(false)}
          onResumeRequest={async (task) => {
            try {
              await modelDownloader.resumeDownload(task.id);
              await refreshLocalState();
            } catch (err) {
              if (
                err?.code === 'CELLULAR_CONFIRM_REQUIRED' ||
                err?.code === 'RAM_WARN_CONFIRM_REQUIRED'
              ) {
                setDownloadsVisible(false);
                setGateState({
                  visible: true,
                  entry: task.entry,
                  kind: task.kind || 'model',
                  guard: err.guard || null,
                  networkState: err.network || null,
                });
              } else {
                throw err;
              }
            }
          }}
        />

        <NetworkDiskGateSheet
          visible={gateState.visible}
          entry={gateState.entry}
          freeDiskBytes={freeDiskBytes}
          guard={gateState.guard}
          networkState={gateState.networkState}
          onConfirm={handleGateConfirm}
          onClose={() =>
            setGateState({
              visible: false,
              entry: null,
              kind: 'model',
              guard: null,
              networkState: null,
            })
          }
        />

        <AppSheet
          testID="delete-artifact-sheet"
          visible={Boolean(pendingDelete)}
          title={`Remove ${pendingDelete?.label || 'item'}?`}
          onClose={() => !deleting && setPendingDelete(null)}
          footer={
            <View style={styles.sheetFooterRow}>
              <AppButton
                testID="delete-artifact-cancel"
                title={t('common.cancel')}
                variant="secondary"
                disabled={deleting}
                onPress={() => setPendingDelete(null)}
                style={styles.flex}
              />
              <AppButton
                testID="delete-artifact-confirm"
                title="Remove"
                variant="danger"
                loading={deleting}
                icon={
                  <Icon
                    icon={Trash2}
                    size="md"
                    color={theme.colors.onDanger || theme.colors.textInverse}
                  />
                }
                onPress={confirmDelete}
                style={styles.flex}
              />
            </View>
          }
        >
          <View style={styles.sheetBody}>
            <Text style={styles.sheetText}>
              Frees {formatBytes(pendingDelete?.sizeBytes || 0)}. You can download it again anytime.
            </Text>
            {pendingDelete?.isActive ? (
              <Text style={styles.sheetNote}>
                This model is currently in use. Vedok will switch to another installed model if
                available.
              </Text>
            ) : null}
          </View>
        </AppSheet>
      </View>
    </ScreenContainer>
  );
}
