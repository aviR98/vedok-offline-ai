import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Camera,
  Check,
  ClipboardCheck,
  GraduationCap,
  Image as ImageIcon,
  Plus,
  RotateCw,
  WifiOff,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  processOcrTextAttachment,
  saveRecentDocument,
  setPendingDocumentHandoff,
} from '../services/AttachmentService';
import { captureAndRecognizePage, pickImageAndRecognizePage } from '../services/OcrService';
import { setPendingToolInput } from '../services/ToolInputBridge';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createScanOcrStyles } from './ScanOcrScreen.styles';

export function ScanOcrScreen({ initialPages = [] }) {
  const router = useRouter();
  const params = useLocalSearchParams?.() || {};
  const returnTo = Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo;
  const returnTarget = Array.isArray(params.returnTarget)
    ? params.returnTarget[0]
    : params.returnTarget;
  const returnLabel = Array.isArray(params.returnLabel)
    ? params.returnLabel[0]
    : params.returnLabel;
  const hasToolReturn = Boolean(returnTo && returnTarget);
  const theme = useTheme();
  const styles = useMemo(() => createScanOcrStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;

  const [pages, setPages] = useState(Array.isArray(initialPages) ? initialPages : []);
  const [destinationMode, setDestinationMode] = useState('student');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleBack = () => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  };

  const handleCapturePage = async (targetPageNumber = null) => {
    setErrorMsg('');
    setBusy(true);
    triggerHaptic('light');
    const pageNumber = targetPageNumber ?? pages.length + 1;
    try {
      const scanned = await captureAndRecognizePage({ pageNumber });
      if (!scanned) return;
      setPages((prev) => {
        if (targetPageNumber !== null) {
          const exists = prev.some((p) => p.pageNumber === targetPageNumber);
          if (exists) {
            return prev.map((p) => (p.pageNumber === targetPageNumber ? scanned : p));
          }
        }
        return [...prev, scanned];
      });
      triggerHaptic('success');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to scan page offline.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickFromLibrary = async () => {
    setErrorMsg('');
    setBusy(true);
    triggerHaptic('light');
    const pageNumber = pages.length + 1;
    try {
      const scanned = await pickImageAndRecognizePage({ pageNumber });
      if (!scanned) return;
      setPages((prev) => [...prev, scanned]);
      triggerHaptic('success');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to read selected image offline.');
    } finally {
      setBusy(false);
    }
  };

  const handleIndexAndChat = () => {
    if (pages.length === 0 || busy) return;
    setErrorMsg('');
    triggerHaptic('success');
    if (hasToolReturn) {
      const combinedText = pages
        .map((p) => String(p?.text || '').trim())
        .filter(Boolean)
        .join('\n\n');
      setPendingToolInput({
        target: returnTarget,
        kind: 'ocr',
        text: combinedText,
        meta: { pageCount: pages.length },
      });
      if (router.canGoBack?.()) {
        router.back();
      } else {
        router.replace(returnTo);
      }
      return;
    }
    const docName =
      pages.length === 1 ? 'Scanned_Page_1.txt' : `Scanned_Pages_${pages.length}p.txt`;
    const attachment = processOcrTextAttachment({
      name: docName,
      pages,
      pageCount: pages.length,
      mode: 'student',
    });
    const enrichedAttachment = {
      ...attachment,
      destinationMode,
    };
    saveRecentDocument(enrichedAttachment);
    setPendingDocumentHandoff(enrichedAttachment);

    const params = { documentMode: 'student' };
    if (destinationMode === 'exam') {
      params.prefill =
        'Build an Exam Prep unit checklist and practice questions from these scanned pages.';
    }
    router.replace({ pathname: '/(tabs)/chat', params });
  };

  const pageLabel = `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`;

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="scan-ocr-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to previous screen"
          onPress={handleBack}
          style={({ pressed }) => [styles.backBtn, pressed && styles.backBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>

        <View style={styles.topCenter}>
          <Text style={styles.topTitle}>Scan Page &amp; OCR</Text>
          <View style={styles.topSubRow}>
            <Icon icon={WifiOff} size={14} color={mutedColor} />
            <Text style={styles.topSubText}>Offline text extraction</Text>
          </View>
        </View>

        <Text testID="scan-ocr-page-count" style={styles.pageCounter}>
          {pageLabel}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {pages.length === 0 ? (
          <View testID="scan-ocr-empty" style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Icon icon={Camera} size="xl" color={theme.colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Capture a printed page</Text>
            <Text style={styles.emptySubtitle}>
              Take a photo or choose an image from this phone to extract printed text 100% offline.
            </Text>
            <View style={styles.emptyActions}>
              <AppButton
                testID="scan-ocr-capture-btn"
                title="Scan page with camera"
                variant="primary"
                disabled={busy}
                icon={<Icon icon={Camera} size="md" color={onPrimaryColor} />}
                onPress={() => handleCapturePage(1)}
              />
              <AppButton
                testID="scan-ocr-pick-btn"
                title="Choose from photos"
                variant="secondary"
                disabled={busy}
                icon={<Icon icon={ImageIcon} size="md" color={theme.colors.text} />}
                onPress={handlePickFromLibrary}
              />
            </View>
          </View>
        ) : (
          pages.map((page) => (
            <View
              key={`ocr-page-${page.pageNumber}`}
              testID={`scan-ocr-page-card-${page.pageNumber}`}
              style={styles.pageCard}
            >
              <View style={styles.pageHeaderRow}>
                <Text style={styles.pageMeta}>
                  Captured · Page {page.pageNumber}
                  {page.blocks?.length ? ` · ${page.blocks.length} blocks` : ''}
                </Text>
                <Pressable
                  testID={`scan-ocr-retake-${page.pageNumber}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Retake page ${page.pageNumber}`}
                  disabled={busy}
                  onPress={() => handleCapturePage(page.pageNumber)}
                  style={({ pressed }) => [styles.retakeBtn, pressed && styles.retakeBtnPressed]}
                >
                  <Icon icon={RotateCw} size="sm" color={theme.colors.text} />
                  <Text style={styles.retakeText}>Retake</Text>
                </Pressable>
              </View>

              <View style={styles.recognizedBox}>
                <Text style={styles.recognizedEyebrow}>Recognized offline text</Text>
                <Text
                  testID={`scan-ocr-page-text-${page.pageNumber}`}
                  style={styles.recognizedBody}
                >
                  {page.text}
                </Text>
              </View>
            </View>
          ))
        )}

        {busy ? (
          <View testID="scan-ocr-busy" style={styles.busyCard}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.busyText}>Extracting printed text on this phone…</Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View testID="scan-ocr-error" style={styles.errorCard}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {hasToolReturn ? null : (
          <View style={styles.sectionBlock}>
            <Text accessibilityRole="header" style={styles.sectionLabel}>
              Send extracted text to
            </Text>
            <View style={styles.modeGrid}>
              <Pressable
                testID="scan-ocr-mode-student"
                accessibilityRole="button"
                accessibilityState={{ selected: destinationMode === 'student' }}
                accessibilityLabel="Student Q&A: Generate study Q&As"
                onPress={() => {
                  triggerHaptic('selection');
                  setDestinationMode('student');
                }}
                style={({ pressed }) => [
                  styles.modeCard,
                  destinationMode === 'student' && styles.modeCardSelected,
                  pressed && styles.modeCardPressed,
                ]}
              >
                <View style={styles.modeHeaderRow}>
                  <Icon icon={GraduationCap} size="sm" color={theme.colors.primary} />
                  <Text
                    style={[
                      styles.modeTitle,
                      destinationMode === 'student' && styles.modeTitleSelected,
                    ]}
                  >
                    Student Q&amp;A
                  </Text>
                </View>
                <Text style={styles.modeSubtitle}>Generate study Q&amp;As</Text>
              </Pressable>

              <Pressable
                testID="scan-ocr-mode-exam"
                accessibilityRole="button"
                accessibilityState={{ selected: destinationMode === 'exam' }}
                accessibilityLabel="Exam Prep: Add to unit checklist"
                onPress={() => {
                  triggerHaptic('selection');
                  setDestinationMode('exam');
                }}
                style={({ pressed }) => [
                  styles.modeCard,
                  destinationMode === 'exam' && styles.modeCardSelected,
                  pressed && styles.modeCardPressed,
                ]}
              >
                <View style={styles.modeHeaderRow}>
                  <Icon icon={ClipboardCheck} size="sm" color={theme.colors.primary} />
                  <Text
                    style={[
                      styles.modeTitle,
                      destinationMode === 'exam' && styles.modeTitleSelected,
                    ]}
                  >
                    Exam Prep
                  </Text>
                </View>
                <Text style={styles.modeSubtitle}>Add to unit checklist</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.actionsBlock}>
          <AppButton
            testID="scan-ocr-index-btn"
            title={
              hasToolReturn
                ? returnLabel
                  ? `Use in ${returnLabel}`
                  : 'Use Scan in Tool'
                : 'Index & Chat with Scan'
            }
            variant="primary"
            disabled={pages.length === 0 || busy}
            icon={<Icon icon={Check} size="md" color={onPrimaryColor} />}
            onPress={handleIndexAndChat}
          />
          <AppButton
            testID="scan-ocr-add-page-btn"
            title="Add another page"
            variant="secondary"
            disabled={busy}
            icon={<Icon icon={Plus} size="sm" color={theme.colors.text} />}
            onPress={() => handleCapturePage(null)}
          />
          {pages.length > 0 ? (
            <AppButton
              testID="scan-ocr-pick-library-btn"
              title="Add page from photos"
              variant="ghost"
              disabled={busy}
              icon={<Icon icon={ImageIcon} size="sm" color={theme.colors.primary} />}
              onPress={handlePickFromLibrary}
            />
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
