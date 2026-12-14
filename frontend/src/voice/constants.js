// language: JavaScript (ESM), file: frontend/src/voice/constants.js, target: browser + node (pure data)
// Shared OmniVoice constants — states, intents, routes, suggestions. No side effects.

export const VOICE_STATES = {
  IDLE: 'IDLE',
  LISTENING: 'LISTENING',
  PROCESSING: 'PROCESSING',
  EXECUTING: 'EXECUTING',
  SPEAKING: 'SPEAKING',
  ERROR: 'ERROR'
};

export const STATE_META = {
  IDLE: { label: 'Ready', hint: 'Ask me anything — voice or text.' },
  LISTENING: { label: 'Listening', hint: 'Speak your command now.' },
  PROCESSING: { label: 'Thinking', hint: 'Understanding your request.' },
  EXECUTING: { label: 'Working', hint: 'Running the action.' },
  SPEAKING: { label: 'Speaking', hint: 'Responding aloud.' },
  ERROR: { label: 'Attention', hint: 'Something needs a retry.' }
};

export const INTENTS = [
  'NAVIGATE_TO_PDF',
  'NAVIGATE_TO_IMAGE',
  'NAVIGATE_TO_VIDEO',
  'NAVIGATE_TO_AUDIO',
  'NAVIGATE_TO_MEDIA',
  'NAVIGATE_TO_HOME',
  'OPEN_DASHBOARD',
  'OPEN_HISTORY',
  'OPEN_OMNIVOICE',
  'OPEN_VOICE_HISTORY',
  'OPEN_SETTINGS',
  'SUMMARIZE_DOCUMENT',
  'EXPLAIN_DOCUMENT',
  'FIND_KEY_POINTS',
  'EXTRACT_KEY_INFO',
  'GENERATE_MCQS',
  'CONVERT_FILE',
  'COMPRESS_FILE',
  'READ_DOCUMENT',
  'SEARCH_FILES',
  'SHOW_HELP',
  'CLEAR_CONVERSATION'
];

export const INTENT_LABELS = {
  NAVIGATE_TO_PDF: 'PDF Tools',
  NAVIGATE_TO_IMAGE: 'Image tools',
  NAVIGATE_TO_VIDEO: 'Video Converter',
  NAVIGATE_TO_AUDIO: 'Audio Converter',
  NAVIGATE_TO_MEDIA: 'Media Hub',
  NAVIGATE_TO_HOME: 'Home',
  OPEN_DASHBOARD: 'Dashboard',
  OPEN_HISTORY: 'Recent files',
  OPEN_OMNIVOICE: 'OmniVoice',
  OPEN_VOICE_HISTORY: 'Chat history',
  OPEN_SETTINGS: 'Settings',
  SUMMARIZE_DOCUMENT: 'Summarize',
  EXPLAIN_DOCUMENT: 'Explain',
  FIND_KEY_POINTS: 'Key points',
  EXTRACT_KEY_INFO: 'Extract info',
  GENERATE_MCQS: 'MCQs',
  CONVERT_FILE: 'Convert file',
  COMPRESS_FILE: 'Compress file',
  READ_DOCUMENT: 'Read aloud',
  SEARCH_FILES: 'Search files',
  SHOW_HELP: 'Help',
  CLEAR_CONVERSATION: 'Clear chat'
};

/* Route resolution for navigation intents (params.sub lets "image converter"
   land on the converter page instead of the image hub). */
export function resolveRoute(intent, params = {}) {
  switch (intent) {
    case 'NAVIGATE_TO_PDF': return '/pdf-tools';
    case 'NAVIGATE_TO_IMAGE':
      return params.sub === 'converter' ? '/image-converter'
        : params.sub === 'enhancer' ? '/image-enhancer'
        : '/image-tools';
    case 'NAVIGATE_TO_VIDEO': return '/video-tools';
    case 'NAVIGATE_TO_AUDIO': return '/audio-tools';
    case 'NAVIGATE_TO_MEDIA': return '/media-tools';
    case 'NAVIGATE_TO_HOME': return '/';
    case 'OPEN_DASHBOARD':
    case 'OPEN_HISTORY': return '/dashboard';
    case 'OPEN_OMNIVOICE': return '/omni-voice';
    case 'OPEN_VOICE_HISTORY': return '/voice-history';
    case 'OPEN_SETTINGS': return '/voice-settings';
    case 'SUMMARIZE_DOCUMENT':
    case 'EXPLAIN_DOCUMENT':
    case 'FIND_KEY_POINTS':
    case 'EXTRACT_KEY_INFO':
    case 'GENERATE_MCQS': return '/ai-tools';
    default: return null;
  }
}

export const ROUTE_LABELS = {
  '/': 'Home',
  '/dashboard': 'Dashboard',
  '/pdf-tools': 'PDF Tools',
  '/image-tools': 'Image Hub',
  '/image-converter': 'Image Converter',
  '/image-enhancer': 'Image Enhancer',
  '/media-tools': 'Media Hub',
  '/audio-tools': 'Audio Converter',
  '/video-tools': 'Video Converter',
  '/ai-tools': 'Text Assistant',
  '/omni-voice': 'OmniVoice Assistant',
  '/voice-history': 'Chat History',
  '/voice-settings': 'Voice Settings',
  '/login': 'Login',
  '/signup': 'Sign up'
};

/* Confidence gates for the intent engine. */
export const CONFIDENCE = {
  EXECUTE: 0.78,
  CLARIFY: 0.55,
  AMBIGUITY_GAP: 0.12
};

export const VOICE_DEFAULTS = {
  language: 'en-US',
  voiceName: '',
  rate: 1,
  volume: 1,
  voiceEnabled: true,
  wakeEnabled: false, // opt-in: "Hey Omni" only runs with the panel open
  continuous: false // opt-in: mic stays open across utterances (auto-restarts)
};

/* Responses longer than this are shown as text with a "Read aloud" affordance
   instead of being auto-spoken (spec §10 — no walls of TTS). */
export const SPEECH_AUTO_SPEAK_MAX = 400;

/* Per-route smart suggestion chips — every string must resolve through the
   intent engine (no decorative buttons). */
export const SUGGESTIONS = {
  default: ['What can you do?', 'Open PDF tools', 'Show my recent files'],
  byRoute: {
    '/pdf-tools': ['Compress this PDF', 'Summarize my document', 'Show my recent files'],
    '/image-converter': ['Convert this image into PNG', 'Open image enhancer', 'What can you do?'],
    '/image-enhancer': ['Open image converter', 'Show my recent files', 'What can you do?'],
    '/image-tools': ['Open image converter', 'Convert this image into PNG', 'Show my recent files'],
    '/audio-tools': ['Compress this audio', 'Open video tools', 'What can you do?'],
    '/video-tools': ['Compress this video', 'Open audio tools', 'Show my recent files'],
    '/media-tools': ['Open audio tools', 'Open video tools', 'Show my recent files'],
    '/ai-tools': ['Summarize my document', 'Read this aloud', 'What can you do?'],
    '/dashboard': ['How many tools are available?', 'Open PDF tools', 'Clear conversation'],
    '/omni-voice': ['What can you do?', 'Open PDF tools', 'Show my recent files'],
    '/voice-history': ['Open OmniVoice', 'Clear conversation', 'What can you do?'],
    '/voice-settings': ['Open OmniVoice', 'Go to dashboard', 'What can you do?']
  }
};

export function suggestionsFor(pathname) {
  return SUGGESTIONS.byRoute[pathname] || SUGGESTIONS.default;
}
