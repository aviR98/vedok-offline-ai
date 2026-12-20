import { getPrefsStorage } from '../storage/mmkv';
import { runLocalToolTask } from './LocalToolRunner';

const KEYS = Object.freeze({
  CURRENT_STORY: 'storyform_current_story_json',
  SAVED_STORIES: 'storyform_saved_stories_json',
  CURRENT_FORM: 'storyform_current_form_json',
  SAVED_FORMS: 'storyform_saved_forms_json',
});

const memoryFallback = new Map();
let customStorageOverride = null;

export const STORY_GENRES = Object.freeze([
  Object.freeze({
    id: 'bedtime',
    label: 'Bedtime',
    chipLabel: 'Bedtime',
    subtitle: 'Calm wind-down',
    iconName: 'Moon',
    primaryGrid: true,
  }),
  Object.freeze({
    id: 'mythology',
    label: 'Indian Mythology',
    chipLabel: 'Mythology',
    subtitle: 'Panchatantra & epics',
    iconName: 'ScrollText',
    primaryGrid: true,
  }),
  Object.freeze({
    id: 'fun',
    label: 'Fun Stories',
    chipLabel: 'Fun',
    subtitle: 'Playful & silly tales',
    iconName: 'Smile',
    primaryGrid: true,
  }),
  Object.freeze({
    id: 'sports',
    label: 'Sports Stories',
    chipLabel: 'Sports',
    subtitle: 'Teamwork & fair play',
    iconName: 'Trophy',
    primaryGrid: true,
  }),
  Object.freeze({
    id: 'inspirational',
    label: 'Inspirational',
    chipLabel: 'Inspirational',
    subtitle: 'Courage & kindness',
    iconName: 'Compass',
    primaryGrid: true,
  }),
  Object.freeze({
    id: 'nature',
    label: 'Nature & Space',
    chipLabel: 'Nature & Space',
    subtitle: 'Stars, oceans & forests',
    iconName: 'Trees',
    primaryGrid: true,
  }),
  Object.freeze({
    id: 'folk',
    label: 'Folk Tales',
    chipLabel: 'Folk Tales',
    subtitle: 'Village wisdom',
    iconName: 'BookOpen',
    primaryGrid: false,
  }),
  Object.freeze({
    id: 'science',
    label: 'Science Wonders',
    chipLabel: 'Science Wonders',
    subtitle: 'Curious discoveries',
    iconName: 'Compass',
    primaryGrid: false,
  }),
  Object.freeze({
    id: 'mystery',
    label: 'Gentle Mystery',
    chipLabel: 'Gentle Mystery',
    subtitle: 'Cozy clues',
    iconName: 'Moon',
    primaryGrid: false,
  }),
]);

export const AGE_GROUPS = Object.freeze([
  Object.freeze({ value: '3-5', label: '3–5 yrs' }),
  Object.freeze({ value: '6-8', label: '6–8 yrs' }),
  Object.freeze({ value: '9-12', label: '9–12 yrs' }),
]);

export const READING_TIMES = Object.freeze([
  Object.freeze({ value: '3', label: '3 min' }),
  Object.freeze({ value: '5', label: '5 min' }),
  Object.freeze({ value: '8', label: '8 min' }),
]);

export const FIELD_TYPES = Object.freeze([
  'Text',
  'Number',
  'Date',
  'Dropdown',
  'Checkbox',
  'Long Text',
]);

export const FORM_TYPES = Object.freeze([
  Object.freeze({
    id: 'leave-letter',
    label: 'Leave Letter',
    defaultTitle: 'Leave Application Letter',
    defaultRecipient: 'The Principal / Manager',
    defaultSubject: 'Application for Leave of Absence',
    defaultDetails:
      'I kindly request leave for personal and family commitments. All ongoing work will be handed over responsibly before my absence.',
    defaultFields: Object.freeze([
      Object.freeze({ id: 'lf-1', label: 'Applicant Name', type: 'Text', required: true }),
      Object.freeze({ id: 'lf-2', label: 'Leave Dates', type: 'Date', required: true }),
      Object.freeze({ id: 'lf-3', label: 'Reason for Leave', type: 'Long Text', required: true }),
      Object.freeze({ id: 'lf-4', label: 'Contact Number', type: 'Number', required: false }),
    ]),
  }),
  Object.freeze({
    id: 'bank-kyc',
    label: 'Bank KYC/Request',
    defaultTitle: 'Bank KYC & Account Request',
    defaultRecipient: 'The Branch Manager',
    defaultSubject: 'Request for KYC Update and Account Verification',
    defaultDetails:
      'Please update my Know Your Customer (KYC) details linked to my savings account. Self-attested identity and address documents are enclosed.',
    defaultFields: Object.freeze([
      Object.freeze({ id: 'bk-1', label: 'Account Holder Name', type: 'Text', required: true }),
      Object.freeze({
        id: 'bk-2',
        label: 'Account Number (Last 4)',
        type: 'Number',
        required: true,
      }),
      Object.freeze({ id: 'bk-3', label: 'Request Type', type: 'Dropdown', required: true }),
      Object.freeze({ id: 'bk-4', label: 'ID Reference Number', type: 'Text', required: false }),
    ]),
  }),
  Object.freeze({
    id: 'ration-civic',
    label: 'Ration/Civic Application',
    defaultTitle: 'Ration & Civic Service Application',
    defaultRecipient: 'The Ward / Food & Civil Supplies Officer',
    defaultSubject: 'Application for Ration Card / Civic Record Update',
    defaultDetails:
      'I request verification and updating of our household records at the local civic and public distribution office.',
    defaultFields: Object.freeze([
      Object.freeze({ id: 'rc-1', label: 'Applicant Full Name', type: 'Text', required: true }),
      Object.freeze({ id: 'rc-2', label: 'Ward / Street Address', type: 'Text', required: true }),
      Object.freeze({ id: 'rc-3', label: 'Ration / Card Number', type: 'Text', required: true }),
      Object.freeze({ id: 'rc-4', label: 'Household Members', type: 'Number', required: false }),
    ]),
  }),
  Object.freeze({
    id: 'school-certificate',
    label: 'School Certificate',
    defaultTitle: 'School Certificate Request',
    defaultRecipient: 'The Principal',
    defaultSubject: 'Request for Bonafide / Study Certificate',
    defaultDetails:
      'Kindly issue a bonafide student certificate confirming current enrollment for scholarship and academic records.',
    defaultFields: Object.freeze([
      Object.freeze({ id: 'sc-1', label: 'Student Name', type: 'Text', required: true }),
      Object.freeze({ id: 'sc-2', label: 'Class & Roll Number', type: 'Text', required: true }),
      Object.freeze({ id: 'sc-3', label: 'Certificate Purpose', type: 'Dropdown', required: true }),
      Object.freeze({ id: 'sc-4', label: 'Academic Year', type: 'Text', required: false }),
    ]),
  }),
]);

function getStorage() {
  if (customStorageOverride) return customStorageOverride;
  try {
    return getPrefsStorage();
  } catch {
    return {
      getString: (k) => (memoryFallback.has(k) ? memoryFallback.get(k) : undefined),
      set: (k, v) => memoryFallback.set(k, v),
      remove: (k) => memoryFallback.delete(k),
    };
  }
}

export function setStoryFormStorageForTests(instance) {
  customStorageOverride = instance;
}

export function resetStoryFormStore() {
  memoryFallback.clear();
  const storage = getStorage();
  Object.values(KEYS).forEach((key) => {
    try {
      storage.remove?.(key);
    } catch {
      // Ignore storage removal errors in tests.
    }
  });
}

function readJson(key, fallback) {
  try {
    const raw = getStorage().getString(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    getStorage().set(key, JSON.stringify(value));
  } catch {
    memoryFallback.set(key, JSON.stringify(value));
  }
}

function cleanText(val, fallback) {
  const trimmed = String(val ?? '').trim();
  return trimmed || fallback;
}

export function getGenreMeta(genreId) {
  return STORY_GENRES.find((g) => g.id === genreId) || STORY_GENRES[1];
}

export function getFormTypeMeta(formTypeId) {
  return FORM_TYPES.find((f) => f.id === formTypeId) || FORM_TYPES[0];
}

const STORY_TEMPLATES = Object.freeze({
  mythology: ({ child, moral }) => ({
    title: 'The Little Squirrel at Rameshwaram',
    paragraphs: [
      'Long ago, by the quiet blue sea, mighty bears and monkeys were carrying huge boulders to build a stone bridge across the water.',
      `${child}'s favorite creature, a tiny striped squirrel, watched from a coconut palm. She wanted to help too. So she rolled in the warm golden sand, ran down to the bridge, and shook the grains between the giant rocks.`,
      'A tall monkey laughed gently, "Little one, your sand will not hold up a boulder!" But Rama knelt down, smiled, and stroked her back softly with three fingers — leaving the three gentle stripes squirrels wear to this day.',
    ],
    endings: [
      {
        paragraph:
          '"Every grain matters when it is offered with love," Rama told the quiet shore as the evening tide grew calm and sleepy.',
        thought: moral
          ? `${moral} begins with small, sincere steps offered with a kind heart.`
          : 'No kind effort is ever too small when you give it your best heart.',
      },
      {
        paragraph:
          'When the moon rose over the sea, the little squirrel curled up beside a warm lantern, proud that her small paws had helped build something vast.',
        thought: moral
          ? `Remember ${moral.toLowerCase()}: even quiet helpers leave a lasting mark.`
          : 'Quiet patience and steady care can finish even the biggest task.',
      },
    ],
  }),
  bedtime: ({ child, moral }) => ({
    title: `The Lantern Boat of Sleepy Hollow`,
    paragraphs: [
      `As twilight painted the sky in soft indigo, ${child} spotted a tiny paper lantern drifting down the calm village stream.`,
      'Inside the boat sat a sleepy cricket tuning a silver violin, playing one slow note for every star that blinked awake overhead.',
      'Along the grassy bank, tall banyan leaves whispered softly to the breeze, tucking in the sparrows and fireflies for the night.',
    ],
    endings: [
      {
        paragraph: `Soon the lantern boat floated past ${child}'s window, carrying away the busy thoughts of the day and leaving only peaceful dreams.`,
        thought: moral
          ? `Let ${moral.toLowerCase()} rest gently in your heart as you drift off to sleep.`
          : 'Every busy day deserves a quiet, thankful rest under the stars.',
      },
      {
        paragraph:
          'The cricket bowed one last time, blew out its tiny glow, and the whole valley settled into a warm, silver hush.',
        thought: moral
          ? `Tomorrow brings fresh strength for ${moral.toLowerCase()}.`
          : 'Rest is where tomorrow’s energy quietly grows.',
      },
    ],
  }),
  fun: ({ child, moral }) => ({
    title: `The Upside-Down Umbrella Parade`,
    paragraphs: [
      `One breezy afternoon, ${child} discovered that Grandpa's old green umbrella had forgotten how to open properly — instead of pointing up, it flipped into a cozy sailboat!`,
      'A cheeky mynah bird hopped aboard wearing a bottle-cap hat, followed by a round, sleepy tortoise carrying three biscuits for the voyage.',
      'Together they sailed across the puddles in the courtyard, dodging paper ducks and giggling every time a frog cheered from the drainpipe.',
    ],
    endings: [
      {
        paragraph: `By suppertime, the umbrella flipped right-side up again, leaving ${child} with dry shoes, warm milk, and a secret smile.`,
        thought: moral
          ? `Joy and ${moral.toLowerCase()} turn ordinary afternoons into bright memories.`
          : 'A playful spirit can turn even a rainy puddle into an adventure.',
      },
      {
        paragraph:
          'The mynah bird tipped its bottle-cap hat goodnight and promised to return whenever the next raindrop tapped the roof.',
        thought: moral
          ? `Sharing laughter and ${moral.toLowerCase()} makes every game twice as fun.`
          : 'Kindness and laughter are the best companions on any journey.',
      },
    ],
  }),
  sports: ({ child, moral }) => ({
    title: `The Last Over at Banyan Ground`,
    paragraphs: [
      `Dust rose golden above the school cricket pitch as ${child}'s team needed six runs from the final two balls, with everyone watching from the shade of the old banyan tree.`,
      'Instead of swinging wildly, the captain looked across the crease, nodded calmly, and called for a quick, honest single to give the newest player a turn.',
      'The fielders cheered when both runners crossed safely, proving that trusting a teammate mattered more than chasing personal glory.',
    ],
    endings: [
      {
        paragraph: `The final ball sailed cleanly toward the boundary, and ${child} learned that victory tastes sweetest when the whole team shares the work.`,
        thought: moral
          ? `True sportsmanship means practicing ${moral.toLowerCase()} on and off the field.`
          : 'A great team lifts every player, win or lose.',
      },
      {
        paragraph:
          'After shaking hands with the opposing team at sunset, everyone walked home tired, smiling, and already planning tomorrow’s practice.',
        thought: moral
          ? `${moral} and steady practice build champions who respect the game.`
          : 'Fair play and calm focus outlast every scoreboard.',
      },
    ],
  }),
  inspirational: ({ child, moral }) => ({
    title: `The Mountain Seed`,
    paragraphs: [
      `High on a rocky hillside where strong winds blew, ${child} planted a small neem sapling beside a stone path.`,
      'Passersby wondered if a young tree could ever grow where the soil was thin and the afternoons were dry. Yet every morning before school, a single cup of water arrived.',
      'Season by season, the roots dug deeper around the pebbles, turning quiet persistence into green shade for tired travelers.',
    ],
    endings: [
      {
        paragraph: `Years later, the neem tree sheltered the entire trail, reminding ${child} that steady care changes what first looks impossible.`,
        thought: moral
          ? `Practice ${moral.toLowerCase()} daily — small habits grow into deep roots.`
          : 'Steady effort, repeated quietly each day, can move mountains.',
      },
      {
        paragraph:
          'Even at dusk, birds returned to its high branches, singing a soft lullaby to the little gardener below.',
        thought: moral
          ? `Keep ${moral.toLowerCase()} close, even when progress feels slow.`
          : 'Courage is simply taking one thoughtful step after another.',
      },
    ],
  }),
  nature: ({ child, moral }) => ({
    title: `Where the Fireflies Count the Stars`,
    paragraphs: [
      `When the monsoon clouds drifted away, ${child} stepped onto the veranda to watch the night sky clear like freshly washed glass.`,
      'Below in the garden, dozens of fireflies blinked in steady rhythm, almost as if they were answering the silver constellations far above.',
      'A gentle breeze carried the scent of wet earth and night-blooming jasmine across the quiet courtyard.',
    ],
    endings: [
      {
        paragraph: `As the moon climbed higher, ${child} waved goodnight to both the stars above and the tiny glowing lanterns in the grass.`,
        thought: moral
          ? `Notice the quiet wonders around you and honor ${moral.toLowerCase()}.`
          : 'Nature speaks softly to those who pause and listen.',
      },
      {
        paragraph:
          'One last firefly rested briefly on the railing, blinked twice like a gentle wink, and floated into the dark leaves.',
        thought: moral
          ? `Caring for living things teaches ${moral.toLowerCase()} every day.`
          : 'The earth and sky share the same calm rhythm at night.',
      },
    ],
  }),
  folk: ({ child, moral }) => ({
    title: `The Potter's Wise Clay`,
    paragraphs: [
      `In a quiet river village, ${child} visited an old potter whose earthen lamps stayed cool by day and shone warm gold every evening.`,
      'When asked his secret, the potter showed how he kneaded air bubbles out of the clay patiently before touching the spinning wheel.',
      '"Rushed clay cracks in the kiln," he smiled, "but patient hands shape something strong enough to hold light."',
    ],
    endings: [
      {
        paragraph: `That night, a tiny clay lamp sat beside ${child}'s bed, glowing steadily until sleep arrived.`,
        thought: moral
          ? `${moral} turns ordinary work into lasting wisdom.`
          : 'Patience prepares us to carry warmth without breaking.',
      },
      {
        paragraph:
          'Outside, the river murmured past the riverbank, keeping time with every quiet household going to sleep.',
        thought: moral
          ? `Carry ${moral.toLowerCase()} gently into tomorrow.`
          : 'Old village wisdom shines brightest in simple daily habits.',
      },
    ],
  }),
  science: ({ child, moral }) => ({
    title: `Why the Kettle Sang`,
    paragraphs: [
      `While evening tea simmered on the stove, ${child} noticed tiny silver bubbles rising to the top and lifting the lid with a soft rattle.`,
      'Curious, they sketched the steam rising toward the cool windowpane, turning back into clear droplets of water.',
      'In one quiet kitchen minute, heat, motion, and condensation told a story bigger than any textbook page.',
    ],
    endings: [
      {
        paragraph: `With notebook tucked beside the pillow, ${child} fell asleep dreaming of clouds, rain, and clever inventions.`,
        thought: moral
          ? `Curiosity paired with ${moral.toLowerCase()} unlocks the wonders of the world.`
          : 'Every great discovery begins with asking a simple "why?".',
      },
      {
        paragraph:
          'Outside, cool night dew settled on the leaves — the very same gentle magic quietly at work.',
        thought: moral
          ? `Keep asking thoughtful questions and practicing ${moral.toLowerCase()}.`
          : 'Science lives in every teacup, raindrop, and star.',
      },
    ],
  }),
  mystery: ({ child, moral }) => ({
    title: `The Missing Brass Bookmark`,
    paragraphs: [
      `Before bedtime, ${child} noticed Grandpa's favorite brass bookmark had vanished from the reading table.`,
      'Following a faint trail of folded paper scraps and dusty pawprints, the search led gently past the bookshelf to the veranda cushions.',
      'Curled right atop the open storybook was the sleepy house cat, guarding the gleaming bookmark safely beneath one velvet paw.',
    ],
    endings: [
      {
        paragraph: `With a quiet chuckle, ${child} slipped the bookmark back between the pages and wished the little detective cat goodnight.`,
        thought: moral
          ? `Calm observation and ${moral.toLowerCase()} solve puzzles without worry.`
          : 'A calm mind notices the clues that rushing always misses.',
      },
      {
        paragraph: 'The cat purred softly in answer, and the quiet room felt twice as cozy.',
        thought: moral
          ? `Gentle kindness and ${moral.toLowerCase()} always find their way home.`
          : 'Even small mysteries end peacefully when looked at calmly.',
      },
    ],
  }),
});

export function buildOfflineStory({
  genreId = 'mythology',
  childName = 'Aarav',
  ageGroup = '6-8',
  readingTime = '5',
  moral = '',
  endingVariant = 0,
} = {}) {
  const genre = getGenreMeta(genreId);
  const child = cleanText(childName, 'Aarav');
  const cleanMoral = String(moral || '').trim();
  const templateFn = STORY_TEMPLATES[genre.id] || STORY_TEMPLATES.mythology;
  const built = templateFn({ child, moral: cleanMoral });

  const normalizedEndingIdx = Math.abs(Number(endingVariant) || 0) % built.endings.length;
  const selectedEnding = built.endings[normalizedEndingIdx];

  const baseParagraphs = [...built.paragraphs];
  if (readingTime === '8') {
    baseParagraphs.push(
      `Under the soft glow of the evening lamp, ${child} paused to notice how calm and steady the world felt when everyone listened closely to one another.`,
    );
  }
  if (readingTime === '3') {
    baseParagraphs.splice(1, 1);
  }
  baseParagraphs.push(selectedEnding.paragraph);

  return {
    id: `story-${genre.id}-${Date.now()}`,
    genreId: genre.id,
    genreLabel: genre.label,
    childName: child,
    ageGroup: String(ageGroup || '6-8'),
    readingTime: String(readingTime || '5'),
    moral: cleanMoral,
    endingVariant: normalizedEndingIdx,
    title: built.title,
    paragraphs: baseParagraphs,
    thought: selectedEnding.thought,
    source: 'offline-template',
    createdAt: Date.now(),
  };
}

function parseAiStoryResponse(rawText, fallbackStory) {
  const text = String(rawText || '').trim();
  if (!text || text.length < 40) return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const rawTitle = lines[0]
    .replace(/^#+\s*/, '')
    .replace(/^Title:\s*/i, '')
    .trim();
  const bodyLines = lines.slice(1);
  let thought = fallbackStory.thought;
  const paragraphs = [];

  for (const line of bodyLines) {
    if (/^(Moral|Thought|Bedtime thought)\s*:/i.test(line)) {
      thought = line.replace(/^(Moral|Thought|Bedtime thought)\s*:\s*/i, '').trim() || thought;
    } else {
      paragraphs.push(line);
    }
  }

  if (paragraphs.length === 0) return null;

  return {
    ...fallbackStory,
    title: rawTitle || fallbackStory.title,
    paragraphs,
    thought,
    source: 'on-device-ai',
  };
}

export async function generateStoryOfflineOrAi(params = {}) {
  const fallback = buildOfflineStory(params);
  const genre = getGenreMeta(params.genreId);
  const prompt = [
    `Write a gentle, parent-friendly ${genre.label} bedtime story for ${fallback.childName} (ages ${fallback.ageGroup}, ~${fallback.readingTime} min read).`,
    fallback.moral ? `Include the moral: ${fallback.moral}.` : '',
    'First line: Title. Next 3-4 short calm paragraphs. Final line starting with "Thought: ".',
  ]
    .filter(Boolean)
    .join(' ');

  const result = await runLocalToolTask({
    taskId: 'story-generator',
    systemPrompt: 'Write calm, age-appropriate bedtime stories with no scary content.',
    userPrompt: prompt,
    maxTokens: 420,
    temperature: 0.7,
    minOutputChars: 40,
    activeModel: params.activeModel,
    ensureLoaded: params.ensureLoaded,
    fallbackFn: () => '',
  });

  if (result.source === 'on-device-ai') {
    const parsed = parseAiStoryResponse(result.text, fallback);
    if (parsed) return parsed;
  }
  return fallback;
}

export async function generateNewStoryEnding(story) {
  if (!story) return buildOfflineStory();
  const nextVariant = (Number(story.endingVariant) || 0) + 1;
  const regenerated = buildOfflineStory({
    genreId: story.genreId,
    childName: story.childName,
    ageGroup: story.ageGroup,
    readingTime: story.readingTime,
    moral: story.moral,
    endingVariant: nextVariant,
  });

  const updated = {
    ...story,
    endingVariant: regenerated.endingVariant,
    paragraphs: [
      ...(story.paragraphs ? story.paragraphs.slice(0, -1) : regenerated.paragraphs.slice(0, -1)),
      regenerated.paragraphs[regenerated.paragraphs.length - 1],
    ],
    thought: regenerated.thought,
  };

  setCurrentStory(updated);
  if (isStorySaved(updated.id)) {
    saveStory(updated);
  }
  return updated;
}

export function getCurrentStory() {
  return readJson(KEYS.CURRENT_STORY, null);
}

export function setCurrentStory(story) {
  if (!story) return null;
  writeJson(KEYS.CURRENT_STORY, story);
  return story;
}

export function getSavedStories() {
  const list = readJson(KEYS.SAVED_STORIES, []);
  return Array.isArray(list) ? list : [];
}

export function isStorySaved(storyId) {
  if (!storyId) return false;
  return getSavedStories().some((item) => item.id === storyId);
}

export function saveStory(story) {
  if (!story || !story.id) return getSavedStories();
  const existing = getSavedStories().filter((item) => item.id !== story.id);
  const next = [{ ...story, savedAt: Date.now() }, ...existing].slice(0, 30);
  writeJson(KEYS.SAVED_STORIES, next);
  return next;
}

export function deleteSavedStory(storyId) {
  const next = getSavedStories().filter((item) => item.id !== storyId);
  writeJson(KEYS.SAVED_STORIES, next);
  return next;
}

export function buildOfflineForm({
  formTypeId = 'leave-letter',
  templateTitle = '',
  recipient = '',
  applicantName = '',
  subject = '',
  details = '',
  customFields = null,
  dateStr = '2026-12-20',
} = {}) {
  const meta = getFormTypeMeta(formTypeId);
  const resolvedTitle = cleanText(templateTitle, meta.defaultTitle);
  const resolvedRecipient = cleanText(recipient, meta.defaultRecipient);
  const resolvedApplicant = cleanText(applicantName, 'Applicant');
  const resolvedSubject = cleanText(subject, meta.defaultSubject);
  const resolvedDetails = cleanText(details, meta.defaultDetails);
  const fields =
    Array.isArray(customFields) && customFields.length > 0
      ? customFields.map((f, index) => ({
          id: f.id || `field-${index + 1}`,
          label: String(f.label || `Field ${index + 1}`).trim(),
          type: FIELD_TYPES.includes(f.type) ? f.type : 'Text',
          required: Boolean(f.required),
        }))
      : meta.defaultFields.map((f) => ({ ...f }));

  const fieldSummaryLines = fields.map(
    (f) => `- ${f.label}: [${f.type}${f.required ? ' · Required' : ''}]`,
  );

  const formattedText = [
    `Date: ${dateStr}`,
    '',
    'To,',
    resolvedRecipient,
    '',
    `Subject: ${resolvedSubject}`,
    '',
    'Respected Sir / Madam,',
    '',
    resolvedDetails,
    '',
    'Key Details:',
    ...fieldSummaryLines,
    '',
    'Thank you for your time and consideration.',
    '',
    'Yours sincerely,',
    resolvedApplicant,
  ].join('\n');

  return {
    id: `form-${meta.id}-${Date.now()}`,
    formTypeId: meta.id,
    formTypeLabel: meta.label,
    title: resolvedTitle,
    recipient: resolvedRecipient,
    applicantName: resolvedApplicant,
    subject: resolvedSubject,
    details: resolvedDetails,
    dateStr,
    customFields: fields,
    formattedText,
    source: 'offline-template',
    createdAt: Date.now(),
  };
}

export async function generateFormOfflineOrAi(params = {}) {
  const fallback = buildOfflineForm(params);
  const prompt = [
    `Draft a concise, polite official ${fallback.formTypeLabel} addressed to ${fallback.recipient}.`,
    `Subject: ${fallback.subject}.`,
    `Applicant: ${fallback.applicantName}.`,
    `Details: ${fallback.details}.`,
    'Return plain text letter body only without markdown.',
  ].join(' ');

  const result = await runLocalToolTask({
    taskId: 'form-generator',
    systemPrompt: 'Write clear, formal plain-text official letters without markdown.',
    userPrompt: prompt,
    maxTokens: 360,
    temperature: 0.25,
    minOutputChars: 40,
    activeModel: params.activeModel,
    ensureLoaded: params.ensureLoaded,
    fallbackFn: () => '',
  });

  if (result.source === 'on-device-ai' && result.text.length >= 40) {
    return {
      ...fallback,
      formattedText: result.text,
      source: 'on-device-ai',
    };
  }
  return fallback;
}

export function formatFormExportText(form, fieldValues = {}) {
  if (!form) return '';
  const fields = Array.isArray(form.customFields) ? form.customFields : [];
  const filledLines = fields
    .map((f) => {
      const rawVal = fieldValues[f.id];
      const val =
        typeof rawVal === 'boolean' ? (rawVal ? 'Yes' : 'No') : String(rawVal ?? '').trim();
      return val ? `${f.label}: ${val}` : null;
    })
    .filter(Boolean);

  if (filledLines.length === 0) {
    return `${form.title}\n${'='.repeat(form.title.length)}\n\n${form.formattedText}`;
  }

  return [
    form.title,
    '='.repeat(form.title.length),
    '',
    form.formattedText,
    '',
    '--- Filled Field Values ---',
    ...filledLines,
  ].join('\n');
}

export function getCurrentForm() {
  return readJson(KEYS.CURRENT_FORM, null);
}

export function setCurrentForm(form) {
  if (!form) return null;
  writeJson(KEYS.CURRENT_FORM, form);
  return form;
}

export function getSavedForms() {
  const list = readJson(KEYS.SAVED_FORMS, []);
  return Array.isArray(list) ? list : [];
}

export function isFormSaved(formId) {
  if (!formId) return false;
  return getSavedForms().some((item) => item.id === formId);
}

export function saveForm(form) {
  if (!form || !form.id) return getSavedForms();
  const existing = getSavedForms().filter((item) => item.id !== form.id);
  const next = [{ ...form, savedAt: Date.now() }, ...existing].slice(0, 30);
  writeJson(KEYS.SAVED_FORMS, next);
  return next;
}

export function deleteSavedForm(formId) {
  const next = getSavedForms().filter((item) => item.id !== formId);
  writeJson(KEYS.SAVED_FORMS, next);
  return next;
}
