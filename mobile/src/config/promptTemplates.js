export const TEMPLATE_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All' },
  { id: 'safety', label: 'Safety' },
  { id: 'everyday', label: 'Everyday' },
  { id: 'study', label: 'Study' },
  { id: 'work', label: 'Work & Code' },
]);

export const PROMPT_TEMPLATES = Object.freeze([
  Object.freeze({
    id: 'scam-sms',
    category: 'safety',
    title: 'Check SMS for Scam',
    summary: 'Spot fake bank, KYC, OTP, or courier messages in plain words.',
    incognito: true,
    prompt:
      'Check this SMS or WhatsApp message for scam signs. Give: (1) Safe or Suspicious, (2) Reasons in plain words, (3) Next step:\n\n',
  }),
  Object.freeze({
    id: 'first-aid-steps',
    category: 'safety',
    title: 'Emergency Steps Checklist',
    summary: 'Short numbered checklist while waiting for emergency services.',
    packId: 'first-aid',
    prompt:
      'Give calm, numbered first-aid steps and clear red-flag signs for when to call emergency services immediately for: ',
  }),
  Object.freeze({
    id: 'explain-simple',
    category: 'everyday',
    title: 'Explain Like I Am New',
    summary: 'Turn dense forms, bills, or medical notes into simple sentences.',
    prompt: 'Explain the text below in plain everyday language using 5 short bullets:\n\n',
  }),
  Object.freeze({
    id: 'summarize-notes',
    category: 'everyday',
    title: 'Summarize Notes',
    summary: 'Extract top takeaways and deadlines from pasted text.',
    prompt: 'Summarize the key points, dates, and action items below in concise bullets:\n\n',
  }),
  Object.freeze({
    id: 'homework-tutor',
    category: 'study',
    title: 'Socratic Study Hint',
    summary: 'Get a guiding question and step-by-step hint without spoilers.',
    prompt:
      'Teach me this topic using small hints and one question at a time (no final answer yet): ',
  }),
  Object.freeze({
    id: 'flash-quiz',
    category: 'study',
    title: '5-Question Offline Quiz',
    summary: 'Generate a quick practice quiz to test recall on any subject.',
    prompt: 'Quiz me with 5 short questions (wait for my answer after each) about: ',
  }),
  Object.freeze({
    id: 'meeting-actions',
    category: 'work',
    title: 'Meeting Action Items',
    summary: 'Convert rough meeting notes into owners, tasks, and open risks.',
    prompt:
      'Turn these notes into (1) Decisions, (2) Action items with owners, (3) Open questions:\n\n',
  }),
  Object.freeze({
    id: 'debug-code',
    category: 'work',
    title: 'Debug Code Snippet',
    summary: 'Spot likely bugs, edge cases, and simpler fixes offline.',
    prompt: 'Review this code snippet for bugs, edge cases, and suggest a clean fix:\n\n```\n\n```',
  }),
]);
