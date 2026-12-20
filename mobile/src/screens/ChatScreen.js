import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Briefcase,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Code2,
  EyeOff,
  FileText,
  GraduationCap,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Lock,
  MessageSquare,
  MessageSquareDashed,
  Mic,
  PencilLine,
  Phone,
  Plus,
  Settings,
  ShieldQuestion,
  SlidersHorizontal,
  Square,
  SquarePen,
  TextQuote,
  TriangleAlert,
  X,
} from 'lucide-react-native';

import { PROFILE_IDS } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { ArtifactReaderModal } from '../components/ArtifactReaderModal';
import { AttachmentSheet } from '../components/AttachmentSheet';
import { BranchSwitcher } from '../components/BranchSwitcher';
import { ChatBubble } from '../components/ChatBubble';
import { CitationSheet } from '../components/CitationSheet';
import * as DisclaimerModule from '../components/DisclaimerBanner';
import { GenerationParamsSheet } from '../components/GenerationParamsSheet';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { MessageActionSheet } from '../components/MessageActionSheet';
import { ModelSwitcherSheet } from '../components/ModelSwitcherSheet';
import { PackPickerSheet, getPackIcon, getPackShortTitle } from '../components/PackPickerSheet';
import { PinModal } from '../components/PinModal';
import { ReportResponseSheet } from '../components/ReportResponseSheet';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { TokenFlushBuffer, FLUSH_INTERVAL_MS } from '../components/TokenFlushBuffer';
import { VoiceModal } from '../components/VoiceModal';
import {
  addMessage,
  addMessageBranch,
  createThread,
  deleteMessage,
  deleteMessagesAfter,
  getPersonaById,
  getThreadById,
  getThreadMessages,
  listThreads,
  listUserMemory,
  setMessageParentId,
  updateMessage,
  updateThreadActivePack,
} from '../storage/sqlite';
import * as AttachmentService from '../services/AttachmentService';
import { inferenceService } from '../services/InferenceService';
import {
  FIRST_AID_DISCLAIMER,
  FIRST_AID_PACK_ID,
  formatRagContext,
  packSearchService,
} from '../services/PackSearchService';
import { telemetryService } from '../services/TelemetryService';
import { buildBranchView } from '../utils/branchTree';
import { buildEffectiveRagContext, shouldPersistChat } from '../utils/chatHelpers';
import { triggerHaptic } from '../utils/haptics';
import { logger } from '../utils/logger';
import { getPinStatus, verifyKidPin } from '../utils/securePin';
import { emitThreadsChanged } from '../utils/threadEvents';
import { createChatStyles } from './ChatScreen.styles';

const NEAR_BOTTOM_THRESHOLD_PX = 80;
const TIMESTAMP_GAP_MS = 15 * 60 * 1000;

const QUICK_ACTION_ICONS = Object.freeze({
  checklist: ListChecks,
  summarize: TextQuote,
  homework_hint: PencilLine,
  quiz_me: CircleHelp,
  scam_check: ShieldQuestion,
  explain_simple: Lightbulb,
});

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeDocMode(mode) {
  const raw = String(mode || 'standard').toLowerCase();
  if (raw === 'student' || raw === 'student_qa' || raw === 'qa') return 'student';
  if (raw === 'pro' || raw === 'professional' || raw === 'overview') return 'pro';
  return 'standard';
}

function formatAttachmentMetaLabel(attachment) {
  if (!attachment) return '';
  const pageCount =
    Number(attachment.pageCount) || (Array.isArray(attachment.pages) ? attachment.pages.length : 0);
  if (pageCount > 0) return `${pageCount}p`;
  const bytes = Number(attachment.sizeBytes || 0);
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return bytes > 0 ? `${bytes} B` : '';
}

function formatChatTimestamp(ts) {
  const numeric = Number(ts);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const date = new Date(numeric);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / 86400000);
  const hours = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const timeStr = `${hours}:${mins}`;
  if (diffDays === 0) return `Today · ${timeStr}`;
  if (diffDays === 1) return `Yesterday · ${timeStr}`;
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${monthNames[date.getMonth()]} ${date.getDate()} · ${timeStr}`;
}

function confirmEmergencyDial(number, label) {
  Alert.alert(
    `Call ${number}?`,
    `Open your phone dialer for ${label} (${number}). Charges and network availability depend on your carrier.`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: `Open Dialer (${number})`,
        style: 'destructive',
        onPress: () => {
          Linking.openURL(`tel:${number}`).catch(() => {
            Alert.alert('Dialer unavailable', 'Please dial emergency services manually.');
          });
        },
      },
    ],
  );
}

export function ChatScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  const requestedThreadId = Array.isArray(params.threadId) ? params.threadId[0] : params.threadId;
  const newChatNonce = Array.isArray(params.newChat) ? params.newChat[0] : params.newChat;
  const prefillParam = Array.isArray(params.prefill) ? params.prefill[0] : params.prefill;
  const packIdParam = Array.isArray(params.packId) ? params.packId[0] : params.packId;
  const incognitoParam = Array.isArray(params.incognito) ? params.incognito[0] : params.incognito;
  const openVoiceParam = Array.isArray(params.openVoice) ? params.openVoice[0] : params.openVoice;
  const docModeParam = Array.isArray(params.docMode) ? params.docMode[0] : params.docMode;

  const {
    installedModels,
    activeModel,
    selectModel,
    modelLoading,
    modelError,
    activeProfileId,
    activeProfile,
    activePersonaId,
    memoryEnabled,
    installedPacks,
    activePackId,
    setActivePackId,
    firstAidAck,
    acknowledgeFirstAid,
    deviceRamMb,
    refreshDiagnostics,
    generationParams,
    updateGenerationParams,
  } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createChatStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const onPrimarySoftColor = theme.colors.onPrimarySoft || theme.colors.primary;

  const [threadId, setThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState(() => (prefillParam ? String(prefillParam) : ''));
  const [incognito, setIncognito] = useState(incognitoParam === '1');
  const [documentMode, setDocumentMode] = useState(() => normalizeDocMode(docModeParam));
  const [generating, setGenerating] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState(null);
  const [streamingTps, setStreamingTps] = useState(0);
  const [statusNote, setStatusNote] = useState('');
  const [statusTone, setStatusTone] = useState('success');
  const [showJumpBottom, setShowJumpBottom] = useState(false);
  const [pinGate, setPinGate] = useState({ visible: false, route: null, lockoutMs: 0 });
  const [modelSheetVisible, setModelSheetVisible] = useState(false);
  const [packSheetVisible, setPackSheetVisible] = useState(false);
  const [paramsSheetVisible, setParamsSheetVisible] = useState(false);
  const [toolsSheetVisible, setToolsSheetVisible] = useState(false);
  const [emergencySheetVisible, setEmergencySheetVisible] = useState(false);
  const [artifactMsg, setArtifactMsg] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);
  const [reportMsg, setReportMsg] = useState(null);
  const [citationState, setCitationState] = useState({
    visible: false,
    citation: null,
    citations: null,
    index: 0,
  });
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState(null);
  const [voiceModalVisible, setVoiceModalVisible] = useState(openVoiceParam === '1');
  const [selectedBranches, setSelectedBranches] = useState({});
  const [keyboardOffset, setKeyboardOffset] = useState(Platform.OS === 'ios' ? 90 : 0);

  const listRef = useRef(null);
  const keyboardWrapRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const streamTextRef = useRef('');
  const streamMsgIdRef = useRef(null);
  const streamStartAtRef = useRef(0);
  const streamTokenCountRef = useRef(0);
  const flushBufferRef = useRef(null);
  const lastNewChatNonceRef = useRef(null);
  const [prevDeepLinks, setPrevDeepLinks] = useState({
    incognitoParam,
    prefillParam,
    openVoiceParam,
    docModeParam,
  });

  if (
    prevDeepLinks.incognitoParam !== incognitoParam ||
    prevDeepLinks.prefillParam !== prefillParam ||
    prevDeepLinks.openVoiceParam !== openVoiceParam ||
    prevDeepLinks.docModeParam !== docModeParam
  ) {
    setPrevDeepLinks({ incognitoParam, prefillParam, openVoiceParam, docModeParam });
    if (incognitoParam === '1' && prevDeepLinks.incognitoParam !== '1') {
      setIncognito(true);
      setThreadId(null);
      setMessages([]);
      setSelectedBranches({});
      setPendingAttachment(null);
      setDocumentMode('standard');
    }
    if (prefillParam && prefillParam !== prevDeepLinks.prefillParam) {
      setInput(String(prefillParam));
    }
    if (openVoiceParam === '1' && prevDeepLinks.openVoiceParam !== '1') {
      setVoiceModalVisible(true);
    }
    if (docModeParam && docModeParam !== prevDeepLinks.docModeParam) {
      setDocumentMode(normalizeDocMode(docModeParam));
    }
  }

  const { visibleMessages, siblingsByMessageId } = useMemo(
    () => buildBranchView(messages, selectedBranches),
    [messages, selectedBranches],
  );
  const latestAssistantText = useMemo(() => {
    const found = [...visibleMessages].reverse().find((m) => m.role === 'assistant' && m.content);
    return found?.content || '';
  }, [visibleMessages]);

  const isKidMode = activeProfileId === PROFILE_IDS.KID;
  const activePack = useMemo(
    () => installedPacks.find((p) => p.id === activePackId) || null,
    [installedPacks, activePackId],
  );
  const showFirstAidBanner = activePackId === FIRST_AID_PACK_ID;

  const notify = useCallback((message, tone = 'success') => {
    setStatusTone(tone);
    setStatusNote(message);
  }, []);

  const scrollToBottom = useCallback(
    (force = false) => {
      if (!force && !isNearBottomRef.current) return;
      listRef.current?.scrollToEnd?.({ animated: !theme.motion.reduceMotion });
    },
    [theme.motion.reduceMotion],
  );

  const handleScroll = useCallback((event) => {
    const native = event?.nativeEvent;
    if (!native?.contentSize || !native?.layoutMeasurement || !native?.contentOffset) return;
    const distance =
      native.contentSize.height - (native.contentOffset.y + native.layoutMeasurement.height);
    const near = distance <= NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = near;
    setShowJumpBottom((prev) => (prev === !near ? prev : !near));
  }, []);

  const handleNewChat = useCallback(() => {
    triggerHaptic('selection');
    Speech.stop?.().catch?.(() => {});
    setSpeakingMsgId(null);
    setThreadId(null);
    setMessages([]);
    setSelectedBranches({});
    setPendingAttachment(null);
    setDocumentMode('standard');
    setStatusNote('');
    isNearBottomRef.current = true;
    setShowJumpBottom(false);
  }, []);

  const checkPendingDocumentHandoff = useCallback(() => {
    const handoff = AttachmentService.consumePendingDocumentHandoff?.();
    if (!handoff) return;
    setPendingAttachment(handoff);
    if (handoff.mode) {
      setDocumentMode(normalizeDocMode(handoff.mode));
    }
    notify(`Attached ${handoff.name} locally`);
  }, [notify]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) checkPendingDocumentHandoff();
    });
    const unsubscribe =
      typeof navigation?.addListener === 'function'
        ? navigation.addListener('focus', checkPendingDocumentHandoff)
        : undefined;
    return () => {
      active = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [checkPendingDocumentHandoff, navigation]);

  useEffect(() => {
    if (newChatNonce && newChatNonce !== lastNewChatNonceRef.current) {
      lastNewChatNonceRef.current = newChatNonce;
      handleNewChat();
    }
  }, [handleNewChat, newChatNonce]);

  useEffect(() => {
    if (packIdParam && installedPacks.some((p) => p.id === packIdParam)) {
      setActivePackId(packIdParam);
    }
  }, [installedPacks, packIdParam, setActivePackId]);

  useEffect(() => {
    if (incognito) return undefined;
    let active = true;
    (async () => {
      try {
        let targetThread = null;
        if (requestedThreadId) {
          targetThread = await getThreadById(requestedThreadId);
        } else {
          const threads = await listThreads(activeProfile.id);
          targetThread = threads[0] || null;
        }
        if (!active) return;
        if (targetThread) {
          setThreadId(targetThread.id);
          const rows = await getThreadMessages(targetThread.id);
          if (!active) return;
          setMessages(rows);
          if (targetThread.active_pack_id !== undefined) {
            const exists = installedPacks.some((p) => p.id === targetThread.active_pack_id);
            setActivePackId(exists ? targetThread.active_pack_id : null);
          }
          isNearBottomRef.current = true;
          setShowJumpBottom(false);
        } else {
          setThreadId(null);
          setMessages([]);
        }
      } catch {
        // Keep empty thread state on init error.
      }
    })();
    return () => {
      active = false;
    };
  }, [activeProfile.id, incognito, installedPacks, requestedThreadId, setActivePackId]);

  useEffect(() => {
    const buffer = new TokenFlushBuffer((chunk) => {
      streamTextRef.current += chunk;
      streamTokenCountRef.current += 1;
      const elapsedSec = Math.max(0.1, (Date.now() - streamStartAtRef.current) / 1000);
      if (streamStartAtRef.current > 0) {
        setStreamingTps(Math.round(streamTokenCountRef.current / elapsedSec));
      }
      const msgId = streamMsgIdRef.current;
      const nextText = streamTextRef.current;
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, content: nextText } : m)));
      scrollToBottom(false);
    }, FLUSH_INTERVAL_MS);
    flushBufferRef.current = buffer;
    return () => {
      buffer.reset();
      flushBufferRef.current = null;
      Speech.stop?.().catch?.(() => {});
    };
  }, [scrollToBottom]);

  const handleProtectedNav = useCallback(
    async (route) => {
      triggerHaptic('light');
      if (isKidMode && (route === '/models' || route === '/settings' || route === '/storage')) {
        const status = await getPinStatus();
        if (status.state !== 'empty') {
          setPinGate({ visible: true, route, lockoutMs: status.remainingMs });
          return;
        }
      }
      router.push(route);
    },
    [isKidMode, router],
  );

  useEffect(() => {
    if (typeof navigation?.setOptions !== 'function') return;
    const iconSize = theme.isElder ? 24 : 22;
    const modelLabel = modelLoading ? 'Loading…' : activeModel ? activeModel.name : 'Select model';

    navigation.setOptions({
      headerTitle: () => (
        <Pressable
          testID="chat-model-pill"
          accessibilityRole="button"
          accessibilityLabel={`Active model ${modelLabel}. Tap to switch.`}
          onPress={() => {
            triggerHaptic('light');
            setModelSheetVisible(true);
          }}
          style={({ pressed }) => [styles.headerTitleBtn, pressed && styles.headerTitleBtnPressed]}
        >
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerProfileText}>{activeProfile.shortLabel} · Offline</Text>
            <Text numberOfLines={1} style={styles.headerModelText}>
              {modelLabel}
            </Text>
          </View>
          <Icon icon={ChevronDown} size="sm" color={mutedColor} />
        </Pressable>
      ),
      headerRight: () => (
        <View style={styles.headerRightRow}>
          <Pressable
            testID="chat-nav-new"
            accessibilityRole="button"
            accessibilityLabel="New chat"
            onPress={handleNewChat}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          >
            <Icon icon={SquarePen} size={iconSize} color={theme.colors.text} />
          </Pressable>
          <Pressable
            testID="chat-nav-settings"
            accessibilityRole="button"
            accessibilityLabel={isKidMode ? 'Settings (Parent PIN)' : 'Settings'}
            onPress={() => handleProtectedNav('/settings')}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          >
            <Icon
              icon={isKidMode ? Lock : Settings}
              size={iconSize}
              color={isKidMode ? mutedColor : theme.colors.text}
            />
          </Pressable>
        </View>
      ),
    });
  }, [
    activeModel,
    activeProfile.shortLabel,
    handleNewChat,
    handleProtectedNav,
    isKidMode,
    modelLoading,
    mutedColor,
    navigation,
    styles,
    theme.colors.text,
    theme.isElder,
  ]);

  const handleStop = useCallback(async () => {
    triggerHaptic('warning');
    flushBufferRef.current?.flush();
    await inferenceService.cancel();
    setGenerating(false);
    setStreamingMsgId(null);
    setStreamingTps(0);
    notify('Stopped', 'warning');
    refreshDiagnostics();
  }, [notify, refreshDiagnostics]);

  const handlePinGateSubmit = useCallback(
    async (pin) => {
      const res = await verifyKidPin(pin);
      if (res.ok && pinGate.route) {
        const nextRoute = pinGate.route;
        setPinGate({ visible: false, route: null, lockoutMs: 0 });
        router.push(nextRoute);
      }
      return res;
    },
    [pinGate.route, router],
  );

  const handlePackSelect = useCallback(
    (nextPackId) => {
      triggerHaptic('selection');
      setActivePackId(nextPackId);
      if (threadId && shouldPersistChat({ incognito })) {
        updateThreadActivePack(threadId, nextPackId).catch(() => {});
      }
    },
    [incognito, setActivePackId, threadId],
  );

  const handleToggleIncognito = useCallback(() => {
    triggerHaptic('selection');
    setIncognito((prev) => {
      const next = !prev;
      setThreadId(null);
      setMessages([]);
      setSelectedBranches({});
      setPendingAttachment(null);
      notify(next ? 'Incognito on — chats will not be saved' : 'Saved chat mode resumed');
      return next;
    });
  }, [notify]);

  const handleCycleDocumentMode = useCallback(() => {
    triggerHaptic('selection');
    setDocumentMode((prev) =>
      prev === 'standard' ? 'student' : prev === 'student' ? 'pro' : 'standard',
    );
  }, []);

  const runAssistantTurn = useCallback(
    async ({
      currentThreadId,
      assistantId,
      priorHistory,
      userPrompt,
      rawQuery = '',
      attachedDoc = null,
      initialText = '',
      isContinuation = false,
      parentMsgId = null,
      isBranch = false,
    }) => {
      streamMsgIdRef.current = assistantId;
      streamTextRef.current = initialText;
      streamStartAtRef.current = Date.now();
      streamTokenCountRef.current = 0;
      setStreamingTps(0);
      setStreamingMsgId(assistantId);
      setGenerating(true);

      let citations = [];
      try {
        let ragContext = '';
        const queryForSources = rawQuery || userPrompt;
        const docCitations = [];
        if (attachedDoc && !isContinuation) {
          const relevantPages =
            AttachmentService.selectRelevantPages?.(attachedDoc, queryForSources, 4) || [];
          for (const page of relevantPages) {
            const pageNum = Number(page?.pageNumber) || 1;
            docCitations.push({
              id: `${attachedDoc.name}-p${pageNum}`,
              kind: 'document',
              documentName: attachedDoc.name,
              pageNumber: pageNum,
              title: `p. ${pageNum} · ${attachedDoc.name}`,
              snippet: page?.snippet || String(page?.text || '').slice(0, 180),
              packId: null,
              packTitle: attachedDoc.name,
              section: `p. ${pageNum}`,
            });
          }
        }
        let packCitations = [];
        if (activePack && !isContinuation) {
          try {
            const snippets = await packSearchService.searchPack({
              pack: activePack,
              query: queryForSources,
            });
            packCitations = Array.isArray(snippets) ? snippets : [];
            ragContext = formatRagContext(packCitations);
          } catch (packErr) {
            logger.warn('ChatScreen', {
              event: 'pack_search_failed',
              packId: activePack.id,
              message: packErr?.message,
            });
          }
        }
        citations = [...docCitations, ...packCitations];
        const [persona, memories] = await Promise.all([
          activePersonaId
            ? getPersonaById(activePersonaId).catch(() => null)
            : Promise.resolve(null),
          memoryEnabled && !incognito
            ? listUserMemory({ enabledOnly: true }).catch(() => [])
            : Promise.resolve([]),
        ]);
        const effectiveContext = buildEffectiveRagContext({
          ragContext,
          persona,
          memories,
          memoryEnabled,
          incognito,
        });

        const result = await inferenceService.generate({
          profileId: activeProfile.id,
          ragContext: effectiveContext,
          history: priorHistory,
          userMessage: userPrompt,
          onToken: (token) => flushBufferRef.current?.push(token),
        });

        flushBufferRef.current?.flush();
        const finalText =
          streamTextRef.current ||
          (isContinuation ? `${initialText}${result.text || ''}` : result.text || '');
        const isTruncated = Boolean(result.truncated);
        const wasCanceled = Boolean(result.canceled);
        const tokensPerSec = result?.metrics?.tokensPerSec ?? null;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: finalText,
                  citations: isContinuation ? m.citations : citations,
                  truncated: isTruncated,
                  model_id: activeModel?.id || null,
                  tokensPerSec,
                }
              : m,
          ),
        );

        if (shouldPersistChat({ incognito })) {
          if (isContinuation) {
            await updateMessage(assistantId, {
              content: finalText,
              truncated: isTruncated,
              modelId: activeModel?.id || null,
            });
          } else if (isBranch && parentMsgId) {
            await addMessageBranch({
              id: assistantId,
              threadId: currentThreadId,
              parentMsgId,
              role: 'assistant',
              content: finalText,
              citations,
              truncated: isTruncated,
              modelId: activeModel?.id || null,
            });
          } else {
            await addMessage({
              id: assistantId,
              threadId: currentThreadId,
              role: 'assistant',
              content: finalText,
              citations,
              truncated: isTruncated,
              modelId: activeModel?.id || null,
              parentMsgId,
            });
          }
          emitThreadsChanged({ threadId: currentThreadId });
        }

        refreshDiagnostics();
        scrollToBottom(false);

        if (!wasCanceled && !incognito && activeModel) {
          telemetryService
            .sendBenchmark({
              modelId: activeModel.id,
              quant: activeModel.quant || 'Q4_K_M',
              deviceRamMb,
              tokensPerSec: result.metrics.tokensPerSec,
              ttftMs: result.metrics.ttftMs,
              peakRamMb: result.metrics.peakRamMb,
              contextLength: result.metrics.contextLength,
            })
            .catch(() => {});
        }
      } catch (err) {
        flushBufferRef.current?.flush();
        const fallback = `Offline generation error: ${err?.message || 'Unable to run model.'}`;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: isContinuation ? `${initialText}\n\n${fallback}` : fallback }
              : m,
          ),
        );
      } finally {
        setGenerating(false);
        setStreamingMsgId(null);
        setStreamingTps(0);
      }
    },
    [
      activeModel,
      activePack,
      activePersonaId,
      activeProfile.id,
      deviceRamMb,
      incognito,
      memoryEnabled,
      refreshDiagnostics,
      scrollToBottom,
    ],
  );

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || generating || modelLoading) return;
    triggerHaptic('light');
    if (!activeModel) {
      router.push('/onboarding');
      return;
    }
    if (showFirstAidBanner && !firstAidAck) {
      notify('Please acknowledge the First Aid safety notice first.', 'warning');
      return;
    }

    const activeAttachment = pendingAttachment;
    const activeDocMode = documentMode;
    const attachmentBlock = AttachmentService.formatAttachmentContext
      ? AttachmentService.formatAttachmentContext(activeAttachment, {
          mode: activeDocMode,
          query: trimmed,
        })
      : '';
    const displayText = activeAttachment
      ? `[Attached: ${activeAttachment.name}]\n${trimmed}`
      : trimmed;
    const modelPrompt = attachmentBlock ? `${attachmentBlock}${trimmed}` : trimmed;

    setInput('');
    setStatusNote('');

    const persist = shouldPersistChat({ incognito });
    let currentThreadId = threadId;
    if (!currentThreadId) {
      if (persist) {
        const created = await createThread({
          id: makeId('thread'),
          profileId: activeProfile.id,
          title: trimmed.slice(0, 60),
          activePackId,
        });
        currentThreadId = created.id;
        emitThreadsChanged({ threadId: currentThreadId });
      } else {
        currentThreadId = makeId('incognito');
      }
      setThreadId(currentThreadId);
    }

    const now = Date.now();
    const userMsg = {
      id: makeId('msg'),
      thread_id: currentThreadId,
      role: 'user',
      content: displayText,
      parent_msg_id: null,
      created_at: now,
    };
    const assistantId = makeId('msg');
    const assistantMsg = {
      id: assistantId,
      thread_id: currentThreadId,
      role: 'assistant',
      content: '',
      citations: [],
      truncated: false,
      model_id: activeModel.id,
      parent_msg_id: userMsg.id,
      created_at: now + 1,
    };

    const priorHistory = visibleMessages.map((m) => ({ role: m.role, content: m.content }));
    isNearBottomRef.current = true;
    setShowJumpBottom(false);
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    scrollToBottom(true);

    if (persist) {
      await addMessage({
        id: userMsg.id,
        threadId: currentThreadId,
        role: 'user',
        content: displayText,
        createdAt: userMsg.created_at,
        parentMsgId: null,
      });
    }

    await runAssistantTurn({
      currentThreadId,
      assistantId,
      priorHistory,
      userPrompt: modelPrompt,
      rawQuery: trimmed,
      attachedDoc: activeAttachment,
      parentMsgId: userMsg.id,
    });
  }, [
    activeModel,
    activePackId,
    activeProfile.id,
    documentMode,
    firstAidAck,
    generating,
    incognito,
    input,
    modelLoading,
    notify,
    pendingAttachment,
    router,
    runAssistantTurn,
    scrollToBottom,
    showFirstAidBanner,
    threadId,
    visibleMessages,
  ]);

  const handleCopyMessage = useCallback(
    async (msg) => {
      await Clipboard.setStringAsync(String(msg.content || ''));
      triggerHaptic('selection');
      notify('Copied to clipboard');
    },
    [notify],
  );

  const handleShareMessage = useCallback(async (msg) => {
    try {
      await Share.share({ message: String(msg.content || '') });
    } catch {
      // Ignore canceled share sheet.
    }
  }, []);

  const handleToggleSpeak = useCallback(
    async (msg) => {
      if (speakingMsgId === msg.id) {
        await Speech.stop?.();
        setSpeakingMsgId(null);
        return;
      }
      await Speech.stop?.();
      setSpeakingMsgId(msg.id);
      Speech.speak(String(msg.content || ''), {
        onDone: () => setSpeakingMsgId(null),
        onStopped: () => setSpeakingMsgId(null),
        onError: () => setSpeakingMsgId(null),
      });
    },
    [speakingMsgId],
  );

  const handleDeleteMessage = useCallback(
    async (msg) => {
      if (shouldPersistChat({ incognito })) {
        await deleteMessage(msg.id);
      }
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      notify('Message deleted');
    },
    [incognito, notify],
  );

  const handleEditResend = useCallback(
    async (msg) => {
      if (generating) return;
      const idx = messages.findIndex((m) => m.id === msg.id);
      if (idx === -1) return;
      setInput(msg.content || '');
      if (shouldPersistChat({ incognito })) {
        if (threadId && msg.created_at) {
          await deleteMessagesAfter(threadId, msg.created_at);
        }
        await deleteMessage(msg.id);
      }
      setMessages(messages.slice(0, idx));
      notify('Editing message — update and tap Send');
    },
    [generating, incognito, messages, notify, threadId],
  );

  const handleRegenerate = useCallback(
    async (msg) => {
      if (generating || !activeModel || !threadId) return;
      const idx = visibleMessages.findIndex((m) => m.id === msg.id);
      if (idx <= 0) return;
      const prevUser = [...visibleMessages.slice(0, idx)].reverse().find((m) => m.role === 'user');
      if (!prevUser) return;

      const persist = shouldPersistChat({ incognito });
      if (persist && msg.parent_msg_id !== prevUser.id) {
        await setMessageParentId(msg.id, prevUser.id);
      }

      const priorHistory = visibleMessages
        .slice(0, idx - 1)
        .map((m) => ({ role: m.role, content: m.content }));
      const assistantId = makeId('msg');
      const replacement = {
        id: assistantId,
        thread_id: threadId,
        role: 'assistant',
        content: '',
        citations: [],
        truncated: false,
        model_id: activeModel.id,
        parent_msg_id: prevUser.id,
        created_at: Date.now(),
      };
      isNearBottomRef.current = true;
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msg.id ? { ...m, parent_msg_id: prevUser.id } : m)),
        replacement,
      ]);
      setSelectedBranches((prev) => ({ ...prev, [prevUser.id]: assistantId }));
      await runAssistantTurn({
        currentThreadId: threadId,
        assistantId,
        priorHistory,
        userPrompt: prevUser.content,
        rawQuery: prevUser.content,
        attachedDoc: pendingAttachment,
        parentMsgId: prevUser.id,
        isBranch: true,
      });
    },
    [
      activeModel,
      generating,
      incognito,
      pendingAttachment,
      runAssistantTurn,
      threadId,
      visibleMessages,
    ],
  );

  const handleContinue = useCallback(
    async (msg) => {
      if (generating || !activeModel || !threadId) return;
      const idx = visibleMessages.findIndex((m) => m.id === msg.id);
      if (idx === -1) return;
      const priorHistory = visibleMessages
        .slice(0, idx + 1)
        .map((m) => ({ role: m.role, content: m.content }));
      isNearBottomRef.current = true;
      await runAssistantTurn({
        currentThreadId: threadId,
        assistantId: msg.id,
        priorHistory,
        userPrompt: 'Continue exactly where you left off without repeating earlier text.',
        initialText: msg.content || '',
        isContinuation: true,
      });
    },
    [activeModel, generating, runAssistantTurn, threadId, visibleMessages],
  );

  const handleOpenCitation = useCallback((citation, index) => {
    setCitationState({ visible: true, citation, citations: null, index });
  }, []);

  const handleOpenSources = useCallback((citations) => {
    setCitationState({ visible: true, citation: citations[0] || null, citations, index: 0 });
  }, []);

  const handleOpenCitationReader = useCallback(
    (citation) => {
      setCitationState({ visible: false, citation: null, citations: null, index: 0 });
      if (!citation?.packId || !citation?.id) return;
      router.push({
        pathname: '/packs/reader',
        params: { packId: citation.packId, entryId: citation.id },
      });
    },
    [router],
  );

  const renderItem = useCallback(
    ({ item, index }) => {
      const siblings = item.role === 'assistant' ? siblingsByMessageId[item.id] || [] : [];
      const prevMsg = index > 0 ? visibleMessages[index - 1] : null;
      const showTimestamp =
        Boolean(item.created_at) &&
        (index === 0 ||
          (prevMsg?.created_at &&
            Number(item.created_at) - Number(prevMsg.created_at) >= TIMESTAMP_GAP_MS));
      const timestampLabel = showTimestamp ? formatChatTimestamp(item.created_at) : null;

      return (
        <View>
          {timestampLabel ? (
            <View testID={`chat-timestamp-${item.id}`} style={styles.timestampWrap}>
              <Text style={styles.timestampText}>{timestampLabel}</Text>
            </View>
          ) : null}
          <ChatBubble
            message={item}
            isStreaming={generating && item.id === streamingMsgId}
            activePackTitle={activePack?.title || null}
            onCopy={handleCopyMessage}
            onRegenerate={activeModel && !generating ? handleRegenerate : undefined}
            onReport={(msg) => setReportMsg(msg)}
            onOpenActions={(msg) => setActionMsg(msg)}
            onPressCitation={handleOpenCitation}
            onOpenSources={handleOpenSources}
            onContinue={handleContinue}
          />
          {siblings.length > 1 ? (
            <View style={styles.branchRow}>
              <BranchSwitcher
                branches={siblings}
                activeMessageId={item.id}
                disabled={generating}
                onSelectBranch={(branch) => {
                  const key = branch.parent_msg_id;
                  if (key) {
                    setSelectedBranches((prev) => ({ ...prev, [key]: branch.id }));
                  }
                }}
              />
            </View>
          ) : null}
        </View>
      );
    },
    [
      activeModel,
      activePack?.title,
      generating,
      handleContinue,
      handleCopyMessage,
      handleOpenCitation,
      handleOpenSources,
      handleRegenerate,
      siblingsByMessageId,
      streamingMsgId,
      styles.branchRow,
      styles.timestampText,
      styles.timestampWrap,
      visibleMessages,
    ],
  );

  const ActivePackIcon = activePack ? getPackIcon(activePack.id, activePack.category) : BookOpen;
  const activePackShort = activePack ? getPackShortTitle(activePack) : 'Packs';
  const contextEntering = theme.motion.reduceMotion
    ? undefined
    : FadeIn.duration(theme.motion.durations.micro).reduceMotion(theme.motion.reduceMotionPolicy);
  const contextExiting = theme.motion.reduceMotion
    ? undefined
    : FadeOut.duration(theme.motion.durations.short).reduceMotion(theme.motion.reduceMotionPolicy);

  const sendDisabled = Boolean(modelLoading);
  const sendIsIdleEmpty = !input.trim();
  const hasAssistantReply = messages.some((m) => m.role === 'assistant' && m.content);
  const EmergencyQuickCardSheet = DisclaimerModule.EmergencyQuickCardSheet || null;
  const docPageCount =
    Number(pendingAttachment?.pageCount) ||
    (Array.isArray(pendingAttachment?.pages) ? pendingAttachment.pages.length : 0);
  const docPagePrefix = docPageCount > 0 ? `${docPageCount}p` : 'Doc';
  const docModeBadgeLabel =
    documentMode === 'student' ? 'Student Q&A' : documentMode === 'pro' ? 'Pro Overview' : 'Local';
  const docContextBadgeText = `${docPagePrefix} · ${docModeBadgeLabel}`;
  const docModePillLabel =
    documentMode === 'student'
      ? 'Student Q&A'
      : documentMode === 'pro'
        ? 'Pro Overview'
        : 'Local Doc';
  const DocModeIcon =
    documentMode === 'student' ? GraduationCap : documentMode === 'pro' ? Briefcase : FileText;
  const attachmentMetaLabel = formatAttachmentMetaLabel(pendingAttachment);
  const inputPlaceholder = generating
    ? 'Ask a follow-up…'
    : pendingAttachment
      ? documentMode === 'student'
        ? 'Ask about this PDF…'
        : documentMode === 'pro'
          ? 'Ask about this report…'
          : 'Ask about this document…'
      : activeProfile.id === 'elder'
        ? 'Ask Vedok offline or paste an SMS…'
        : 'Ask Vedok offline…';

  const handleKeyboardWrapLayout = useCallback(() => {
    if (Platform.OS !== 'android') return;
    keyboardWrapRef.current?.measureInWindow?.((_x, y) => {
      if (Number.isFinite(y) && y >= 0) {
        setKeyboardOffset((prev) => (prev === y ? prev : y));
      }
    });
  }, []);

  return (
    <ScreenContainer>
      <View ref={keyboardWrapRef} style={styles.flex} onLayout={handleKeyboardWrapLayout}>
        <KeyboardAvoidingView
          testID="chat-keyboard-avoiding-view"
          style={styles.flex}
          behavior="padding"
          keyboardVerticalOffset={keyboardOffset}
        >
          {showFirstAidBanner && !firstAidAck ? (
            <DisclaimerBannerSection
              DisclaimerBanner={DisclaimerModule.DisclaimerBanner}
              text={FIRST_AID_DISCLAIMER}
              acknowledged={firstAidAck}
              onAcknowledge={acknowledgeFirstAid}
            />
          ) : null}

          {activePack ? (
            <Animated.View
              testID="chat-context-row"
              entering={contextEntering}
              exiting={contextExiting}
              style={styles.contextRow}
            >
              <View testID="chat-context-pack-chip" style={styles.contextPackChip}>
                <Icon icon={ActivePackIcon} size="sm" color={onPrimarySoftColor} />
                <Text numberOfLines={1} style={styles.contextPackText}>
                  {activePack.title}
                </Text>
                <Pressable
                  testID="chat-context-pack-clear"
                  accessibilityRole="button"
                  accessibilityLabel={`Clear ${activePack.title}`}
                  onPress={() => handlePackSelect(null)}
                  style={({ pressed }) => [
                    styles.contextClearBtn,
                    pressed && styles.contextClearBtnPressed,
                  ]}
                >
                  <Icon icon={X} size={14} color={onPrimarySoftColor} />
                </Pressable>
              </View>

              {showFirstAidBanner ? (
                <Pressable
                  testID="chat-emergency-card-link"
                  accessibilityRole="button"
                  accessibilityLabel="Open Emergency quick card"
                  onPress={() => {
                    triggerHaptic('light');
                    setEmergencySheetVisible(true);
                  }}
                  style={({ pressed }) => [
                    styles.emergencyLink,
                    pressed && styles.emergencyLinkPressed,
                  ]}
                >
                  <Icon icon={TriangleAlert} size="sm" color={theme.colors.warning} />
                  <Text style={styles.emergencyLinkText}>Emergency card</Text>
                  <Icon icon={ChevronRight} size="sm" color={theme.colors.warning} />
                </Pressable>
              ) : null}
            </Animated.View>
          ) : null}

          {pendingAttachment ? (
            <Animated.View
              testID="chat-doc-context-strip"
              entering={contextEntering}
              exiting={contextExiting}
              style={styles.docContextStrip}
            >
              <View style={styles.docContextChip}>
                <Icon icon={FileText} size="sm" color={onPrimarySoftColor} />
                <Text numberOfLines={1} style={styles.docContextChipText}>
                  {pendingAttachment.name}
                </Text>
                <Pressable
                  testID="chat-doc-detach-btn"
                  accessibilityRole="button"
                  accessibilityLabel="Detach document"
                  onPress={() => {
                    triggerHaptic('light');
                    setPendingAttachment(null);
                    setDocumentMode('standard');
                  }}
                  style={({ pressed }) => [
                    styles.contextClearBtn,
                    pressed && styles.contextClearBtnPressed,
                  ]}
                >
                  <Icon icon={X} size={14} color={onPrimarySoftColor} />
                </Pressable>
              </View>

              <Pressable
                testID="chat-doc-mode-badge"
                accessibilityRole="button"
                accessibilityLabel={`Document mode ${docModePillLabel}. Tap to switch mode.`}
                onPress={handleCycleDocumentMode}
                style={({ pressed }) => [
                  styles.docModeBadgeBtn,
                  pressed && styles.quickChipPressed,
                ]}
              >
                <Text style={styles.docModeBadgeText}>{docContextBadgeText}</Text>
              </Pressable>
            </Animated.View>
          ) : null}

          {incognito ? (
            <View testID="chat-incognito-banner" style={styles.incognitoBanner}>
              <Icon icon={EyeOff} size="sm" color={mutedColor} />
              <Text style={styles.incognitoText}>
                Incognito active · zero chats saved to this phone
              </Text>
            </View>
          ) : null}

          {modelError ? <Text style={styles.modelError}>{modelError}</Text> : null}

          <View style={styles.listWrap}>
            {messages.length === 0 ? (
              <View testID="chat-empty-state" style={styles.emptyState}>
                <Icon icon={MessageSquareDashed} size="xl" color={mutedColor} />
                <Text style={styles.emptyTitle}>
                  {activeModel ? 'Ready, fully offline' : 'No offline model yet'}
                </Text>
                <Text style={styles.emptyBody}>
                  {activeModel
                    ? 'Your chats stay on this phone. Try a suggestion below.'
                    : 'Install a verified model once, then chat completely offline.'}
                </Text>
                {!activeModel ? (
                  <AppButton
                    title="Set Up Offline Model"
                    onPress={() => router.push('/onboarding')}
                  />
                ) : null}
              </View>
            ) : (
              <FlashList
                ref={listRef}
                data={visibleMessages}
                renderItem={renderItem}
                keyExtractor={(item) => item.id}
                estimatedItemSize={120}
                onScroll={handleScroll}
                scrollEventThrottle={32}
                contentContainerStyle={styles.listContent}
              />
            )}

            {showJumpBottom && messages.length > 0 ? (
              <Pressable
                testID="chat-jump-bottom-btn"
                accessibilityRole="button"
                accessibilityLabel="Jump to latest message"
                onPress={() => {
                  triggerHaptic('light');
                  isNearBottomRef.current = true;
                  setShowJumpBottom(false);
                  scrollToBottom(true);
                }}
                style={({ pressed }) => [
                  styles.jumpBottomBtn,
                  pressed && styles.jumpBottomBtnPressed,
                ]}
              >
                <Icon icon={ArrowDown} size="md" color={theme.colors.text} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.composerSection}>
            {!generating ? (
              theme.isElder ? (
                <View style={styles.elderChipsCol}>
                  {activeProfile.quickActions.map((action) => {
                    const ActionIcon = QUICK_ACTION_ICONS[action.id] || Lightbulb;
                    return (
                      <Pressable
                        key={action.id}
                        testID={`chat-quick-action-${action.id}`}
                        accessibilityRole="button"
                        onPress={() => {
                          triggerHaptic('selection');
                          setInput(action.prompt);
                        }}
                        style={({ pressed }) => [
                          styles.quickChipElder,
                          pressed && styles.quickChipPressed,
                        ]}
                      >
                        <Icon icon={ActionIcon} size="lg" color={theme.colors.text} />
                        <Text style={styles.quickChipTextElder}>{action.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.strip}
                  contentContainerStyle={styles.quickStripContent}
                >
                  {activeProfileId === PROFILE_IDS.STANDARD ? (
                    <Pressable
                      testID="chat-tools-btn"
                      accessibilityRole="button"
                      accessibilityLabel="All chat tools"
                      onPress={() => {
                        triggerHaptic('selection');
                        router.push('/tools');
                      }}
                      onLongPress={() => {
                        triggerHaptic('light');
                        setToolsSheetVisible(true);
                      }}
                      style={({ pressed }) => [
                        styles.quickChip,
                        styles.quickChipSoft,
                        pressed && styles.quickChipPressed,
                      ]}
                    >
                      <Icon icon={LayoutGrid} size="sm" color={theme.colors.primary} />
                      <Text style={[styles.quickChipText, styles.quickChipTextSoft]}>
                        All tools
                      </Text>
                    </Pressable>
                  ) : null}

                  {pendingAttachment && documentMode === 'student' ? (
                    <>
                      <Pressable
                        testID="chat-doc-action-more-qa"
                        accessibilityRole="button"
                        onPress={() => {
                          triggerHaptic('selection');
                          setInput(
                            'Generate more study questions and answers from this document with page citations.',
                          );
                        }}
                        style={({ pressed }) => [
                          styles.quickChip,
                          pressed && styles.quickChipPressed,
                        ]}
                      >
                        <Icon icon={CircleHelp} size="sm" color={theme.colors.primary} />
                        <Text style={styles.quickChipText}>More Q&As</Text>
                      </Pressable>
                      <Pressable
                        testID="chat-doc-action-quiz-me"
                        accessibilityRole="button"
                        onPress={() => {
                          triggerHaptic('selection');
                          setInput(
                            'Quiz me from this document one question at a time with page references.',
                          );
                        }}
                        style={({ pressed }) => [
                          styles.quickChip,
                          pressed && styles.quickChipPressed,
                        ]}
                      >
                        <Icon icon={EyeOff} size="sm" color={theme.colors.primary} />
                        <Text style={styles.quickChipText}>Quiz me</Text>
                      </Pressable>
                    </>
                  ) : null}

                  {pendingAttachment && documentMode === 'pro' ? (
                    <>
                      <Pressable
                        testID="chat-doc-action-action-items"
                        accessibilityRole="button"
                        onPress={() => {
                          triggerHaptic('selection');
                          setInput(
                            'Extract concrete action items and deadlines from this report with page citations.',
                          );
                        }}
                        style={({ pressed }) => [
                          styles.quickChip,
                          pressed && styles.quickChipPressed,
                        ]}
                      >
                        <Icon icon={ListChecks} size="sm" color={theme.colors.primary} />
                        <Text style={styles.quickChipText}>Action items</Text>
                      </Pressable>
                      <Pressable
                        testID="chat-doc-action-risks"
                        accessibilityRole="button"
                        onPress={() => {
                          triggerHaptic('selection');
                          setInput(
                            'List the key risks, bottlenecks, and responsible owners from this report with page citations.',
                          );
                        }}
                        style={({ pressed }) => [
                          styles.quickChip,
                          pressed && styles.quickChipPressed,
                        ]}
                      >
                        <Icon icon={TriangleAlert} size="sm" color={theme.colors.primary} />
                        <Text style={styles.quickChipText}>Risks & owners</Text>
                      </Pressable>
                    </>
                  ) : null}

                  {activeProfile.quickActions.map((action) => {
                    const ActionIcon = QUICK_ACTION_ICONS[action.id] || MessageSquare;
                    return (
                      <Pressable
                        key={action.id}
                        testID={`chat-quick-action-${action.id}`}
                        accessibilityRole="button"
                        onPress={() => {
                          triggerHaptic('selection');
                          setInput(action.prompt);
                        }}
                        style={({ pressed }) => [
                          styles.quickChip,
                          pressed && styles.quickChipPressed,
                        ]}
                      >
                        <Icon icon={ActionIcon} size="sm" color={theme.colors.primary} />
                        <Text style={styles.quickChipText}>{action.label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )
            ) : null}

            <View testID="chat-composer-card" style={styles.composerCard}>
              {pendingAttachment ? (
                <View testID="chat-attachment-chip" style={styles.attachmentBar}>
                  <Icon icon={FileText} size="sm" color={theme.colors.primary} />
                  <Text numberOfLines={1} style={styles.attachmentBarText}>
                    {pendingAttachment.name}
                  </Text>
                  {attachmentMetaLabel ? (
                    <Text style={styles.attachmentBarMeta}>{attachmentMetaLabel}</Text>
                  ) : null}
                  <Pressable
                    testID="chat-attachment-clear"
                    accessibilityRole="button"
                    accessibilityLabel="Remove attached document"
                    onPress={() => {
                      triggerHaptic('light');
                      setPendingAttachment(null);
                      setDocumentMode('standard');
                    }}
                    style={styles.attachmentClearBtn}
                  >
                    <Icon icon={X} size={14} color={mutedColor} />
                  </Pressable>
                </View>
              ) : null}

              <TextInput
                testID="chat-input"
                value={input}
                onChangeText={setInput}
                placeholder={inputPlaceholder}
                placeholderTextColor={theme.isHighContrast ? theme.colors.text : mutedColor}
                multiline
                accessibilityLabel="Ask Vedok offline"
                style={styles.input}
              />

              <View style={styles.composerToolbar}>
                <View style={styles.toolbarLeft}>
                  <Pressable
                    testID="chat-attach-btn"
                    accessibilityRole="button"
                    accessibilityLabel="Attach local document or image"
                    onPress={() => {
                      triggerHaptic('light');
                      setAttachmentSheetVisible(true);
                    }}
                    style={({ pressed }) => [
                      styles.attachCircleBtn,
                      Boolean(pendingAttachment) && styles.attachCircleBtnActive,
                      pressed && styles.iconButtonPressed,
                    ]}
                  >
                    <Icon
                      icon={Plus}
                      size="md"
                      color={pendingAttachment ? theme.colors.primary : theme.colors.text}
                    />
                  </Pressable>

                  <Pressable
                    testID="chat-pack-picker-btn"
                    accessibilityRole="button"
                    accessibilityLabel={`Active Life Pack: ${activePack ? activePack.title : 'None'}. Tap to switch.`}
                    onPress={() => {
                      triggerHaptic('selection');
                      setModelSheetVisible(true);
                    }}
                    style={({ pressed }) => [
                      styles.packPillBtn,
                      !activePack && styles.packPillBtnNeutral,
                      pressed && styles.quickChipPressed,
                    ]}
                  >
                    <Icon
                      icon={ActivePackIcon}
                      size="sm"
                      color={activePack ? onPrimarySoftColor : mutedColor}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.packPillText, !activePack && styles.packPillTextNeutral]}
                    >
                      {activePack ? activePackShort : 'No pack'}
                    </Text>
                    <Icon
                      icon={ChevronDown}
                      size={14}
                      color={activePack ? onPrimarySoftColor : mutedColor}
                    />
                  </Pressable>

                  {pendingAttachment ? (
                    <Pressable
                      testID="chat-doc-mode-btn"
                      accessibilityRole="button"
                      accessibilityLabel={`${docModePillLabel} mode. Tap to switch.`}
                      onPress={handleCycleDocumentMode}
                      style={({ pressed }) => [
                        styles.packPillBtn,
                        documentMode === 'standard' && styles.packPillBtnNeutral,
                        pressed && styles.quickChipPressed,
                      ]}
                    >
                      <Icon
                        icon={DocModeIcon}
                        size="sm"
                        color={documentMode === 'standard' ? mutedColor : onPrimarySoftColor}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.packPillText,
                          documentMode === 'standard' && styles.packPillTextNeutral,
                        ]}
                      >
                        {docModePillLabel}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.toolbarRight}>
                  {generating && streamingTps > 0 ? (
                    <Text testID="chat-streaming-tps" style={styles.streamingTpsText}>
                      {streamingTps} tok/s
                    </Text>
                  ) : null}

                  {!generating ? (
                    <Pressable
                      testID="chat-voice-btn"
                      accessibilityRole="button"
                      accessibilityLabel="Offline voice input"
                      onPress={() => {
                        triggerHaptic('light');
                        setVoiceModalVisible(true);
                      }}
                      style={({ pressed }) => [
                        styles.micCircleBtn,
                        pressed && styles.iconButtonPressed,
                      ]}
                    >
                      <Icon
                        icon={Mic}
                        size={theme.isElder ? 'lg' : 'md'}
                        color={theme.isElder ? theme.colors.text : mutedColor}
                      />
                    </Pressable>
                  ) : null}

                  {generating ? (
                    <Pressable
                      testID="chat-stop-btn"
                      accessibilityRole="button"
                      accessibilityLabel="Stop generating"
                      onPress={handleStop}
                      style={({ pressed }) => [
                        styles.sendCircleBtn,
                        pressed && styles.sendCircleBtnPressed,
                      ]}
                    >
                      <Icon icon={Square} size="sm" color={onPrimaryColor} />
                    </Pressable>
                  ) : (
                    <Pressable
                      testID="chat-send-btn"
                      accessibilityRole="button"
                      accessibilityLabel="Send message"
                      accessibilityState={{ disabled: sendDisabled }}
                      disabled={sendDisabled}
                      onPress={handleSend}
                      style={({ pressed }) => [
                        styles.sendCircleBtn,
                        (sendDisabled || sendIsIdleEmpty) && styles.sendCircleBtnMuted,
                        pressed && styles.sendCircleBtnPressed,
                      ]}
                    >
                      <Icon
                        icon={ArrowUp}
                        size={theme.isElder ? 'lg' : 'md'}
                        color={onPrimaryColor}
                      />
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>

      <StatusToast
        visible={Boolean(statusNote)}
        message={statusNote}
        tone={statusTone}
        placement="inline"
        onDismiss={() => setStatusNote('')}
      />

      <ModelSwitcherSheet
        visible={modelSheetVisible}
        installedModels={installedModels}
        activeModelId={activeModel?.id || null}
        loading={modelLoading}
        onSelectModel={selectModel}
        onOpenModels={() => handleProtectedNav('/models')}
        installedPacks={installedPacks}
        activePackId={activePackId}
        onSelectPack={handlePackSelect}
        onClose={() => setModelSheetVisible(false)}
      />

      <PackPickerSheet
        visible={packSheetVisible}
        installedPacks={installedPacks}
        activePackId={activePackId}
        onSelectPack={handlePackSelect}
        onOpenReader={(packId) => router.push({ pathname: '/packs/reader', params: { packId } })}
        onBrowsePacks={() => handleProtectedNav('/models')}
        onClose={() => setPackSheetVisible(false)}
      />

      <AppSheet
        testID="chat-tools-sheet"
        visible={toolsSheetVisible}
        title="Chat Tools"
        subtitle="Local controls for this conversation"
        onClose={() => setToolsSheetVisible(false)}
      >
        <GroupedList>
          <ListRow
            testID="chat-incognito-toggle"
            icon={EyeOff}
            title="Incognito chat"
            subtitle="Zero chats saved to this phone"
            switchValue={incognito}
            onSwitchChange={() => {
              handleToggleIncognito();
              setToolsSheetVisible(false);
            }}
          />
          <ListRow
            testID="chat-gen-params-btn"
            icon={SlidersHorizontal}
            title="Reply style & parameters"
            chevron
            onPress={() => {
              setToolsSheetVisible(false);
              setParamsSheetVisible(true);
            }}
          />
          <ListRow
            testID="chat-templates-btn"
            icon={BookOpen}
            title="Prompt templates"
            chevron
            onPress={() => {
              setToolsSheetVisible(false);
              router.push('/templates');
            }}
          />
          <ListRow
            testID="chat-tools-packs-btn"
            icon={ActivePackIcon}
            title="Life Packs & Reader"
            chevron
            onPress={() => {
              setToolsSheetVisible(false);
              setPackSheetVisible(true);
            }}
          />
          {hasAssistantReply ? (
            <ListRow
              testID="chat-artifact-reader-btn"
              icon={Code2}
              title="Open code & artifact reader"
              chevron
              onPress={() => {
                setToolsSheetVisible(false);
                const latest = [...messages]
                  .reverse()
                  .find((m) => m.role === 'assistant' && m.content);
                if (latest) setArtifactMsg(latest);
              }}
            />
          ) : null}
        </GroupedList>
      </AppSheet>

      {EmergencyQuickCardSheet ? (
        <EmergencyQuickCardSheet
          visible={emergencySheetVisible}
          text={FIRST_AID_DISCLAIMER}
          onClose={() => setEmergencySheetVisible(false)}
        />
      ) : (
        <AppSheet
          testID="emergency-quick-card"
          visible={emergencySheetVisible}
          title="Emergency Quick Card"
          subtitle="Informational reference only"
          onClose={() => setEmergencySheetVisible(false)}
          footer={
            <AppButton
              title="Close"
              variant="secondary"
              onPress={() => setEmergencySheetVisible(false)}
            />
          }
        >
          <View style={styles.emergencyIntro}>
            <Icon icon={TriangleAlert} size="md" color={theme.colors.warning} />
            <Text style={styles.emergencyIntroText}>{FIRST_AID_DISCLAIMER}</Text>
          </View>
          <View style={styles.emergencyBtns}>
            <AppButton
              testID="emergency-call-112"
              title="Call 112 (Intl / EU / India)"
              variant="danger"
              icon={<Icon icon={Phone} size="md" color={onPrimaryColor} />}
              onPress={() => confirmEmergencyDial('112', 'International Emergency Services')}
            />
            <AppButton
              testID="emergency-call-911"
              title="Call 911 (US / Canada)"
              variant="secondary"
              icon={<Icon icon={Phone} size="md" color={theme.colors.text} />}
              onPress={() => confirmEmergencyDial('911', 'US/Canada Emergency Services')}
            />
          </View>
        </AppSheet>
      )}

      <ArtifactReaderModal
        visible={Boolean(artifactMsg)}
        message={artifactMsg}
        onClose={() => setArtifactMsg(null)}
      />

      <GenerationParamsSheet
        visible={paramsSheetVisible}
        initialParams={generationParams || null}
        onClose={() => setParamsSheetVisible(false)}
        onApply={(saved) => {
          updateGenerationParams?.(saved);
          refreshDiagnostics();
          notify('Updated generation settings');
        }}
      />

      <MessageActionSheet
        visible={Boolean(actionMsg)}
        message={actionMsg}
        isSpeaking={Boolean(actionMsg && speakingMsgId === actionMsg.id)}
        canGenerate={Boolean(activeModel) && !generating}
        onCopy={handleCopyMessage}
        onEditResend={handleEditResend}
        onRegenerate={handleRegenerate}
        onContinue={handleContinue}
        onShare={handleShareMessage}
        onToggleSpeak={handleToggleSpeak}
        onReport={(msg) => setReportMsg(msg)}
        onDelete={handleDeleteMessage}
        onClose={() => setActionMsg(null)}
      />

      <ReportResponseSheet
        visible={Boolean(reportMsg)}
        message={reportMsg}
        activePackId={activePackId}
        onSubmit={() => notify('Report saved on this phone')}
        onClose={() => setReportMsg(null)}
      />

      <CitationSheet
        visible={citationState.visible}
        citation={citationState.citation}
        citations={citationState.citations}
        index={citationState.index}
        onOpenEntry={handleOpenCitationReader}
        onClose={() =>
          setCitationState({ visible: false, citation: null, citations: null, index: 0 })
        }
      />

      <AttachmentSheet
        visible={attachmentSheetVisible}
        activeModel={activeModel}
        currentAttachment={pendingAttachment}
        onAttach={(att) => {
          setPendingAttachment(att);
          if (att?.mode) {
            setDocumentMode(normalizeDocMode(att.mode));
          }
          notify(`Attached ${att.name} locally`);
        }}
        onClearAttachment={() => {
          setPendingAttachment(null);
          setDocumentMode('standard');
        }}
        onOpenScanOcr={() => {
          setAttachmentSheetVisible(false);
          router.push('/scan-ocr');
        }}
        onClose={() => setAttachmentSheetVisible(false)}
      />

      <VoiceModal
        visible={voiceModalVisible}
        initialText={input.trim() || latestAssistantText}
        onInsertText={(text) => setInput((prev) => (prev ? `${prev} ${text}` : text))}
        onClose={() => setVoiceModalVisible(false)}
      />

      <PinModal
        visible={pinGate.visible}
        mode="verify"
        lockoutRemainingMs={pinGate.lockoutMs}
        title="Parent PIN Required"
        subtitle="Enter the parent PIN to open protected screens while in Kid Mode."
        onClose={() => setPinGate({ visible: false, route: null, lockoutMs: 0 })}
        onSubmit={handlePinGateSubmit}
      />
    </ScreenContainer>
  );
}

function DisclaimerBannerSection({ DisclaimerBanner, text, acknowledged, onAcknowledge }) {
  if (!DisclaimerBanner) return null;
  return <DisclaimerBanner text={text} acknowledged={acknowledged} onAcknowledge={onAcknowledge} />;
}
