import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { extractUrls } from '../utils/formatters';
import { SafeMarkdown, confirmAndOpenUrl } from './SafeMarkdown';

export const ChatBubble = memo(function ChatBubble({ message }) {
  const { colors, typography, spacing, radii, metrics, minTouchTarget } = useTheme();
  const isUser = message.role === 'user';
  const urls = isUser ? [] : extractUrls(message.content);

  return (
    <View
      style={[
        styles.row,
        {
          justifyContent: isUser ? 'flex-end' : 'flex-start',
          paddingHorizontal: spacing.md,
          marginBottom: spacing.sm,
        },
      ]}
    >
      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isUser ? colors.userBubble : colors.assistantBubble,
            borderColor: isUser ? colors.userBubble : colors.border,
            borderWidth: metrics.borderWidth.hairline,
            borderRadius: radii.lg,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        <Text
          style={[
            typography.caption,
            {
              color: isUser ? colors.userBubbleText : colors.textSecondary,
              marginBottom: spacing.xs,
              opacity: isUser ? 0.85 : 1,
            },
          ]}
        >
          {isUser ? 'You' : 'Vedok (Offline)'}
        </Text>
        {isUser ? (
          <Text style={[typography.body, { color: colors.userBubbleText }]}>{message.content}</Text>
        ) : (
          <SafeMarkdown content={message.content || '…'} isUser={false} />
        )}
        {urls.length > 0 && (
          <View style={[styles.urlList, { marginTop: spacing.sm, gap: spacing.xs }]}>
            {urls.map((url) => (
              <Pressable
                key={url}
                accessibilityRole="link"
                accessibilityLabel={`Review link ${url}`}
                onPress={() => confirmAndOpenUrl(url)}
                style={[
                  styles.urlChip,
                  {
                    minHeight: minTouchTarget,
                    borderRadius: radii.sm,
                    borderColor: colors.borderStrong,
                    borderWidth: metrics.borderWidth.hairline,
                    backgroundColor: colors.surfaceAlt,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: spacing.xs,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[typography.caption, { color: colors.primary }]}
                >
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

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    width: '100%',
  },
  bubble: {
    maxWidth: '88%',
  },
  urlList: {
    flexDirection: 'column',
  },
  urlChip: {
    justifyContent: 'center',
  },
});
