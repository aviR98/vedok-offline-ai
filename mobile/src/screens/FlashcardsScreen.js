import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Award, Check, ListChecks, RotateCcw, Sparkles, Zap } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import { getFlashcards, getStudyStreak, rateFlashcard } from '../services/StudyStore';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { calculateFlashcardMastery, clampPercentage } from '../utils/studyMath';
import { buildFlashcardHintTask } from '../utils/toolPrompts';
import { createFlashcardsStyles } from './FlashcardsScreen.styles';
import { resolveStudyPalette } from './SyllabusTrackerScreen.styles';

export function FlashcardsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createFlashcardsStyles(theme), [theme]);
  const palette = useMemo(() => resolveStudyPalette(theme), [theme]);

  const [cards, setCards] = useState(() => getFlashcards());
  const [streak, setStreak] = useState(() => getStudyStreak());
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const toolAi = useLocalToolAi();

  const mastery = useMemo(() => calculateFlashcardMastery(cards), [cards]);
  const pctStep = clampPercentage(mastery.percentage);
  const currentCard = cards.length > 0 ? cards[cardIndex % cards.length] : null;
  const allMastered = mastery.total > 0 && mastery.mastered === mastery.total;

  const streakText =
    streak.currentStreak > 0
      ? `${streak.currentStreak}-day study streak · Offline`
      : 'Start your streak today · Offline';

  const handleBack = () => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/tools');
    }
  };

  const handleFlip = () => {
    triggerHaptic('selection');
    setFlipped((prev) => !prev);
  };

  const handleRate = (rating) => {
    if (!currentCard) return;
    triggerHaptic(rating === 'again' ? 'light' : 'success');
    const updated = rateFlashcard(currentCard.id, rating);
    setCards(updated.cards);
    setStreak(updated.streak);
    setFlipped(false);
    toolAi.clear();
    setCardIndex((prev) => (updated.cards.length > 0 ? (prev + 1) % updated.cards.length : 0));
  };

  const handleExplainCard = async () => {
    if (!currentCard) return;
    triggerHaptic('selection');
    const task = buildFlashcardHintTask({ card: currentCard });
    await toolAi.runTask(task);
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="flashcards-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to previous screen"
          onPress={handleBack}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnLeft,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={ArrowLeft} size="lg" color={palette.onBackground} />
        </Pressable>

        <View style={styles.topCenter}>
          <Text style={styles.topTitle}>Flashcards</Text>
          <Text testID="flashcards-streak" style={styles.topSubText}>
            {streakText}
          </Text>
        </View>

        <Pressable
          testID="flashcards-checklist-btn"
          accessibilityRole="button"
          accessibilityLabel="Open exam checklist"
          onPress={() => router.push('/exam-prep')}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={ListChecks} size="md" color={palette.onBackground} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.masteryGroup}>
          <View style={styles.masteryHeader}>
            <Text style={styles.masteryTag}>Active recall</Text>
            <Text testID="flashcards-mastery-count" style={styles.masteryCount}>
              {mastery.mastered} / {mastery.total} mastered
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              testID="flashcards-mastery-bar"
              style={[styles.progressFill, styles[`progress${pctStep}`]]}
            />
          </View>
        </View>

        {currentCard ? (
          <Pressable
            testID="flashcard-card"
            accessibilityRole="button"
            accessibilityLabel="Tap to flip flashcard"
            onPress={handleFlip}
            style={({ pressed }) => [styles.cardBox, pressed && styles.cardBoxPressed]}
          >
            <View style={styles.cardTopRow}>
              <Text testID="flashcard-tag" style={styles.cardTag}>
                {currentCard.tag}
              </Text>
              <Text style={styles.flipHint}>{flipped ? 'Tap to hide' : 'Tap to flip'}</Text>
            </View>

            <Text testID="flashcard-question" style={styles.questionText}>
              {currentCard.question}
            </Text>

            {flipped ? (
              <View testID="flashcard-answer" style={styles.answerBox}>
                <Text style={styles.answerText}>{currentCard.answer}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}

        {allMastered ? (
          <View testID="flashcards-complete-banner" style={styles.banner}>
            <Icon icon={Award} size="md" color={palette.onPrimarySoft} />
            <Text style={styles.bannerText}>
              Deck mastered! {mastery.mastered} / {mastery.total} cards completed offline.
            </Text>
          </View>
        ) : null}

        {currentCard ? (
          <AppButton
            testID="flashcard-ai-hint-btn"
            title="Memory Hint"
            variant="secondary"
            loading={toolAi.loading}
            icon={<Icon icon={Sparkles} size="sm" color={palette.onSurface} />}
            onPress={handleExplainCard}
          />
        ) : null}

        {toolAi.loading || toolAi.result ? (
          <LocalAiResultCard
            testID="flashcard-ai-card"
            title="Recall Cue"
            result={toolAi.result}
            streamText={toolAi.streamText}
            loading={toolAi.loading}
            hasModel={toolAi.hasModel}
            onCancel={toolAi.cancel}
            onOpenLibrary={toolAi.openLibrary}
          />
        ) : null}

        <View style={styles.ratingRow}>
          <Pressable
            testID="flashcard-rate-again"
            accessibilityRole="button"
            accessibilityLabel="Rate card Again"
            onPress={() => handleRate('again')}
            style={({ pressed }) => [styles.rateAgainBtn, pressed && styles.rateBtnPressed]}
          >
            <Icon icon={RotateCcw} size="sm" color={palette.onSurface} />
            <Text style={styles.rateAgainLabel}>Again</Text>
          </Pressable>

          <Pressable
            testID="flashcard-rate-good"
            accessibilityRole="button"
            accessibilityLabel="Rate card Good"
            onPress={() => handleRate('good')}
            style={({ pressed }) => [styles.rateGoodBtn, pressed && styles.rateBtnPressed]}
          >
            <Icon icon={Check} size="sm" color={palette.onPrimarySoft} />
            <Text style={styles.rateGoodLabel}>Good</Text>
          </Pressable>

          <Pressable
            testID="flashcard-rate-easy"
            accessibilityRole="button"
            accessibilityLabel="Rate card Easy"
            onPress={() => handleRate('easy')}
            style={({ pressed }) => [styles.rateEasyBtn, pressed && styles.rateBtnPressed]}
          >
            <Icon icon={Zap} size="sm" color={palette.onPrimary} />
            <Text style={styles.rateEasyLabel}>Easy</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
