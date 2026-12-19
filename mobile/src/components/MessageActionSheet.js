import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Copy,
  Edit3,
  FastForward,
  RefreshCw,
  Share2,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppSheet } from './AppSheet';

function ActionRow({ testID, icon, label, danger = false, onPress, styles }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        triggerHaptic(danger ? 'warning' : 'light');
        onPress?.();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {icon}
      <Text style={[styles.rowLabel, danger && styles.rowLabelDanger]}>{label}</Text>
    </Pressable>
  );
}

export function MessageActionSheet({
  visible,
  message,
  isSpeaking = false,
  canGenerate = true,
  onCopy,
  onEditResend,
  onRegenerate,
  onContinue,
  onShare,
  onToggleSpeak,
  onDelete,
  onClose,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!message) {
    return null;
  }

  const isUser = message.role === 'user';
  const iconColor = theme.colors.text;
  const runAndClose = (fn) => () => {
    onClose?.();
    if (fn) fn(message);
  };

  return (
    <AppSheet
      testID="message-action-sheet"
      visible={Boolean(visible)}
      title={isUser ? 'Your Message' : 'Assistant Reply'}
      subtitle="All actions run locally on this device"
      onClose={onClose}
    >
      <View style={styles.list}>
        <ActionRow
          testID="msg-action-copy"
          icon={<Copy size={20} color={iconColor} />}
          label="Copy Text"
          onPress={runAndClose(onCopy)}
          styles={styles}
        />
        {isUser && onEditResend ? (
          <ActionRow
            testID="msg-action-edit"
            icon={<Edit3 size={20} color={iconColor} />}
            label="Edit & Resend"
            onPress={runAndClose(onEditResend)}
            styles={styles}
          />
        ) : null}
        {!isUser && canGenerate && onRegenerate ? (
          <ActionRow
            testID="msg-action-regenerate"
            icon={<RefreshCw size={20} color={iconColor} />}
            label="Regenerate Reply"
            onPress={runAndClose(onRegenerate)}
            styles={styles}
          />
        ) : null}
        {!isUser && canGenerate && message.truncated && onContinue ? (
          <ActionRow
            testID="msg-action-continue"
            icon={<FastForward size={20} color={theme.colors.primary} />}
            label="Continue Generating"
            onPress={runAndClose(onContinue)}
            styles={styles}
          />
        ) : null}
        {onToggleSpeak ? (
          <ActionRow
            testID="msg-action-tts"
            icon={
              isSpeaking ? (
                <Square size={20} color={theme.colors.accent} />
              ) : (
                <Volume2 size={20} color={iconColor} />
              )
            }
            label={isSpeaking ? 'Stop Reading Aloud' : 'Read Aloud (Offline TTS)'}
            onPress={runAndClose(onToggleSpeak)}
            styles={styles}
          />
        ) : null}
        {onShare ? (
          <ActionRow
            testID="msg-action-share"
            icon={<Share2 size={20} color={iconColor} />}
            label="Share Text"
            onPress={runAndClose(onShare)}
            styles={styles}
          />
        ) : null}
        {onDelete ? (
          <ActionRow
            testID="msg-action-delete"
            icon={<Trash2 size={20} color={theme.colors.danger} />}
            label="Delete Message"
            danger
            onPress={runAndClose(onDelete)}
            styles={styles}
          />
        ) : null}
      </View>
    </AppSheet>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    list: {
      gap: theme.spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      minHeight: theme.minTouchTarget,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceAlt,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: theme.colors.border,
    },
    rowPressed: {
      opacity: 0.8,
    },
    rowLabel: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    rowLabelDanger: {
      color: theme.colors.danger,
    },
  });
