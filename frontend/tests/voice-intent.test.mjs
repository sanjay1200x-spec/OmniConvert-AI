// language: JavaScript (ESM), file: frontend/tests/voice-intent.test.mjs
// Intent engine gate — run: npm test  (node --test tests/)

import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret } from '../src/voice/intentEngine.js';
import { resolveRoute } from '../src/voice/constants.js';

const exec = (text, ctx = {}) => interpret(text, ctx);

test('three paraphrases of "open PDF tools" collapse to one intent', () => {
  for (const t of ['Open PDF tools.', 'Show me PDF options.', 'Take me to the PDF section.']) {
    const r = exec(t);
    assert.equal(r.kind, 'execute', `${t} → ${r.kind}`);
    assert.equal(r.intent, 'NAVIGATE_TO_PDF', t);
    assert.ok(r.confidence >= 0.78, `${t} confidence ${r.confidence}`);
  }
});

test('navigation intents resolve to their routes', () => {
  assert.equal(exec('Open image converter.').intent, 'NAVIGATE_TO_IMAGE');
  assert.equal(exec('Open image converter.').parameters.sub, 'converter');
  assert.equal(exec('Open video tools.').intent, 'NAVIGATE_TO_VIDEO');
  assert.equal(exec('Open audio tools.').intent, 'NAVIGATE_TO_AUDIO');
  assert.equal(exec('Open my dashboard.').intent, 'OPEN_DASHBOARD');
});

test('convert extracts target format and source type', () => {
  const r = exec('Convert my document into PDF.');
  assert.equal(r.kind, 'execute');
  assert.equal(r.intent, 'CONVERT_FILE');
  assert.equal(r.parameters.targetFormat, 'pdf');
  assert.equal(r.parameters.sourceType, 'document');

  const img = exec('Convert this image into PNG.');
  assert.equal(img.parameters.targetFormat, 'png');
  assert.equal(img.parameters.sourceType, 'image');
});

test('convert without a target asks a clarification question', () => {
  const r = exec('Convert this document');
  assert.equal(r.kind, 'clarify');
  assert.equal(r.awaiting.kind, 'convert-target');
  // follow-up supplies the missing format
  const r2 = exec('to pdf', { awaiting: r.awaiting });
  assert.equal(r2.kind, 'execute');
  assert.equal(r2.parameters.targetFormat, 'pdf');
});

test('compress resolves with source, or asks which file type', () => {
  const v = exec('Compress this video.');
  assert.equal(v.kind, 'execute');
  assert.equal(v.intent, 'COMPRESS_FILE');
  assert.equal(v.parameters.sourceType, 'video');

  const bare = exec('Compress it');
  assert.equal(bare.kind, 'clarify');
  assert.equal(bare.awaiting.kind, 'file-type');
  const after = exec('audio', { awaiting: bare.awaiting });
  assert.equal(after.kind, 'execute');
  assert.equal(after.parameters.sourceType, 'audio');
});

test('summarize / read / history / help all execute', () => {
  assert.equal(exec('Summarize my document.').intent, 'SUMMARIZE_DOCUMENT');
  assert.equal(exec('Read this document aloud.').intent, 'READ_DOCUMENT');
  assert.equal(exec('Show my recent files.').intent, 'OPEN_HISTORY');
  assert.equal(exec('Open my conversion history.').intent, 'OPEN_HISTORY');
  assert.equal(exec('What can you do?').intent, 'SHOW_HELP');
  const tools = exec('How many tools are available?');
  assert.equal(tools.intent, 'SHOW_HELP');
  assert.equal(tools.parameters.topic, 'tools');
});

test('document-assist intents from spec §9 resolve', () => {
  assert.equal(exec('Explain this PDF in simple English.').intent, 'EXPLAIN_DOCUMENT');
  assert.equal(exec('Find important points.').intent, 'FIND_KEY_POINTS');
  assert.equal(exec('Generate five MCQs.').intent, 'GENERATE_MCQS');
  assert.equal(exec('Extract important information.').intent, 'EXTRACT_KEY_INFO');
});

test('Roman Urdu commands resolve', () => {
  assert.equal(exec('pdf tools kholo').intent, 'NAVIGATE_TO_PDF');
  assert.equal(exec('meri recent files dikhao').intent, 'OPEN_HISTORY');
  assert.equal(exec('is document ka summary do').intent, 'SUMMARIZE_DOCUMENT');
  const c = exec('image ko png mein convert karo');
  assert.equal(c.intent, 'CONVERT_FILE');
  assert.equal(c.parameters.targetFormat, 'png');
  assert.equal(c.parameters.sourceType, 'image');
  const comp = exec('video compress karo');
  assert.equal(comp.intent, 'COMPRESS_FILE');
  assert.equal(comp.parameters.sourceType, 'video');
});

test('Urdu script commands resolve', () => {
  assert.equal(exec('پی ڈی ایف کھولو').intent, 'NAVIGATE_TO_PDF');
  assert.equal(exec('خلاصہ دو').intent, 'SUMMARIZE_DOCUMENT');
});

test('follow-up "make it smaller" inherits compression context', () => {
  const r = exec('make it smaller', {
    lastIntent: 'COMPRESS_FILE',
    lastParams: { sourceType: 'pdf' }
  });
  assert.equal(r.kind, 'execute');
  assert.equal(r.intent, 'COMPRESS_FILE');
  assert.equal(r.parameters.sourceType, 'pdf');
});

test('"again" re-runs the previous task', () => {
  const r = exec('again', { lastIntent: 'OPEN_HISTORY', lastParams: {} });
  assert.equal(r.kind, 'execute');
  assert.equal(r.intent, 'OPEN_HISTORY');
});

test('clear conversation requires confirmation, yes executes', () => {
  const ask = exec('Clear the conversation.');
  assert.equal(ask.kind, 'clarify');
  assert.equal(ask.awaiting.kind, 'confirm');
  const yes = exec('yes', { awaiting: ask.awaiting });
  assert.equal(yes.kind, 'execute');
  assert.equal(yes.intent, 'CLEAR_CONVERSATION');
  assert.equal(yes.confirmed, true);
  const no = exec('no', { awaiting: ask.awaiting });
  assert.equal(no.kind, 'dismiss');
});

test('search without a query asks, then takes the next utterance as query', () => {
  const ask = exec('search files');
  assert.equal(ask.kind, 'clarify');
  assert.equal(ask.awaiting.kind, 'search-query');
  const r = exec('invoice', { awaiting: ask.awaiting });
  assert.equal(r.kind, 'execute');
  assert.equal(r.parameters.q, 'invoice');
});

test('voice shortcuts — bare one-word commands resolve', () => {
  assert.equal(exec('dashboard').intent, 'OPEN_DASHBOARD');
  assert.equal(exec('history').intent, 'OPEN_HISTORY');
  assert.equal(exec('pdf').intent, 'NAVIGATE_TO_PDF');
  assert.equal(exec('video').intent, 'NAVIGATE_TO_VIDEO');
  assert.equal(exec('home').intent, 'NAVIGATE_TO_HOME');
});

test('assistant workspace intents resolve (OmniVoice / chat history / settings)', () => {
  assert.equal(exec('Open OmniVoice.').intent, 'OPEN_OMNIVOICE');
  assert.equal(exec('open omnivoice').intent, 'OPEN_OMNIVOICE');
  assert.equal(exec('Open the assistant.').intent, 'OPEN_OMNIVOICE');
  assert.equal(exec('omni voice kholo').intent, 'OPEN_OMNIVOICE');
  assert.equal(exec('وائس ایسنسٹنٹ کھولو').intent, 'OPEN_OMNIVOICE');
  assert.equal(exec('Show my chat history.').intent, 'OPEN_VOICE_HISTORY');
  assert.equal(exec('meri chat history dikhao').intent, 'OPEN_VOICE_HISTORY');
  assert.equal(exec('Go to settings.').intent, 'OPEN_SETTINGS');
  assert.equal(exec('settings kholo').intent, 'OPEN_SETTINGS');
  assert.equal(exec('settings').intent, 'OPEN_SETTINGS');
});

test('workspace intents resolve to their routes', () => {
  assert.equal(resolveRoute('OPEN_OMNIVOICE'), '/omni-voice');
  assert.equal(resolveRoute('OPEN_VOICE_HISTORY'), '/voice-history');
  assert.equal(resolveRoute('OPEN_SETTINGS'), '/voice-settings');
});

test('unknown input returns an honest unknown, not a fake action', () => {
  const r = exec('make me a sandwich');
  assert.equal(r.kind, 'unknown');
  assert.equal(r.intent, null);
  assert.ok(/didn’t understand/i.test(r.response));
});

test('empty input is handled', () => {
  const r = exec('   ');
  assert.equal(r.kind, 'unknown');
});
