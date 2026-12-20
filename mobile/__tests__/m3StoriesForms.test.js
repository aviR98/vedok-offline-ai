import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as Clipboard from 'expo-clipboard';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Speech from 'expo-speech';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { setPrefsStorageForTests } from '../src/storage/mmkv';
import { inferenceService } from '../src/services/InferenceService';
import {
  buildOfflineForm,
  buildOfflineStory,
  deleteSavedForm,
  deleteSavedStory,
  FORM_TYPES,
  formatFormExportText,
  generateFormOfflineOrAi,
  generateNewStoryEnding,
  generateStoryOfflineOrAi,
  getCurrentForm,
  getCurrentStory,
  getSavedForms,
  getSavedStories,
  isFormSaved,
  isStorySaved,
  resetStoryFormStore,
  saveForm,
  saveStory,
  setCurrentForm,
  setCurrentStory,
  setStoryFormStorageForTests,
  STORY_GENRES,
} from '../src/services/StoryFormStore';
import { BedtimeStoriesScreen } from '../src/screens/BedtimeStoriesScreen';
import { StoryReaderScreen } from '../src/screens/StoryReaderScreen';
import { FormGeneratorScreen } from '../src/screens/FormGeneratorScreen';
import { FormPreviewScreen } from '../src/screens/FormPreviewScreen';
import BedtimeStoriesRoute from '../app/bedtime-stories';
import StoryReaderRoute from '../app/story-reader';
import FormGeneratorRoute from '../app/form-generator';
import FormPreviewRoute from '../app/form-preview';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockRouteParams = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockRouteParams,
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
    __map: map,
  };
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  const children = node.children || [];
  return children.map(collectText).join('');
}

const mountedTrees = [];

async function renderWithTheme(element, { preference = 'light', profileId = 'standard' } = {}) {
  let tree;
  await act(async () => {
    tree = renderer.create(
      React.createElement(
        ThemeProvider,
        { initialPreference: preference, activeProfileId: profileId },
        element,
      ),
    );
  });
  mountedTrees.push(tree);
  return tree;
}

async function unmountAllTrees() {
  while (mountedTrees.length > 0) {
    const tree = mountedTrees.pop();
    await act(async () => {
      tree?.unmount?.();
    });
  }
}

describe('M3 StoryFormStore unit tests', () => {
  let storage;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    storage = makeMemoryStorage();
    setPrefsStorageForTests(storage);
    setStoryFormStorageForTests(storage);
    resetStoryFormStore();
  });

  afterEach(async () => {
    await unmountAllTrees();
    jest.restoreAllMocks();
  });

  it('falls back to in-memory Map when MMKV throws', () => {
    setStoryFormStorageForTests(null);
    setPrefsStorageForTests({
      getString: () => {
        throw new Error('mmkv unavailable');
      },
      set: () => {
        throw new Error('mmkv unavailable');
      },
      remove: () => {
        throw new Error('mmkv unavailable');
      },
    });

    const story = buildOfflineStory({ genreId: 'fun', childName: 'Maya', moral: 'kindness' });
    setCurrentStory(story);
    expect(story.title).toBe('The Upside-Down Umbrella Parade');
    expect(story.paragraphs.join(' ')).toContain('Maya');
    expect(story.thought.toLowerCase()).toContain('kindness');
  });

  it('generates deterministic offline stories across Mythology, Fun, Sports, Inspirational', async () => {
    expect(STORY_GENRES.length).toBe(9);
    const themes = ['mythology', 'fun', 'sports', 'inspirational'];
    for (const genreId of themes) {
      const story = await generateStoryOfflineOrAi({
        genreId,
        childName: 'Diya',
        ageGroup: '6-8',
        readingTime: '8',
        moral: 'Courage',
      });
      expect(story.genreId).toBe(genreId);
      expect(story.childName).toBe('Diya');
      expect(story.source).toBe('offline-template');
      expect(story.paragraphs.length).toBeGreaterThanOrEqual(4);
      expect(story.thought.toLowerCase()).toContain('courage');
    }
  });

  it('enhances story via InferenceService when active model is loaded, and updates endings', async () => {
    jest.spyOn(inferenceService, 'getDiagnostics').mockReturnValue({ isLoaded: true });
    jest.spyOn(inferenceService, 'generate').mockResolvedValue({
      text: 'The Moonlight Boat\n\nAarav sailed gently across a quiet silver lake.\n\nThe stars blinked goodnight.\n\nThought: Calm hearts sleep peacefully.',
    });

    const aiStory = await generateStoryOfflineOrAi({
      genreId: 'bedtime',
      childName: 'Aarav',
      ageGroup: '3-5',
      readingTime: '3',
    });
    expect(aiStory.source).toBe('on-device-ai');
    expect(aiStory.title).toBe('The Moonlight Boat');
    expect(aiStory.thought).toBe('Calm hearts sleep peacefully.');

    saveStory(aiStory);
    expect(isStorySaved(aiStory.id)).toBe(true);
    expect(getSavedStories().length).toBe(1);

    const updated = await generateNewStoryEnding(aiStory);
    expect(updated.endingVariant).toBe(1);
    expect(getCurrentStory().id).toBe(aiStory.id);

    deleteSavedStory(aiStory.id);
    expect(isStorySaved(aiStory.id)).toBe(false);
  });

  it('builds deterministic offline forms for all 4 types and persists saved forms', async () => {
    expect(FORM_TYPES.map((f) => f.id)).toEqual([
      'leave-letter',
      'bank-kyc',
      'ration-civic',
      'school-certificate',
    ]);

    for (const typeItem of FORM_TYPES) {
      const form = await generateFormOfflineOrAi({
        formTypeId: typeItem.id,
        applicantName: 'Rohan Sharma',
        recipient: 'Senior Officer',
        details: 'Requesting timely processing.',
      });
      expect(form.formTypeId).toBe(typeItem.id);
      expect(form.source).toBe('offline-template');
      expect(form.formattedText).toContain('Senior Officer');
      expect(form.formattedText).toContain('Rohan Sharma');
      expect(form.customFields.length).toBeGreaterThanOrEqual(4);
    }

    const customForm = buildOfflineForm({
      formTypeId: 'bank-kyc',
      applicantName: 'Meera Iyer',
    });
    setCurrentForm(customForm);
    expect(getCurrentForm().id).toBe(customForm.id);

    saveForm(customForm);
    expect(isFormSaved(customForm.id)).toBe(true);
    expect(getSavedForms().length).toBe(1);

    const exported = formatFormExportText(customForm, { 'bk-1': 'Meera Iyer' });
    expect(exported).toContain('Filled Field Values');
    expect(exported).toContain('Account Holder Name: Meera Iyer');

    deleteSavedForm(customForm.id);
    expect(isFormSaved(customForm.id)).toBe(false);
  });
});

describe('M3 BedtimeStoriesScreen & StoryReaderScreen', () => {
  let storage;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    storage = makeMemoryStorage();
    setPrefsStorageForTests(storage);
    setStoryFormStorageForTests(storage);
    resetStoryFormStore();
  });

  afterEach(async () => {
    await unmountAllTrees();
  });

  it('renders BedtimeStoriesScreen across Light, Dark, Elder, and Kid modes', async () => {
    const lightTree = await renderWithTheme(<BedtimeStoriesScreen />, { preference: 'light' });
    expect(collectText(lightTree.toJSON())).toContain('Story Generator');
    expect(collectText(lightTree.toJSON())).toContain('Indian Mythology');

    const darkTree = await renderWithTheme(<BedtimeStoriesScreen />, { preference: 'dark' });
    expect(collectText(darkTree.toJSON())).toContain('Generate Story');

    const elderTree = await renderWithTheme(<BedtimeStoriesScreen />, {
      preference: 'elderHighContrast',
      profileId: 'elder',
    });
    expect(collectText(elderTree.toJSON())).toContain('Choose a genre');

    const kidTree = await renderWithTheme(<BedtimeStoriesScreen profileId="kid" />, {
      preference: 'light',
      profileId: 'kid',
    });
    expect(kidTree.root.findByProps({ testID: 'bedtime-kid-banner' })).toBeTruthy();
  });

  it('selects genre, updates inputs, generates story, and navigates to /story-reader', async () => {
    const tree = await renderWithTheme(<BedtimeStoriesScreen />);

    await act(async () => {
      tree.root.findByProps({ testID: 'story-genre-sports' }).props.onPress();
      tree.root.findByProps({ testID: 'story-child-name-input' }).props.onChangeText('Kabir');
      tree.root.findByProps({ testID: 'story-moral-input' }).props.onChangeText('Teamwork');
    });

    await act(async () => {
      await tree.root.findByProps({ testID: 'generate-story-btn' }).props.onPress();
    });

    const current = getCurrentStory();
    expect(current.genreId).toBe('sports');
    expect(current.childName).toBe('Kabir');
    expect(current.thought.toLowerCase()).toContain('teamwork');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/story-reader',
      params: { storyId: current.id },
    });
  });

  it('renders StoryReaderScreen with font size toggle, Read Aloud (expo-speech), Save, and New Ending', async () => {
    const story = buildOfflineStory({
      genreId: 'inspirational',
      childName: 'Ananya',
      ageGroup: '9-12',
      readingTime: '5',
      moral: 'Patience',
    });
    setCurrentStory(story);

    const tree = await renderWithTheme(<StoryReaderScreen />);
    expect(collectText(tree.toJSON())).toContain(story.title);
    expect(collectText(tree.toJSON())).toContain('For Ananya');

    // Toggle reading font size
    await act(async () => {
      tree.root.findByProps({ testID: 'story-font-lg' }).props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'story-font-lg' }).props.accessibilityState.selected,
    ).toBe(true);

    // Read aloud starts Speech.speak and toggles to Stop
    await act(async () => {
      await tree.root.findByProps({ testID: 'story-read-aloud-btn' }).props.onPress();
    });
    expect(Speech.speak).toHaveBeenCalledWith(
      expect.stringContaining(story.title),
      expect.objectContaining({ rate: 0.95 }),
    );
    expect(collectText(tree.root.findByProps({ testID: 'story-read-aloud-btn' }))).toContain(
      'Stop',
    );

    // Second tap stops Speech
    await act(async () => {
      await tree.root.findByProps({ testID: 'story-read-aloud-btn' }).props.onPress();
    });
    expect(Speech.stop).toHaveBeenCalled();

    // Save to library
    await act(async () => {
      tree.root.findByProps({ testID: 'story-save-btn' }).props.onPress();
    });
    expect(isStorySaved(story.id)).toBe(true);

    // New ending
    await act(async () => {
      await tree.root.findByProps({ testID: 'story-new-ending-btn' }).props.onPress();
    });
    expect(getCurrentStory().endingVariant).toBe(1);
  });

  it('renders StoryReaderScreen in Dark, Elder, and Kid modes cleanly', async () => {
    await renderWithTheme(<StoryReaderScreen />, { preference: 'dark' });
    await renderWithTheme(<StoryReaderScreen />, {
      preference: 'elderHighContrast',
      profileId: 'elder',
    });
    const kidTree = await renderWithTheme(<StoryReaderScreen profileId="kid" />, {
      preference: 'light',
      profileId: 'kid',
    });
    expect(kidTree.root.findByProps({ testID: 'story-reader-kid-banner' })).toBeTruthy();
  });
});

describe('M3 FormGeneratorScreen & FormPreviewScreen', () => {
  let storage;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    storage = makeMemoryStorage();
    setPrefsStorageForTests(storage);
    setStoryFormStorageForTests(storage);
    resetStoryFormStore();
  });

  afterEach(async () => {
    await unmountAllTrees();
  });

  it('renders FormGeneratorScreen across Light, Dark, Elder, and Kid modes', async () => {
    const lightTree = await renderWithTheme(<FormGeneratorScreen />, { preference: 'light' });
    const text = collectText(lightTree.toJSON());
    expect(text).toContain('Leave Letter');
    expect(text).toContain('Bank KYC/Request');
    expect(text).toContain('Ration/Civic Application');
    expect(text).toContain('School Certificate');

    await renderWithTheme(<FormGeneratorScreen />, { preference: 'dark' });
    await renderWithTheme(<FormGeneratorScreen />, {
      preference: 'elderHighContrast',
      profileId: 'elder',
    });
    const kidTree = await renderWithTheme(<FormGeneratorScreen profileId="kid" />, {
      preference: 'light',
      profileId: 'kid',
    });
    expect(kidTree.root.findByProps({ testID: 'form-gen-kid-banner' })).toBeTruthy();
  });

  it('switches form types, adds/removes custom fields, and navigates to /form-preview', async () => {
    const tree = await renderWithTheme(<FormGeneratorScreen />);

    await act(async () => {
      tree.root.findByProps({ testID: 'form-type-ration-civic' }).props.onPress();
      tree.root.findByProps({ testID: 'form-applicant-input' }).props.onChangeText('Sita Devi');
      tree.root.findByProps({ testID: 'new-field-label-input' }).props.onChangeText('Ward Number');
      tree.root.findByProps({ testID: 'new-field-type-Number' }).props.onPress();
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'add-field-btn' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'form-field-count' }))).toContain(
      '5 fields',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'remove-field-btn-0' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'form-field-count' }))).toContain(
      '4 fields',
    );

    await act(async () => {
      await tree.root.findByProps({ testID: 'generate-form-btn' }).props.onPress();
    });

    const currentForm = getCurrentForm();
    expect(currentForm.formTypeId).toBe('ration-civic');
    expect(currentForm.applicantName).toBe('Sita Devi');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/form-preview',
      params: { formId: currentForm.id },
    });
  });

  it('renders FormPreviewScreen, fills fields, copies via Clipboard, exports .txt via Sharing, and saves', async () => {
    const form = buildOfflineForm({
      formTypeId: 'school-certificate',
      applicantName: 'Vikram Rao',
    });
    setCurrentForm(form);

    const tree = await renderWithTheme(<FormPreviewScreen />);
    expect(collectText(tree.root.findByProps({ testID: 'form-preview-letter-text' }))).toContain(
      'Vikram Rao',
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'preview-field-input-0' }).props.onChangeText('Riya Rao');
    });

    await act(async () => {
      await tree.root.findByProps({ testID: 'form-copy-btn' }).props.onPress();
    });
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('Riya Rao'));

    await act(async () => {
      await tree.root.findByProps({ testID: 'form-export-btn' }).props.onPress();
    });
    expect(LegacyFS.writeAsStringAsync).toHaveBeenCalledWith(
      expect.stringMatching(/\.txt$/),
      expect.stringContaining('Riya Rao'),
    );
    expect(Sharing.isAvailableAsync).toHaveBeenCalled();
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringMatching(/\.txt$/),
      expect.objectContaining({ mimeType: 'text/plain' }),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'form-save-btn' }).props.onPress();
    });
    expect(isFormSaved(form.id)).toBe(true);
  });

  it('renders FormPreviewScreen in Dark, Elder, and Kid modes and route wrappers cleanly', async () => {
    await renderWithTheme(<FormPreviewScreen />, { preference: 'dark' });
    await renderWithTheme(<FormPreviewScreen />, {
      preference: 'elderHighContrast',
      profileId: 'elder',
    });
    const kidTree = await renderWithTheme(<FormPreviewScreen profileId="kid" />, {
      preference: 'light',
      profileId: 'kid',
    });
    expect(kidTree.root.findByProps({ testID: 'form-preview-kid-banner' })).toBeTruthy();

    await renderWithTheme(<BedtimeStoriesRoute />);
    await renderWithTheme(<StoryReaderRoute />);
    await renderWithTheme(<FormGeneratorRoute />);
    await renderWithTheme(<FormPreviewRoute />);
  });
});
