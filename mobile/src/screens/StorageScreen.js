import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AlertTriangle, CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { storageManager } from '../services/StorageManager';
import { formatBytes } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { createStorageStyles } from './StorageScreen.styles';

const STATUS_BADGE = {
  verified: { bg: 'badgeOk', text: 'badgeTextOk', label: 'SHA-256 OK' },
  mismatch: { bg: 'badgeErr', text: 'badgeTextErr', label: 'Mismatch' },
  error: { bg: 'badgeErr', text: 'badgeTextErr', label: 'Error' },
  unchecked: { bg: 'badgeIdle', text: 'badgeTextIdle', label: 'Unchecked' },
};

export function StorageScreen() {
  const { installedModels, installedPacks, activeModel, deleteArtifact } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createStorageStyles(theme), [theme]);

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
  const [clearingOrphans, setClearingOrphans] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
    setStatusMessage(
      res.ok
        ? `${record.name || record.title} integrity verified.`
        : `${record.name || record.title}: ${res.error}`,
    );
  };

  const handleVerifyAll = async () => {
    const all = [...breakdown.models, ...breakdown.packs];
    if (all.length === 0) {
      setStatusMessage('No installed artifacts to verify.');
      return;
    }
    setVerifyingAll(true);
    setStatusMessage('');
    triggerHaptic('light');
    try {
      const next = {};
      let failures = 0;
      for (const item of all) {
        const res = await storageManager.verifyArtifactIntegrity(item);
        next[item.id] = res;
        if (!res.ok) failures += 1;
      }
      setResults(next);
      triggerHaptic(failures === 0 ? 'success' : 'warning');
      setStatusMessage(
        failures === 0
          ? `All ${all.length} artifact(s) passed SHA-256 verification.`
          : `${failures} of ${all.length} artifact(s) failed verification.`,
      );
    } finally {
      setVerifyingAll(false);
    }
  };

  const handleClearOrphans = async () => {
    setClearingOrphans(true);
    setStatusMessage('');
    try {
      const res = await storageManager.sweepOrphanTempFiles();
      await refreshBreakdown();
      triggerHaptic('success');
      setStatusMessage(
        res.deletedCount > 0
          ? `Cleared ${res.deletedCount} temporary file(s) (${formatBytes(res.freedBytes)}).`
          : 'No orphan .tmp files found.',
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
      setStatusMessage(`Deleted ${pendingDelete.label} (${formatBytes(res.freedBytes)} cleaned).`);
      setPendingDelete(null);
    } catch (err) {
      setStatusMessage(err?.message || 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  const summaryRows = [
    ['Offline Models', formatBytes(breakdown.modelsBytes)],
    ['Life Packs', formatBytes(breakdown.packsBytes)],
    ['Orphan .tmp Files', `${breakdown.orphans.length} (${formatBytes(breakdown.orphanBytes)})`],
    ['Total Used by Vedok', formatBytes(breakdown.totalUsedBytes)],
    ['Device Free Space', formatBytes(breakdown.freeDiskBytes)],
  ];

  const allItems = [
    ...breakdown.models.map((item) => ({ ...item, label: item.name || item.id })),
    ...breakdown.packs.map((item) => ({ ...item, label: item.title || item.id })),
  ];

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text testID="storage-title" style={styles.headline}>
            Storage & Integrity
          </Text>
          <Text style={styles.subtitle}>
            Inspect offline disk usage, re-run SHA-256 verification, and clear leftover temporary
            downloads.
          </Text>
          {statusMessage ? (
            <Text testID="storage-status" style={styles.statusText}>
              {statusMessage}
            </Text>
          ) : null}
        </View>

        <View testID="storage-summary-card" style={styles.summaryCard}>
          {summaryRows.map(([label, value], idx) => (
            <View
              key={label}
              style={[styles.summaryRow, idx < summaryRows.length - 1 && styles.summaryRowBorder]}
            >
              <Text style={styles.summaryLabel}>{label}</Text>
              <Text style={styles.summaryValue}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actionGroup}>
          <AppButton
            testID="storage-verify-all-btn"
            title="Re-run SHA-256 Verification"
            loading={verifyingAll}
            icon={<ShieldCheck size={18} color={theme.colors.textInverse} />}
            onPress={handleVerifyAll}
          />
          <AppButton
            testID="storage-clear-orphans-btn"
            title="Clear Orphan .tmp Files"
            variant="secondary"
            loading={clearingOrphans}
            icon={<Trash2 size={18} color={theme.colors.text} />}
            onPress={handleClearOrphans}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Installed Artifacts ({allItems.length})</Text>
          {allItems.length === 0 ? (
            <Text style={styles.cardBody}>No offline models or Life Packs installed yet.</Text>
          ) : (
            allItems.map((item) => {
              const check = results[item.id];
              const badge = STATUS_BADGE[check?.status || 'unchecked'] || STATUS_BADGE.unchecked;
              const isActive = item.kind === 'model' && activeModel?.id === item.id;

              return (
                <View key={`${item.kind}-${item.id}`} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{item.label}</Text>
                    <View style={[styles.badge, styles[badge.bg]]}>
                      {check?.status === 'verified' ? (
                        <CheckCircle2 size={12} color={theme.colors.success} />
                      ) : check?.status === 'mismatch' || check?.status === 'error' ? (
                        <AlertTriangle size={12} color={theme.colors.danger} />
                      ) : null}
                      <Text style={styles[badge.text]}>{badge.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardMeta}>
                    {item.kind === 'pack' ? 'Life Pack' : 'AI Model'} ·{' '}
                    {formatBytes(item.diskBytes || item.size_bytes || 0)}
                    {isActive ? ' · Active in RAM' : ''}
                  </Text>
                  <View style={styles.actions}>
                    <AppButton
                      testID={`storage-verify-${item.id}`}
                      title="Verify"
                      variant="secondary"
                      onPress={() => verifyOne(item)}
                      style={styles.flex}
                    />
                    <AppButton
                      testID={`storage-delete-${item.id}`}
                      title="Delete"
                      variant="danger"
                      onPress={() =>
                        setPendingDelete({
                          id: item.id,
                          kind: item.kind,
                          label: item.label,
                          sizeBytes: item.diskBytes || item.size_bytes || 0,
                          isActive,
                        })
                      }
                    />
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <AppSheet
        testID="storage-delete-sheet"
        visible={Boolean(pendingDelete)}
        title="Delete Offline File?"
        subtitle={pendingDelete?.label || ''}
        onClose={() => !deleting && setPendingDelete(null)}
        footer={
          <View style={styles.actions}>
            <AppButton
              title="Cancel"
              variant="secondary"
              disabled={deleting}
              onPress={() => setPendingDelete(null)}
              style={styles.flex}
            />
            <AppButton
              testID="storage-delete-confirm"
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
          Deletes {formatBytes(pendingDelete?.sizeBytes || 0)} from disk, removes SQLite records,
          and sweeps orphan .tmp files.
        </Text>
      </AppSheet>
    </ScreenContainer>
  );
}
