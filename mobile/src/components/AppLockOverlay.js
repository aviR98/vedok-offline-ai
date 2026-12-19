import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Lock, ShieldCheck } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { promptAppUnlock } from '../utils/appLock';
import { AppButton } from './AppButton';

export function AppLockOverlay({ visible, blurOnly = false, onUnlock }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [error, setError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const handleUnlock = useCallback(async () => {
    setError('');
    setUnlocking(true);
    try {
      const res = await promptAppUnlock();
      if (res.ok) {
        onUnlock?.();
      } else if (res.reason === 'unavailable') {
        setError('Biometrics or device passcode is not set up on this phone.');
        onUnlock?.();
      } else if (res.reason !== 'user_cancel' && res.reason !== 'canceled') {
        setError('Authentication failed. Please try again.');
      }
    } finally {
      setUnlocking(false);
    }
  }, [onUnlock]);

  if (!visible) return null;

  return (
    <View testID="app-lock-overlay" style={styles.overlay}>
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          {blurOnly ? (
            <ShieldCheck size={32} color={theme.colors.primary} />
          ) : (
            <Lock size={32} color={theme.colors.primary} />
          )}
        </View>
        <Text style={styles.title}>{blurOnly ? 'Vedok Hidden' : 'Vedok Locked'}</Text>
        <Text style={styles.subtitle}>
          {blurOnly
            ? 'Private screen hidden while switching apps.'
            : 'Unlock with biometrics or device passcode to view offline chats.'}
        </Text>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {!blurOnly ? (
          <AppButton
            testID="app-lock-unlock-btn"
            title="Unlock"
            loading={unlocking}
            onPress={handleUnlock}
          />
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 999,
      elevation: 20,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.xl,
      padding: theme.spacing.xl,
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    iconWrap: {
      width: 64,
      height: 64,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.text,
      textAlign: 'center',
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
    errorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
      textAlign: 'center',
    },
  });
