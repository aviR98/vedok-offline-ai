import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Download, Pause, Play, RotateCcw, Trash2, X } from 'lucide-react-native';

import { modelDownloader } from '../services/ModelDownloader';
import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { Icon } from './Icon';
import { createDownloadManagerStyles } from './DownloadManagerSheet.styles';

function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds < 60) return `${Math.round(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return secs > 0 ? `${mins}m ${secs}s left` : `${mins}m left`;
}

function statusStyleKey(status) {
  if (status === 'downloading' || status === 'verifying') return 'statusDownloading';
  if (status === 'paused') return 'statusPaused';
  if (status === 'failed' || status === 'canceled') return 'statusFailed';
  if (status === 'completed') return 'statusCompleted';
  return 'statusBadge';
}

function roundProgressStep(ratio) {
  const pct = Math.min(100, Math.max(0, Math.round((ratio || 0) * 100)));
  return Math.round(pct / 5) * 5;
}

export function DownloadManagerContent({
  downloader = modelDownloader,
  onResumeRequest = null,
  testID = 'download-manager-content',
}) {
  const theme = useTheme();
  const styles = useMemo(() => createDownloadManagerStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const [tasks, setTasks] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  const loadQueue = useCallback(async () => {
    const items = await downloader.getQueue();
    setTasks(items);
  }, [downloader]);

  useEffect(() => {
    let mounted = true;
    const syncQueue = () => {
      downloader.getQueue().then((items) => {
        if (mounted) setTasks(items);
      });
    };
    syncQueue();
    const unsub = downloader.subscribe(syncQueue);
    return () => {
      mounted = false;
      unsub();
    };
  }, [downloader]);

  const handlePause = async (id) => {
    setBusyId(id);
    setActionError(null);
    try {
      await downloader.pauseDownload(id);
      await loadQueue();
    } catch (err) {
      setActionError(err?.message || 'Unable to pause download.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResume = async (task) => {
    setBusyId(task.id);
    setActionError(null);
    try {
      if (onResumeRequest) {
        await onResumeRequest(task);
      } else {
        await downloader.resumeDownload(task.id);
      }
      await loadQueue();
    } catch (err) {
      setActionError(err?.message || 'Unable to resume download.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id) => {
    setBusyId(id);
    setActionError(null);
    try {
      await downloader.cancelDownload(id);
      await loadQueue();
    } catch (err) {
      setActionError(err?.message || 'Unable to cancel download.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (id) => {
    setBusyId(id);
    setActionError(null);
    try {
      await downloader.removeQueueItem(id);
      await loadQueue();
    } catch (err) {
      setActionError(err?.message || 'Unable to remove queue item.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View testID={testID} style={styles.list}>
      {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

      {tasks.length === 0 ? (
        <View testID="download-manager-empty" style={styles.emptyBox}>
          <Icon icon={Download} size="xl" color={mutedColor} />
          <Text style={styles.emptyTitle}>No active downloads</Text>
          <Text style={styles.emptyBody}>
            Paused, active, and interrupted model or pack downloads stay saved here so you can
            resume safely.
          </Text>
        </View>
      ) : (
        tasks.map((task) => {
          const pctStep = roundProgressStep(task.ratio);
          const pct = Math.min(100, Math.max(0, Math.round((task.ratio || 0) * 100)));
          const etaLabel = formatEta(task.etaSeconds);
          const speedLabel = task.speedBps > 0 ? `${formatBytes(task.speedBps)}/s` : null;
          const title = task.entry?.name || task.entry?.title || task.id;
          const canPause = task.status === 'downloading';
          const canResume = task.status === 'paused' || task.status === 'failed';
          const canCancel =
            task.status === 'downloading' || task.status === 'paused' || task.status === 'queued';
          const canRemove =
            task.status === 'completed' || task.status === 'canceled' || task.status === 'failed';
          const metaParts = [
            `${formatBytes(task.bytes_written)} / ${formatBytes(task.total_bytes)}`,
            `${pct}%`,
            speedLabel,
            etaLabel,
          ].filter(Boolean);

          return (
            <View key={task.id} testID={`download-item-${task.id}`} style={styles.itemCard}>
              <View style={styles.itemHeader}>
                <View style={styles.itemTitleWrap}>
                  <Text style={styles.itemTitle}>{title}</Text>
                  <Text style={styles.itemMeta}>{metaParts.join(' · ')}</Text>
                </View>
                <View style={[styles.statusBadge, styles[statusStyleKey(task.status)]]}>
                  <Text style={styles.statusText}>{task.status}</Text>
                </View>
              </View>

              <View style={styles.progressTrack}>
                <View style={[styles.progressFillBase, styles[`fill${pctStep}`]]} />
              </View>

              {task.error_message ? (
                <Text style={styles.errorText}>{task.error_message}</Text>
              ) : null}

              <View style={styles.actionsRow}>
                {canPause ? (
                  <Pressable
                    testID={`download-pause-${task.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Pause ${title}`}
                    disabled={busyId === task.id}
                    onPress={() => handlePause(task.id)}
                    style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
                  >
                    <Icon icon={Pause} size="sm" color={theme.colors.text} />
                    <Text style={styles.btnLabel}>Pause</Text>
                  </Pressable>
                ) : null}

                {canResume ? (
                  <Pressable
                    testID={`download-resume-${task.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${task.status === 'failed' ? 'Retry' : 'Resume'} ${title}`}
                    disabled={busyId === task.id}
                    onPress={() => handleResume(task)}
                    style={({ pressed }) => [
                      styles.iconBtn,
                      styles.iconBtnPrimary,
                      pressed && styles.iconBtnPressed,
                    ]}
                  >
                    <Icon
                      icon={task.status === 'failed' ? RotateCcw : Play}
                      size="sm"
                      color={theme.colors.onPrimary || theme.colors.textInverse}
                    />
                    <Text style={styles.btnLabelInverse}>Resume</Text>
                  </Pressable>
                ) : null}

                {canCancel ? (
                  <Pressable
                    testID={`download-cancel-${task.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Cancel ${title}`}
                    disabled={busyId === task.id}
                    onPress={() => handleCancel(task.id)}
                    style={({ pressed }) => [
                      styles.iconBtn,
                      styles.iconBtnDanger,
                      pressed && styles.iconBtnPressed,
                    ]}
                  >
                    <Icon
                      icon={X}
                      size="sm"
                      color={theme.colors.onDangerSoft || theme.colors.danger}
                    />
                    <Text style={styles.btnLabelDanger}>Cancel</Text>
                  </Pressable>
                ) : null}

                {canRemove ? (
                  <Pressable
                    testID={`download-remove-${task.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${title} from queue`}
                    disabled={busyId === task.id}
                    onPress={() => handleRemove(task.id)}
                    style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
                  >
                    <Icon icon={Trash2} size="sm" color={theme.colors.text} />
                    <Text style={styles.btnLabel}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

export function DownloadManagerSheet({
  visible,
  onClose,
  downloader = modelDownloader,
  onResumeRequest = null,
}) {
  return (
    <AppSheet
      visible={visible}
      title="Downloads & Queue"
      subtitle="Paused files stay on device until you resume or cancel."
      onClose={onClose}
      testID="download-manager-sheet"
      footer={<AppButton title="Done" variant="secondary" onPress={onClose} />}
    >
      <DownloadManagerContent downloader={downloader} onResumeRequest={onResumeRequest} />
    </AppSheet>
  );
}
