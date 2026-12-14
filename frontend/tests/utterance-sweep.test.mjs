// language: JavaScript (ESM), file: frontend/tests/utterance-sweep.test.mjs
// Spec sweep — every documented utterance through the engine in one pass.
// Run: npm test. Any row that fails is a spec phrase the engine misreads.

import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret } from '../src/voice/intentEngine.js';

/** [utterance, expected {kind, intent?, parameters?}, context?] */
const SWEEP = [
  // ---- spec §9: example voice commands ----
  ['Open PDF tools.', { kind: 'execute', intent: 'NAVIGATE_TO_PDF' }],
  ['Convert my document into PDF.', { kind: 'execute', intent: 'CONVERT_FILE', parameters: { targetFormat: 'pdf', sourceType: 'document' } }],
  ['Compress this video.', { kind: 'execute', intent: 'COMPRESS_FILE', parameters: { sourceType: 'video' } }],
  ['Summarize my document.', { kind: 'execute', intent: 'SUMMARIZE_DOCUMENT' }],
  ['Explain this PDF in simple English.', { kind: 'execute', intent: 'EXPLAIN_DOCUMENT' }],
  ['Find important points.', { kind: 'execute', intent: 'FIND_KEY_POINTS' }],
  ['Extract important information.', { kind: 'execute', intent: 'EXTRACT_KEY_INFO' }],
  ['Generate five MCQs.', { kind: 'execute', intent: 'GENERATE_MCQS' }],
  ['Read this document aloud.', { kind: 'execute', intent: 'READ_DOCUMENT' }],
  ['Search my files for invoice.', { kind: 'execute', intent: 'SEARCH_FILES', parameters: { q: 'invoice' } }],
  ['Open my dashboard.', { kind: 'execute', intent: 'OPEN_DASHBOARD' }],
  ['Show my recent files.', { kind: 'execute', intent: 'OPEN_HISTORY' }],
  ['What can you do?', { kind: 'execute', intent: 'SHOW_HELP' }],
  ['Clear the conversation.', { kind: 'clarify', intent: 'CLEAR_CONVERSATION' }],

  // ---- navigation paraphrases + sub-targets ----
  ['Show me PDF options.', { kind: 'execute', intent: 'NAVIGATE_TO_PDF' }],
  ['Take me to the PDF section.', { kind: 'execute', intent: 'NAVIGATE_TO_PDF' }],
  ['Open image converter.', { kind: 'execute', intent: 'NAVIGATE_TO_IMAGE', parameters: { sub: 'converter' } }],
  ['Open video tools.', { kind: 'execute', intent: 'NAVIGATE_TO_VIDEO' }],
  ['Open audio tools.', { kind: 'execute', intent: 'NAVIGATE_TO_AUDIO' }],
  ['Open the media hub.', { kind: 'execute', intent: 'NAVIGATE_TO_MEDIA' }],
  ['Go home.', { kind: 'execute', intent: 'NAVIGATE_TO_HOME' }],

  // ---- conversions, variants ----
  ['Convert this image into PNG.', { kind: 'execute', intent: 'CONVERT_FILE', parameters: { targetFormat: 'png', sourceType: 'image' } }],
  ['Convert to mp3', { kind: 'execute', intent: 'CONVERT_FILE', parameters: { targetFormat: 'mp3' } }],
  ['Transform this into webm', { kind: 'execute', intent: 'CONVERT_FILE', parameters: { targetFormat: 'webm' } }],
  ['Convert this document', { kind: 'clarify', intent: 'CONVERT_FILE' }], // missing target → asks

  // ---- compress variants ----
  ['Compress this PDF.', { kind: 'execute', intent: 'COMPRESS_FILE', parameters: { sourceType: 'document' } }],
  ['Optimize this image', { kind: 'execute', intent: 'COMPRESS_FILE', parameters: { sourceType: 'image' } }],
  ['Compress it', { kind: 'clarify', intent: 'COMPRESS_FILE' }], // no source → asks

  // ---- search ----
  ['Search my files', { kind: 'clarify', intent: 'SEARCH_FILES' }],
  ['Find invoice', { kind: 'execute', intent: 'SEARCH_FILES', parameters: { q: 'invoice' } }],
  ['Search for tax records', { kind: 'execute', intent: 'SEARCH_FILES', parameters: { q: 'tax records' } }],

  // ---- help / greeting ----
  ['How many tools are available?', { kind: 'execute', intent: 'SHOW_HELP', parameters: { topic: 'tools' } }],
  ['hello', { kind: 'execute', intent: 'SHOW_HELP', parameters: { topic: 'greeting' } }],
  ['What are you?', { kind: 'execute', intent: 'SHOW_HELP' }],

  // ---- context follow-ups (spec §11) ----
  ['make it smaller', { kind: 'execute', intent: 'COMPRESS_FILE', parameters: { sourceType: 'pdf' } },
    { lastIntent: 'COMPRESS_FILE', lastParams: { sourceType: 'pdf' } }],
  ['again', { kind: 'execute', intent: 'OPEN_HISTORY' }, { lastIntent: 'OPEN_HISTORY', lastParams: {} }],
  ['phir se', { kind: 'execute', intent: 'OPEN_HISTORY' }, { lastIntent: 'OPEN_HISTORY', lastParams: {} }],
  ['to pdf', { kind: 'execute', intent: 'CONVERT_FILE', parameters: { targetFormat: 'pdf' } },
    { awaiting: { kind: 'convert-target', intent: 'CONVERT_FILE', params: { sourceType: 'document' } } }],
  ['audio', { kind: 'execute', intent: 'COMPRESS_FILE', parameters: { sourceType: 'audio' } },
    { awaiting: { kind: 'file-type', intent: 'COMPRESS_FILE', params: {} } }],
  ['invoice', { kind: 'execute', intent: 'SEARCH_FILES', parameters: { q: 'invoice' } },
    { awaiting: { kind: 'search-query', intent: 'SEARCH_FILES', params: {} } }],
  ['yes', { kind: 'execute', intent: 'CLEAR_CONVERSATION' },
    { awaiting: { kind: 'confirm', intent: 'CLEAR_CONVERSATION', params: {} } }],
  ['no', { kind: 'dismiss' }, { awaiting: { kind: 'confirm', intent: 'CLEAR_CONVERSATION', params: {} } }],
  ['nahi', { kind: 'dismiss' }, { awaiting: { kind: 'confirm', intent: 'CLEAR_CONVERSATION', params: {} } }],

  // ---- Roman Urdu (spec §12.2) ----
  ['pdf tools kholo', { kind: 'execute', intent: 'NAVIGATE_TO_PDF' }],
  ['meri recent files dikhao', { kind: 'execute', intent: 'OPEN_HISTORY' }],
  ['image ko png mein convert karo', { kind: 'execute', intent: 'CONVERT_FILE', parameters: { targetFormat: 'png', sourceType: 'image' } }],
  ['video compress karo', { kind: 'execute', intent: 'COMPRESS_FILE', parameters: { sourceType: 'video' } }],
  ['is document ka summary do', { kind: 'execute', intent: 'SUMMARIZE_DOCUMENT' }],
  ['dashboard kholo', { kind: 'execute', intent: 'OPEN_DASHBOARD' }],
  ['mera dashboard dikhao', { kind: 'execute', intent: 'OPEN_DASHBOARD' }],
  ['chota karo', { kind: 'execute', intent: 'COMPRESS_FILE' }, { lastIntent: 'COMPRESS_FILE', lastParams: { sourceType: 'video' } }],
  ['banao mcqs', { kind: 'execute', intent: 'GENERATE_MCQS' }],
  ['kya kar sakte ho', { kind: 'execute', intent: 'SHOW_HELP' }],
  ['ghar jao', { kind: 'execute', intent: 'NAVIGATE_TO_HOME' }],

  // ---- Urdu script ----
  ['پی ڈی ایف کھولو', { kind: 'execute', intent: 'NAVIGATE_TO_PDF' }],
  ['خلاصہ دو', { kind: 'execute', intent: 'SUMMARIZE_DOCUMENT' }],
  ['ویڈیو کھولو', { kind: 'execute', intent: 'NAVIGATE_TO_VIDEO' }],
  ['تصویر کھولو', { kind: 'execute', intent: 'NAVIGATE_TO_IMAGE' }],
  ['ڈیش بورڈ کھولو', { kind: 'execute', intent: 'OPEN_DASHBOARD' }],

  // ---- voice shortcuts (spec §12.4) ----
  ['pdf', { kind: 'execute', intent: 'NAVIGATE_TO_PDF' }],
  ['image', { kind: 'execute', intent: 'NAVIGATE_TO_IMAGE' }],
  ['video', { kind: 'execute', intent: 'NAVIGATE_TO_VIDEO' }],
  ['audio', { kind: 'execute', intent: 'NAVIGATE_TO_AUDIO' }],
  ['history', { kind: 'execute', intent: 'OPEN_HISTORY' }],
  ['dashboard', { kind: 'execute', intent: 'OPEN_DASHBOARD' }],
  ['home', { kind: 'execute', intent: 'NAVIGATE_TO_HOME' }],

  // ---- assistant workspace pages ----
  ['Open OmniVoice.', { kind: 'execute', intent: 'OPEN_OMNIVOICE' }],
  ['Open the assistant.', { kind: 'execute', intent: 'OPEN_OMNIVOICE' }],
  ['Show my chat history.', { kind: 'execute', intent: 'OPEN_VOICE_HISTORY' }],
  ['Open conversation history', { kind: 'execute', intent: 'OPEN_VOICE_HISTORY' }],
  ['Go to settings.', { kind: 'execute', intent: 'OPEN_SETTINGS' }],
  ['omni voice kholo', { kind: 'execute', intent: 'OPEN_OMNIVOICE' }],
  ['settings kholo', { kind: 'execute', intent: 'OPEN_SETTINGS' }],
  ['settings', { kind: 'execute', intent: 'OPEN_SETTINGS' }],
  ['وائس ایسنسٹنٹ کھولو', { kind: 'execute', intent: 'OPEN_OMNIVOICE' }],
  ['سیٹنگ کھولو', { kind: 'execute', intent: 'OPEN_SETTINGS' }],

  // ---- honest unknowns / small talk that is NOT a command ----
  ['make me a sandwich', { kind: 'unknown' }],
  ['what is the weather in karachi', { kind: 'unknown' }],
  ['tell me a joke', { kind: 'unknown' }],
  ['   ', { kind: 'unknown' }]
];

test(`spec sweep — ${SWEEP.length} documented utterances`, () => {
  const misses = [];
  for (const [utterance, expected, ctx] of SWEEP) {
    const r = interpret(utterance, ctx || {});
    const okKind = r.kind === expected.kind;
    const okIntent = !expected.intent || r.intent === expected.intent;
    const okParams = !expected.parameters || Object.entries(expected.parameters)
      .every(([k, v]) => r.parameters && r.parameters[k] === v);
    if (!okKind || !okIntent || !okParams) {
      misses.push(
        `"${utterance}" → got ${r.kind}/${r.intent}/${JSON.stringify(r.parameters)}` +
        `, expected ${expected.kind}/${expected.intent || '-'}/${JSON.stringify(expected.parameters || {})}`
      );
    }
  }
  assert.deepEqual(misses, [], `spec-phrase misses:\n${misses.join('\n')}`);
});
