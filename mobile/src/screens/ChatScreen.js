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
  ChevronDown,
  Lock,
  Send,
  Settings,
  SlidersHorizontal,
  Square,
  SquarePen,
} from 'lucide-react-native';

import { PROFILE_IDS } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from '../components/AppButton';
import { ChatBubble } from '../components/ChatBubble';
import { CitationSheet } from '../components/CitationSheet';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { GenerationParamsSheet } from '../components/GenerationParamsSheet';
import { MessageActionSheet } from '../components/MessageActionSheet';
import { ModelSwitcherSheet } from '../components/ModelSwitcherSheet';
import { PinModal } from '../components/PinModal';
import { ScreenContainer } from '../components/ScreenContainer';
import { TokenFlushBuffer, FLUSH_INTERVAL_MS } from '../components/TokenFlushBuffer';
import {
  addMessage,
  createThread,
  deleteMessage,
  deleteMessagesAfter,
  getThreadById,
  getThreadMessages,
  listThreads,
  updateMessage,
  updateThreadActivePack,
} from '../storage/sqlite';
import { inferenceService } from '../services/InferenceService';
import {
  FIRST_AID_DISCLAIMER,
  FIRST_AID_PACK_ID,
  formatRagContext,
  packSearchService,
} from '../services/PackSearchService';
import { telemetryService } from '../services/TelemetryService';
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

  const {
    installedModels,
    activeModel,
    selectModel,
    modelLoading,
    modelError,
    activeProfileId,
    activeProfile,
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
  const [generating, setGenerating] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState(null);
  const [statusNote, setStatusNote] = useState('');
  const [showJumpBottom, setShowJumpBottom] = useState(false);
  const [pinGate, setPinGate] = useState({ visible: false, route: null, lockoutMs: 0 });
  const [modelSheetVisible, setModelSheetVisible] = useState(false);
  const [paramsSheetVisible, setParamsSheetVisible] = useState(false);
  const [actionMsg, setActionMsg] = useState(null);
  const [citationState, setCitationState] = useState({ visible: false, citation: null, index: 0 });
  const [speakingMsgId, setSpeakingMsgId] = useState(null);

  const listRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const streamTextRef = useRef('');
  const streamMsgIdRef = useRef(null);
  const flushBufferRef = useRef(null);
  const lastNewChatNonceRef = useRef(null);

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

  // Load requested or most recent thread for active profile and restore active_pack_id.
  useEffect(() => {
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
  }, [activeProfile.id, installedPacks, requestedThreadId, setActivePackId]);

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
      if (threadId) {
        updateThreadActivePack(threadId, nextPackId).catch(() => {});
      }
    },
    [setActivePackId, threadId],
  );

  const runAssistantTurn = useCallback(
    async ({
      currentThreadId,
      assistantId,
      priorHistory,
      userPrompt,
      initialText = '',
      isContinuation = false,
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

        const result = await inferenceService.generate({
          profileId: activeProfile.id,
          ragContext,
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

        if (isContinuation) {
          await updateMessage(assistantId, {
            content: finalText,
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
          });
        }

        emitThreadsChanged({ threadId: currentThreadId });
        refreshDiagnostics();
        scrollToBottom(false);

        if (!wasCanceled && activeModel) {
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
    [activeModel, activePack, activeProfile.id, deviceRamMb, refreshDiagnostics, scrollToBottom],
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

    setInput('');
    setStatusNote('');

    let currentThreadId = threadId;
    if (!currentThreadId) {
      const created = await createThread({
        id: makeId('thread'),
        profileId: activeProfile.id,
        title: trimmed.slice(0, 60),
        activePackId,
      });
      currentThreadId = created.id;
      setThreadId(currentThreadId);
      emitThreadsChanged({ threadId: currentThreadId });
    }

    const now = Date.now();
    const userMsg = {
      id: makeId('msg'),
      thread_id: currentThreadId,
      role: 'user',
      content: trimmed,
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
      created_at: now + 1,
    };

    const priorHistory = messages.map((m) => ({ role: m.role, content: m.content }));
    isNearBottomRef.current = true;
    setShowJumpBottom(false);
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    scrollToBottom(true);

    await addMessage({
      id: userMsg.id,
      threadId: currentThreadId,
      role: 'user',
      content: trimmed,
      createdAt: userMsg.created_at,
    });

    await runAssistantTurn({
      currentThreadId,
      assistantId,
      priorHistory,
      userPrompt: trimmed,
    });
  }, [
    activeModel,
    activePackId,
    activeProfile.id,
    firstAidAck,
    generating,
    input,
    messages,
    router,
    runAssistantTurn,
    scrollToBottom,
    showFirstAidBanner,
    threadId,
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

  const handleDeleteMessage = useCallback(async (msg) => {
    await deleteMessage(msg.id);
    setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    setStatusNote('Message deleted');
  }, []);

  const handleEditResend = useCallback(
    async (msg) => {
      if (generating) return;
      const idx = messages.findIndex((m) => m.id === msg.id);
      if (idx === -1) return;
      setInput(msg.content || '');
      if (threadId && msg.created_at) {
        await deleteMessagesAfter(threadId, msg.created_at);
      }
      await deleteMessage(msg.id);
      setMessages(messages.slice(0, idx));
      setStatusNote('Editing message — update and tap Send');
    },
    [generating, messages, threadId],
  );

  const handleRegenerate = useCallback(
    async (msg) => {
      if (generating || !activeModel || !threadId) return;
      const idx = messages.findIndex((m) => m.id === msg.id);
      if (idx <= 0) return;
      const prevUser = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'user');
      if (!prevUser) return;

      await deleteMessage(msg.id);
      const priorHistory = messages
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
        created_at: Date.now(),
      };
      isNearBottomRef.current = true;
      setMessages((prev) => [...prev.slice(0, idx), replacement, ...prev.slice(idx + 1)]);
      await runAssistantTurn({
        currentThreadId: threadId,
        assistantId,
        priorHistory,
        userPrompt: prevUser.content,
      });
    },
    [activeModel, generating, messages, runAssistantTurn, threadId],
  );

  const handleContinue = useCallback(
    async (msg) => {
      if (generating || !activeModel || !threadId) return;
      const idx = messages.findIndex((m) => m.id === msg.id);
      if (idx === -1) return;
      const priorHistory = messages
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
    [activeModel, generating, messages, runAssistantTurn, threadId],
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
    ({ item }) => (
      <ChatBubble
        message={item}
        isStreaming={generating && item.id === streamingMsgId}
        onOpenActions={(msg) => setActionMsg(msg)}
        onPressCitation={handleOpenCitation}
        onContinue={handleContinue}
      />
    ),
    [generating, handleContinue, handleOpenCitation, streamingMsgId],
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

        {modelError ? <Text style={styles.modelError}>{modelError}</Text> : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={styles.packStripContent}
        >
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
          {installedPacks.length > 0 ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => handlePackSelect(null)}
                style={[styles.packChip, !activePackId && styles.packChipActive]}
              >
                <Text style={[styles.packChipText, !activePackId && styles.packChipTextActive]}>
                  No Pack
                </Text>
              </Pressable>
              {installedPacks.map((pack) => {
                const selected = activePackId === pack.id;
                return (
                  <Pressable
                    key={pack.id}
                    accessibilityRole="button"
                    onPress={() => handlePackSelect(pack.id)}
                    style={[styles.packChip, selected && styles.packChipActive]}
                  >
                    <Text style={[styles.packChipText, selected && styles.packChipTextActive]}>
                      {pack.title}
                    </Text>
                  </Pressable>
                );
              })}
            </>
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
              data={messages}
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

        <View style={styles.composer}>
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
