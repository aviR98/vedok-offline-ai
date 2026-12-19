import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { HardDrive, RefreshCw, Trash2 } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import {
  fetchSignedManifest,
  fetchSignedPacks,
  getCachedManifest,
  getCachedPacks,
} from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { evaluateRamGuard } from '../utils/deviceGuard';
import { formatBytes, formatMb } from '../utils/formatters';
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

  const [manifest, setManifest] = useState(() => getCachedManifest());
  const [packsEnvelope, setPacksEnvelope] = useState(() => getCachedPacks());
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
      const [m, p] = await Promise.all([fetchSignedManifest(), fetchSignedPacks()]);
      setManifest(m);
      setPacksEnvelope(p);
      setStatusMessage('Signed catalogs verified.');
    } catch (err) {
      setStatusMessage(err?.message || 'Could not refresh catalogs (offline?).');
    } finally {
      setRefreshing(false);
    }
  };

  const runDownload = async (entry, kind, allowWarned = false) => {
    setBusyId(entry.id);
    setProgress(0);
    setStatusMessage('');
    try {
      await modelDownloader.downloadArtifact({
        entry,
        kind,
        envelope: kind === 'pack' ? packsEnvelope : manifest,
        allowWarned,
        onProgress: ({ ratio }) => setProgress(ratio),
      });
      await refreshLocalState();
      triggerHaptic('success');
      setStatusMessage(`${entry.name || entry.title} verified and saved offline.`);
    } catch (err) {
      if (err?.code === 'RAM_WARN_CONFIRM_REQUIRED') {
        Alert.alert('High Memory Usage', err.message, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Download Anyway', onPress: () => runDownload(entry, kind, true) },
        ]);
      } else {
        setStatusMessage(err?.message || 'Download failed.');
      }
    } finally {
      setBusyId(null);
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

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headline}>Models & Life Packs</Text>
          <Text style={styles.subtitle}>
            All downloads verify Ed25519 signatures and streaming SHA-256 checksums before use.
            Device RAM: {formatMb(deviceRamMb)}.
          </Text>
          <AppButton
            title="Refresh Signed Catalog"
            loading={refreshing}
            icon={<RefreshCw size={18} color={theme.colors.textInverse} />}
            onPress={handleRefreshCatalog}
          />
          <AppButton
            testID="models-open-storage-btn"
            title="Storage & Integrity Manager"
            variant="secondary"
            icon={<HardDrive size={18} color={theme.colors.text} />}
            onPress={() => router.push('/storage')}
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
                  {formatBytes(pack.size_bytes)} · Read-only SQLite
                </Text>
                <View style={styles.actions}>
                  {installed ? (
                    <AppButton
                      testID={`delete-pack-${pack.id}`}
                      title="Remove Pack"
                      variant="secondary"
                      icon={<Trash2 size={16} color={theme.colors.text} />}
                      onPress={() => requestDelete(pack, 'pack')}
                    />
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
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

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
