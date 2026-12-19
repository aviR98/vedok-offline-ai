import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { ChatBubble } from '../components/ChatBubble';
import { AppButton } from '../components/AppButton';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { TokenFlushBuffer, FLUSH_INTERVAL_MS } from '../components/TokenFlushBuffer';
import { addMessage, createThread, getThreadMessages, listThreads } from '../storage/sqlite';
import { inferenceService } from '../services/InferenceService';
import {
  FIRST_AID_DISCLAIMER,
  FIRST_AID_PACK_ID,
  formatRagContext,
  packSearchService,
} from '../services/PackSearchService';
import { telemetryService } from '../services/TelemetryService';

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ChatScreen() {
  const router = useRouter();
  const {
    activeModel,
    modelLoading,
    modelError,
    activeProfile,
    installedPacks,
    activePackId,
    setActivePackId,
    firstAidAck,
    acknowledgeFirstAid,
    deviceRamMb,
    refreshDiagnostics,
  } = useApp();
  const { colors, typography, spacing, radii, metrics, minTouchTarget } = useTheme();

  const [threadId, setThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const listRef = useRef(null);
  const streamTextRef = useRef('');
  const streamMsgIdRef = useRef(null);
  const flushBufferRef = useRef(null);

  const activePack = useMemo(
    () => installedPacks.find((p) => p.id === activePackId) || null,
    [installedPacks, activePackId],
  );
  const showFirstAidBanner = activePackId === FIRST_AID_PACK_ID;

  // Load most recent thread for active profile (strictly offline SQLite).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const threads = await listThreads(activeProfile.id);
        if (!active) return;
        if (threads.length > 0) {
          setThreadId(threads[0].id);
          const rows = await getThreadMessages(threads[0].id);
          if (active) setMessages(rows);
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
  }, [activeProfile.id]);

  useEffect(() => {
    const buffer = new TokenFlushBuffer((chunk) => {
      streamTextRef.current += chunk;
      const msgId = streamMsgIdRef.current;
      const nextText = streamTextRef.current;
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, content: nextText } : m)));
    }, FLUSH_INTERVAL_MS);
    flushBufferRef.current = buffer;
    return () => {
      buffer.reset();
      flushBufferRef.current = null;
    };
  }, []);

  const handleStop = useCallback(async () => {
    flushBufferRef.current?.flush();
    await inferenceService.cancel();
    setGenerating(false);
    setStatusNote('Stopped');
    refreshDiagnostics();
  }, [refreshDiagnostics]);

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || generating) return;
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
    }

    const userMsg = {
      id: makeId('msg'),
      thread_id: currentThreadId,
      role: 'user',
      content: trimmed,
    };
    const assistantId = makeId('msg');
    const assistantMsg = {
      id: assistantId,
      thread_id: currentThreadId,
      role: 'assistant',
      content: '',
    };

    streamMsgIdRef.current = assistantId;
    streamTextRef.current = '';

    const priorHistory = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    await addMessage({ id: userMsg.id, threadId: currentThreadId, role: 'user', content: trimmed });

    setGenerating(true);
    try {
      let ragContext = '';
      if (activePack) {
        const snippets = await packSearchService.searchPack({ pack: activePack, query: trimmed });
        ragContext = formatRagContext(snippets);
        if (snippets.length > 0) {
          setStatusNote(`Grounded with ${snippets.length} snippet(s) from ${activePack.title}`);
        }
      }

      const result = await inferenceService.generate({
        profileId: activeProfile.id,
        ragContext,
        history: priorHistory,
        userMessage: trimmed,
        onToken: (token) => flushBufferRef.current?.push(token),
      });

      flushBufferRef.current?.flush();
      const finalText = streamTextRef.current || result.text || '';
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: finalText } : m)),
      );
      await addMessage({
        id: assistantId,
        threadId: currentThreadId,
        role: 'assistant',
        content: finalText,
      });
      refreshDiagnostics();

      // Strictly opt-in anonymous benchmark report (no-op unless user toggled opt-in ON).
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
    } catch (err) {
      flushBufferRef.current?.flush();
      const fallback = `Offline generation error: ${err?.message || 'Unable to run model.'}`;
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: fallback } : m)),
      );
    } finally {
      setGenerating(false);
    }
  }, [
    input,
    generating,
    activeModel,
    router,
    showFirstAidBanner,
    firstAidAck,
    threadId,
    activeProfile.id,
    activePackId,
    messages,
    activePack,
    refreshDiagnostics,
    deviceRamMb,
  ]);

  const handleNewChat = useCallback(() => {
    setThreadId(null);
    setMessages([]);
    setStatusNote('');
  }, []);

  const renderItem = useCallback(({ item }) => <ChatBubble message={item} />, []);

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View
          style={[
            styles.navBar,
            {
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              borderBottomWidth: metrics.borderWidth.hairline,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              gap: spacing.xs,
            },
          ]}
        >
          <View style={styles.navLeft}>
            <Text style={[typography.label, { color: colors.primary }]}>
              {activeProfile.shortLabel} · Offline
            </Text>
            <Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
              {modelLoading
                ? 'Loading model…'
                : activeModel
                  ? activeModel.name
                  : 'No model installed'}
            </Text>
          </View>
          <View style={[styles.navActions, { gap: spacing.xs }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="New chat"
              onPress={handleNewChat}
              style={[
                styles.chipBtn,
                {
                  minHeight: minTouchTarget,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceAlt,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.text }]}>New</Text>
            </Pressable>
            <Pressable
              testID="chat-nav-models"
              accessibilityRole="button"
              accessibilityLabel="Models and Packs"
              onPress={() => router.push('/models')}
              style={[
                styles.chipBtn,
                {
                  minHeight: minTouchTarget,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceAlt,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.text }]}>Models</Text>
            </Pressable>
            <Pressable
              testID="chat-nav-profiles"
              accessibilityRole="button"
              accessibilityLabel="Family Profiles"
              onPress={() => router.push('/profiles')}
              style={[
                styles.chipBtn,
                {
                  minHeight: minTouchTarget,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceAlt,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.text }]}>Profiles</Text>
            </Pressable>
            <Pressable
              testID="chat-nav-settings"
              accessibilityRole="button"
              accessibilityLabel="Settings"
              onPress={() => router.push('/settings')}
              style={[
                styles.chipBtn,
                {
                  minHeight: minTouchTarget,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceAlt,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.text }]}>Settings</Text>
            </Pressable>
          </View>
        </View>

        {showFirstAidBanner ? (
          <DisclaimerBanner
            text={FIRST_AID_DISCLAIMER}
            acknowledged={firstAidAck}
            onAcknowledge={acknowledgeFirstAid}
          />
        ) : null}

        {modelError ? (
          <Text
            style={[
              typography.caption,
              { color: colors.danger, paddingHorizontal: spacing.md, paddingTop: spacing.xs },
            ]}
          >
            {modelError}
          </Text>
        ) : null}

        {installedPacks.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={{
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              gap: spacing.xs,
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => setActivePackId(null)}
              style={[
                styles.packChip,
                {
                  backgroundColor: !activePackId ? colors.primarySoft : colors.surfaceAlt,
                  borderColor: !activePackId ? colors.primary : colors.border,
                  borderWidth: metrics.borderWidth.hairline,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  typography.caption,
                  { color: !activePackId ? colors.primary : colors.text },
                ]}
              >
                No Pack
              </Text>
            </Pressable>
            {installedPacks.map((pack) => {
              const selected = activePackId === pack.id;
              return (
                <Pressable
                  key={pack.id}
                  accessibilityRole="button"
                  onPress={() => setActivePackId(pack.id)}
                  style={[
                    styles.packChip,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.surfaceAlt,
                      borderColor: selected ? colors.primary : colors.border,
                      borderWidth: metrics.borderWidth.hairline,
                      borderRadius: radii.pill,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs,
                    },
                  ]}
                >
                  <Text
                    style={[typography.caption, { color: selected ? colors.primary : colors.text }]}
                  >
                    {pack.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <View style={styles.flex}>
          {messages.length === 0 ? (
            <View style={[styles.emptyState, { padding: spacing.xl, gap: spacing.md }]}>
              <Text style={[typography.title, { color: colors.text, textAlign: 'center' }]}>
                {activeModel ? 'Ready offline' : 'No offline model yet'}
              </Text>
              <Text
                style={[typography.bodySmall, { color: colors.textSecondary, textAlign: 'center' }]}
              >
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
              contentContainerStyle={{ paddingVertical: spacing.md }}
            />
          )}
        </View>

        {statusNote ? (
          <Text
            style={[
              typography.caption,
              {
                color: colors.textSecondary,
                paddingHorizontal: spacing.md,
                paddingBottom: spacing.xs,
              },
            ]}
          >
            {statusNote}
          </Text>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={{
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.xs,
            gap: spacing.xs,
          }}
        >
          {activeProfile.quickActions.map((action) => (
            <Pressable
              key={action.id}
              testID={`chat-quick-action-${action.id}`}
              accessibilityRole="button"
              onPress={() => setInput(action.prompt)}
              style={[
                styles.quickChip,
                {
                  minHeight: minTouchTarget,
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.accent,
                  borderWidth: metrics.borderWidth.hairline,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.md,
                  justifyContent: 'center',
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.accent }]}>{action.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View
          style={[
            styles.composer,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              borderTopWidth: metrics.borderWidth.hairline,
              padding: spacing.sm,
              gap: spacing.sm,
            },
          ]}
        >
          <TextInput
            testID="chat-input"
            value={input}
            onChangeText={setInput}
            placeholder={
              activeProfile.id === 'elder'
                ? 'Type a question or paste an SMS…'
                : 'Ask Vedok offline…'
            }
            placeholderTextColor={colors.textSecondary}
            multiline
            accessibilityLabel="Chat message input"
            style={[
              styles.input,
              typography.body,
              {
                minHeight: minTouchTarget,
                color: colors.text,
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.border,
                borderWidth: metrics.borderWidth.hairline,
                borderRadius: radii.md,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
              },
            ]}
          />
          {generating ? (
            <AppButton testID="chat-stop-btn" title="Stop" variant="danger" onPress={handleStop} />
          ) : (
            <AppButton testID="chat-send-btn" title="Send" variant="primary" onPress={handleSend} />
          )}
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navLeft: {
    flex: 1,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  strip: {
    flexGrow: 0,
  },
  packChip: {
    justifyContent: 'center',
  },
  quickChip: {},
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    maxHeight: 120,
  },
});
