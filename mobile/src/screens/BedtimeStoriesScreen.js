import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Compass,
  LockKeyhole,
  Moon,
  ScrollText,
  Smile,
  Trash2,
  Trees,
  Trophy,
  WifiOff,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatusToast } from '../components/StatusToast';
import {
  AGE_GROUPS,
  deleteSavedStory,
  generateStoryOfflineOrAi,
  getSavedStories,
  READING_TIMES,
  setCurrentStory,
  STORY_GENRES,
} from '../services/StoryFormStore';
import { getActiveProfileId } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createBedtimeStoriesStyles, resolveStoryFormPalette } from './BedtimeStoriesScreen.styles';

const GENRE_ICONS = Object.freeze({
  Moon,
  ScrollText,
  Smile,
  Trophy,
  Compass,
  Trees,
  BookOpen,
});

function readSafeProfileId() {
  try {
    return getActiveProfileId();
  } catch {
    return 'standard';
  }
}

export function BedtimeStoriesScreen({ profileId: profileIdOverride = null }) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createBedtimeStoriesStyles(theme), [theme]);
  const palette = useMemo(() => resolveStoryFormPalette(theme), [theme]);
  const isKidMode = (profileIdOverride || readSafeProfileId()) === 'kid';

  const [genreId, setGenreId] = useState('mythology');
  const [childName, setChildName] = useState('Aarav');
  const [ageGroup, setAgeGroup] = useState('6-8');
  const [readingTime, setReadingTime] = useState('5');
  const [moral, setMoral] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSavedLibrary, setShowSavedLibrary] = useState(false);
  const [savedStories, setSavedStories] = useState(() => getSavedStories());
  const [toast, setToast] = useState({ visible: false, message: '', tone: 'success' });

  const primaryGenres = useMemo(() => STORY_GENRES.filter((g) => g.primaryGrid), []);
  const extraGenres = useMemo(() => STORY_GENRES.filter((g) => !g.primaryGrid), []);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [router]);

  const handleSelectGenre = useCallback((nextId) => {
    triggerHaptic('selection');
    setGenreId(nextId);
  }, []);

  const handleToggleSavedLibrary = useCallback(() => {
    triggerHaptic('selection');
    setSavedStories(getSavedStories());
    setShowSavedLibrary((prev) => !prev);
  }, []);

  const handleOpenSavedStory = useCallback(
    (story) => {
      triggerHaptic('light');
      setCurrentStory(story);
      router.push({ pathname: '/story-reader', params: { storyId: story.id } });
    },
    [router],
  );

  const handleDeleteSavedStory = useCallback((storyId) => {
    triggerHaptic('selection');
    const updated = deleteSavedStory(storyId);
    setSavedStories(updated);
    setToast({ visible: true, message: 'Removed story from library.', tone: 'success' });
  }, []);

  const handleGenerate = useCallback(async () => {
    if (isGenerating) return;
    triggerHaptic('light');
    setIsGenerating(true);
    try {
      const story = await generateStoryOfflineOrAi({
        genreId,
        childName,
        ageGroup,
        readingTime,
        moral,
      });
      setCurrentStory(story);
      triggerHaptic('success');
      router.push({ pathname: '/story-reader', params: { storyId: story.id } });
    } catch {
      setToast({ visible: true, message: 'Could not generate story offline.', tone: 'warning' });
    } finally {
      setIsGenerating(false);
    }
  }, [ageGroup, childName, genreId, isGenerating, moral, readingTime, router]);

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="bedtime-top-bar" style={styles.topBar}>
        <Pressable
          testID="bedtime-back-btn"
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
          <Text testID="bedtime-header-title" style={styles.topTitle}>
            Story Generator
          </Text>
          <View style={styles.topSubRow}>
            <Icon icon={WifiOff} size={12} color={palette.muted} />
            <Text style={styles.topSubText}>For parents · Offline</Text>
          </View>
        </View>

        <Pressable
          testID="bedtime-saved-btn"
          accessibilityRole="button"
          accessibilityLabel="Saved stories"
          accessibilityState={{ selected: showSavedLibrary }}
          onPress={handleToggleSavedLibrary}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon
            icon={Bookmark}
            size="md"
            color={showSavedLibrary ? palette.primary : palette.onBackground}
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {isKidMode ? (
          <View testID="bedtime-kid-banner" style={styles.kidBanner}>
            <Icon icon={LockKeyhole} size="sm" color={palette.primary} />
            <Text style={styles.kidBannerText}>
              Kid Safe Stories: Gentle bedtime tales crafted offline on this device.
            </Text>
          </View>
        ) : null}

        {showSavedLibrary ? (
          <GroupedList
            testID="bedtime-saved-list"
            label={`Saved stories (${savedStories.length})`}
            footer={
              savedStories.length === 0
                ? 'Bookmark any story in the reader to keep it here offline.'
                : 'Tap a saved story to open it in the reader.'
            }
          >
            {savedStories.length === 0 ? (
              <ListRow
                testID="bedtime-saved-empty"
                title="No saved stories yet"
                subtitle="Generate a story and tap the bookmark icon to save it."
                icon={BookOpen}
              />
            ) : (
              savedStories.map((story) => (
                <ListRow
                  key={story.id}
                  testID={`saved-story-row-${story.id}`}
                  title={story.title}
                  subtitle={`${story.genreLabel} · For ${story.childName} · ${story.readingTime} min`}
                  onPress={() => handleOpenSavedStory(story)}
                  trailing={
                    <View style={styles.savedActionRow}>
                      <Pressable
                        testID={`delete-saved-story-${story.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${story.title}`}
                        onPress={() => handleDeleteSavedStory(story.id)}
                        style={({ pressed }) => [
                          styles.deleteBtn,
                          pressed && styles.deleteBtnPressed,
                        ]}
                      >
                        <Icon icon={Trash2} size="sm" color={palette.danger} />
                      </Pressable>
                    </View>
                  }
                />
              ))
            )}
          </GroupedList>
        ) : null}

        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionLabel}>
              Choose a genre
            </Text>
            <Text style={styles.sectionMeta}>{STORY_GENRES.length} genres</Text>
          </View>

          <View style={styles.genreGrid}>
            {primaryGenres.map((genre) => {
              const selected = genre.id === genreId;
              const GenreIcon = GENRE_ICONS[genre.iconName] || Moon;
              return (
                <Pressable
                  key={genre.id}
                  testID={`story-genre-${genre.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${genre.label}, ${genre.subtitle}`}
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectGenre(genre.id)}
                  style={({ pressed }) => [
                    styles.genreCard,
                    selected && styles.genreCardSelected,
                    pressed && !selected && styles.genreCardPressed,
                  ]}
                >
                  <View style={styles.genreTitleRow}>
                    <Icon
                      icon={GenreIcon}
                      size="sm"
                      color={selected ? palette.onPrimarySoft : palette.primary}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.genreTitle, selected && styles.genreTitleSelected]}
                    >
                      {genre.label}
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.genreSubtitle, selected && styles.genreSubtitleSelected]}
                  >
                    {genre.subtitle}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.moreGenresStrip}
          >
            {extraGenres.map((genre) => {
              const selected = genre.id === genreId;
              return (
                <Pressable
                  key={genre.id}
                  testID={`story-genre-${genre.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={genre.label}
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectGenre(genre.id)}
                  style={[styles.moreChip, selected && styles.moreChipSelected]}
                >
                  <Text style={[styles.moreChipLabel, selected && styles.moreChipLabelSelected]}>
                    {genre.chipLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.sectionGroup}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>
            Personalize
          </Text>

          <View style={styles.formCard}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Child&apos;s name (optional)</Text>
              <TextInput
                testID="story-child-name-input"
                accessibilityLabel="Child's name"
                value={childName}
                onChangeText={setChildName}
                placeholder="e.g. Aarav or Maya"
                placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Age group</Text>
              <SegmentedControl
                testID="story-age-segment"
                accessibilityLabel="Age group"
                options={AGE_GROUPS}
                value={ageGroup}
                onChange={setAgeGroup}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Reading time</Text>
              <SegmentedControl
                testID="story-time-segment"
                accessibilityLabel="Reading time"
                options={READING_TIMES}
                value={readingTime}
                onChange={setReadingTime}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Moral or idea (optional)</Text>
              <TextInput
                testID="story-moral-input"
                accessibilityLabel="Moral or idea"
                value={moral}
                onChangeText={setMoral}
                placeholder="e.g. Sharing, patience, or bravery"
                placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
                style={styles.textInput}
              />
            </View>
          </View>
        </View>

        <AppButton
          testID="generate-story-btn"
          title={isGenerating ? 'Generating Story...' : 'Generate Story'}
          loading={isGenerating}
          onPress={handleGenerate}
          icon={<Icon icon={BookOpen} size="md" color={palette.onPrimary} />}
        />
      </ScrollView>

      <StatusToast
        visible={toast.visible}
        message={toast.message}
        tone={toast.tone}
        placement="bottom"
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </ScreenContainer>
  );
}
