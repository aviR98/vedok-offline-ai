import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  CheckSquare,
  Download,
  FileUp,
  Globe,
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
  MODEL_SOURCE_LABELS,
  downloadByomFromUrl,
  estimateByomRamMb,
  evaluateByomImport,
  importLocalGguf,
  probeByomUrl,
  validateByomUrl,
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

  const [importMode, setImportMode] = useState('file');
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [remoteUrl, setRemoteUrl] = useState('');
  const [probedMeta, setProbedMeta] = useState(null);
  const [probing, setProbing] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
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

  const isUrlMode = importMode === 'url';
  const sizeBytes = isUrlMode
    ? Number(probedMeta?.sizeBytes || 0)
    : Number(selectedAsset?.size || 0);
  const estimatedRamMb = useMemo(
    () => estimateByomRamMb({ sizeBytes, contextLength }),
    [contextLength, sizeBytes],
  );

  const previewGuard = useMemo(() => {
    if (sizeBytes <= 0) return null;
    if (!isUrlMode && !selectedAsset) return null;
    if (isUrlMode && !probedMeta) return null;
    return checkDeviceGuard({
      estimatedRamMb,
      deviceRamMb,
      sizeBytes,
      freeDiskBytes,
      isPack: false,
    });
  }, [deviceRamMb, estimatedRamMb, freeDiskBytes, isUrlMode, probedMeta, selectedAsset, sizeBytes]);

  const gateCheck = useMemo(() => {
    if (isUrlMode) {
      if (!probedMeta) return null;
      return evaluateByomImport({
        sizeBytes,
        freeDiskBytes,
        deviceRamMb,
        contextLength,
        unverifiedAccepted,
        expectedSha256,
      });
    }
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
    isUrlMode,
    probedMeta,
    selectedAsset,
    sizeBytes,
    unverifiedAccepted,
  ]);

  const activeSourceLabel = isUrlMode
    ? MODEL_SOURCE_LABELS.COMMUNITY_URL
    : MODEL_SOURCE_LABELS.LOCAL_FILE;

  const handleModeSwitch = (nextMode) => {
    if (busy || probing || nextMode === importMode) return;
    triggerHaptic('selection');
    setImportMode(nextMode);
    setErrorMsg('');
    setStatusMsg('');
  };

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

  const handleProbeUrl = async () => {
    setErrorMsg('');
    setStatusMsg('');
    triggerHaptic('light');
    const urlCheck = validateByomUrl(remoteUrl);
    if (!urlCheck.ok) {
      setProbedMeta(null);
      setErrorMsg(urlCheck.reason);
      return;
    }
    setProbing(true);
    try {
      const probed = await probeByomUrl({ url: urlCheck.url, contextLength });
      setProbedMeta(probed);
      if (!displayName.trim()) {
        setDisplayName(probed.fileName.replace(GGUF_EXT_RE, '').slice(0, 48));
      }
      triggerHaptic('selection');
      setStatusMsg(
        `Verified URL size (${formatBytes(probed.sizeBytes)}) · Source: ${MODEL_SOURCE_LABELS.COMMUNITY_URL}`,
      );
    } catch (err) {
      setProbedMeta(null);
      setErrorMsg(err?.message || 'Could not inspect model URL.');
    } finally {
      setProbing(false);
    }
  };

  const runImport = async ({ allowWarned = false } = {}) => {
    if (isUrlMode) {
      const urlCheck = validateByomUrl(remoteUrl);
      if (!urlCheck.ok) {
        setErrorMsg(urlCheck.reason);
        return;
      }
    } else if (!selectedAsset) {
      return;
    }

    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    setDownloadProgress(0);
    try {
      const result = isUrlMode
        ? await downloadByomFromUrl({
            url: remoteUrl,
            displayName,
            expectedSha256,
            unverifiedAccepted,
            allowWarned,
            contextLength,
            onProgress: ({ ratio }) => setDownloadProgress(ratio),
          })
        : await importLocalGguf({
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
      const labelNote = result.sourceLabel || activeSourceLabel;
      setStatusMsg(
        result.verifiedAgainstExpected
          ? `Imported & SHA-256 verified (${labelNote}): ${result.model.name}`
          : `Imported (${labelNote}): ${result.model.name}`,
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

  const urlValidation = useMemo(() => validateByomUrl(remoteUrl), [remoteUrl]);
  const canAttemptImport = isUrlMode
    ? urlValidation.ok && unverifiedAccepted && (!probedMeta || Boolean(gateCheck?.ok)) && !busy
    : Boolean(selectedAsset) && unverifiedAccepted && Boolean(gateCheck?.ok) && !busy;

  const submitTitle = isUrlMode
    ? busy
      ? `Downloading ${Math.round(downloadProgress * 100)}%…`
      : 'Download & Import .gguf'
    : busy
      ? 'Importing & Hashing…'
      : 'Import Model Locally';

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headline}>Import Custom Model (.gguf)</Text>
          <Text style={styles.subtitle}>
            Bring your own GGUF weights from local storage or an https:// URL. Device RAM:{' '}
            {formatMb(deviceRamMb)}.
          </Text>
        </View>

        <View testID="byom-mode-switch" accessibilityRole="tablist" style={styles.modeRow}>
          <Pressable
            testID="byom-mode-file"
            accessibilityRole="tab"
            accessibilityState={{ selected: !isUrlMode }}
            onPress={() => handleModeSwitch('file')}
            style={[styles.modeButton, !isUrlMode && styles.modeButtonActive]}
          >
            <Text style={[styles.modeText, !isUrlMode && styles.modeTextActive]}>Local File</Text>
          </Pressable>
          <Pressable
            testID="byom-mode-url"
            accessibilityRole="tab"
            accessibilityState={{ selected: isUrlMode }}
            onPress={() => handleModeSwitch('url')}
            style={[styles.modeButton, isUrlMode && styles.modeButtonActive]}
          >
            <Text style={[styles.modeText, isUrlMode && styles.modeTextActive]}>
              Download from URL
            </Text>
          </Pressable>
        </View>

        <View testID="byom-unverified-banner" style={styles.warningCard}>
          <AlertTriangle size={theme.icon.md} color={theme.colors.warning} />
          <View style={styles.warningCol}>
            <Text style={styles.warningTitle}>Unverified third-party file</Text>
            <Text style={styles.warningBody}>
              Imported models are NOT signed by Vedok&apos;s Ed25519 catalog key. Only load files
              you trust and check RAM compatibility before running.
            </Text>
          </View>
        </View>

        {isUrlMode ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionLabel}>1. Enter https:// .gguf URL</Text>
              <View testID="byom-source-label" style={styles.sourceBadge}>
                <Text style={styles.sourceBadgeText}>{activeSourceLabel}</Text>
              </View>
            </View>
            <TextInput
              testID="byom-url-input"
              value={remoteUrl}
              onChangeText={(next) => {
                setRemoteUrl(next);
                setProbedMeta(null);
                setErrorMsg('');
                setStatusMsg('');
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://huggingface.co/.../model.gguf"
              placeholderTextColor={theme.colors.textSecondary}
              accessibilityLabel="Remote GGUF model HTTPS URL"
              style={styles.input}
            />
            <AppButton
              testID="byom-check-url-btn"
              title={probing ? 'Checking URL…' : 'Check URL & Size'}
              variant="secondary"
              loading={probing}
              icon={<Globe size={theme.icon.md} color={theme.colors.text} />}
              onPress={handleProbeUrl}
              disabled={busy || probing}
            />
            {probedMeta ? (
              <>
                <Text testID="byom-url-meta" style={styles.fileMeta}>
                  {probedMeta.fileName}
                </Text>
                <Text style={styles.fileSub}>
                  Size: {formatBytes(probedMeta.sizeBytes)} · Estimated RAM: ~
                  {formatMb(estimatedRamMb)} · Source: {activeSourceLabel}
                </Text>
              </>
            ) : (
              <Text style={styles.fileSub}>
                Must use https:// and end with .gguf (no query strings). HEAD checks file size
                before downloading.
              </Text>
            )}
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionLabel}>1. Select GGUF file</Text>
              <View testID="byom-source-label" style={styles.sourceBadge}>
                <Text style={styles.sourceBadgeText}>{activeSourceLabel}</Text>
              </View>
            </View>
            <AppButton
              testID="byom-pick-file-btn"
              title={selectedAsset ? 'Choose Different .gguf File' : 'Select .gguf File'}
              variant="secondary"
              icon={<FileUp size={theme.icon.md} color={theme.colors.text} />}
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
        )}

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
                <ShieldCheck size={theme.icon.sm} color={theme.colors.success} />
              ) : (
                <ShieldAlert
                  size={theme.icon.sm}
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
            Vedok always computes SHA-256 on completion and verifies the GGUF header; if provided,
            mismatches are deleted automatically.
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
              <CheckSquare size={theme.icon.md} color={theme.colors.primary} />
            ) : (
              <Square size={theme.icon.md} color={theme.colors.textSecondary} />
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
          title={submitTitle}
          variant="primary"
          icon={
            isUrlMode ? <Download size={theme.icon.md} color={theme.colors.textInverse} /> : null
          }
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
