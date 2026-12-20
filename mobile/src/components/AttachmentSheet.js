import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import {
  Briefcase,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react-native';

import {
  IMAGE_DOC_TYPES,
  TEXT_DOC_TYPES,
  getRecentDocuments,
  hasVisionMmproj,
  processDocumentAttachment,
  processImageAttachment,
  processPastedTextAttachment,
  saveRecentDocument,
} from '../services/AttachmentService';
import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { createAttachmentSheetStyles } from './AttachmentSheet.styles';

function formatRecentMeta(doc) {
  const pages = Number(doc?.pageCount) || 1;
  const modeTag = doc?.mode === 'pro' ? 'Pro' : doc?.mode === 'student' ? 'Q&A' : 'Local';
  return `${pages}p · ${modeTag}`;
}

export function AttachmentSheet({
  visible,
  activeModel = null,
  currentAttachment = null,
  documentMode = 'standard',
  onSelectMode,
  onOpenScanOcr,
  onAttach,
  onClearAttachment,
  onClose,
  testID = 'attachment-sheet',
}) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createAttachmentSheetStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const [draft, setDraft] = useState(currentAttachment);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [selectedMode, setSelectedMode] = useState(documentMode || 'standard');
  const [prevDocMode, setPrevDocMode] = useState(documentMode);
  if (prevDocMode !== documentMode) {
    setPrevDocMode(documentMode);
    setSelectedMode(documentMode || 'standard');
  }
  const [recentVersion, setRecentVersion] = useState(0);
  const recentDocs = useMemo(() => {
    void recentVersion;
    return visible ? getRecentDocuments() : [];
  }, [visible, recentVersion]);

  const visionReady = hasVisionMmproj(activeModel);
  const selected = draft ?? currentAttachment;

  const handleSelectMode = (nextMode) => {
    triggerHaptic('selection');
    setSelectedMode(nextMode);
    onSelectMode?.(nextMode);
    if (draft) {
      setDraft((prev) => (prev ? { ...prev, mode: nextMode } : prev));
    }
  };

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
      const withMode = { ...processed, mode: selectedMode };
      setDraft(withMode);
      saveRecentDocument(withMode);
      setRecentVersion((v) => v + 1);
      setPasteOpen(false);
      triggerHaptic('success');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load selected document.');
    } finally {
      setBusy(false);
    }
  };

  const handleScanWithCamera = () => {
    triggerHaptic('selection');
    setDraft(null);
    setErrorMsg('');
    setPasteOpen(false);
    onClose?.();
    if (typeof onOpenScanOcr === 'function') {
      onOpenScanOcr();
    } else {
      router.push('/scan-ocr');
    }
  };

  const handleTogglePaste = () => {
    triggerHaptic('selection');
    setErrorMsg('');
    setPasteOpen((prev) => !prev);
  };

  const handleApplyPaste = () => {
    setErrorMsg('');
    try {
      const processed = processPastedTextAttachment(pasteText, { mode: selectedMode });
      setDraft(processed);
      saveRecentDocument(processed);
      setRecentVersion((v) => v + 1);
      setPasteOpen(false);
      setPasteText('');
      triggerHaptic('success');
    } catch (err) {
      setErrorMsg(err?.message || 'Paste or enter some text first.');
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
      setPasteOpen(false);
      triggerHaptic('selection');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load selected image.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectRecent = (doc) => {
    triggerHaptic('selection');
    setErrorMsg('');
    setPasteOpen(false);
    setDraft({ ...doc, mode: selectedMode });
  };

  const handleConfirmAttach = () => {
    let attachmentToUse = selected;
    if (!attachmentToUse && pasteOpen && pasteText.trim()) {
      attachmentToUse = processPastedTextAttachment(pasteText, { mode: selectedMode });
      saveRecentDocument(attachmentToUse);
      setRecentVersion((v) => v + 1);
    }
    if (!attachmentToUse) return;
    triggerHaptic('success');
    onAttach?.({ ...attachmentToUse, mode: selectedMode });
    setDraft(null);
    setPasteText('');
    setPasteOpen(false);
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
    setPasteOpen(false);
    setErrorMsg('');
    onClose?.();
  };

  const canConfirm = Boolean((selected || (pasteOpen && pasteText.trim())) && !busy);

  return (
    <AppSheet
      testID={testID}
      visible={visible}
      title="Attach to chat"
      subtitle="Processed locally on this phone"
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
            disabled={!canConfirm}
            onPress={handleConfirmAttach}
            style={styles.flex}
          />
        </View>
      }
    >
      <GroupedList testID={`${testID}-sources`}>
        <ListRow
          testID={`${testID}-pick-doc`}
          disabled={busy}
          onPress={handlePickDocument}
          accessibilityLabel="Choose document (PDF, TXT, Markdown, or CSV)"
          leading={
            <View style={styles.leadingBoxPrimary}>
              <Icon icon={FileText} size="md" color={theme.colors.primary} />
            </View>
          }
          title="Choose document"
          subtitle="PDF, TXT, Markdown, or CSV"
          chevron
        />
        <ListRow
          testID={`${testID}-scan-ocr`}
          disabled={busy}
          onPress={handleScanWithCamera}
          accessibilityLabel="Scan page with camera offline"
          leading={
            <View style={styles.leadingBoxSunken}>
              <Icon icon={Camera} size="md" color={theme.colors.text} />
            </View>
          }
          title="Scan page with camera"
          subtitle="Extract printed text offline"
          chevron
        />
        <ListRow
          testID={`${testID}-paste-note`}
          disabled={busy}
          onPress={handleTogglePaste}
          accessibilityLabel="Paste text or note"
          leading={
            <View style={styles.leadingBoxSunken}>
              <Icon icon={ClipboardPaste} size="md" color={theme.colors.text} />
            </View>
          }
          title="Paste text or note"
          subtitle="Ask about copied passages"
          chevron
        />
        <ListRow
          testID={`${testID}-pick-image`}
          disabled={busy}
          onPress={handlePickImage}
          accessibilityLabel="Choose local screenshot or photo"
          leading={
            <View style={styles.leadingBoxSunken}>
              <Icon icon={ImageIcon} size="md" color={theme.colors.text} />
            </View>
          }
          title="Screenshot or photo"
          subtitle={
            visionReady ? 'Vision projector ready locally' : 'Vision projector (mmproj) not loaded'
          }
          chevron
        />
      </GroupedList>

      {pasteOpen ? (
        <View testID={`${testID}-paste-box`} style={styles.pasteBox}>
          <TextInput
            testID={`${testID}-paste-input`}
            value={pasteText}
            onChangeText={setPasteText}
            multiline
            placeholder="Paste or type passage, notes, or message here…"
            placeholderTextColor={mutedColor}
            accessibilityLabel="Paste text or note input"
            style={styles.pasteInput}
          />
          <View style={styles.pasteActions}>
            <AppButton
              testID={`${testID}-paste-apply`}
              title="Use pasted note"
              variant="secondary"
              disabled={!pasteText.trim()}
              onPress={handleApplyPaste}
            />
          </View>
        </View>
      ) : null}

      <View style={styles.sectionBlock}>
        <Text accessibilityRole="header" style={styles.sectionLabel}>
          Document mode
        </Text>
        <View style={styles.modeGrid}>
          <Pressable
            testID={`${testID}-mode-student`}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedMode === 'student' }}
            accessibilityLabel="Student document mode: Q&A from PDF"
            onPress={() => handleSelectMode('student')}
            style={({ pressed }) => [
              styles.modeCard,
              selectedMode === 'student' && styles.modeCardSelected,
              pressed && styles.modeCardPressed,
            ]}
          >
            <View style={styles.modeHeaderRow}>
              <Icon icon={GraduationCap} size="sm" color={theme.colors.primary} />
              <Text
                style={[styles.modeTitle, selectedMode === 'student' && styles.modeTitleSelected]}
              >
                Student
              </Text>
            </View>
            <Text style={styles.modeSubtitle}>Q&amp;A from PDF</Text>
          </Pressable>

          <Pressable
            testID={`${testID}-mode-pro`}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedMode === 'pro' }}
            accessibilityLabel="Professional document mode: Overview and key points"
            onPress={() => handleSelectMode('pro')}
            style={({ pressed }) => [
              styles.modeCard,
              selectedMode === 'pro' && styles.modeCardSelected,
              pressed && styles.modeCardPressed,
            ]}
          >
            <View style={styles.modeHeaderRow}>
              <Icon icon={Briefcase} size="sm" color={theme.colors.primary} />
              <Text style={[styles.modeTitle, selectedMode === 'pro' && styles.modeTitleSelected]}>
                Professional
              </Text>
            </View>
            <Text style={styles.modeSubtitle}>Overview &amp; key points</Text>
          </Pressable>
        </View>
      </View>

      {recentDocs.length > 0 ? (
        <GroupedList testID={`${testID}-recent-list`} label="Recent on this phone">
          {recentDocs.map((doc, idx) => (
            <ListRow
              key={doc.id || `${doc.name}-${idx}`}
              testID={`${testID}-recent-${idx}`}
              icon={FileText}
              iconColor={theme.colors.primary}
              title={doc.name}
              titleNumberOfLines={1}
              value={formatRecentMeta(doc)}
              valueMono
              onPress={() => handleSelectRecent(doc)}
            />
          ))}
        </GroupedList>
      ) : null}

      {!visionReady ? (
        <View testID={`${testID}-mmproj-notice`} style={styles.noticeCard}>
          <Icon icon={ShieldAlert} size="sm" color={theme.colors.warning} />
          <Text style={styles.noticeText}>
            Active model does not have a vision projector (mmproj) loaded. Use Scan page with camera
            for offline OCR, or paste text directly.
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
              <Icon icon={CheckCircle2} size="sm" color={theme.colors.primary} />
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
              <Icon icon={X} size="sm" color={theme.colors.text} />
            </Pressable>
          </View>
          <Text style={styles.previewMeta}>
            {selected.kind?.toUpperCase() || 'FILE'} · {formatBytes(selected.sizeBytes || 0)}
            {selected.pageCount ? ` · ${selected.pageCount}p` : ''}
          </Text>
          {selected.notice ? <Text style={styles.previewNotice}>{selected.notice}</Text> : null}
          {selected.extractedText ? (
            <Text numberOfLines={4} style={styles.previewExcerpt}>
              {selected.extractedText}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View testID={`${testID}-privacy-footer`} style={styles.privacyFooter}>
        <Icon icon={WifiOff} size="sm" color={mutedColor} />
        <Text style={styles.privacyText}>Files stay on this device and are never uploaded</Text>
      </View>
    </AppSheet>
  );
}
