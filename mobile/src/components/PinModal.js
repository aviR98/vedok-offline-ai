import React, { useEffect, useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { formatLockoutRemaining } from '../utils/formatters';
import { AppButton } from './AppButton';

function PinModalBody({ mode, onClose, onSubmit, title, subtitle, initialLockoutMs }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [remainingMs, setRemainingMs] = useState(initialLockoutMs);

  useEffect(() => {
    if (remainingMs <= 0) return undefined;
    const id = setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [remainingMs]);

  const handleConfirm = async () => {
    if (remainingMs > 0) return;
    if (!/^\d{4,8}$/.test(pin)) {
      setError('Enter 4 to 8 digits.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await onSubmit(pin);
      if (result && result.ok === false) {
        if (result.remainingMs > 0) {
          setRemainingMs(result.remainingMs);
          setError(`Too many attempts. Locked for ${formatLockoutRemaining(result.remainingMs)}.`);
        } else if (result.reason === 'corrupt') {
          setError('Stored PIN record is corrupted. Locked for safety.');
        } else if (result.reason === 'mismatch') {
          setError(`Incorrect PIN. ${result.attemptsLeft} attempt(s) left.`);
        } else {
          setError('Could not verify PIN.');
        }
        setPin('');
      }
    } catch (err) {
      setError(err?.message || 'PIN action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.backdrop}>
      <View testID="pin-modal-card" style={styles.card}>
        <Text testID="pin-modal-title" style={styles.title}>
          {title || (mode === 'setup' ? 'Set Parent PIN' : 'Enter Parent PIN')}
        </Text>
        <Text style={styles.subtitle}>
          {subtitle ||
            (mode === 'setup'
              ? 'Choose a 4–8 digit PIN stored securely on this device to exit Kid Mode.'
              : 'Kid Mode is locked. Enter the parent PIN to switch profiles.')}
        </Text>

        <TextInput
          testID="pin-modal-input"
          value={pin}
          onChangeText={(val) => setPin(val.replace(/[^0-9]/g, '').slice(0, 8))}
          placeholder="4–8 digits"
          placeholderTextColor={theme.colors.textSecondary}
          keyboardType="number-pad"
          secureTextEntry
          editable={remainingMs <= 0 && !busy}
          accessibilityLabel="Parent PIN input"
          style={[styles.input, Boolean(error) && styles.inputError]}
        />

        {remainingMs > 0 ? (
          <Text style={styles.errorText}>Locked for {formatLockoutRemaining(remainingMs)}</Text>
        ) : error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}

        <View style={styles.actions}>
          <AppButton
            testID="pin-modal-cancel"
            title="Cancel"
            variant="secondary"
            onPress={onClose}
            style={styles.flexBtn}
          />
          <AppButton
            testID="pin-modal-submit"
            title={mode === 'setup' ? 'Save PIN' : 'Unlock'}
            variant="primary"
            loading={busy}
            disabled={remainingMs > 0}
            onPress={handleConfirm}
            style={styles.flexBtn}
          />
        </View>
      </View>
    </View>
  );
}

export function PinModal({
  visible,
  mode = 'verify',
  onClose,
  onSubmit,
  title,
  subtitle,
  lockoutRemainingMs = 0,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible ? (
        <PinModalBody
          key={`${mode}-${lockoutRemainingMs}`}
          mode={mode}
          onClose={onClose}
          onSubmit={onSubmit}
          title={title}
          subtitle={subtitle}
          initialLockoutMs={lockoutRemainingMs}
        />
      ) : null}
    </Modal>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.scrim,
      padding: theme.spacing.lg,
    },
    card: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: theme.colors.surfaceElevated,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.xl,
      gap: theme.spacing.md,
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    input: {
      ...theme.typography.title,
      letterSpacing: 6,
      minHeight: theme.minTouchTarget,
      color: theme.colors.text,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      textAlign: 'center',
    },
    inputError: {
      borderColor: theme.colors.danger,
    },
    errorText: {
      ...theme.typography.label,
      color: theme.colors.danger,
      textAlign: 'center',
    },
    actions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    flexBtn: {
      flex: 1,
    },
  });
