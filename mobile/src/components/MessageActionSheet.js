import React from 'react';
import {
  Copy,
  Edit3,
  FastForward,
  Flag,
  RefreshCw,
  Share2,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { ListRow } from './ListRow';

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
  onReport,
  onDelete,
  onClose,
}) {
  const theme = useTheme();

  if (!message) {
    return null;
  }

  const isUser = message.role === 'user';
  const runAndClose = (fn) => () => {
    onClose?.();
    if (fn) fn(message);
  };

  return (
    <AppSheet
      testID="message-action-sheet"
      visible={Boolean(visible)}
      title={isUser ? 'Your Message' : 'Assistant Reply'}
      subtitle="All actions run locally on this phone"
      onClose={onClose}
    >
      <GroupedList>
        <ListRow
          testID="msg-action-copy"
          icon={Copy}
          title="Copy Text"
          onPress={runAndClose(onCopy)}
        />
        {isUser && onEditResend ? (
          <ListRow
            testID="msg-action-edit"
            icon={Edit3}
            title="Edit & Resend"
            onPress={runAndClose(onEditResend)}
          />
        ) : null}
        {!isUser && canGenerate && onRegenerate ? (
          <ListRow
            testID="msg-action-regenerate"
            icon={RefreshCw}
            title="Regenerate Reply"
            onPress={runAndClose(onRegenerate)}
          />
        ) : null}
        {!isUser && canGenerate && message.truncated && onContinue ? (
          <ListRow
            testID="msg-action-continue"
            icon={FastForward}
            iconColor={theme.colors.primary}
            title="Continue Generating"
            titleTone="primary"
            onPress={runAndClose(onContinue)}
          />
        ) : null}
        {onToggleSpeak ? (
          <ListRow
            testID="msg-action-tts"
            icon={isSpeaking ? Square : Volume2}
            iconColor={isSpeaking ? theme.colors.primary : theme.colors.text}
            title={isSpeaking ? 'Stop Reading Aloud' : 'Read Aloud (Offline TTS)'}
            onPress={runAndClose(onToggleSpeak)}
          />
        ) : null}
        {onShare ? (
          <ListRow
            testID="msg-action-share"
            icon={Share2}
            title="Share Text"
            onPress={runAndClose(onShare)}
          />
        ) : null}
        {!isUser && onReport ? (
          <ListRow
            testID="msg-action-report"
            icon={Flag}
            title="Report Answer"
            onPress={runAndClose(onReport)}
          />
        ) : null}
        {onDelete ? (
          <ListRow
            testID="msg-action-delete"
            icon={Trash2}
            title="Delete Message"
            destructive
            onPress={runAndClose(onDelete)}
          />
        ) : null}
      </GroupedList>
    </AppSheet>
  );
}
