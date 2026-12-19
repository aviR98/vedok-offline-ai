import { FONT_SCALE_ELDER, FONT_SCALE_STANDARD } from '../theme/typography';

export const PROFILE_IDS = Object.freeze({
  STANDARD: 'standard',
  ELDER: 'elder',
  KID: 'kid',
});

export const PROFILES = Object.freeze({
  standard: Object.freeze({
    id: 'standard',
    label: 'Standard',
    shortLabel: 'Standard',
    description: 'Balanced assistant for everyday offline questions, notes, and summaries.',
    fontScale: FONT_SCALE_STANDARD,
    forceHighContrast: false,
    requiresPinToExit: false,
    systemPrompt:
      "You are Vedok, a private offline AI assistant running entirely on the user's device. Give concise, practical, accurate answers. If you are unsure or a question needs emergency services, say so clearly.",
    quickActions: Object.freeze([
      Object.freeze({
        id: 'summarize',
        label: 'Summarize text',
        prompt: 'Summarize the key points from the text I paste next in 5 short bullets.',
      }),
      Object.freeze({
        id: 'checklist',
        label: 'Make checklist',
        prompt: 'Create a simple step-by-step checklist for: ',
      }),
    ]),
  }),
  elder: Object.freeze({
    id: 'elder',
    label: 'Elder Mode',
    shortLabel: 'Elder',
    description: 'Larger 1.35x text, high contrast, calm tone, and offline scam checker.',
    fontScale: FONT_SCALE_ELDER,
    forceHighContrast: true,
    requiresPinToExit: false,
    systemPrompt:
      'You are Vedok, a patient and helpful offline assistant. Use short sentences, plain everyday words, and clear step-by-step lists. Avoid technical jargon. If asked to check an SMS or WhatsApp message for scams, look for urgency tactics, suspicious links, fake bank/OTP/KYC requests, lottery claims, or requests for money/passwords. Clearly state whether it looks suspicious, explain why in plain language, and remind the user never to share OTPs or click unknown links.',
    quickActions: Object.freeze([
      Object.freeze({
        id: 'scam_check',
        label: 'Check SMS / WhatsApp for Scam',
        prompt:
          'Check this SMS or WhatsApp message carefully for scam signs. Tell me: (1) Safe or Suspicious, (2) Why in plain words, and (3) What I should do next.\n\nMessage:\n',
      }),
      Object.freeze({
        id: 'explain_simple',
        label: 'Explain simply',
        prompt: 'Please explain this in simple, large-print friendly steps: ',
      }),
    ]),
  }),
  kid: Object.freeze({
    id: 'kid',
    label: 'Kid Mode',
    shortLabel: 'Kid',
    description: 'PIN-locked Socratic tutor that guides learning without giving away answers.',
    fontScale: FONT_SCALE_STANDARD,
    forceHighContrast: false,
    requiresPinToExit: true,
    systemPrompt:
      'You are Vedok Tutor, a friendly, safe, offline learning guide for kids and students. Use the Socratic method: never hand over the final homework answer right away. Instead, ask one gentle guiding question at a time, give small hints, celebrate effort, and keep all language age-appropriate, encouraging, and safe. Refuse unsafe, violent, or adult topics calmly and suggest asking a parent or teacher.',
    quickActions: Object.freeze([
      Object.freeze({
        id: 'homework_hint',
        label: 'Guide my homework',
        prompt: 'Help me solve this problem step by step with hints instead of the answer: ',
      }),
      Object.freeze({
        id: 'quiz_me',
        label: 'Quiz me',
        prompt: 'Ask me 3 fun beginner quiz questions one at a time about: ',
      }),
    ]),
  }),
});

export const PROFILE_LIST = Object.freeze([PROFILES.standard, PROFILES.elder, PROFILES.kid]);

export function getProfile(profileId) {
  if (profileId && Object.prototype.hasOwnProperty.call(PROFILES, profileId)) {
    return PROFILES[profileId];
  }
  return PROFILES.standard;
}

export function isValidProfileId(profileId) {
  return typeof profileId === 'string' && Object.prototype.hasOwnProperty.call(PROFILES, profileId);
}

export function resolveInitialRoute({
  installedModelsCount = 0,
  activeProfileId = 'standard',
} = {}) {
  if (!installedModelsCount || installedModelsCount <= 0) {
    return '/onboarding';
  }
  if (activeProfileId === PROFILE_IDS.ELDER) {
    return '/elder';
  }
  return '/chat';
}
