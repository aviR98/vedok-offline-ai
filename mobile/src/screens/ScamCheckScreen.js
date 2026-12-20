import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ClipboardPaste, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { analyzeScamHeuristic } from '../utils/scamHeuristic';
import { buildScamCheckTask } from '../utils/toolPrompts';
import { createScamCheckStyles } from './ScamCheckScreen.styles';

export function ScamCheckScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const incomingText = Array.isArray(params.text) ? params.text[0] : params.text;

  const theme = useTheme();
  const styles = useMemo(() => createScamCheckStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const [text, setText] = useState(incomingText ? String(incomingText) : '');
  const toolAi = useLocalToolAi();

  const analysis = useMemo(() => analyzeScamHeuristic(text), [text]);

  const handleLocalAiCheck = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    triggerHaptic('selection');
    const task = buildScamCheckTask({ messageText: trimmed, analysis });
    await toolAi.runTask(task);
  };

  const handlePaste = async () => {
    const pasted = await Clipboard.getStringAsync();
    if (pasted) {
      triggerHaptic('selection');
      setText(pasted);
    }
  };

  const handleDeepCheck = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    triggerHaptic('selection');
    router.push({
      pathname: '/chat',
      params: {
        incognito: '1',
        prefill: `Check this SMS or WhatsApp message for scam signs. Give: (1) Safe or Suspicious, (2) Why in plain words, (3) What to do next.\n\nMessage:\n${trimmed}`,
      },
    });
  };

  const cardTone =
    analysis.level === 'high'
      ? styles.resultHigh
      : analysis.level === 'caution'
        ? styles.resultCaution
        : styles.resultLow;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.headline}>Scam Check Intake</Text>
          <Text style={styles.subtitle}>
            Paste or share a suspicious SMS, WhatsApp text, or email. Instant check runs 100%
            offline before anything touches chat history.
          </Text>
        </View>

        <TextInput
          testID="scam-check-input"
          value={text}
          onChangeText={setText}
          multiline
          placeholder="Paste suspicious message here…"
          placeholderTextColor={mutedColor}
          accessibilityLabel="Suspicious message input"
          style={styles.input}
        />

        <AppButton
          testID="scam-paste-btn"
          title="Paste from Clipboard"
          variant="secondary"
          icon={<Icon icon={ClipboardPaste} size="md" color={theme.colors.text} />}
          onPress={handlePaste}
        />

        {analysis.level !== 'none' ? (
          <View testID="scam-result-card" style={[styles.resultCard, cardTone]}>
            <Text style={styles.resultTitle}>{analysis.label}</Text>
            <Text style={styles.scoreText}>Offline risk score: {analysis.score} / 100</Text>
            {analysis.reasons.map((r, i) => (
              <Text key={`reason-${i}`} style={styles.reasonText}>
                • {r}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.actions}>
          <AppButton
            testID="scam-ai-check-btn"
            title="Run Local AI Check"
            variant="secondary"
            disabled={!text.trim()}
            loading={toolAi.loading}
            icon={<Icon icon={Sparkles} size="md" color={theme.colors.text} />}
            onPress={handleLocalAiCheck}
          />
          {toolAi.loading || toolAi.result ? (
            <LocalAiResultCard
              testID="scam-ai-card"
              title="Scam Assessment"
              result={toolAi.result}
              streamText={toolAi.streamText}
              loading={toolAi.loading}
              hasModel={toolAi.hasModel}
              disclaimer="Never share OTP, PIN, or banking passwords."
              onCancel={toolAi.cancel}
              onOpenLibrary={toolAi.openLibrary}
            />
          ) : null}
          <AppButton
            testID="scam-deep-check-btn"
            title="Ask AI Deep Check (Incognito)"
            disabled={!text.trim()}
            icon={<Icon icon={ShieldCheck} size="md" color={onPrimaryColor} />}
            onPress={handleDeepCheck}
          />
          <AppButton
            testID="scam-clear-btn"
            title="Clear Text"
            variant="ghost"
            icon={<Icon icon={ShieldAlert} size="sm" color={theme.colors.primary} />}
            onPress={() => setText('')}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
