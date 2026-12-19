import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import * as Network from 'expo-network';
import { HardDrive, Signal, Wifi, WifiOff } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { evaluateDiskGuard } from '../utils/deviceGuard';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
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
      <View style={styles.summaryBox}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <NetworkIcon size={18} color={isOffline ? theme.colors.danger : theme.colors.primary} />
            <Text style={styles.rowLabel}>Network</Text>
          </View>
          <Text testID="network-gate-type" style={styles.rowValue}>
            {checking ? 'Checking…' : getNetworkLabel(networkState)}
          </Text>
        </View>

        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <HardDrive size={18} color={theme.colors.textSecondary} />
            <Text style={styles.rowLabel}>Download size</Text>
          </View>
          <Text style={styles.rowValue}>{formatBytes(entry?.size_bytes || 0)}</Text>
        </View>

        {diskCheck.requiredBytes > 0 ? (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Safe space needed (1.25× + 256 MiB)</Text>
            <Text style={styles.rowValue}>{formatBytes(diskCheck.requiredBytes)}</Text>
          </View>
        ) : null}

        {freeDiskBytes != null ? (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Free storage available</Text>
            <Text style={styles.rowValue}>{formatBytes(freeDiskBytes)}</Text>
          </View>
        ) : null}
      </View>

      {isOffline ? (
        <View style={styles.blockBox}>
          <Text style={styles.blockTitle}>Offline right now</Text>
          <Text style={styles.blockBody}>
            Reconnect to Wi-Fi or mobile data to start or resume this download.
          </Text>
        </View>
      ) : null}

      {!diskCheck.allowed ? (
        <View style={styles.blockBox}>
          <Text style={styles.blockTitle}>Not enough storage space</Text>
          <Text style={styles.blockBody}>
            {diskCheck.reason || 'Free up space in Storage Manager before downloading.'}
          </Text>
        </View>
      ) : null}

      {isRamBlock ? (
        <View style={styles.blockBox}>
          <Text style={styles.blockTitle}>Memory limit exceeded</Text>
          <Text style={styles.blockBody}>{guard?.ram?.reason}</Text>
        </View>
      ) : null}

      {isCellular && !isBlocked ? (
        <View style={styles.warnBox}>
          <Text style={styles.warnTitle}>Mobile data warning</Text>
          <Text style={styles.warnBody}>
            Downloading {formatBytes(entry?.size_bytes || 0)} over cellular may use a large portion
            of your data plan. Paused downloads stay saved so you can finish on Wi-Fi later.
          </Text>
        </View>
      ) : null}

      {isRamWarn && !isRamBlock ? (
        <View style={styles.warnBox}>
          <Text style={styles.warnTitle}>High memory use</Text>
          <Text style={styles.warnBody}>{guard?.ram?.reason}</Text>
        </View>
      ) : null}
    </AppSheet>
  );
}
