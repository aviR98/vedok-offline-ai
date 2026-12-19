import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { BookOpen, Download, FileUp, HardDrive, RefreshCw, Trash2 } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { DownloadManagerSheet } from '../components/DownloadManagerSheet';
import { NetworkDiskGateSheet } from '../components/NetworkDiskGateSheet';
import {
  fetchSignedManifestWithStatus,
  fetchSignedPacksWithStatus,
  formatCatalogAge,
  getCachedManifestWithStatus,
  getCachedPacksWithStatus,
} from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { fetchTelemetrySummary, pickModelCrowdMetrics } from '../utils/crowdTelemetry';
import { evaluateRamGuard } from '../utils/deviceGuard';
import { formatBytes, formatDurationMs, formatMb, formatTokPerSec } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { createModelsStyles } from './ModelsScreen.styles';

const GUARD_BADGES = {
  allow: { bgKey: 'badgeAllow', fgKey: 'badgeTextAllow', label: 'Fits well' },
  warn: { bgKey: 'badgeWarn', fgKey: 'badgeTextWarn', label: 'May slow phone' },
  block: { bgKey: 'badgeBlock', fgKey: 'badgeTextBlock', label: 'Too large' },
};

export function ModelsScreen() {
  const router = useRouter();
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

  const [manifestState, setManifestState] = useState(() => getCachedManifestWithStatus());
  const [packsState, setPacksState] = useState(() => getCachedPacksWithStatus());
  const [crowdBuckets, setCrowdBuckets] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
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
  const staleAgeLabel = formatCatalogAge(manifestState?.fetchedAt || packsState?.fetchedAt);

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

  const handleRefreshCatalog = async () => {
    setRefreshing(true);
    setStatusMessage('');
    triggerHaptic('light');
    try {
      const [m, p] = await Promise.all([
        fetchSignedManifestWithStatus(),
        fetchSignedPacksWithStatus(),
      ]);
      setManifestState(m);
      setPacksState(p);
      if (m.status === 'stale_offline' || p.status === 'stale_offline') {
        setStatusMessage(`Offline · showing verified cache (${formatCatalogAge(m.fetchedAt)}).`);
      } else {
        setStatusMessage('Signed catalogs verified.');
      }
    } catch (err) {
      setStatusMessage(err?.message || 'Could not refresh catalogs (offline?).');
    } finally {
      setRefreshing(false);
    }
  };

  const runDownload = async (entry, kind, { allowWarned = false, allowCellular = false } = {}) => {
    setBusyId(entry.id);
    setProgress(0);
    setStatusMessage('');
    try {
      await modelDownloader.downloadArtifact({
        entry,
        kind,
        envelope: kind === 'pack' ? packsEnvelope : manifest,
        allowWarned,
        allowCellular,
        onProgress: ({ ratio }) => setProgress(ratio),
      });
      await refreshLocalState();
      triggerHaptic('success');
      setStatusMessage(`${entry.name || entry.title} verified and saved offline.`);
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
        setStatusMessage(err?.message || 'Download failed.');
      }
    } finally {
      setBusyId(null);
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
      sizeBytes: entry.size_bytes || 0,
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
      setStatusMessage(`Removed ${pendingDelete.label} and cleaned disk files.${fallbackNote}`);
      setPendingDelete(null);
    } catch (err) {
      setStatusMessage(err?.message || 'Unable to delete artifact.');
    } finally {
      setDeleting(false);
    }
  };

  const freeDiskBytes =
    typeof Paths?.availableDiskSpace === 'number' ? Paths.availableDiskSpace : null;

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headline}>Models & Life Packs</Text>
          <Text style={styles.subtitle}>
            All downloads verify Ed25519 signatures and streaming SHA-256 checksums before use.
            Device RAM: {formatMb(deviceRamMb)}.
          </Text>
          {isStaleCatalog ? (
            <View testID="models-stale-badge" style={styles.staleBadge}>
              <Text style={styles.staleBadgeText}>Offline · verified {staleAgeLabel}</Text>
            </View>
          ) : null}
          <AppButton
            title="Refresh Signed Catalog"
            loading={refreshing}
            icon={<RefreshCw size={18} color={theme.colors.textInverse} />}
            onPress={handleRefreshCatalog}
          />
          <View style={styles.headerActions}>
            <AppButton
              testID="models-open-storage-btn"
              title="Storage"
              variant="secondary"
              icon={<HardDrive size={18} color={theme.colors.text} />}
              onPress={() => router.push('/storage')}
              style={styles.flex}
            />
            <AppButton
              testID="models-open-downloads-btn"
              title="Downloads"
              variant="secondary"
              icon={<Download size={18} color={theme.colors.text} />}
              onPress={() => setDownloadsVisible(true)}
              style={styles.flex}
            />
          </View>
          <AppButton
            testID="models-open-byom-btn"
            title="Import Local .gguf (BYOM)"
            variant="secondary"
            icon={<FileUp size={18} color={theme.colors.text} />}
            onPress={() => router.push('/models/import')}
          />
          {statusMessage ? <Text style={styles.statusText}>{statusMessage}</Text> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI Models</Text>
          {(manifest?.payload?.models || installedModels).map((model) => {
            const installed = installedModelIds.has(model.id);
            const isActive = activeModel?.id === model.id;
            const guard = evaluateRamGuard(model.estimated_ram_mb, deviceRamMb);
            const badge = GUARD_BADGES[guard.status] || GUARD_BADGES.block;
            const isBusy = busyId === model.id;
            const crowd = pickModelCrowdMetrics(crowdBuckets, model.id, model.quant);

            return (
              <View key={model.id} style={[styles.card, isActive && styles.cardActive]}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitleFlex}>{model.name}</Text>
                  <View style={[styles.badge, styles[badge.bgKey]]}>
                    <Text style={[styles.badgeText, styles[badge.fgKey]]}>{badge.label}</Text>
                  </View>
                </View>
                <Text style={styles.cardMeta}>
                  {model.quant} · {formatBytes(model.size_bytes)} · ~
                  {formatMb(model.estimated_ram_mb)} RAM
                </Text>
                {crowd ? (
                  <Text testID={`model-crowd-${model.id}`} style={styles.crowdText}>
                    Crowd median: {formatTokPerSec(crowd.medianTokensPerSec)} · TTFT{' '}
                    {formatDurationMs(crowd.medianTtftMs)} ({crowd.sampleCount} runs)
                  </Text>
                ) : null}
                <View style={styles.actions}>
                  {installed ? (
                    <>
                      <AppButton
                        title={isActive ? 'Active' : 'Use Model'}
                        disabled={isActive}
                        variant={isActive ? 'secondary' : 'primary'}
                        onPress={() => selectModel(model.id)}
                        style={styles.flex}
                      />
                      <AppButton
                        testID={`delete-model-${model.id}`}
                        title="Remove"
                        variant="ghost"
                        icon={<Trash2 size={16} color={theme.colors.primary} />}
                        onPress={() => requestDelete(model, 'model')}
                      />
                    </>
                  ) : (
                    <AppButton
                      title={
                        isBusy
                          ? `Downloading ${Math.round(progress * 100)}%`
                          : guard.status === 'block'
                            ? 'Blocked (Low RAM)'
                            : 'Download'
                      }
                      disabled={guard.status === 'block' || (Boolean(busyId) && !isBusy)}
                      loading={isBusy}
                      onPress={() => runDownload(model, 'model')}
                      style={styles.flex}
                    />
                  )}
                  <AppButton
                    testID={`model-detail-link-${model.id}`}
                    title="Details"
                    variant="ghost"
                    onPress={() => router.push(`/models/${model.id}`)}
                  />
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Offline Life Packs</Text>
          {(packsEnvelope?.payload?.packs || installedPacks).map((pack) => {
            const installed = installedPackIds.has(pack.id);
            const isBusy = busyId === pack.id;
            return (
              <View key={pack.id} style={styles.card}>
                <Text style={styles.cardTitle}>{pack.title}</Text>
                <Text style={styles.cardBody}>{pack.summary}</Text>
                <Text style={styles.cardMeta}>
                  {formatBytes(pack.size_bytes)} · {pack.license || 'Read-only SQLite'}
                  {pack.recommended_model_id ? ` · Best with ${pack.recommended_model_id}` : ''}
                </Text>
                <View style={styles.actions}>
                  {installed ? (
                    <>
                      <AppButton
                        testID={`pack-browse-btn-${pack.id}`}
                        title="Browse Offline"
                        variant="primary"
                        icon={<BookOpen size={16} color={theme.colors.textInverse} />}
                        onPress={() =>
                          router.push({ pathname: '/packs/reader', params: { packId: pack.id } })
                        }
                        style={styles.flex}
                      />
                      <AppButton
                        testID={`delete-pack-${pack.id}`}
                        title="Remove"
                        variant="secondary"
                        icon={<Trash2 size={16} color={theme.colors.text} />}
                        onPress={() => requestDelete(pack, 'pack')}
                      />
                    </>
                  ) : (
                    <AppButton
                      title={
                        isBusy ? `Downloading ${Math.round(progress * 100)}%` : 'Download Pack'
                      }
                      loading={isBusy}
                      disabled={Boolean(busyId) && !isBusy}
                      onPress={() => runDownload(pack, 'pack')}
                      style={styles.flex}
                    />
                  )}
                  <AppButton
                    testID={`pack-detail-link-${pack.id}`}
                    title="Details"
                    variant="ghost"
                    onPress={() => router.push(`/packs/${pack.id}`)}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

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
        title={pendingDelete?.kind === 'pack' ? 'Remove Life Pack?' : 'Remove Offline Model?'}
        subtitle={pendingDelete?.label || ''}
        onClose={() => !deleting && setPendingDelete(null)}
        footer={
          <View style={styles.actions}>
            <AppButton
              testID="delete-artifact-cancel"
              title="Cancel"
              variant="secondary"
              disabled={deleting}
              onPress={() => setPendingDelete(null)}
              style={styles.flex}
            />
            <AppButton
              testID="delete-artifact-confirm"
              title="Delete"
              variant="danger"
              loading={deleting}
              onPress={confirmDelete}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.cardBody}>
          This permanently deletes the local file ({formatBytes(pendingDelete?.sizeBytes || 0)}) and
          cleans up any leftover temporary files.
        </Text>
        {pendingDelete?.isActive ? (
          <Text style={styles.cardMeta}>
            This model is currently loaded in memory. It will be unloaded and another installed
            model will be selected automatically if available.
          </Text>
        ) : null}
      </AppSheet>
    </ScreenContainer>
  );
}
