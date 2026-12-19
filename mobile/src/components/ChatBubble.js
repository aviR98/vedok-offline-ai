import React, { memo, useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { FastForward, MoreHorizontal } from 'lucide-react-native';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../theme/ThemeProvider';
import { extractUrls } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { SafeMarkdown, confirmAndOpenUrl } from './SafeMarkdown';

function ThinkingIndicator({ styles }) {
  const reduceMotion = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(1);
      return undefined;
    }
    pulse.setValue(0.4);
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 550, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse, reduceMotion]);

  const dotStyle = useMemo(
    () => [styles.thinkingDot, { opacity: pulse }],
    [pulse, styles.thinkingDot],
  );

  return (
    <View
      testID="chat-thinking-indicator"
      accessibilityLabel="Generating offline response"
      accessibilityLiveRegion="polite"
      style={styles.thinkingRow}
    >
      <Animated.View style={dotStyle} />
      <Text style={styles.thinkingText}>Thinking offline…</Text>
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

export const ChatBubble = memo(function ChatBubble({
  message,
  isStreaming = false,
  onOpenActions,
  onPressCitation,
  onContinue,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isUser = message.role === 'user';
  const urls = useMemo(
    () => (isUser ? [] : extractUrls(message.content)),
    [isUser, message.content],
  );
  const citations = useMemo(() => (isUser ? [] : parseCitations(message)), [isUser, message]);
  const showThinking = !isUser && !message.content && isStreaming;
  const isTruncated = !isUser && Boolean(message.truncated) && !isStreaming;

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
          <Text style={styles.senderUser}>You</Text>
          <Text style={styles.userBody}>{message.content}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View testID={`chat-msg-${message.id}`} style={styles.rowAssistant}>
      <Pressable
        accessibilityHint="Long press for message actions"
        onLongPress={handleLongPress}
        style={styles.proseContainer}
      >
        <View style={styles.assistantHeader}>
          <Text style={styles.senderAssistant}>Vedok · Offline</Text>
          {onOpenActions && !showThinking ? (
            <Pressable
              testID={`chat-msg-actions-${message.id}`}
              accessibilityRole="button"
              accessibilityLabel="Message actions"
              onPress={() => {
                triggerHaptic('light');
                onOpenActions(message);
              }}
              style={styles.actionTrigger}
            >
              <MoreHorizontal size={18} color={theme.colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {showThinking ? (
          <ThinkingIndicator styles={styles} />
        ) : (
          <SafeMarkdown content={message.content || 'No response text.'} isUser={false} />
        )}

        {citations.length > 0 ? (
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
                style={styles.citationChip}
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
            <FastForward size={16} color={theme.colors.primary} />
            <Text style={styles.continueText}>Response paused at limit · Continue</Text>
          </Pressable>
        ) : null}
      </Pressable>
    </View>
  );
});

const createStyles = (theme) => {
  const maxProseWidth = theme.metrics.isTablet ? 640 : undefined;
  return StyleSheet.create({
    rowUser: {
      flexDirection: 'row',
      width: '100%',
      justifyContent: 'flex-end',
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.md,
    },
    bubbleUser: {
      maxWidth: theme.metrics.isTablet ? 520 : '84%',
      backgroundColor: theme.colors.userBubble,
      borderRadius: theme.radii.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    senderUser: {
      ...theme.typography.caption,
      color: theme.colors.userBubbleText,
      opacity: 0.85,
      marginBottom: theme.spacing.xs,
    },
    userBody: {
      ...theme.typography.body,
      color: theme.colors.userBubbleText,
    },
    rowAssistant: {
      width: '100%',
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.lg,
      alignItems: theme.metrics.isTablet ? 'center' : 'stretch',
    },
    proseContainer: {
      width: '100%',
      maxWidth: maxProseWidth,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      paddingBottom: theme.spacing.sm,
    },
    assistantHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.xs,
    },
    senderAssistant: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
    },
    actionTrigger: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    thinkingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
    },
    thinkingDot: {
      width: 10,
      height: 10,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.primary,
    },
    thinkingText: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    citationList: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.sm,
    },
    citationChip: {
      justifyContent: 'center',
      minHeight: theme.minTouchTarget,
      maxWidth: '100%',
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.citationBg,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    citationText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    urlList: {
      flexDirection: 'column',
      marginTop: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    urlChip: {
      justifyContent: 'center',
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.sm,
      borderColor: theme.colors.borderStrong,
      borderWidth: theme.metrics.borderWidth.hairline,
      backgroundColor: theme.colors.surfaceAlt,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    urlText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    continueChip: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      marginTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    continueText: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
  });
};
