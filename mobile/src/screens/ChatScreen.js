import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import {
  ArrowDown,
  BookOpen,
  ChevronDown,
  Code2,
  EyeOff,
  Lock,
  Mic,
  Paperclip,
  Send,
  Settings,
  SlidersHorizontal,
  Square,
  SquarePen,
  X,
} from 'lucide-react-native';

import { PROFILE_IDS } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from '../components/AppButton';
import { ArtifactReaderModal } from '../components/ArtifactReaderModal';
import { AttachmentSheet } from '../components/AttachmentSheet';
import { BranchSwitcher } from '../components/BranchSwitcher';
import { ChatBubble } from '../components/ChatBubble';
import { CitationSheet } from '../components/CitationSheet';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { GenerationParamsSheet } from '../components/GenerationParamsSheet';
import { MessageActionSheet } from '../components/MessageActionSheet';
import { ModelSwitcherSheet } from '../components/ModelSwitcherSheet';
import { PackPickerSheet } from '../components/PackPickerSheet';
import { PinModal } from '../components/PinModal';
import { ScreenContainer } from '../components/ScreenContainer';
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
import { formatAttachmentContext } from '../services/AttachmentService';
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
import { getPinStatus, verifyKidPin } from '../utils/securePin';
import { emitThreadsChanged } from '../utils/threadEvents';
import { createChatStyles } from './ChatScreen.styles';

const NEAR_BOTTOM_THRESHOLD_PX = 80;

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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
  const reduceMotion = useReduceMotion();
  const styles = useMemo(() => createChatStyles(theme), [theme]);

  const [threadId, setThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [incognito, setIncognito] = useState(incognitoParam === '1');
  const [generating, setGenerating] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState(null);
  const [statusNote, setStatusNote] = useState('');
  const [showJumpBottom, setShowJumpBottom] = useState(false);
  const [pinGate, setPinGate] = useState({ visible: false, route: null, lockoutMs: 0 });
  const [modelSheetVisible, setModelSheetVisible] = useState(false);
  const [packSheetVisible, setPackSheetVisible] = useState(false);
  const [paramsSheetVisible, setParamsSheetVisible] = useState(false);
  const [artifactMsg, setArtifactMsg] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);
  const [citationState, setCitationState] = useState({ visible: false, citation: null, index: 0 });
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState(null);
  const [voiceModalVisible, setVoiceModalVisible] = useState(openVoiceParam === '1');
  const [selectedBranches, setSelectedBranches] = useState({});

  const listRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const streamTextRef = useRef('');
  const streamMsgIdRef = useRef(null);
  const flushBufferRef = useRef(null);
  const lastNewChatNonceRef = useRef(null);
  const [prevDeepLinks, setPrevDeepLinks] = useState({
    incognitoParam,
    prefillParam,
    openVoiceParam,
  });

  if (
    prevDeepLinks.incognitoParam !== incognitoParam ||
    prevDeepLinks.prefillParam !== prefillParam ||
    prevDeepLinks.openVoiceParam !== openVoiceParam
  ) {
    setPrevDeepLinks({ incognitoParam, prefillParam, openVoiceParam });
    if (incognitoParam === '1' && prevDeepLinks.incognitoParam !== '1') {
      setIncognito(true);
      setThreadId(null);
      setMessages([]);
      setSelectedBranches({});
      setPendingAttachment(null);
    }
    if (prefillParam && prefillParam !== prevDeepLinks.prefillParam) {
      setInput(String(prefillParam));
    }
    if (openVoiceParam === '1' && prevDeepLinks.openVoiceParam !== '1') {
      setVoiceModalVisible(true);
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

  const scrollToBottom = useCallback(
    (force = false) => {
      if (!force && !isNearBottomRef.current) return;
      listRef.current?.scrollToEnd?.({ animated: !reduceMotion });
    },
    [reduceMotion],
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
    setStatusNote('');
    isNearBottomRef.current = true;
    setShowJumpBottom(false);
  }, []);

  // Respond to drawer "New Chat" triggers via route params.
  useEffect(() => {
    if (newChatNonce && newChatNonce !== lastNewChatNonceRef.current) {
      lastNewChatNonceRef.current = newChatNonce;
      handleNewChat();
    }
  }, [handleNewChat, newChatNonce]);

  // Apply deep-linked packId param from Templates, Scam Check, or Elder Home.
  useEffect(() => {
    if (packIdParam && installedPacks.some((p) => p.id === packIdParam)) {
      setActivePackId(packIdParam);
    }
  }, [installedPacks, packIdParam, setActivePackId]);

  // Load requested or most recent thread for active profile and restore active_pack_id.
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

  // Single header configuration inside expo-router/drawer shell (eliminates duplicate navBar).
  useEffect(() => {
    if (typeof navigation?.setOptions !== 'function') return;
    const iconSize = theme.isElder ? 22 : 20;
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
          <ChevronDown size={16} color={theme.colors.textSecondary} />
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
            <SquarePen size={iconSize} color={theme.colors.text} />
          </Pressable>
          <Pressable
            testID="chat-nav-settings"
            accessibilityRole="button"
            accessibilityLabel={isKidMode ? 'Settings (Parent PIN)' : 'Settings'}
            onPress={() => handleProtectedNav('/settings')}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          >
            {isKidMode ? (
              <Lock size={iconSize} color={theme.colors.textSecondary} />
            ) : (
              <Settings size={iconSize} color={theme.colors.text} />
            )}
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
    navigation,
    styles,
    theme.colors.text,
    theme.colors.textSecondary,
    theme.isElder,
  ]);

  const handleStop = useCallback(async () => {
    triggerHaptic('warning');
    flushBufferRef.current?.flush();
    await inferenceService.cancel();
    setGenerating(false);
    setStreamingMsgId(null);
    setStatusNote('Stopped');
    refreshDiagnostics();
  }, [refreshDiagnostics]);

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
      setStatusNote(next ? 'Incognito on — chats will not be saved' : 'Saved chat mode resumed');
      return next;
    });
  }, []);

  const runAssistantTurn = useCallback(
    async ({
      currentThreadId,
      assistantId,
      priorHistory,
      userPrompt,
      initialText = '',
      isContinuation = false,
      parentMsgId = null,
      isBranch = false,
    }) => {
      streamMsgIdRef.current = assistantId;
      streamTextRef.current = initialText;
      setStreamingMsgId(assistantId);
      setGenerating(true);

      let citations = [];
      try {
        let ragContext = '';
        if (activePack && !isContinuation) {
          const snippets = await packSearchService.searchPack({
            pack: activePack,
            query: userPrompt,
          });
          citations = snippets;
          ragContext = formatRagContext(snippets);
          if (snippets.length > 0) {
            setStatusNote(`Grounded with ${snippets.length} snippet(s) from ${activePack.title}`);
          }
        }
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

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: finalText,
                  citations: isContinuation ? m.citations : citations,
                  truncated: isTruncated,
                  model_id: activeModel?.id || null,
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
    if (!trimmed || generating) return;
    triggerHaptic('light');
    if (!activeModel) {
      router.push('/onboarding');
      return;
    }
    if (showFirstAidBanner && !firstAidAck) {
      setStatusNote('Please acknowledge the First Aid safety notice first.');
      return;
    }

    const attachmentBlock = formatAttachmentContext(pendingAttachment);
    const displayText = pendingAttachment
      ? `[Attached: ${pendingAttachment.name}]\n${trimmed}`
      : trimmed;
    const modelPrompt = attachmentBlock ? `${attachmentBlock}${trimmed}` : trimmed;

    setInput('');
    setPendingAttachment(null);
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
      parentMsgId: userMsg.id,
    });
  }, [
    activeModel,
    activePackId,
    activeProfile.id,
    firstAidAck,
    generating,
    incognito,
    input,
    pendingAttachment,
    router,
    runAssistantTurn,
    scrollToBottom,
    showFirstAidBanner,
    threadId,
    visibleMessages,
  ]);

  const handleCopyMessage = useCallback(async (msg) => {
    await Clipboard.setStringAsync(String(msg.content || ''));
    triggerHaptic('selection');
    setStatusNote('Copied to clipboard');
  }, []);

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
      setStatusNote('Message deleted');
    },
    [incognito],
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
      setStatusNote('Editing message — update and tap Send');
    },
    [generating, incognito, messages, threadId],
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
        parentMsgId: prevUser.id,
        isBranch: true,
      });
    },
    [activeModel, generating, incognito, runAssistantTurn, threadId, visibleMessages],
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
    setCitationState({ visible: true, citation, index });
  }, []);

  const handleOpenCitationReader = useCallback(
    (citation) => {
      setCitationState({ visible: false, citation: null, index: 0 });
      router.push({
        pathname: '/packs/reader',
        params: { packId: citation.packId, entryId: citation.id },
      });
    },
    [router],
  );

  const renderItem = useCallback(
    ({ item }) => {
      const siblings = item.role === 'assistant' ? siblingsByMessageId[item.id] || [] : [];
      return (
        <View>
          <ChatBubble
            message={item}
            isStreaming={generating && item.id === streamingMsgId}
            onOpenActions={(msg) => setActionMsg(msg)}
            onPressCitation={handleOpenCitation}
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
      generating,
      handleContinue,
      handleOpenCitation,
      siblingsByMessageId,
      streamingMsgId,
      styles.branchRow,
    ],
  );

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {showFirstAidBanner ? (
          <DisclaimerBanner
            text={FIRST_AID_DISCLAIMER}
            acknowledged={firstAidAck}
            onAcknowledge={acknowledgeFirstAid}
          />
        ) : null}

        {incognito ? (
          <View testID="chat-incognito-banner" style={styles.incognitoBanner}>
            <EyeOff size={14} color={theme.colors.accent} />
            <Text style={styles.incognitoText}>
              Incognito active · zero chats saved to device storage
            </Text>
          </View>
        ) : null}

        {modelError ? <Text style={styles.modelError}>{modelError}</Text> : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={styles.packStripContent}
        >
          <Pressable
            testID="chat-incognito-toggle"
            accessibilityRole="button"
            accessibilityState={{ selected: incognito }}
            accessibilityLabel="Toggle Incognito chat mode"
            onPress={handleToggleIncognito}
            style={[styles.paramsChip, incognito && styles.chipBtnActiveWarn]}
          >
            <EyeOff size={14} color={incognito ? theme.colors.accent : theme.colors.text} />
            <Text style={[styles.packChipText, incognito && styles.chipTextWarn]}>Incognito</Text>
          </Pressable>
          <Pressable
            testID="chat-pack-picker-btn"
            accessibilityRole="button"
            accessibilityLabel="Select active Life Pack"
            onPress={() => {
              triggerHaptic('selection');
              setPackSheetVisible(true);
            }}
            style={[styles.packChip, Boolean(activePack) && styles.packChipActive]}
          >
            <Text style={[styles.packChipText, Boolean(activePack) && styles.packChipTextActive]}>
              {activePack ? activePack.title : 'Packs'}
            </Text>
          </Pressable>
          <Pressable
            testID="chat-gen-params-btn"
            accessibilityRole="button"
            accessibilityLabel="Reply style and generation parameters"
            onPress={() => {
              triggerHaptic('selection');
              setParamsSheetVisible(true);
            }}
            style={styles.paramsChip}
          >
            <SlidersHorizontal size={14} color={theme.colors.text} />
            <Text style={styles.packChipText}>Params</Text>
          </Pressable>
          <Pressable
            testID="chat-templates-btn"
            accessibilityRole="button"
            accessibilityLabel="Open prompt templates"
            onPress={() => router.push('/templates')}
            style={styles.paramsChip}
          >
            <BookOpen size={14} color={theme.colors.text} />
            <Text style={styles.packChipText}>Templates</Text>
          </Pressable>
          {messages.some((m) => m.role === 'assistant' && m.content) ? (
            <Pressable
              testID="chat-artifact-reader-btn"
              accessibilityRole="button"
              accessibilityLabel="Open artifact and code reader"
              onPress={() => {
                const latest = [...messages]
                  .reverse()
                  .find((m) => m.role === 'assistant' && m.content);
                if (latest) setArtifactMsg(latest);
              }}
              style={styles.paramsChip}
            >
              <Code2 size={14} color={theme.colors.text} />
              <Text style={styles.packChipText}>Reader</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        <View style={styles.listWrap}>
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {activeModel ? 'Ready offline' : 'No offline model yet'}
              </Text>
              <Text style={styles.emptyBody}>
                {activeModel
                  ? activeProfile.description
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
              estimatedItemSize={96}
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
              <ArrowDown size={20} color={theme.colors.text} />
            </Pressable>
          ) : null}
        </View>

        {statusNote ? <Text style={styles.statusNote}>{statusNote}</Text> : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={styles.quickStripContent}
        >
          {activeProfile.quickActions.map((action) => (
            <Pressable
              key={action.id}
              testID={`chat-quick-action-${action.id}`}
              accessibilityRole="button"
              onPress={() => {
                triggerHaptic('selection');
                setInput(action.prompt);
              }}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>{action.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {pendingAttachment ? (
          <View testID="chat-attachment-chip" style={styles.attachmentBar}>
            <Paperclip size={14} color={theme.colors.primary} />
            <Text numberOfLines={1} style={styles.attachmentBarText}>
              {pendingAttachment.name}
            </Text>
            <Pressable
              testID="chat-attachment-clear"
              accessibilityRole="button"
              accessibilityLabel="Remove attachment"
              onPress={() => setPendingAttachment(null)}
              style={styles.attachmentClearBtn}
            >
              <X size={16} color={theme.colors.primary} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.composer}>
          <Pressable
            testID="chat-attach-btn"
            accessibilityRole="button"
            accessibilityLabel="Attach local document or image"
            onPress={() => {
              triggerHaptic('light');
              setAttachmentSheetVisible(true);
            }}
            style={[
              styles.composerIconBtn,
              Boolean(pendingAttachment) && styles.composerIconBtnActive,
            ]}
          >
            <Paperclip
              size={18}
              color={pendingAttachment ? theme.colors.primary : theme.colors.text}
            />
          </Pressable>
          <Pressable
            testID="chat-voice-btn"
            accessibilityRole="button"
            accessibilityLabel="Open offline voice controls"
            onPress={() => {
              triggerHaptic('light');
              setVoiceModalVisible(true);
            }}
            style={styles.composerIconBtn}
          >
            <Mic size={18} color={theme.colors.text} />
          </Pressable>
          <TextInput
            testID="chat-input"
            value={input}
            onChangeText={setInput}
            placeholder={
              activeProfile.id === 'elder'
                ? 'Type a question or paste an SMS…'
                : 'Ask Vedok offline…'
            }
            placeholderTextColor={theme.colors.textSecondary}
            multiline
            accessibilityLabel="Chat message input"
            style={styles.input}
          />
          {generating ? (
            <AppButton
              testID="chat-stop-btn"
              title="Stop"
              variant="danger"
              icon={<Square size={16} color={theme.colors.textInverse} />}
              onPress={handleStop}
            />
          ) : (
            <AppButton
              testID="chat-send-btn"
              title="Send"
              variant="primary"
              icon={<Send size={16} color={theme.colors.textInverse} />}
              onPress={handleSend}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      <ModelSwitcherSheet
        visible={modelSheetVisible}
        installedModels={installedModels}
        activeModelId={activeModel?.id || null}
        loading={modelLoading}
        onSelectModel={selectModel}
        onOpenModels={() => handleProtectedNav('/models')}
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
          setStatusNote('Updated generation settings');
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
        onDelete={handleDeleteMessage}
        onClose={() => setActionMsg(null)}
      />

      <CitationSheet
        visible={citationState.visible}
        citation={citationState.citation}
        index={citationState.index}
        onOpenEntry={handleOpenCitationReader}
        onClose={() => setCitationState({ visible: false, citation: null, index: 0 })}
      />

      <AttachmentSheet
        visible={attachmentSheetVisible}
        activeModel={activeModel}
        currentAttachment={pendingAttachment}
        onAttach={(att) => {
          setPendingAttachment(att);
          setStatusNote(`Attached ${att.name} locally`);
        }}
        onClearAttachment={() => setPendingAttachment(null)}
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
