import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Bug,
  Check,
  CircleCheck,
  Copy,
  LockKeyhole,
  Send,
  Share2,
  ShieldCheck,
} from 'lucide-react-native';

import { PROFILE_IDS } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import {
  buildGitHubIssueUrl,
  clearCrashEntries,
  formatCrashTraceBlock,
  getLatestCrashEntry,
  submitIssueReport,
} from '../utils/crashLog';
import { formatMb } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { getPinStatus, setKidPin, verifyKidPin } from '../utils/securePin';
import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { PinModal } from '../components/PinModal';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { createSupportRequestStyles } from './SupportRequestScreen.styles';

const SUPPORT_EMAIL = 'support@vedok.app';
const APP_VERSION = Constants?.expoConfig?.version || '1.1.1';

const TOPICS = ['Bug report', 'Crash report', 'Model speed', 'Feature idea', 'Life Pack issue'];
export const REPORT_MODULES = [
  'Chat',
  'Library / Downloads',
  'Offline Voice',
  'OCR / PDF',
  'Life Packs',
  'Settings',
  'Other',
];

function matchInitialModule(rawParam) {
  if (typeof rawParam !== 'string' || !rawParam.trim()) return REPORT_MODULES[0];
  const lower = rawParam.trim().toLowerCase();
  const match = REPORT_MODULES.find((item) => item.toLowerCase().includes(lower));
  return match || 'Other';
}

export function buildSupportSummary({
  topic = 'Bug report',
  screenModule = 'Other',
  subject = '',
  details = '',
  suggestions = '',
  includeSpecs = true,
  includeCrashTrace = false,
  crashEntry = null,
  modelName = null,
  contextLength = null,
  deviceRamMb = null,
  backupOk = true,
}) {
  const lines = [
    'Vedok Offline Support Draft (zero chats or documents included)',
    `Topic: ${topic}`,
    `Screen / Module: ${screenModule || 'Other'}`,
    `Subject: ${String(subject || '').trim() || '(none)'}`,
    `Details: ${String(details || '').trim() || '(none)'}`,
  ];
  const cleanSuggestion = String(suggestions || '').trim();
  if (cleanSuggestion) {
    lines.push(`Suggestions: ${cleanSuggestion}`);
  }
  if (includeSpecs) {
    lines.push(
      '--- Device & Model Specs ---',
      `App: Vedok ${APP_VERSION}`,
      `Platform: ${Platform.OS} ${String(Platform.Version ?? 'unknown')}`,
      `Model: ${modelName || 'none'}`,
      `Context: ${contextLength || 4096} tok`,
      `Device RAM: ${deviceRamMb ? formatMb(deviceRamMb) : 'unknown'}`,
      `Backup exclusion: ${backupOk ? 'ok' : 'needs_attention'}`,
    );
  }
  if (includeCrashTrace && crashEntry) {
    lines.push('--- Sanitized Crash / Error Trace ---', formatCrashTraceBlock(crashEntry));
  }
  return lines.join('\n');
}

export function SupportRequestScreen() {
  const router = useRouter();
  const params = useLocalSearchParams?.() || {};
  const { activeProfileId, activeModel, diagnostics, deviceRamMb, backupExclusionStatus } =
    useApp();
  const theme = useTheme();
  const styles = useMemo(() => createSupportRequestStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;

  const isKidMode = activeProfileId === PROFILE_IDS.KID;
  const backupOk = backupExclusionStatus?.ok !== false;

  const [latestCrash, setLatestCrash] = useState(() => getLatestCrashEntry());
  const [topic, setTopic] = useState(() => (latestCrash ? 'Crash report' : TOPICS[0]));
  const [screenModule, setScreenModule] = useState(() =>
    matchInitialModule(params?.screen || params?.module || latestCrash?.module),
  );
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [includeSpecs, setIncludeSpecs] = useState(true);
  const [includeCrashTrace, setIncludeCrashTrace] = useState(() => Boolean(latestCrash));
  const [draftSaved, setDraftSaved] = useState(false);
  const [submittingIssue, setSubmittingIssue] = useState(false);
  const [createdIssue, setCreatedIssue] = useState(null);
  const [toast, setToast] = useState({ message: '', tone: 'success' });
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const keyboardWrapRef = useRef(null);
  const [pinModal, setPinModal] = useState({
    visible: false,
    mode: 'verify',
    pendingAction: null,
    lockoutMs: 0,
  });

  const handleKeyboardWrapLayout = useCallback(() => {
    if (Platform.OS !== 'android') return;
    keyboardWrapRef.current?.measureInWindow?.((_x, y) => {
      if (Number.isFinite(y) && y >= 0) {
        setKeyboardOffset((prev) => (prev === y ? prev : y));
      }
    });
  }, []);

  const summaryText = useMemo(
    () =>
      buildSupportSummary({
        topic,
        screenModule,
        subject,
        details,
        suggestions,
        includeSpecs,
        includeCrashTrace,
        crashEntry: latestCrash,
        modelName: activeModel?.name || null,
        contextLength: diagnostics?.contextLength || 4096,
        deviceRamMb,
        backupOk,
      }),
    [
      topic,
      screenModule,
      subject,
      details,
      suggestions,
      includeSpecs,
      includeCrashTrace,
      latestCrash,
      activeModel?.name,
      diagnostics?.contextLength,
      deviceRamMb,
      backupOk,
    ],
  );

  const specsLine = `Vedok ${APP_VERSION} · ${activeModel?.name || 'No model'} · ${
    deviceRamMb ? formatMb(deviceRamMb) : 'Offline'
  }`;

  const closePinModal = () =>
    setPinModal({ visible: false, mode: 'verify', pendingAction: null, lockoutMs: 0 });

  const executePrepareEmail = async () => {
    await Clipboard.setStringAsync(summaryText);
    setDraftSaved(true);
    triggerHaptic('success');
    setToast({
      message: 'Support draft saved & copied. Open your mail app when online.',
      tone: 'success',
    });

    const mailSubject = encodeURIComponent(
      `[Vedok ${APP_VERSION}] ${topic}: ${subject.trim() || 'Support Request'}`,
    );
    const mailBody = encodeURIComponent(summaryText);
    const mailUrl = `mailto:${SUPPORT_EMAIL}?subject=${mailSubject}&body=${mailBody}`;
    try {
      const canOpen = await Linking.canOpenURL(mailUrl);
      if (canOpen) {
        await Linking.openURL(mailUrl);
      }
    } catch {
      // Offline / no mail client configured — local draft & clipboard copy already succeeded.
    }
  };

  const executeExportDraft = async () => {
    const dir = LegacyFS.cacheDirectory || LegacyFS.documentDirectory || 'file:///mock-cache/';
    const fileUri = `${dir}vedok-support-draft.txt`;
    await LegacyFS.writeAsStringAsync(fileUri, summaryText);
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/plain',
        dialogTitle: 'Export Vedok Support Draft',
      });
    }
    setDraftSaved(true);
    triggerHaptic('success');
    setToast({ message: 'Diagnostic draft exported.', tone: 'success' });
  };

  const executeOpenGitHubIssue = async () => {
    await Clipboard.setStringAsync(summaryText);
    setDraftSaved(true);
    setCreatedIssue(null);
    setSubmittingIssue(true);
    const title = `[Vedok ${APP_VERSION}] [${screenModule}] ${subject.trim() || topic}`;
    const issueLabel = topic === 'Feature idea' ? 'enhancement' : 'bug';
    try {
      const submitted = await submitIssueReport({
        topic,
        screenModule,
        title,
        body: summaryText,
        appVersion: APP_VERSION,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
      });
      if (submitted.ok) {
        setCreatedIssue({ number: submitted.issueNumber, url: submitted.issueUrl });
        triggerHaptic('success');
        setToast({
          message: submitted.issueNumber
            ? `Reported directly as GitHub Issue #${submitted.issueNumber}.`
            : 'Issue reported directly to GitHub.',
          tone: 'success',
        });
        return;
      }

      if (submitted.reason === 'unconfigured') {
        const { url, truncated } = buildGitHubIssueUrl({
          title,
          body: summaryText,
          labels: issueLabel,
        });
        triggerHaptic('warning');
        setToast({
          message: truncated
            ? 'Direct reporting not configured yet. Full report copied — opening browser draft.'
            : 'Direct reporting not configured yet. Report copied — opening browser draft.',
          tone: 'warning',
        });
        try {
          const canOpen = await Linking.canOpenURL(url);
          if (canOpen) {
            await Linking.openURL(url);
          }
        } catch {
          // Offline / browser unavailable — clipboard copy already succeeded.
        }
        return;
      }

      triggerHaptic('warning');
      setToast({
        message:
          submitted.reason === 'rate_limited'
            ? 'Too many reports right now. Full report copied — try again later.'
            : 'Could not reach server. Full sanitized report copied to clipboard.',
        tone: 'warning',
      });
    } finally {
      setSubmittingIssue(false);
    }
  };

  const runActionKey = async (actionKey) => {
    if (actionKey === 'github') await executeOpenGitHubIssue();
    if (actionKey === 'prepare') await executePrepareEmail();
    if (actionKey === 'export') await executeExportDraft();
  };

  const runWithKidGate = async (actionKey) => {
    if (!isKidMode) {
      await runActionKey(actionKey);
      return;
    }

    const status = await getPinStatus();
    if (status.state === 'empty') {
      setPinModal({
        visible: true,
        mode: 'setup',
        pendingAction: actionKey,
        lockoutMs: 0,
      });
      return;
    }

    setPinModal({
      visible: true,
      mode: 'verify',
      pendingAction: actionKey,
      lockoutMs: status.remainingMs || 0,
    });
  };

  const handleCopySummary = async () => {
    await Clipboard.setStringAsync(summaryText);
    setDraftSaved(true);
    triggerHaptic('selection');
    setToast({ message: 'Sanitized summary copied to clipboard.', tone: 'success' });
  };

  const handlePinSubmit = async (pin) => {
    if (pinModal.mode === 'setup') {
      await setKidPin(pin);
      const pending = pinModal.pendingAction;
      closePinModal();
      await runActionKey(pending);
      return { ok: true };
    }

    const res = await verifyKidPin(pin);
    if (!res.ok) return res;

    const pending = pinModal.pendingAction;
    closePinModal();
    await runActionKey(pending);
    return { ok: true };
  };

  const handleClearCrashTrace = () => {
    clearCrashEntries();
    setLatestCrash(null);
    setIncludeCrashTrace(false);
    triggerHaptic('light');
    setToast({ message: 'Local crash trace cleared.', tone: 'success' });
  };

  return (
    <ScreenContainer>
      <View ref={keyboardWrapRef} style={styles.flex} onLayout={handleKeyboardWrapLayout}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
          keyboardVerticalOffset={keyboardOffset}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.noticeBanner}>
              <View style={styles.noticeIconWrap}>
                <Icon icon={ShieldCheck} size="md" color={theme.colors.primary} />
              </View>
              <Text style={styles.noticeText}>
                Draft offline anytime. Vedok prepares a clean summary for your mail app without
                attaching your chats or documents.
              </Text>
            </View>

            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionLabel}>
                What is this about?
              </Text>
              <View style={styles.chipRow}>
                {TOPICS.map((item) => {
                  const selected = topic === item;
                  return (
                    <Pressable
                      key={item}
                      testID={`support-topic-${item.toLowerCase().replace(/\s+/g, '-')}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        triggerHaptic('selection');
                        setTopic(item);
                      }}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionLabel}>
                Which screen or module?
              </Text>
              <View style={styles.chipRow}>
                {REPORT_MODULES.map((item) => {
                  const selected = screenModule === item;
                  const slug = item
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                  return (
                    <Pressable
                      key={item}
                      testID={`support-module-${slug}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        triggerHaptic('selection');
                        setScreenModule(item);
                      }}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.formCard}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Subject</Text>
                <TextInput
                  testID="support-subject-input"
                  value={subject}
                  onChangeText={setSubject}
                  placeholder="e.g., PDF indexing slows down after 80 pages"
                  placeholderTextColor={mutedColor}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Details</Text>
                <TextInput
                  testID="support-details-input"
                  value={details}
                  onChangeText={setDetails}
                  placeholder="Describe what you tried and what you expected…"
                  placeholderTextColor={mutedColor}
                  multiline
                  style={styles.textarea}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Suggestions (optional)</Text>
                <TextInput
                  testID="support-suggestions-input"
                  value={suggestions}
                  onChangeText={setSuggestions}
                  placeholder="Share any fix ideas or UX improvements…"
                  placeholderTextColor={mutedColor}
                  multiline
                  style={styles.input}
                />
              </View>

              <Pressable
                testID="support-specs-toggle"
                accessibilityRole="checkbox"
                accessibilityState={{ checked: includeSpecs }}
                accessibilityLabel="Include device and model specs"
                onPress={() => {
                  triggerHaptic('selection');
                  setIncludeSpecs((prev) => !prev);
                }}
                style={styles.specsRow}
              >
                <View style={[styles.checkbox, includeSpecs && styles.checkboxChecked]}>
                  {includeSpecs ? <Icon icon={Check} size="sm" color={onPrimaryColor} /> : null}
                </View>
                <View style={styles.specsTextCol}>
                  <Text style={styles.specsTitle}>Include device &amp; model specs</Text>
                  <Text style={styles.specsMeta}>{specsLine}</Text>
                </View>
              </Pressable>

              {latestCrash ? (
                <View style={styles.stackSection}>
                  <View style={styles.stackHeaderRow}>
                    <Pressable
                      testID="support-stack-toggle"
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: includeCrashTrace }}
                      accessibilityLabel="Include sanitized crash stack trace"
                      onPress={() => {
                        triggerHaptic('selection');
                        setIncludeCrashTrace((prev) => !prev);
                      }}
                      style={styles.stackToggleBtn}
                    >
                      <View style={[styles.checkbox, includeCrashTrace && styles.checkboxChecked]}>
                        {includeCrashTrace ? (
                          <Icon icon={Check} size="sm" color={onPrimaryColor} />
                        ) : null}
                      </View>
                      <View style={styles.specsTextCol}>
                        <Text style={styles.specsTitle}>Include sanitized crash trace</Text>
                        <Text style={styles.specsMeta}>
                          {latestCrash.module} · {latestCrash.code}
                        </Text>
                      </View>
                    </Pressable>
                    <Pressable
                      testID="support-clear-stack-btn"
                      accessibilityRole="button"
                      accessibilityLabel="Clear local crash trace"
                      onPress={handleClearCrashTrace}
                      style={styles.clearStackBtn}
                    >
                      <Text style={styles.clearStackText}>Clear</Text>
                    </Pressable>
                  </View>
                  {includeCrashTrace ? (
                    <Text testID="support-stack-preview" style={styles.stackPreview}>
                      {formatCrashTraceBlock(latestCrash)}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>

            {createdIssue ? (
              <Pressable
                testID="support-issue-created-banner"
                accessibilityRole="link"
                onPress={() => {
                  if (createdIssue.url) {
                    Linking.openURL(createdIssue.url).catch(() => {});
                  }
                }}
                style={styles.draftBanner}
              >
                <Icon icon={CircleCheck} size="md" color={theme.colors.primary} />
                <Text style={styles.draftBannerText}>
                  {createdIssue.number
                    ? `GitHub Issue #${createdIssue.number} created directly. Tap to view.`
                    : 'GitHub issue created directly.'}
                </Text>
              </Pressable>
            ) : draftSaved ? (
              <View
                testID="support-draft-status"
                accessibilityRole="alert"
                style={styles.draftBanner}
              >
                <Icon icon={CircleCheck} size="md" color={theme.colors.primary} />
                <Text style={styles.draftBannerText}>
                  Support draft saved locally. Open your mail app when online to send to{' '}
                  {SUPPORT_EMAIL}.
                </Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              <AppButton
                testID="support-github-btn"
                title="Report Issue on GitHub"
                variant="primary"
                loading={submittingIssue}
                icon={<Icon icon={Bug} size="md" color={onPrimaryColor} />}
                onPress={() => runWithKidGate('github')}
              />

              <AppButton
                testID="support-prepare-btn"
                title="Prepare Support Email"
                variant="secondary"
                icon={<Icon icon={Send} size="md" color={theme.colors.text} />}
                onPress={() => runWithKidGate('prepare')}
              />

              <View style={styles.secondaryRow}>
                <AppButton
                  testID="support-copy-btn"
                  title="Copy Summary"
                  variant="secondary"
                  icon={<Icon icon={Copy} size="md" color={theme.colors.text} />}
                  onPress={handleCopySummary}
                  style={styles.flexBtn}
                />
                <AppButton
                  testID="support-export-btn"
                  title="Export Draft"
                  variant="secondary"
                  icon={<Icon icon={Share2} size="md" color={theme.colors.text} />}
                  onPress={() => runWithKidGate('export')}
                  style={styles.flexBtn}
                />
              </View>

              <AppButton
                testID="support-limits-btn"
                title="Check Limits & Capabilities first"
                variant="ghost"
                onPress={() => {
                  triggerHaptic('selection');
                  router.push('/limits-capabilities');
                }}
              />

              <View style={styles.kidHintRow}>
                <Icon icon={LockKeyhole} size="sm" color={mutedColor} />
                <Text style={styles.kidHintText}>
                  In Kid Mode, opening your mail app requires the Parent PIN
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      <PinModal
        visible={pinModal.visible}
        mode={pinModal.mode}
        title={pinModal.mode === 'setup' ? 'Set Parent PIN' : 'Enter Parent PIN'}
        subtitle={
          pinModal.mode === 'setup'
            ? 'Set a 4–8 digit parent PIN to send or export support drafts in Kid Mode.'
            : 'In Kid Mode, opening your mail app or exporting requires the parent PIN.'
        }
        lockoutRemainingMs={pinModal.lockoutMs}
        onClose={closePinModal}
        onSubmit={handlePinSubmit}
      />

      <StatusToast
        visible={Boolean(toast.message)}
        message={toast.message}
        tone={toast.tone}
        onDismiss={() => setToast({ message: '', tone: 'success' })}
      />
    </ScreenContainer>
  );
}
