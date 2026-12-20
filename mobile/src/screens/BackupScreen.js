import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { Download, Lock, Upload } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import { useApp } from '../context/AppContext';
import {
  exportLocalBackup,
  pickBackupFile,
  restoreBackupEnvelope,
} from '../services/BackupService';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createBackupStyles } from './BackupScreen.styles';

export function BackupScreen() {
  const { lastBackupAt, refreshLastBackupAt } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createBackupStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;

  const [passphrase, setPassphrase] = useState('');
  const [restorePass, setRestorePass] = useState('');
  const [pendingRestore, setPendingRestore] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleExport = async (encrypted) => {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const res = await exportLocalBackup({ encrypted, passphrase });
      refreshLastBackupAt();
      triggerHaptic('success');
      setNotice(
        `Exported ${res.counts.threads} chats, ${res.counts.personas} personas, ${res.counts.user_memory} memories (${encrypted ? 'encrypted' : 'plain JSON'}).`,
      );
    } catch (err) {
      setError(err?.message || 'Backup export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickRestore = async () => {
    setError('');
    setNotice('');
    try {
      const picked = await pickBackupFile();
      if (!picked) return;
      setPendingRestore(picked);
    } catch (err) {
      setError(err?.message || 'Could not read selected backup file.');
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    Alert.alert(
      'Restore local backup?',
      'Matching thread, persona, or memory IDs will be merged/replaced on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            setBusy(true);
            setError('');
            try {
              const counts = await restoreBackupEnvelope(pendingRestore.envelope, restorePass);
              setPendingRestore(null);
              setRestorePass('');
              triggerHaptic('success');
              setNotice(
                `Restored ${counts.threads} chats, ${counts.messages} messages, ${counts.personas} personas, ${counts.user_memory} memories.`,
              );
            } catch (err) {
              setError(err?.message || 'Restore failed. Check passphrase and file.');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.headline}>Export & Backup</Text>
          <Text style={styles.subtitle}>
            Save chats, custom personas, and saved memories locally or to your own encrypted file.
            Model weights are not included.
          </Text>
        </View>

        {lastBackupAt ? (
          <Text style={styles.caption}>Last export: {new Date(lastBackupAt).toLocaleString()}</Text>
        ) : (
          <Text style={styles.caption}>No local backup exported yet.</Text>
        )}

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Encrypted Backup</Text>
          <Text style={styles.caption}>
            Protected with PBKDF2-SHA256 + SHA256-CTR-HMAC. Keep your passphrase safe — it cannot be
            recovered.
          </Text>
          <TextInput
            testID="backup-passphrase-input"
            value={passphrase}
            onChangeText={setPassphrase}
            secureTextEntry
            placeholder="Passphrase (min 6 chars)"
            placeholderTextColor={mutedColor}
            style={styles.input}
          />
          <AppButton
            testID="backup-export-encrypted-btn"
            title="Export Encrypted Backup"
            loading={busy}
            disabled={busy || passphrase.length < 6}
            icon={<Icon icon={Lock} size="md" color={onPrimaryColor} />}
            onPress={() => handleExport(true)}
          />
          <AppButton
            testID="backup-export-plain-btn"
            title="Export Plain JSON"
            variant="secondary"
            disabled={busy}
            icon={<Icon icon={Download} size="md" color={theme.colors.text} />}
            onPress={() => handleExport(false)}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Restore from Backup File</Text>
          <AppButton
            testID="backup-pick-file-btn"
            title="Choose Backup File"
            variant="secondary"
            disabled={busy}
            icon={<Icon icon={Upload} size="md" color={theme.colors.text} />}
            onPress={handlePickRestore}
          />
          {pendingRestore ? (
            <>
              <Text style={styles.caption}>
                Selected: {pendingRestore.name} (
                {pendingRestore.envelope.encrypted ? 'Encrypted' : 'Plain JSON'})
              </Text>
              {pendingRestore.envelope.encrypted ? (
                <TextInput
                  testID="backup-restore-pass-input"
                  value={restorePass}
                  onChangeText={setRestorePass}
                  secureTextEntry
                  placeholder="Enter backup passphrase"
                  placeholderTextColor={mutedColor}
                  style={styles.input}
                />
              ) : null}
              <AppButton
                testID="backup-confirm-restore-btn"
                title="Restore Now"
                loading={busy}
                onPress={handleConfirmRestore}
              />
            </>
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
