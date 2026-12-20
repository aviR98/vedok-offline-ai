import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Check, Copy, FastForward, Flag, MoreHorizontal, RefreshCw } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { extractUrls } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { createChatBubbleStyles } from './ChatBubble.styles';
import { Icon } from './Icon';
import { SafeMarkdown, confirmAndOpenUrl } from './SafeMarkdown';

const CARET_BLINK_MS = 530;
const COPY_RESET_MS = 1800;

function ThinkingIndicator({ styles, theme }) {
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (theme.motion.reduceMotion) {
      cancelAnimation(pulse);
      pulse.set(1);
      return undefined;
    }
    pulse.set(0.4);
    pulse.set(
      withRepeat(
        withSequence(
          withTiming(1, {
            duration: 550,
            easing: Easing.bezier(...theme.motion.ease.standard),
            reduceMotion: theme.motion.reduceMotionPolicy,
          }),
          withTiming(0.35, {
            duration: 550,
            easing: Easing.bezier(...theme.motion.ease.standard),
            reduceMotion: theme.motion.reduceMotionPolicy,
          }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(pulse);
  }, [
    pulse,
    theme.motion.ease.standard,
    theme.motion.reduceMotion,
    theme.motion.reduceMotionPolicy,
  ]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: pulse.get(),
  }));

  return (
    <View
      testID="chat-thinking-indicator"
      accessibilityLabel="Generating offline response"
      accessibilityLiveRegion="polite"
      style={styles.thinkingRow}
    >
      <Animated.View style={[styles.thinkingDot, dotStyle]} />
      <Text style={styles.thinkingText}>Thinking offline…</Text>
    </View>
  );
}

function StreamingCaret({ styles, theme }) {
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (theme.motion.reduceMotion) {
      cancelAnimation(opacity);
      opacity.set(1);
      return undefined;
    }
    opacity.set(1);
    opacity.set(
      withRepeat(
        withSequence(
          withTiming(0.15, {
            duration: CARET_BLINK_MS,
            reduceMotion: theme.motion.reduceMotionPolicy,
          }),
          withTiming(1, {
            duration: CARET_BLINK_MS,
            reduceMotion: theme.motion.reduceMotionPolicy,
          }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(opacity);
  }, [opacity, theme.motion.reduceMotion, theme.motion.reduceMotionPolicy]);

  const caretStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }));

  return (
    <View style={styles.streamingCaretRow}>
      <Animated.View testID="chat-streaming-caret" style={[styles.streamingCaret, caretStyle]} />
    </View>
  );
}

function parseCitations(message) {
  if (Array.isArray(message?.citations)) return message.citations;
  if (typeof message?.citations_json === 'string' && message.citations_json) {
    try {
      const parsed = JSON.parse(message.citations_json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function buildMetaLine({ citations, activePackTitle, tokensPerSec }) {
  const parts = [];
  if (citations.length > 0) {
    const packName = citations[0]?.packTitle || activePackTitle || 'Life Pack';
    parts.push(`From ${packName}`);
    parts.push(`${citations.length} ${citations.length === 1 ? 'source' : 'sources'}`);
  }
  const tps = Number(tokensPerSec);
  if (Number.isFinite(tps) && tps > 0) {
    parts.push(`${Math.round(tps)} tok/s`);
  }
  if (parts.length === 0) {
    return 'Offline · On this phone';
  }
  return parts.join(' · ');
}

export const ChatBubble = memo(function ChatBubble({
  message,
  isStreaming = false,
  activePackTitle = null,
  onCopy,
  onRegenerate,
  onReport,
  onOpenActions,
  onPressCitation,
  onOpenSources,
  onContinue,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createChatBubbleStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const isUser = message.role === 'user';
  const urls = useMemo(
    () => (isUser ? [] : extractUrls(message.content)),
    [isUser, message.content],
  );
  const citations = useMemo(() => (isUser ? [] : parseCitations(message)), [isUser, message]);
  const showThinking = !isUser && !message.content && isStreaming;
  const showStreamingCaret = !isUser && Boolean(message.content) && isStreaming;
  const isDone = !isUser && !isStreaming && !showThinking;
  const isTruncated = !isUser && Boolean(message.truncated) && !isStreaming;

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleQuickCopy = useCallback(() => {
    triggerHaptic('selection');
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), COPY_RESET_MS);
    onCopy?.(message);
  }, [message, onCopy]);

  const handleLongPress = () => {
    if (!onOpenActions || showThinking) return;
    triggerHaptic('medium');
    onOpenActions(message);
  };

  if (isUser) {
    return (
      <View style={styles.rowUser}>
        <Pressable
          testID={`chat-msg-${message.id}`}
          accessibilityRole="text"
          accessibilityHint="Long press for message actions"
          onLongPress={handleLongPress}
          style={styles.bubbleUser}
        >
          <Text style={styles.userBody}>{message.content}</Text>
        </Pressable>
      </View>
    );
  }

  const metaLine = buildMetaLine({
    citations,
    activePackTitle,
    tokensPerSec: message.tokensPerSec ?? message.tokens_per_sec,
  });

  const handleSourcesPress = () => {
    if (citations.length === 0) return;
    triggerHaptic('selection');
    if (onOpenSources) {
      onOpenSources(citations);
    } else if (onPressCitation) {
      onPressCitation(citations[0], 0);
    }
  };

  const metaEntering = theme.motion.reduceMotion
    ? undefined
    : FadeIn.duration(theme.motion.short.duration).reduceMotion(theme.motion.reduceMotionPolicy);

  return (
    <View testID={`chat-msg-${message.id}`} style={styles.rowAssistant}>
      <Pressable
        accessibilityHint="Long press for message actions"
        onLongPress={handleLongPress}
        style={styles.proseContainer}
      >
        {showThinking ? (
          <ThinkingIndicator styles={styles} theme={theme} />
        ) : (
          <>
            <SafeMarkdown content={message.content || 'No response text.'} isUser={false} />
            {showStreamingCaret ? <StreamingCaret styles={styles} theme={theme} /> : null}
          </>
        )}

        {citations.length > 0 && !showThinking ? (
          <View style={styles.citationList}>
            {citations.map((citation, idx) => (
              <Pressable
                key={`${citation.packId || 'pack'}-${citation.id || idx}`}
                testID={`citation-chip-${message.id}-${idx + 1}`}
                accessibilityRole="button"
                accessibilityLabel={`Open source citation ${idx + 1}: ${citation.title || 'Source'}`}
                onPress={() => {
                  triggerHaptic('selection');
                  onPressCitation?.(citation, idx);
                }}
                style={({ pressed }) => [
                  styles.citationChip,
                  pressed && styles.citationChipPressed,
                ]}
              >
                <Text numberOfLines={1} style={styles.citationText}>
                  [{idx + 1}] {citation.title || 'Source'}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {urls.length > 0 ? (
          <View style={styles.urlList}>
            {urls.map((url) => (
              <Pressable
                key={url}
                accessibilityRole="link"
                accessibilityLabel={`Review link ${url}`}
                onPress={() => confirmAndOpenUrl(url)}
                style={styles.urlChip}
              >
                <Text numberOfLines={1} style={styles.urlText}>
                  Open link (confirm): {url}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {isTruncated && onContinue ? (
          <Pressable
            testID={`chat-continue-${message.id}`}
            accessibilityRole="button"
            accessibilityLabel="Continue generating truncated response"
            onPress={() => {
              triggerHaptic('light');
              onContinue(message);
            }}
            style={styles.continueChip}
          >
            <Icon icon={FastForward} size="sm" color={theme.colors.primary} />
            <Text style={styles.continueText}>Response paused at limit · Continue</Text>
          </Pressable>
        ) : null}

        {isDone ? (
          <Animated.View entering={metaEntering} style={styles.metaRow}>
            <Pressable
              testID={`chat-msg-meta-${message.id}`}
              accessibilityRole={citations.length > 0 ? 'button' : 'text'}
              accessibilityLabel={citations.length > 0 ? `View sources: ${metaLine}` : metaLine}
              disabled={citations.length === 0}
              onPress={handleSourcesPress}
              style={styles.metaLink}
            >
              <Text
                numberOfLines={1}
                style={[styles.metaText, citations.length > 0 && styles.metaTextInteractive]}
              >
                {metaLine}
              </Text>
            </Pressable>

            <View style={styles.actionsRow}>
              <Pressable
                testID={`chat-msg-copy-${message.id}`}
                accessibilityRole="button"
                accessibilityLabel={copied ? 'Copied answer' : 'Copy answer'}
                onPress={handleQuickCopy}
                style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
              >
                <Icon
                  icon={copied ? Check : Copy}
                  size="md"
                  color={copied ? theme.colors.primary : mutedColor}
                />
              </Pressable>

              {onRegenerate ? (
                <Pressable
                  testID={`chat-msg-regen-${message.id}`}
                  accessibilityRole="button"
                  accessibilityLabel="Regenerate answer"
                  onPress={() => {
                    triggerHaptic('light');
                    onRegenerate(message);
                  }}
                  style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
                >
                  <Icon icon={RefreshCw} size="md" color={mutedColor} />
                </Pressable>
              ) : null}

              {onReport ? (
                <Pressable
                  testID={`chat-msg-report-${message.id}`}
                  accessibilityRole="button"
                  accessibilityLabel="Report answer"
                  onPress={() => {
                    triggerHaptic('light');
                    onReport(message);
                  }}
                  style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
                >
                  <Icon icon={Flag} size="md" color={mutedColor} />
                </Pressable>
              ) : null}

              {onOpenActions ? (
                <Pressable
                  testID={`chat-msg-actions-${message.id}`}
                  accessibilityRole="button"
                  accessibilityLabel="Message actions"
                  onPress={() => {
                    triggerHaptic('light');
                    onOpenActions(message);
                  }}
                  style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
                >
                  <Icon icon={MoreHorizontal} size="md" color={mutedColor} />
                </Pressable>
              ) : null}
            </View>
          </Animated.View>
        ) : null}
      </Pressable>
    </View>
  );
});
