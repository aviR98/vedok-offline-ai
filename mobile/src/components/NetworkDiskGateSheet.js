import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import * as Network from 'expo-network';
import { HardDrive, Signal, TriangleAlert, Wifi, WifiOff } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { evaluateDiskGuard } from '../utils/deviceGuard';
import { formatBytes } from '../utils/formatters';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { createNetworkDiskGateStyles } from './NetworkDiskGateSheet.styles';

function getNetworkLabel(networkState) {
  if (!networkState || networkState.isConnected === false) return 'Offline';
  const type = String(networkState.type || '').toUpperCase();
  if (type === 'WIFI') return 'Wi-Fi';
  if (type === 'CELLULAR') return 'Cellular (mobile data)';
  if (type === 'ETHERNET') return 'Ethernet';
  return type || 'Connected';
}

export function NetworkDiskGateSheet({
  visible,
  entry = null,
  freeDiskBytes = null,
  guard = null,
  networkState: initialNetworkState = null,
  onConfirm,
  onClose,
  checkNetworkFn = Network.getNetworkStateAsync,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createNetworkDiskGateStyles(theme), [theme]);
  const [checkedNetworkState, setCheckedNetworkState] = useState(null);
  const [checking, setChecking] = useState(false);

  const networkState = checkedNetworkState ?? initialNetworkState;

  const refreshNetwork = useCallback(async () => {
    setChecking(true);
    try {
      const state = await checkNetworkFn();
      setCheckedNetworkState(state);
    } catch {
      setCheckedNetworkState({ isConnected: false, type: 'UNKNOWN' });
    } finally {
      setChecking(false);
    }
  }, [checkNetworkFn]);

  useEffect(() => {
    if (!visible || initialNetworkState) return undefined;
    let mounted = true;
    checkNetworkFn()
      .then((state) => {
        if (mounted) setCheckedNetworkState(state);
      })
      .catch(() => {
        if (mounted) setCheckedNetworkState({ isConnected: false, type: 'UNKNOWN' });
      });
    return () => {
      mounted = false;
    };
  }, [visible, initialNetworkState, checkNetworkFn]);

  const diskCheck = useMemo(() => {
    if (guard?.disk) return guard.disk;
    if (entry?.size_bytes != null && freeDiskBytes != null) {
      return evaluateDiskGuard(entry.size_bytes, freeDiskBytes);
    }
    return { allowed: true, requiredBytes: 0, reason: null };
  }, [guard, entry, freeDiskBytes]);

  const isOffline = networkState?.isConnected === false;
  const isCellular = String(networkState?.type || '').toUpperCase() === 'CELLULAR';
  const isRamWarn = guard?.ram?.status === 'warn';
  const isRamBlock = guard?.ram?.status === 'block';
  const isBlocked = !diskCheck.allowed || isRamBlock || isOffline;

  const NetworkIcon = isOffline ? WifiOff : isCellular ? Signal : Wifi;
  const itemName = entry?.name || entry?.title || 'Download';
  const warnColor = theme.colors.onWarningSoft || theme.colors.warning;
  const dangerColor = theme.colors.onDangerSoft || theme.colors.danger;

  return (
    <AppSheet
      visible={visible}
      title="Connection & Storage Check"
      subtitle={`Confirm before downloading ${itemName}`}
      onClose={onClose}
      testID="network-disk-gate-sheet"
      footer={
        <View style={styles.footerStack}>
          {!isBlocked ? (
            <AppButton
              testID="network-gate-confirm-btn"
              title={isCellular ? 'Use Mobile Data & Download' : 'Download Now'}
              onPress={() =>
                onConfirm?.({
                  allowCellular: isCellular,
                  allowWarned: isRamWarn,
                })
              }
            />
          ) : (
            <AppButton
              testID="network-gate-recheck-btn"
              title="Check Connection Again"
              loading={checking}
              onPress={refreshNetwork}
            />
          )}
          <AppButton
            testID="network-gate-cancel-btn"
            title={isCellular ? 'Wait for Wi-Fi' : 'Cancel'}
            variant="secondary"
            onPress={onClose}
          />
        </View>
      }
    >
      <View style={styles.container}>
        <GroupedList>
          <ListRow
            icon={NetworkIcon}
            iconColor={isOffline ? theme.colors.danger : theme.colors.primary}
            title="Network"
            value={
              <Text testID="network-gate-type" style={styles.noticeBody}>
                {checking ? 'Checking…' : getNetworkLabel(networkState)}
              </Text>
            }
          />
          <ListRow
            icon={HardDrive}
            title="Download size"
            value={formatBytes(entry?.size_bytes || 0)}
            valueMono
          />
          {diskCheck.requiredBytes > 0 ? (
            <ListRow
              title="Safe space needed"
              subtitle="Includes 1.25× + 256 MiB verification buffer"
              value={formatBytes(diskCheck.requiredBytes)}
              valueMono
            />
          ) : null}
          {freeDiskBytes != null ? (
            <ListRow title="Free space on phone" value={formatBytes(freeDiskBytes)} valueMono />
          ) : null}
        </GroupedList>

        {isOffline ? (
          <View style={[styles.noticeBox, styles.blockBox]}>
            <Icon icon={TriangleAlert} size="md" color={dangerColor} />
            <View style={styles.noticeContent}>
              <Text style={styles.blockTitle}>Offline right now</Text>
              <Text style={styles.noticeBody}>
                Reconnect to Wi-Fi or mobile data to start or resume this download.
              </Text>
            </View>
          </View>
        ) : null}

        {!diskCheck.allowed ? (
          <View style={[styles.noticeBox, styles.blockBox]}>
            <Icon icon={TriangleAlert} size="md" color={dangerColor} />
            <View style={styles.noticeContent}>
              <Text style={styles.blockTitle}>Not enough storage space</Text>
              <Text style={styles.noticeBody}>
                {diskCheck.reason || 'Free up space in Storage before downloading.'}
              </Text>
            </View>
          </View>
        ) : null}

        {isRamBlock ? (
          <View style={[styles.noticeBox, styles.blockBox]}>
            <Icon icon={TriangleAlert} size="md" color={dangerColor} />
            <View style={styles.noticeContent}>
              <Text style={styles.blockTitle}>Memory limit exceeded</Text>
              <Text style={styles.noticeBody}>{guard?.ram?.reason}</Text>
            </View>
          </View>
        ) : null}

        {isCellular && !isBlocked ? (
          <View style={[styles.noticeBox, styles.warnBox]}>
            <Icon icon={TriangleAlert} size="md" color={warnColor} />
            <View style={styles.noticeContent}>
              <Text style={styles.warnTitle}>Mobile data warning</Text>
              <Text style={styles.noticeBody}>
                Downloading {formatBytes(entry?.size_bytes || 0)} over cellular may use a large
                portion of your data plan. Paused downloads stay saved so you can finish on Wi-Fi
                later.
              </Text>
            </View>
          </View>
        ) : null}

        {isRamWarn && !isRamBlock ? (
          <View style={[styles.noticeBox, styles.warnBox]}>
            <Icon icon={TriangleAlert} size="md" color={warnColor} />
            <View style={styles.noticeContent}>
              <Text style={styles.warnTitle}>High memory use</Text>
              <Text style={styles.noticeBody}>{guard?.ram?.reason}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </AppSheet>
  );
}
