import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { CheckCircle2, FileText, Image as ImageIcon, ShieldAlert, X } from 'lucide-react-native';

import {
  IMAGE_DOC_TYPES,
  TEXT_DOC_TYPES,
  hasVisionMmproj,
  processDocumentAttachment,
  processImageAttachment,
} from '../services/AttachmentService';
import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { createAttachmentSheetStyles } from './AttachmentSheet.styles';

export function AttachmentSheet({
  visible,
  activeModel = null,
  currentAttachment = null,
  onAttach,
  onClearAttachment,
  onClose,
  testID = 'attachment-sheet',
}) {
  const theme = useTheme();
  const styles = useMemo(() => createAttachmentSheetStyles(theme), [theme]);

  const [draft, setDraft] = useState(currentAttachment);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const visionReady = hasVisionMmproj(activeModel);
  const selected = draft ?? currentAttachment;

  const handlePickDocument = async () => {
    setErrorMsg('');
    setBusy(true);
    triggerHaptic('light');
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [...TEXT_DOC_TYPES],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const processed = await processDocumentAttachment(res.assets[0]);
      setDraft(processed);
      triggerHaptic('success');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load selected document.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickImage = async () => {
    setErrorMsg('');
    setBusy(true);
    triggerHaptic('light');
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [...IMAGE_DOC_TYPES],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const processed = processImageAttachment(res.assets[0], activeModel);
      setDraft(processed);
      triggerHaptic('selection');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load selected image.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAttach = () => {
    if (!selected) return;
    triggerHaptic('success');
    onAttach?.(selected);
    setDraft(null);
    setErrorMsg('');
    onClose?.();
  };

  const handleClear = () => {
    triggerHaptic('light');
    setDraft(null);
    setErrorMsg('');
    onClearAttachment?.();
  };

  const handleClose = () => {
    setDraft(null);
    setErrorMsg('');
    onClose?.();
  };

  return (
    <AppSheet
      testID={testID}
      visible={visible}
      title="Attach Local File"
      subtitle="Processed strictly on this device. Nothing is uploaded."
      onClose={handleClose}
      footer={
        <View style={styles.footerRow}>
          <AppButton
            testID={`${testID}-cancel`}
            title="Cancel"
            variant="secondary"
            onPress={handleClose}
            style={styles.flex}
          />
          <AppButton
            testID={`${testID}-confirm`}
            title="Attach"
            variant="primary"
            disabled={!selected || busy}
            onPress={handleConfirmAttach}
            style={styles.flex}
          />
        </View>
      }
    >
      <Text style={styles.introText}>
        Add a local text note, Markdown doc, PDF reference, or scam screenshot for context.
      </Text>

      <Pressable
        testID={`${testID}-pick-doc`}
        accessibilityRole="button"
        accessibilityLabel="Choose local document (.txt, .md, or .pdf)"
        disabled={busy}
        onPress={handlePickDocument}
        style={({ pressed }) => [styles.optionCard, pressed && styles.optionCardPressed]}
      >
        <View style={styles.optionIconWrap}>
          <FileText size={20} color={theme.colors.primary} />
        </View>
        <View style={styles.optionTextCol}>
          <Text style={styles.optionTitle}>Document (.txt, .md, .pdf)</Text>
          <Text style={styles.optionSubtitle}>
            Reads .txt/.md directly offline. PDFs attach metadata safely.
          </Text>
        </View>
      </Pressable>

      <Pressable
        testID={`${testID}-pick-image`}
        accessibilityRole="button"
        accessibilityLabel="Choose local screenshot or photo for scam check"
        disabled={busy}
        onPress={handlePickImage}
        style={({ pressed }) => [styles.optionCard, pressed && styles.optionCardPressed]}
      >
        <View style={styles.optionIconWrap}>
          <ImageIcon size={20} color={theme.colors.primary} />
        </View>
        <View style={styles.optionTextCol}>
          <Text style={styles.optionTitle}>Scam Screenshot / Image</Text>
          <Text style={styles.optionSubtitle}>
            {visionReady
              ? 'Vision projector ready for local image analysis.'
              : 'Vision projector (mmproj) not loaded — notice will be shown.'}
          </Text>
        </View>
      </Pressable>

      {!visionReady ? (
        <View testID={`${testID}-mmproj-notice`} style={styles.noticeCard}>
          <ShieldAlert size={18} color={theme.colors.warning} />
          <Text style={styles.noticeText}>
            Active model does not have a vision projector (mmproj) loaded. You can still attach an
            image reference or paste suspicious SMS/screenshot text into chat.
          </Text>
        </View>
      ) : null}

      {errorMsg ? (
        <Text testID={`${testID}-error`} style={styles.errorText}>
          {errorMsg}
        </Text>
      ) : null}

      {selected ? (
        <View testID={`${testID}-preview`} style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <View style={styles.previewTitleRow}>
              <CheckCircle2 size={18} color={theme.colors.primary} />
              <Text numberOfLines={1} style={styles.previewName}>
                {selected.name}
              </Text>
            </View>
            <Pressable
              testID={`${testID}-clear`}
              accessibilityRole="button"
              accessibilityLabel="Remove selected attachment"
              onPress={handleClear}
              style={styles.clearBtn}
            >
              <X size={16} color={theme.colors.text} />
            </Pressable>
          </View>
          <Text style={styles.previewMeta}>
            {selected.kind.toUpperCase()} · {formatBytes(selected.sizeBytes || 0)}
          </Text>
          {selected.notice ? <Text style={styles.previewMeta}>{selected.notice}</Text> : null}
          {selected.extractedText ? (
            <Text numberOfLines={4} style={styles.previewExcerpt}>
              {selected.extractedText}
            </Text>
          ) : null}
        </View>
      ) : null}
    </AppSheet>
  );
}
