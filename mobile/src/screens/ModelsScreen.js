import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import {
  fetchSignedManifest,
  fetchSignedPacks,
  getCachedManifest,
  getCachedPacks,
} from '../services/CatalogService';
import { modelDownloader } from '../services/ModelDownloader';
import { deleteInstalledModel, deleteLifePack } from '../storage/sqlite';
import { evaluateRamGuard } from '../utils/deviceGuard';
import { formatBytes, formatMb } from '../utils/formatters';
import { createModelsStyles } from './ModelsScreen.styles';

const GUARD_BADGES = {
  allow: { bgKey: 'badgeAllow', fgKey: 'badgeTextAllow', label: 'Fits well' },
  warn: { bgKey: 'badgeWarn', fgKey: 'badgeTextWarn', label: 'May slow phone' },
  block: { bgKey: 'badgeBlock', fgKey: 'badgeTextBlock', label: 'Too large' },
};

export function ModelsScreen() {
  const {
    deviceRamMb,
    installedModels,
    activeModel,
    installedPacks,
    refreshLocalState,
    selectModel,
  } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createModelsStyles(theme), [theme]);

  const [manifest, setManifest] = useState(() => getCachedManifest());
  const [packsEnvelope, setPacksEnvelope] = useState(() => getCachedPacks());
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');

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

  const handleDeleteModel = async (id) => {
    await deleteInstalledModel(id);
    await refreshLocalState();
  };

  const handleDeletePack = async (id) => {
    await deleteLifePack(id);
    await refreshLocalState();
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
            onPress={handleRefreshCatalog}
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
                        title="Remove"
                        variant="ghost"
                        onPress={() => handleDeleteModel(model.id)}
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
                      title="Remove Pack"
                      variant="secondary"
                      onPress={() => handleDeletePack(pack.id)}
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
    </ScreenContainer>
  );
}
