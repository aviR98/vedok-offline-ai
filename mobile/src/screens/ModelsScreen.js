import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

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

export function ModelsScreen() {
  const {
    deviceRamMb,
    installedModels,
    activeModel,
    installedPacks,
    refreshLocalState,
    selectModel,
  } = useApp();
  const { colors, typography, spacing, radii, metrics } = useTheme();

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

  const badgeColors = (status) => {
    if (status === 'allow')
      return { bg: colors.successSoft, fg: colors.success, label: 'Fits well' };
    if (status === 'warn')
      return { bg: colors.warningSoft, fg: colors.warning, label: 'May slow phone' };
    return { bg: colors.dangerSoft, fg: colors.danger, label: 'Too large' };
  };

  return (
    <ScreenContainer padded>
      <ScrollView
        contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.headline, { color: colors.text }]}>Models & Life Packs</Text>
          <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
            All downloads verify Ed25519 signatures and streaming SHA-256 checksums before use.
            Device RAM: {formatMb(deviceRamMb)}.
          </Text>
          <AppButton
            title="Refresh Signed Catalog"
            loading={refreshing}
            onPress={handleRefreshCatalog}
          />
          {statusMessage ? (
            <Text style={[typography.caption, { color: colors.primary }]}>{statusMessage}</Text>
          ) : null}
        </View>

        <View style={{ gap: spacing.md }}>
          <Text style={[typography.subtitle, { color: colors.text }]}>AI Models</Text>
          {(manifest?.payload?.models || installedModels).map((model) => {
            const installed = installedModelIds.has(model.id);
            const isActive = activeModel?.id === model.id;
            const guard = evaluateRamGuard(model.estimated_ram_mb, deviceRamMb);
            const badge = badgeColors(guard.status);
            const isBusy = busyId === model.id;

            return (
              <View
                key={model.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isActive ? colors.primary : colors.border,
                    borderWidth: isActive
                      ? metrics.borderWidth.emphasis
                      : metrics.borderWidth.hairline,
                    borderRadius: radii.lg,
                    padding: spacing.md,
                    gap: spacing.xs,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text style={[typography.bodyMedium, { color: colors.text, flex: 1 }]}>
                    {model.name}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: badge.bg,
                        borderRadius: radii.pill,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: spacing.xs,
                      },
                    ]}
                  >
                    <Text style={[typography.caption, { color: badge.fg }]}>{badge.label}</Text>
                  </View>
                </View>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  {model.quant} · {formatBytes(model.size_bytes)} · ~
                  {formatMb(model.estimated_ram_mb)} RAM
                </Text>
                <View style={[styles.actions, { gap: spacing.sm, marginTop: spacing.xs }]}>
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

        <View style={{ gap: spacing.md }}>
          <Text style={[typography.subtitle, { color: colors.text }]}>Offline Life Packs</Text>
          {(packsEnvelope?.payload?.packs || installedPacks).map((pack) => {
            const installed = installedPackIds.has(pack.id);
            const isBusy = busyId === pack.id;
            return (
              <View
                key={pack.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: metrics.borderWidth.hairline,
                    borderRadius: radii.lg,
                    padding: spacing.md,
                    gap: spacing.xs,
                  },
                ]}
              >
                <Text style={[typography.bodyMedium, { color: colors.text }]}>{pack.title}</Text>
                <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
                  {pack.summary}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  {formatBytes(pack.size_bytes)} · Read-only SQLite
                </Text>
                <View style={[styles.actions, { gap: spacing.sm, marginTop: spacing.xs }]}>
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

const styles = StyleSheet.create({
  card: {
    width: '100%',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badge: {},
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
});
