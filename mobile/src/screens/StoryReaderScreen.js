import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { ArrowLeft, Bookmark, LockKeyhole, RefreshCw, Square, Volume2 } from 'lucide-react-native';

import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import {
  buildOfflineStory,
  deleteSavedStory,
  generateNewStoryEnding,
  getCurrentStory,
  getSavedStories,
  isStorySaved,
  saveStory,
  setCurrentStory,
} from '../services/StoryFormStore';
import { getActiveProfileId } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { resolveStoryFormPalette } from './BedtimeStoriesScreen.styles';
import { createStoryReaderStyles } from './StoryReaderScreen.styles';

const FONT_SIZE_OPTIONS = Object.freeze([
  { id: 'sm', label: 'A-', accessibilityLabel: 'Smaller reading text' },
  { id: 'md', label: 'A', accessibilityLabel: 'Medium reading text' },
  { id: 'lg', label: 'A+', accessibilityLabel: 'Larger reading text' },
]);

function readSafeProfileId() {
  try {
    return getActiveProfileId();
  } catch {
    return 'standard';
  }
}

function resolveInitialStory(storyIdParam) {
  if (storyIdParam) {
    const saved = getSavedStories().find((s) => s.id === storyIdParam);
    if (saved) return saved;
  }
  const current = getCurrentStory();
  if (current) return current;
  const fallback = buildOfflineStory({
    genreId: 'mythology',
    childName: 'Aarav',
    ageGroup: '6-8',
    readingTime: '5',
  });
  setCurrentStory(fallback);
  return fallback;
}

export function StoryReaderScreen({ profileId: profileIdOverride = null }) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const storyIdParam = Array.isArray(params?.storyId) ? params.storyId[0] : params?.storyId;
  const theme = useTheme();
  const styles = useMemo(() => createStoryReaderStyles(theme), [theme]);
  const palette = useMemo(() => resolveStoryFormPalette(theme), [theme]);
  const isKidMode = (profileIdOverride || readSafeProfileId()) === 'kid';

  const [story, setStory] = useState(() => resolveInitialStory(storyIdParam));
  const [saved, setSaved] = useState(() => isStorySaved(resolveInitialStory(storyIdParam)?.id));
  const [fontSizeKey, setFontSizeKey] = useState('md');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', tone: 'success' });

  useEffect(() => {
    return () => {
      try {
        Speech.stop?.();
      } catch {
        // Ignore cleanup errors in tests/runtime.
      }
    };
  }, []);

  const stopSpeech = useCallback(async () => {
    try {
      await Speech.stop?.();
    } catch {
      // Ignore stop failures.
    }
    setIsSpeaking(false);
  }, []);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    stopSpeech();
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/bedtime-stories');
    }
  }, [router, stopSpeech]);

  const handleToggleSave = useCallback(() => {
    if (!story) return;
    triggerHaptic('selection');
    if (saved) {
      deleteSavedStory(story.id);
      setSaved(false);
      setToast({ visible: true, message: 'Removed story from saved library.', tone: 'success' });
    } else {
      saveStory(story);
      setSaved(true);
      triggerHaptic('success');
      setToast({ visible: true, message: 'Story saved to offline library.', tone: 'success' });
    }
  }, [saved, story]);

  const handleReadAloud = useCallback(async () => {
    if (!story) return;
    triggerHaptic('light');
    if (isSpeaking) {
      await stopSpeech();
      return;
    }

    const spokenText = [story.title, ...(story.paragraphs || []), story.thought]
      .filter(Boolean)
      .join('. ');

    try {
      await Speech.stop?.();
      setIsSpeaking(true);
      Speech.speak(spokenText, {
        rate: theme.isElder ? 0.88 : 0.95,
        pitch: 1.0,
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    } catch {
      setIsSpeaking(false);
      setToast({ visible: true, message: 'Voice playback unavailable.', tone: 'warning' });
    }
  }, [isSpeaking, stopSpeech, story, theme.isElder]);

  const handleNewEnding = useCallback(async () => {
    if (!story) return;
    triggerHaptic('selection');
    await stopSpeech();
    const updated = await generateNewStoryEnding(story);
    setStory(updated);
    setToast({ visible: true, message: 'Generated a fresh bedtime ending.', tone: 'success' });
  }, [stopSpeech, story]);

  const paragraphSizeStyle =
    fontSizeKey === 'sm'
      ? styles.paragraphSm
      : fontSizeKey === 'lg'
        ? styles.paragraphLg
        : styles.paragraphMd;

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="story-reader-top-bar" style={styles.topBar}>
        <Pressable
          testID="story-reader-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Story Generator"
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
          <Text testID="story-reader-genre" style={styles.topTitle} numberOfLines={1}>
            {story.genreLabel}
          </Text>
          <Text testID="story-reader-subtitle" style={styles.topSubText} numberOfLines={1}>
            For {story.childName} · {story.readingTime} min read
          </Text>
        </View>

        <Pressable
          testID="story-save-btn"
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove saved story' : 'Save story'}
          accessibilityState={{ selected: saved }}
          onPress={handleToggleSave}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={Bookmark} size="md" color={saved ? palette.primary : palette.onBackground} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isKidMode ? (
          <View testID="story-reader-kid-banner" style={styles.kidBanner}>
            <Icon icon={LockKeyhole} size="sm" color={palette.primary} />
            <Text style={styles.kidBannerText}>
              Kid Safe Reader: Calm offline story mode active.
            </Text>
          </View>
        ) : null}

        <View style={styles.readerToolbar}>
          <Text style={styles.metaBadgeText}>
            {story.source === 'on-device-ai' ? 'On-device AI' : 'Offline story'} · Ages{' '}
            {story.ageGroup}
          </Text>

          <View
            testID="story-font-size-toggle"
            accessibilityRole="tablist"
            accessibilityLabel="Reading font size"
            style={styles.fontSizeGroup}
          >
            {FONT_SIZE_OPTIONS.map((opt) => {
              const active = fontSizeKey === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  testID={`story-font-${opt.id}`}
                  accessibilityRole="tab"
                  accessibilityLabel={opt.accessibilityLabel}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    triggerHaptic('selection');
                    setFontSizeKey(opt.id);
                  }}
                  style={[styles.fontSizeBtn, active && styles.fontSizeBtnActive]}
                >
                  <Text style={[styles.fontSizeLabel, active && styles.fontSizeLabelActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.article}>
          <Text testID="story-reader-title" style={styles.storyTitle}>
            {story.title}
          </Text>

          {(story.paragraphs || []).map((para, index) => (
            <Text
              key={`p-${index}`}
              testID={`story-paragraph-${index}`}
              style={[styles.paragraph, paragraphSizeStyle]}
            >
              {para}
            </Text>
          ))}

          <View testID="story-thought-box" style={styles.thoughtBox}>
            <Text style={styles.thoughtLabel}>Bedtime thought</Text>
            <Text style={styles.thoughtBody}>{story.thought}</Text>
          </View>
        </View>
      </ScrollView>

      <View testID="story-actions-footer" style={styles.footerBar}>
        <Pressable
          testID="story-read-aloud-btn"
          accessibilityRole="button"
          accessibilityLabel={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
          accessibilityState={{ selected: isSpeaking }}
          onPress={handleReadAloud}
          style={({ pressed }) => [
            styles.readAloudBtn,
            isSpeaking && styles.readAloudBtnActive,
            pressed && styles.readAloudBtnPressed,
          ]}
        >
          <Icon icon={isSpeaking ? Square : Volume2} size="md" color={palette.onPrimary} />
          <Text style={styles.readAloudText}>{isSpeaking ? 'Stop' : 'Read aloud'}</Text>
        </Pressable>

        <View style={styles.footerSecondaryRow}>
          <Pressable
            testID="story-new-ending-btn"
            accessibilityRole="button"
            accessibilityLabel="Generate new ending"
            onPress={handleNewEnding}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
          >
            <Icon icon={RefreshCw} size="sm" color={palette.onSunken} />
            <Text style={styles.secondaryBtnText}>New ending</Text>
          </Pressable>

          <Pressable
            testID="story-genres-btn"
            accessibilityRole="button"
            accessibilityLabel="Choose another genre"
            onPress={() => {
              triggerHaptic('light');
              stopSpeech();
              router.replace('/bedtime-stories');
            }}
            style={({ pressed }) => [styles.outlineBtn, pressed && styles.outlineBtnPressed]}
          >
            <Text style={styles.outlineBtnText}>Genres</Text>
          </Pressable>
        </View>
      </View>

      <StatusToast
        visible={toast.visible}
        message={toast.message}
        tone={toast.tone}
        placement="aboveTabBar"
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </ScreenContainer>
  );
}
