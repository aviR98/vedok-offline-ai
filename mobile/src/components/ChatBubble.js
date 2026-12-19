import React, { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { extractUrls } from '../utils/formatters';
import { SafeMarkdown, confirmAndOpenUrl } from './SafeMarkdown';

export const ChatBubble = memo(function ChatBubble({ message }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isUser = message.role === 'user';
  const urls = isUser ? [] : extractUrls(message.content);

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAssistant]}>
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
        <Text style={[styles.sender, isUser ? styles.senderUser : styles.senderAssistant]}>
          {isUser ? 'You' : 'Vedok (Offline)'}
        </Text>
        {isUser ? (
          <Text style={styles.userBody}>{message.content}</Text>
        ) : (
          <SafeMarkdown content={message.content || '…'} isUser={false} />
        )}
        {urls.length > 0 && (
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
        )}
      </View>
    </View>
  );
});

const createStyles = (theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      width: '100%',
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    rowUser: {
      justifyContent: 'flex-end',
    },
    rowAssistant: {
      justifyContent: 'flex-start',
    },
    bubble: {
      maxWidth: '88%',
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    bubbleUser: {
      backgroundColor: theme.colors.userBubble,
      borderColor: theme.colors.userBubble,
    },
    bubbleAssistant: {
      backgroundColor: theme.colors.assistantBubble,
      borderColor: theme.colors.border,
    },
    sender: {
      ...theme.typography.caption,
      marginBottom: theme.spacing.xs,
    },
    senderUser: {
      color: theme.colors.userBubbleText,
      opacity: 0.85,
    },
    senderAssistant: {
      color: theme.colors.textSecondary,
      opacity: 1,
    },
    userBody: {
      ...theme.typography.body,
      color: theme.colors.userBubbleText,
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
  });
