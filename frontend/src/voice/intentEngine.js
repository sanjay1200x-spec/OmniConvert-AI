// language: JavaScript (ESM), file: frontend/src/voice/intentEngine.js
// Local rule-based intent engine — pure (no browser APIs), runs under `node --test`.
// Produces {kind: execute|clarify|dismiss|unknown, intent, confidence, parameters, response, awaiting}.
// The Gemini path (module 6) returns this same contract, so executors never care which brain ran.

import { CONFIDENCE, INTENT_LABELS } from './constants.js';

const FORMATS = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'mp3', 'wav', 'mp4', 'webm'];
const FORMAT_SET = new Set(FORMATS);
const FILE_TYPES = ['pdf', 'image', 'audio', 'video'];

const YES_RE = /^(?:yes|yeah|yep|yup|correct|right|sure|ok|okay|haan|han|bilkul|ji haan|do it|go ahead|karo|chalo|bilkul karo)$/;
const NO_RE = /^(?:no|nope|cancel|nahi|na|rehne do|forget it|stop|rehne do)$/;
const AGAIN_RE = /^(?:again|do it again|same thing|phir se|dobara|repeat)$/;
const SMALLER_RE = /^(?:make\s+)?(?:it|this|that|wo|yeh|ise|usay)?\s*(?:smaller|shorter|lite|chota|chhota)\s*(?:karo|banao)?$/;

function normalize(t) {
  return String(t || '')
    .replace(/\u200c/g, '') // ZWNJ common in Urdu text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isShort(t) {
  return t.split(' ').length <= 8;
}

function extractTarget(text) {
  let m = text.match(/\b(?:to|into|in|mein|may)\s+(?:a\s+|an\s+)?(pdf|png|jpe?g|webp|mp3|wav|mp4|webm)\b/);
  if (m) return m[1];
  m = text.match(/\b(pdf|png|jpe?g|webp|mp3|wav|mp4|webm)\s+(?:mein|may|main)\b/);
  if (m) return m[1];
  return null;
}

function extractSource(text) {
  if (/\b(?:image|images|photo|photos|picture|pictures|screenshot|screenshots)\b/.test(text)) return 'image';
  if (/\b(?:audio|song|songs|music|sound|sounds)\b/.test(text)) return 'audio';
  if (/\b(?:video|videos|clip|clips|movie|movies)\b/.test(text)) return 'video';
  if (/\b(?:pdf|document|documents|doc|docx)\b/.test(text)) return 'document';
  return null;
}

/* Query hiding in a search phrase: "search my files for invoice",
   "find invoice", "search for tax records". Returns null when the utterance
   only names the dataset ("search my files") so the engine still asks. */
function extractSearchQuery(text) {
  let m = text.match(/\b(?:search|find|lookup|look up|dhundo|talaash)\b[\s\S]*?\bfor\s+(.+)$/);
  if (m) {
    const q = m[1].trim();
    if (q) return q;
  }
  m = text.match(
    /\b(?:search|find|lookup|look up|dhundo|talaash)\s+(?:my\s+|the\s+|all\s+)?(?:files|documents|pdfs|images|stuff|anything|recent\s+files)?\s*(.+)$/
  );
  if (m) {
    const q = m[1].trim();
    if (q && q.length >= 2 && !/^(?:files|documents|pdfs|images|recent files|for|my|the|all)$/.test(q)) return q;
  }
  return null;
}

/* Each rule: intent + [regex, score] pairs; best matching pair wins per intent. */
const RULES = [
  { intent: 'NAVIGATE_TO_PDF', match: [
    [/take me to (?:the )?pdf/, 0.95],
    [/(?:show|display|open|give me)\s+(?:me\s+)?(?:the\s+)?pdf\s+(?:tools|options|section|page|workspace|hub)\b/, 0.93],
    [/(?:go|jump|head|navigate) to (?:the )?pdf/, 0.93],
    [/pdf\s+(?:tools|options|section|page|workspace|hub)\b/, 0.9],
    [/(?:show|display|open)\s+(?:me\s+)?(?:the\s+)?pdf\b/, 0.9],
    [/pdf\s+(?:kholo|khola|kholna|khol do|dikhao)\b/, 0.95],
    [/(?:mera|mere|apna|ye|yeh)\s+pdf\s+(?:bhi\s+)?(?:kholo|dikhao)\b/, 0.95],
    [/open (?:the )?pdf\b/, 0.85],
    [/پی\s*ڈی\s*ایف|پیڈی\s*ایف/, 0.9],
    [/^pdf$/, 0.85] // voice shortcut: bare "pdf"
  ]},
  { intent: 'NAVIGATE_TO_IMAGE', match: [
    [/(?:show|display|open|give me)\s+(?:me\s+)?(?:the\s+)?image\s+(?:tools|converter|enhancer|section|page|hub)\b/, 0.93],
    [/(?:go|jump|head) to (?:the )?image/, 0.92],
    [/image\s+(?:tools|converter|enhancer|section|hub)\b/, 0.9],
    [/image\s+(?:kholo|khola|dikhao)\b/, 0.95],
    [/تصویر\s*(?:کھولو|دکھاو)/, 0.9],
    [/^images?$/, 0.85] // voice shortcut: bare "image"
  ]},
  { intent: 'NAVIGATE_TO_VIDEO', match: [
    [/(?:show|display|open)\s+(?:me\s+)?(?:the\s+)?video\s+(?:tools|converter|section|page|hub)\b/, 0.93],
    [/video\s+(?:tools|converter|section|hub)\b/, 0.9],
    [/video\s+(?:kholo|khola|dikhao)\b/, 0.95],
    [/ویڈیو\s*(?:کھولو|دکھاو)/, 0.9],
    [/^videos?$/, 0.85] // voice shortcut: bare "video"
  ]},
  { intent: 'NAVIGATE_TO_AUDIO', match: [
    [/(?:show|display|open)\s+(?:me\s+)?(?:the\s+)?audio\s+(?:tools|converter|section|page|hub)\b/, 0.93],
    [/audio\s+(?:tools|converter|section|hub)\b/, 0.9],
    [/audio\s+(?:kholo|khola|dikhao)\b/, 0.95],
    [/آڈیو\s*(?:کھولو|دکھاو)/, 0.9],
    [/^audio$/, 0.85] // voice shortcut: bare "audio"
  ]},
  { intent: 'NAVIGATE_TO_MEDIA', match: [
    [/(?:open|show|go to)\s+(?:the\s+)?media\s+(?:tools|hub|section|page)\b/, 0.92],
    [/media\s+(?:tools|hub)\b/, 0.88]
  ]},
  { intent: 'NAVIGATE_TO_HOME', match: [
    [/(?:go|take me|head) home\b/, 0.92],
    [/(?:open|show)\s+(?:the\s+)?home\s+page\b/, 0.9],
    [/home\s+(?:page\s+)?(?:kholo|dikhao)/, 0.9],
    [/\bghar\s+(?:jao|jana|wapis|chale)\b/, 0.9], // Roman Urdu: "ghar jao"
    [/^home$/, 0.85] // voice shortcut: bare "home"
  ]},
  { intent: 'OPEN_DASHBOARD', match: [
    [/(?:open|show|go to|take me to)\s+(?:the\s+)?(?:my\s+)?dashboard\b/, 0.93],
    [/dashboard\s+(?:kholo|khola|dikhao)\b/, 0.95],
    [/(?:mera|mere)\s+dashboard\s+(?:kholo|dikhao)/, 0.95],
    [/ڈیش\s*بورڈ/, 0.9],
    [/^dashboard$/, 0.9] // voice shortcut: bare "dashboard"
  ]},
  { intent: 'OPEN_HISTORY', match: [
    [/(?:show|open|display|give me)\s+(?:me\s+)?(?:my\s+)?(?:recent|conversion|file|activity|processing)\s+(?:files|history|list)\b/, 0.9],
    [/(?:show|open|display)\s+(?:me\s+)?(?:my\s+)?history\b/, 0.9],
    [/(?:conversion|file)\s+history\b/, 0.9],
    [/recent\s+files\b/, 0.88],
    [/(?:last|previous)\s+(?:files|conversions)\b/, 0.86],
    [/(?:history|recent files)\s+(?:kholo|dikhao)\b/, 0.92],
    [/mer[ie]\s+(?:recent files|files|history)\s+dikhao/, 0.92],
    [/ہیسٹری|تاریخ\s+دکھاو/, 0.88],
    [/^history$/, 0.9] // voice shortcut: bare "history"
  ]},
  { intent: 'OPEN_OMNIVOICE', match: [
    [/(?:open|show|start|launch|kholo|khola|khol do|dikhao)\s+(?:the\s+)?(?:omni\s*voice|voice\s+assistant|omni\s+assistant|assistant)\b/, 0.93],
    [/(?:omni\s*voice|voice\s+assistant|omni\s+assistant)\s+(?:kholo|khola|dikhao|start|open)\b/, 0.95],
    [/(?:mera|mere|apna)\s+(?:omni\s*voice|voice assistant)\s+(?:kholo|dikhao)/, 0.95],
    [/وائس\s*(?:ایسنسٹنٹ|اسسٹنٹ)\s*(?:کھولو|دکھاو)/, 0.93],
    [/آواز\s*(?:مددگار|ایسنسٹنٹ)\s*(?:کھولو|دکھاو)/, 0.9],
    [/^omni ?voice$/, 0.92],
    [/^assistant$/, 0.85] // voice shortcut: bare "assistant"
  ]},
  { intent: 'OPEN_VOICE_HISTORY', match: [
    [/(?:show|open|display|give me)\s+(?:me\s+)?(?:my\s+)?(?:chat|conversation|voice|previous|old|purani|pichli)\s+(?:history|conversations|chats|list)\b/, 0.93],
    [/(?:chat|conversation|voice)\s+(?:history|conversations)\b/, 0.92],
    [/(?:chat|conversation|voice)\s+(?:history|conversations)\s+(?:kholo|dikhao)\b/, 0.95],
    [/(?:previous|purani|pichli|old)\s+(?:conversations|chats|baatein|talk)\b/, 0.9],
    [/(?:conversations|chats)\s+(?:dikhao|kholo)\b/, 0.92],
    [/چیٹ\s*ہسٹری|گفتگو\s*(?:دکھاو|کھولو)/, 0.9],
    [/^chat history$/, 0.9] // voice shortcut: bare "chat history"
  ]},
  { intent: 'OPEN_SETTINGS', match: [
    [/(?:open|show|go to|take me to|kholo|khola|dikhao)\s+(?:the\s+)?(?:app\s+|voice\s+|audio\s+|system\s+)?settings\b/, 0.93],
    [/settings\s+(?:kholo|khola|dikhao|page)\b/, 0.95],
    [/سیٹنگ\s*(?:کھولو|دکھاو)/, 0.9],
    [/^settings$/, 0.9] // voice shortcut: bare "settings"
  ]},
  { intent: 'SUMMARIZE_DOCUMENT', match: [
    [/\bsummar(?:y|ies|ise|ize|izing|ised|ized)\b/, 0.9],
    [/(?:is|ye|yeh)\s+(?:document|pdf|file)\s+ka\s+(?:summary|summarize)\b/, 0.93],
    [/خلاصہ/, 0.9]
  ]},
  { intent: 'EXPLAIN_DOCUMENT', match: [
    [/\bexplain\b/, 0.88],
    [/\bsamjha(?:o|do)\b|\bsamajhao\b/, 0.9],
    [/آسان\s*انگریزی\s*میں\s*سمجھاؤ/, 0.92]
  ]},
  { intent: 'FIND_KEY_POINTS', match: [
    [/\b(?:find|show|get)\s+(?:the\s+)?(?:important|key|main)\s+(?:points|information|ideas)\b/, 0.9],
    [/\b(?:important|key)\s+points\b/, 0.86],
    [/\b(?:ahem|asas)\s+points\b/, 0.88]
  ]},
  { intent: 'EXTRACT_KEY_INFO', match: [
    [/\bextract\s+(?:the\s+)?(?:key\s+|important\s+)?(?:info|information|details|facts)\b/, 0.92]
  ]},
  { intent: 'GENERATE_MCQS', match: [
    [/\b(?:generate|make|create|write|banao)\s+(?:\d+|five|ten|some\s+)?(?:mcqs?|multiple\s+choice(?:\s+questions?)?)\b/, 0.93],
    [/\bmcqs?\b/, 0.85]
  ]},
  { intent: 'CONVERT_FILE', match: [
    [/\b(?:convert|conversion|transform)\b/, 0.72],
    [/convert\s+(?:karo|karna|kar do|karna hai)\b/, 0.88],
    [/\bbadal\s+(?:do|na|na hai)\b|\btabdeel\b/, 0.88],
    [/تبدیل\s*کرو/, 0.9]
  ]},
  { intent: 'COMPRESS_FILE', match: [
    [/\bcompress\b/, 0.9],
    [/\bshrink\b|\boptimi[sz]e\b|\breduce\s+(?:the\s+)?size\b/, 0.88],
    [/\b(?:make\s+it\s+)?smaller\b/, 0.85],
    [/compress\s+(?:karo|karna|kar do)\b/, 0.92],
    [/(?:chota|chhota|smaller)\s+(?:karo|banao)\b/, 0.9],
    [/چھوٹا|کم\s*کرو/, 0.88]
  ]},
  { intent: 'READ_DOCUMENT', match: [
    [/\bread\s+(?:this|that|it|the|my)\b/, 0.9],
    [/\bread\s+(?:it\s+)?(?:aloud|out\s+loud)\b/, 0.92],
    [/\bparh\s+(?:do|o|lo|do)\b|\bparh do\b/, 0.9],
    [/پڑھو|پڑھ دو/, 0.9]
  ]},
  { intent: 'SEARCH_FILES', match: [
    [/\b(?:search|find|lookup|look up)\s+(?:for\s+)?(?:my\s+)?(?:files|documents|pdfs|images|recent|stuff|anything)\b/, 0.9],
    [/\b(?:search|find|lookup|look up|dhundo|talaash)\b/, 0.72]
  ]},
  { intent: 'SHOW_HELP', match: [
    [/\bwhat can you do\b|\bwhat can i say\b|\bwhat are you\b/, 0.93],
    [/\bhow (?:does|do) (?:this|you|it) work\b|\bcommands?\b|\bfeatures?\b/, 0.9],
    [/\bhow many tools\b|\bkitne tools\b|\bhow many features\b/, 0.92],
    [/\bhelp\b|\bkya kar sakte\b|\btum kya kar sakte\b|\bmaddad\b/, 0.88],
    [/مدد|کیا\s*کر\s*سکتے/, 0.9],
    [/\b(?:hello|hi|hey|salam|assalam)\b/, 0.85]
  ]},
  { intent: 'CLEAR_CONVERSATION', match: [
    [/\b(?:clear|reset|wipe|delete)\s+(?:the\s+)?(?:conversation|chat|history|messages)\b/, 0.9],
    [/\bbat\s+khatam\s+karo\b/, 0.9],
    [/گفتگو\s*ختم/, 0.88]
  ]}
];

function scoreRules(text) {
  const scores = new Map();
  for (const rule of RULES) {
    let best = 0;
    for (const [re, s] of rule.match) {
      if (re.test(text) && s > best) best = s;
    }
    if (best > 0) scores.set(rule.intent, Math.max(scores.get(rule.intent) || 0, best));
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1]);
}

/* Shared post-processing: fills parameters, decides execute vs clarify. */
function finalize(intent, baseParams, text, rawText, score, context) {
  const params = { ...baseParams };

  if (intent === 'CONVERT_FILE') {
    const target = extractTarget(text);
    if (target) params.targetFormat = target;
    if (!params.sourceType) {
      const s = extractSource(text);
      if (s) params.sourceType = s;
    }
    if (!params.targetFormat) {
      return {
        kind: 'clarify', intent, parameters: params, confidence: score,
        response: 'Which format should I convert to — PDF, PNG, JPG, WebP, MP3, WAV, MP4 or WebM?',
        awaiting: { kind: 'convert-target', intent, params }
      };
    }
    return { kind: 'execute', intent, parameters: params, confidence: 0.95, awaiting: null };
  }

  if (intent === 'COMPRESS_FILE') {
    if (!params.sourceType) {
      const s = extractSource(text);
      if (s) params.sourceType = s;
    }
    if (!params.sourceType) {
      return {
        kind: 'clarify', intent, parameters: params, confidence: score,
        response: 'Which file type — PDF, image, audio or video?',
        awaiting: { kind: 'file-type', intent, params }
      };
    }
    return { kind: 'execute', intent, parameters: params, confidence: 0.9, awaiting: null };
  }

  if (intent === 'SEARCH_FILES') {
    if (!params.q) {
      const q = extractSearchQuery(text);
      if (q) params.q = q;
    }
    if (!params.q) {
      return {
        kind: 'clarify', intent, parameters: params, confidence: score,
        response: 'What should I search for? Say a word like “invoice”.',
        awaiting: { kind: 'search-query', intent, params }
      };
    }
    return { kind: 'execute', intent, parameters: params, confidence: 0.9, awaiting: null };
  }

  if (intent === 'CLEAR_CONVERSATION') {
    return {
      kind: 'clarify', intent, parameters: params, confidence: score,
      response: 'Clear the whole conversation? Say yes to confirm.',
      awaiting: { kind: 'confirm', intent, params }
    };
  }

  if (intent === 'SHOW_HELP') {
    if (/\bhow many tools\b|\bkitne tools\b/.test(text)) params.topic = 'tools';
    else if (/\b(?:hello|hi|hey|salam|assalam)\b/.test(text)) params.topic = 'greeting';
    return { kind: 'execute', intent, parameters: params, confidence: score, awaiting: null };
  }

  if (intent === 'NAVIGATE_TO_IMAGE') {
    const m = text.match(/image\s+(converter|enhancer)/);
    if (m) params.sub = m[1];
    return { kind: 'execute', intent, parameters: params, confidence: score, awaiting: null };
  }

  return { kind: 'execute', intent, parameters: params, confidence: score, awaiting: null };
}

const UNKNOWN_RESPONSE =
  'I didn’t understand that. Try: “open PDF tools”, “compress this video”, ' +
  '“summarize my document”, “show recent files”, or “what can you do”.';

/**
 * @param {string} rawText — user utterance (speech transcript or typed input)
 * @param {{lastIntent?: string, lastParams?: object, awaiting?: object}} context
 */
export function interpret(rawText, context = {}) {
  const text = normalize(rawText);
  const awaiting = context.awaiting || null;

  if (!text) {
    return { kind: 'unknown', intent: null, confidence: 0, parameters: {}, response: 'I didn’t catch that — try again or type below.', awaiting: null };
  }

  // ---- 1) resolve a pending question first ----
  if (awaiting) {
    if (YES_RE.test(text)) {
      if (awaiting.kind === 'confirm') {
        return { kind: 'execute', intent: awaiting.intent, parameters: awaiting.params || {}, confidence: 0.95, response: 'Confirmed.', confirmed: true, awaiting: null };
      }
      // yes to a still-incomplete request repeats the question
      if (awaiting.kind === 'convert-target') {
        return { kind: 'clarify', intent: awaiting.intent, parameters: awaiting.params || {}, confidence: 0.7,
          response: 'Which format should I convert to — PDF, PNG, JPG, WebP, MP3, WAV, MP4 or WebM?', awaiting };
      }
      if (awaiting.kind === 'file-type') {
        return { kind: 'clarify', intent: awaiting.intent, parameters: awaiting.params || {}, confidence: 0.7,
          response: 'Which file type — PDF, image, audio or video?', awaiting };
      }
      if (awaiting.kind === 'search-query') {
        return { kind: 'clarify', intent: awaiting.intent, parameters: awaiting.params || {}, confidence: 0.7,
          response: 'What should I search for? Say a word like “invoice”.', awaiting };
      }
    }
    if (NO_RE.test(text)) {
      return { kind: 'dismiss', intent: null, confidence: 0, parameters: {}, response: 'Okay — cancelled.', awaiting: null };
    }
    if (awaiting.kind === 'convert-target') {
      const target = extractTarget(text) || (FORMAT_SET.has(text) ? text : null);
      if (target) {
        const params = { ...(awaiting.params || {}), targetFormat: target };
        if (!params.sourceType) {
          const s = extractSource(text);
          if (s) params.sourceType = s;
        }
        return { kind: 'execute', intent: 'CONVERT_FILE', parameters: params, confidence: 0.92, awaiting: null };
      }
    }
    if (awaiting.kind === 'file-type') {
      const src = extractSource(text) || (FILE_TYPES.includes(text) ? (text === 'pdf' ? 'document' : text) : null);
      if (src) {
        const params = { ...(awaiting.params || {}), sourceType: src };
        return { kind: 'execute', intent: awaiting.intent, parameters: params, confidence: 0.9, awaiting: null };
      }
    }
    if (awaiting.kind === 'search-query' && !/\b(?:search|find|lookup)\b/.test(text)) {
      return { kind: 'execute', intent: 'SEARCH_FILES', parameters: { q: rawText.trim() }, confidence: 0.9, awaiting: null };
    }
  }

  // ---- 2) short follow-ups inherit the previous task ----
  if (context.lastIntent && isShort(text)) {
    if (SMALLER_RE.test(text) && (context.lastIntent === 'COMPRESS_FILE' || context.lastIntent === 'CONVERT_FILE')) {
      // only carry params the new intent accepts: COMPRESS_FILE takes
      // sourceType, so a previous convert's targetFormat would be blocked by
      // the registry schema as param-not-allowed.
      const carry = context.lastIntent === 'CONVERT_FILE'
        ? (context.lastParams?.sourceType ? { sourceType: context.lastParams.sourceType } : {})
        : { ...(context.lastParams || {}) };
      return finalize('COMPRESS_FILE', carry, text, rawText, 0.9, context);
    }
    if (AGAIN_RE.test(text)) {
      return finalize(context.lastIntent, { ...(context.lastParams || {}) }, text, rawText, 0.9, context);
    }
  }

  // ---- 3) score the rule table ----
  const ranked = scoreRules(text);
  if (!ranked.length) {
    return { kind: 'unknown', intent: null, confidence: 0, parameters: {}, response: UNKNOWN_RESPONSE, awaiting: null };
  }

  const [topIntent, topScore] = ranked[0];

  // execute-eligible band: ambiguity check between strong candidates
  const strong = ranked.filter(([, s]) => s >= CONFIDENCE.EXECUTE);
  if (strong.length >= 2 && strong[0][1] - strong[1][1] < CONFIDENCE.AMBIGUITY_GAP && strong[0][1] < 0.92) {
    const a = INTENT_LABELS[strong[0][0]];
    const b = INTENT_LABELS[strong[1][0]];
    return {
      kind: 'clarify', intent: null, confidence: strong[0][1], parameters: {},
      response: `Did you mean “${a}” or “${b}”?`,
      awaiting: null
    };
  }

  if (topScore >= CONFIDENCE.EXECUTE) {
    return finalize(topIntent, {}, text, rawText, topScore, context);
  }

  if (topScore >= CONFIDENCE.CLARIFY) {
    // parameter-hungry intents go straight to their specific question
    if (topIntent === 'CONVERT_FILE' || topIntent === 'SEARCH_FILES') {
      return finalize(topIntent, {}, text, rawText, topScore, context);
    }
    return {
      kind: 'clarify', intent: topIntent, confidence: topScore, parameters: {},
      response: `Just to confirm — ${INTENT_LABELS[topIntent]}? Say yes or no.`,
      awaiting: { kind: 'confirm', intent: topIntent, params: {} }
    };
  }

  return { kind: 'unknown', intent: null, confidence: topScore, parameters: {}, response: UNKNOWN_RESPONSE, awaiting: null };
}
