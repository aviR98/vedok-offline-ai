import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  CheckSquare,
  FileUp,
  ShieldAlert,
  ShieldCheck,
  Square,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { ScreenContainer } from '../components/ScreenContainer';
import { useApp } from '../context/AppContext';
import {
  BYOM_ALLOWED_CONTEXTS,
  DEFAULT_BYOM_CONTEXT_LENGTH,
  GGUF_EXT_RE,
  estimateByomRamMb,
  evaluateByomImport,
  importLocalGguf,
  validateGgufSelection,
} from '../services/ByomService';
import { useTheme } from '../theme/ThemeProvider';
import { checkDeviceGuard } from '../utils/deviceGuard';
import { formatBytes, formatMb } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { createByomImportStyles } from './ByomImportScreen.styles';

export function ByomImportScreen() {
  const router = useRouter();
  const { deviceRamMb, refreshLocalState, selectModel } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createByomImportStyles(theme), [theme]);

  const [selectedAsset, setSelectedAsset] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [contextLength, setContextLength] = useState(DEFAULT_BYOM_CONTEXT_LENGTH);
  const [expectedSha256, setExpectedSha256] = useState('');
  const [unverifiedAccepted, setUnverifiedAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [warnSheetVisible, setWarnSheetVisible] = useState(false);

  const freeDiskBytes =
    typeof Paths?.availableDiskSpace === 'number' ? Paths.availableDiskSpace : 0;

  const sizeBytes = Number(selectedAsset?.size || 0);
  const estimatedRamMb = useMemo(
    () => estimateByomRamMb({ sizeBytes, contextLength }),
    [contextLength, sizeBytes],
  );

  const previewGuard = useMemo(() => {
    if (!selectedAsset || sizeBytes <= 0) return null;
    return checkDeviceGuard({
      estimatedRamMb,
      deviceRamMb,
      sizeBytes,
      freeDiskBytes,
      isPack: false,
    });
  }, [deviceRamMb, estimatedRamMb, freeDiskBytes, selectedAsset, sizeBytes]);

  const gateCheck = useMemo(() => {
    if (!selectedAsset) return null;
    return evaluateByomImport({
      sizeBytes,
      freeDiskBytes,
      deviceRamMb,
      contextLength,
      unverifiedAccepted,
      expectedSha256,
    });
  }, [
    contextLength,
    deviceRamMb,
    expectedSha256,
    freeDiskBytes,
    selectedAsset,
    sizeBytes,
    unverifiedAccepted,
  ]);

  const handlePickFile = async () => {
    setErrorMsg('');
    setStatusMsg('');
    triggerHaptic('light');
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const check = validateGgufSelection(asset);
      if (!check.ok) {
        setSelectedAsset(null);
        setErrorMsg(check.reason);
        return;
      }
      setSelectedAsset(asset);
      setDisplayName(check.fileName.replace(GGUF_EXT_RE, '').slice(0, 48));
      setUnverifiedAccepted(false);
      triggerHaptic('selection');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not open file picker.');
    }
  };

  const runImport = async ({ allowWarned = false } = {}) => {
    if (!selectedAsset) return;
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const result = await importLocalGguf({
        asset: selectedAsset,
        displayName,
        expectedSha256,
        unverifiedAccepted,
        allowWarned,
        contextLength,
      });
      await refreshLocalState();
      if (result?.model?.id) {
        await selectModel(result.model.id).catch(() => {});
      }
      triggerHaptic('success');
      setStatusMsg(
        result.verifiedAgainstExpected
          ? `Imported & SHA-256 verified: ${result.model.name}`
          : `Imported unverified local model: ${result.model.name}`,
      );
      router.back();
    } catch (err) {
      if (err?.code === 'RAM_WARN_CONFIRM_REQUIRED') {
        setWarnSheetVisible(true);
      } else {
        setErrorMsg(err?.message || 'Import failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const canAttemptImport =
    Boolean(selectedAsset) && unverifiedAccepted && Boolean(gateCheck?.ok) && !busy;

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headline}>Import Local Model (.gguf)</Text>
          <Text style={styles.subtitle}>
            Bring your own GGUF weights offline. Device RAM: {formatMb(deviceRamMb)}.
          </Text>
        </View>

        <View testID="byom-unverified-banner" style={styles.warningCard}>
          <AlertTriangle size={20} color={theme.colors.warning} />
          <View style={styles.warningCol}>
            <Text style={styles.warningTitle}>Unverified third-party file</Text>
            <Text style={styles.warningBody}>
              Imported models are NOT signed by Vedok&apos;s Ed25519 catalog key. Only load files
              you trust and check RAM compatibility before running.
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>1. Select GGUF file</Text>
          <AppButton
            testID="byom-pick-file-btn"
            title={selectedAsset ? 'Choose Different .gguf File' : 'Select .gguf File'}
            variant="secondary"
            icon={<FileUp size={18} color={theme.colors.text} />}
            onPress={handlePickFile}
            disabled={busy}
          />
          {selectedAsset ? (
            <>
              <Text testID="byom-selected-file" style={styles.fileMeta}>
                {selectedAsset.name || 'local-model.gguf'}
              </Text>
              <Text style={styles.fileSub}>
                Size: {formatBytes(sizeBytes)} · Estimated RAM: ~{formatMb(estimatedRamMb)}
              </Text>
            </>
          ) : (
            <Text style={styles.fileSub}>No file chosen yet. Must end with .gguf.</Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>2. Model details & context</Text>
          <TextInput
            testID="byom-name-input"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Display name"
            placeholderTextColor={theme.colors.textSecondary}
            accessibilityLabel="Custom model display name"
            style={styles.input}
          />
          <View style={styles.chipRow}>
            {BYOM_ALLOWED_CONTEXTS.map((ctx) => {
              const active = contextLength === ctx;
              return (
                <Pressable
                  key={ctx}
                  testID={`byom-ctx-${ctx}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    triggerHaptic('selection');
                    setContextLength(ctx);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{ctx} ctx</Text>
                </Pressable>
              );
            })}
          </View>

          {previewGuard ? (
            <View
              testID="byom-guard-badge"
              style={[
                styles.guardBadge,
                previewGuard.status === 'allow'
                  ? styles.guardAllow
                  : previewGuard.status === 'warn'
                    ? styles.guardWarn
                    : styles.guardBlock,
              ]}
            >
              {previewGuard.status === 'allow' ? (
                <ShieldCheck size={16} color={theme.colors.success} />
              ) : (
                <ShieldAlert
                  size={16}
                  color={
                    previewGuard.status === 'warn' ? theme.colors.warning : theme.colors.danger
                  }
                />
              )}
              <Text
                style={
                  previewGuard.status === 'allow'
                    ? styles.guardTextAllow
                    : previewGuard.status === 'warn'
                      ? styles.guardTextWarn
                      : styles.guardTextBlock
                }
              >
                {previewGuard.status === 'allow'
                  ? 'Fits device RAM & storage'
                  : previewGuard.status === 'warn'
                    ? 'High RAM usage — may run slower'
                    : previewGuard.disk?.reason || previewGuard.ram?.reason || 'Blocked'}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>3. Optional SHA-256 verification</Text>
          <TextInput
            testID="byom-sha256-input"
            value={expectedSha256}
            onChangeText={setExpectedSha256}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="64-char hex digest (optional)"
            placeholderTextColor={theme.colors.textSecondary}
            accessibilityLabel="Optional expected SHA-256 checksum"
            style={styles.input}
          />
          <Text style={styles.fileSub}>
            If provided, Vedok verifies the copied file digest and deletes it on mismatch.
          </Text>
        </View>

        <View style={styles.card}>
          <Pressable
            testID="byom-unverified-checkbox"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: unverifiedAccepted }}
            onPress={() => {
              triggerHaptic('selection');
              setUnverifiedAccepted((prev) => !prev);
            }}
            style={styles.confirmRow}
          >
            {unverifiedAccepted ? (
              <CheckSquare size={22} color={theme.colors.primary} />
            ) : (
              <Square size={22} color={theme.colors.textSecondary} />
            )}
            <Text style={styles.confirmText}>
              I understand this is an unverified third-party file and accept responsibility for
              loading it locally.
            </Text>
          </Pressable>
        </View>

        {errorMsg ? (
          <Text testID="byom-error" style={styles.errorText}>
            {errorMsg}
          </Text>
        ) : null}
        {statusMsg ? (
          <Text testID="byom-status" style={styles.statusText}>
            {statusMsg}
          </Text>
        ) : null}

        <AppButton
          testID="byom-import-btn"
          title={busy ? 'Importing & Hashing…' : 'Import Model Locally'}
          variant="primary"
          loading={busy}
          disabled={!canAttemptImport}
          onPress={() => runImport({ allowWarned: false })}
        />
      </ScrollView>

      <AppSheet
        testID="byom-ram-warn-sheet"
        visible={warnSheetVisible}
        title="High Memory Usage"
        subtitle="This file uses over half of your device RAM."
        onClose={() => !busy && setWarnSheetVisible(false)}
        footer={
          <View style={styles.footerRow}>
            <AppButton
              title="Cancel"
              variant="secondary"
              disabled={busy}
              onPress={() => setWarnSheetVisible(false)}
              style={styles.flex}
            />
            <AppButton
              testID="byom-ram-warn-confirm"
              title="Import Anyway"
              variant="danger"
              loading={busy}
              onPress={() => {
                setWarnSheetVisible(false);
                runImport({ allowWarned: true });
              }}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.fileSub}>
          Estimated RAM: ~{formatMb(estimatedRamMb)} on {formatMb(deviceRamMb)} device. You may
          experience slow replies or OS termination under heavy multitasking.
        </Text>
      </AppSheet>
    </ScreenContainer>
  );
}
