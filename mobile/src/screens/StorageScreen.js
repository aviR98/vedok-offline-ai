import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  BookOpen,
  CircleCheck,
  CircleDashed,
  Cpu,
  Eraser,
  HardDrive,
  HeartPulse,
  ShieldCheck,
  Sigma,
  Trash2,
  TriangleAlert,
  Wrench,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useApp } from '../context/AppContext';
import { storageManager } from '../services/StorageManager';
import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { createStorageStyles } from './StorageScreen.styles';

const STATUS_META = {
  verified: { icon: CircleCheck, textStyle: 'statusTextOk', label: 'Verified' },
  mismatch: { icon: TriangleAlert, textStyle: 'statusTextErr', label: "Doesn't match" },
  error: { icon: TriangleAlert, textStyle: 'statusTextErr', label: "Doesn't match" },
  unchecked: { icon: CircleDashed, textStyle: 'statusTextIdle', label: 'Not checked' },
};

function getPackIcon(item) {
  const id = String(item?.id || '').toLowerCase();
  const label = String(item?.label || item?.title || '').toLowerCase();
  if (id.includes('first-aid') || id === 'fa' || label.includes('first aid')) {
    return HeartPulse;
  }
  if (id.includes('student') || id.includes('formula') || label.includes('formula')) {
    return Sigma;
  }
  if (id.includes('basics') || id.includes('offline') || label.includes('basics')) {
    return Wrench;
  }
  return BookOpen;
}

function clampPct(value) {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function StorageScreen() {
  const router = useRouter();
  const { installedModels, installedPacks, activeModel, deleteArtifact } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createStorageStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const [breakdown, setBreakdown] = useState({
    models: [],
    packs: [],
    orphans: [],
    modelsBytes: 0,
    packsBytes: 0,
    orphanBytes: 0,
    totalUsedBytes: 0,
    freeDiskBytes: 0,
  });
  const [results, setResults] = useState({});
  const [verifyingAll, setVerifyingAll] = useState(false);
  const [verifyProgress, setVerifyProgress] = useState({ current: 0, total: 0 });
  const [clearingOrphans, setClearingOrphans] = useState(false);
  const [toast, setToast] = useState({ message: '', tone: 'success' });
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone });
  };

  const refreshBreakdown = useCallback(async () => {
    const next = await storageManager.getStorageBreakdown({ installedModels, installedPacks });
    setBreakdown(next);
  }, [installedModels, installedPacks]);

  useEffect(() => {
    let active = true;
    (async () => {
      const next = await storageManager.getStorageBreakdown({ installedModels, installedPacks });
      if (active) setBreakdown(next);
    })();
    return () => {
      active = false;
    };
  }, [installedModels, installedPacks]);

  const verifyOne = async (record) => {
    triggerHaptic('light');
    const res = await storageManager.verifyArtifactIntegrity(record);
    setResults((prev) => ({ ...prev, [record.id]: res }));
    showToast(
      res.ok
        ? `${record.name || record.title || record.id} verified.`
        : `${record.name || record.title || record.id}: ${res.error || "Doesn't match."}`,
      res.ok ? 'success' : 'danger',
    );
  };

  const handleVerifyAll = async () => {
    const all = [...breakdown.models, ...breakdown.packs];
    if (all.length === 0) {
      showToast('No installed files to check.', 'warning');
      return;
    }
    setVerifyingAll(true);
    setVerifyProgress({ current: 0, total: all.length });
    triggerHaptic('light');
    try {
      const next = {};
      let failures = 0;
      for (let i = 0; i < all.length; i += 1) {
        const item = all[i];
        setVerifyProgress({ current: i + 1, total: all.length });
        const res = await storageManager.verifyArtifactIntegrity(item);
        next[item.id] = res;
        if (!res.ok) failures += 1;
      }
      setResults(next);
      triggerHaptic(failures === 0 ? 'success' : 'warning');
      showToast(
        failures === 0
          ? `All ${all.length} file(s) verified.`
          : `${failures} of ${all.length} file(s) didn't match.`,
        failures === 0 ? 'success' : 'danger',
      );
    } finally {
      setVerifyingAll(false);
    }
  };

  const handleClearOrphans = async () => {
    setClearingOrphans(true);
    try {
      const res = await storageManager.sweepOrphanTempFiles();
      await refreshBreakdown();
      triggerHaptic('success');
      showToast(
        res.deletedCount > 0
          ? `Cleaned ${res.deletedCount} unfinished file(s) (${formatBytes(res.freedBytes)}).`
          : 'No unfinished downloads found.',
        'success',
      );
    } finally {
      setClearingOrphans(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteArtifact({ id: pendingDelete.id, kind: pendingDelete.kind });
      await refreshBreakdown();
      triggerHaptic('success');
      showToast(
        `Removed ${pendingDelete.label} (${formatBytes(res.freedBytes)} freed).`,
        'success',
      );
      setPendingDelete(null);
    } catch (err) {
      showToast(err?.message || 'Remove failed.', 'danger');
    } finally {
      setDeleting(false);
    }
  };

  const allItems = [
    ...breakdown.models.map((item) => ({ ...item, label: item.name || item.id })),
    ...breakdown.packs.map((item) => ({ ...item, label: item.title || item.id })),
  ];

  const totalSpace = Math.max(
    1,
    breakdown.modelsBytes + breakdown.packsBytes + breakdown.freeDiskBytes,
  );
  const rawModelsPct =
    breakdown.modelsBytes > 0 ? Math.max(2, (breakdown.modelsBytes / totalSpace) * 100) : 0;
  const rawPacksPct =
    breakdown.packsBytes > 0 ? Math.max(2, (breakdown.packsBytes / totalSpace) * 100) : 0;
  const modelsPct = clampPct(rawModelsPct);
  const packsPct = clampPct(Math.min(100 - modelsPct, rawPacksPct));

  const verifyPct =
    verifyProgress.total > 0 ? clampPct((verifyProgress.current / verifyProgress.total) * 100) : 0;

  const orphanCount = breakdown.orphans.length;
  const orphanValue = `${orphanCount} ${orphanCount === 1 ? 'file' : 'files'} · ${formatBytes(
    breakdown.orphanBytes,
  )}`;

  return (
    <ScreenContainer>
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View testID="storage-usage-summary" style={styles.usageSection}>
            <View style={styles.usageBaseline}>
              <Text testID="storage-total-used" style={styles.usageNumber}>
                {formatBytes(breakdown.totalUsedBytes)}
              </Text>
              <Text style={styles.usageLabel}>used by Vedok</Text>
            </View>

            <View
              testID="storage-usage-bar"
              accessibilityRole="image"
              accessibilityLabel={`Storage breakdown: Models ${formatBytes(
                breakdown.modelsBytes,
              )}, Packs ${formatBytes(breakdown.packsBytes)}, Free ${formatBytes(
                breakdown.freeDiskBytes,
              )}`}
              style={styles.usageBarTrack}
            >
              {modelsPct > 0 ? (
                <View style={[styles.usageBarModels, styles[`pct${modelsPct}`]]} />
              ) : null}
              {packsPct > 0 ? (
                <View style={[styles.usageBarPacks, styles[`pct${packsPct}`]]} />
              ) : null}
            </View>

            <Text testID="storage-usage-legend" style={styles.usageLegend}>
              Models {formatBytes(breakdown.modelsBytes)} · Packs{' '}
              {formatBytes(breakdown.packsBytes)} · Free {formatBytes(breakdown.freeDiskBytes)}
            </Text>
          </View>

          <GroupedList label="Files" testID="storage-files-group">
            {allItems.length === 0 ? (
              <ListRow
                icon={HardDrive}
                iconColor={mutedColor}
                title="No offline files yet"
                subtitle="Downloaded models and Life Packs will appear here."
                titleTone="muted"
              />
            ) : (
              allItems.map((item) => {
                const check = results[item.id];
                const statusKey = check?.status || 'unchecked';
                const statusInfo = STATUS_META[statusKey] || STATUS_META.unchecked;
                const isFailed = statusKey === 'mismatch' || statusKey === 'error';
                const isActive = item.kind === 'model' && activeModel?.id === item.id;
                const RowIcon = item.kind === 'pack' ? getPackIcon(item) : Cpu;
                const statusIconColor =
                  statusKey === 'verified'
                    ? theme.colors.primary
                    : isFailed
                      ? theme.colors.danger
                      : mutedColor;

                const metaLine = `${formatBytes(item.diskBytes || item.size_bytes || 0)}${
                  isActive ? ' · In use' : item.kind === 'pack' ? ' · Life Pack' : ''
                }`;

                return (
                  <ListRow
                    key={`${item.kind}-${item.id}`}
                    testID={`storage-verify-${item.id}`}
                    icon={RowIcon}
                    title={item.label}
                    onPress={() => verifyOne(item)}
                    trailing={
                      <View style={styles.trailingCluster}>
                        <View
                          testID={`storage-status-badge-${item.id}`}
                          style={styles.statusCluster}
                        >
                          <Icon icon={statusInfo.icon} size="sm" color={statusIconColor} />
                          <Text style={styles[statusInfo.textStyle]}>{statusInfo.label}</Text>
                        </View>
                        <Pressable
                          testID={`storage-delete-${item.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${item.label}`}
                          onPress={() => {
                            triggerHaptic('warning');
                            setPendingDelete({
                              id: item.id,
                              kind: item.kind,
                              label: item.label,
                              sizeBytes: item.diskBytes || item.size_bytes || 0,
                              isActive,
                            });
                          }}
                          style={({ pressed }) => [
                            styles.trashBtn,
                            pressed && styles.trashBtnPressed,
                          ]}
                        >
                          <Icon icon={Trash2} size="md" color={mutedColor} />
                        </Pressable>
                      </View>
                    }
                  >
                    <View style={styles.metaStack}>
                      <Text style={styles.metaMono}>{metaLine}</Text>
                      {isFailed ? (
                        <Pressable
                          testID={`storage-redownload-${item.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Download ${item.label} again`}
                          onPress={() => router.push('/(tabs)/library')}
                          style={styles.redownloadBtn}
                        >
                          <Text style={styles.redownloadText}>Download again</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </ListRow>
                );
              })
            )}
          </GroupedList>

          <GroupedList
            label="Maintenance"
            footer="Removing a file frees space. You can download it again from Library."
            testID="storage-maintenance-group"
          >
            <View style={styles.rowWrap}>
              <ListRow
                testID="storage-verify-all-btn"
                icon={ShieldCheck}
                iconColor={theme.colors.primary}
                title="Check all files"
                titleTone="primary"
                disabled={verifyingAll}
                onPress={handleVerifyAll}
                subtitle={
                  verifyingAll ? (
                    <Text testID="storage-verify-progress-text" style={styles.metaMono}>
                      Checking {verifyProgress.current} of {verifyProgress.total}…
                    </Text>
                  ) : (
                    'Confirms each file still matches its signed fingerprint.'
                  )
                }
              />
              {verifyingAll ? (
                <View testID="storage-verify-progress-bar" style={styles.verifyProgressTrack}>
                  <View style={[styles.verifyProgressFill, styles[`pct${verifyPct}`]]} />
                </View>
              ) : null}
            </View>

            <ListRow
              testID="storage-clear-orphans-btn"
              icon={Eraser}
              title="Clean up unfinished downloads"
              value={orphanValue}
              valueMono
              disabled={clearingOrphans}
              onPress={handleClearOrphans}
            />
          </GroupedList>
        </ScrollView>

        <StatusToast
          testID="storage-status"
          placement="bottom"
          visible={Boolean(toast.message)}
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast({ message: '', tone: 'success' })}
        />

        <AppSheet
          testID="storage-delete-sheet"
          visible={Boolean(pendingDelete)}
          title={`Remove ${pendingDelete?.label || 'file'}?`}
          onClose={() => !deleting && setPendingDelete(null)}
          footer={
            <View style={styles.sheetFooterRow}>
              <AppButton
                title="Cancel"
                variant="secondary"
                disabled={deleting}
                onPress={() => setPendingDelete(null)}
                style={styles.flex}
              />
              <AppButton
                testID="storage-delete-confirm"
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
          <Text style={styles.sheetBody}>
            Frees {formatBytes(pendingDelete?.sizeBytes || 0)}. You can download it again from
            Library.
          </Text>
        </AppSheet>
      </View>
    </ScreenContainer>
  );
}
