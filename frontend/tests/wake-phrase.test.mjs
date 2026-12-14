// language: JavaScript (ESM), file: frontend/tests/wake-phrase.test.mjs
// Wake-word matcher gate — run: npm test  (node --test tests/)

import test from 'node:test';
import assert from 'node:assert/strict';
import { splitWakePhrase } from '../src/voice/wakePhrase.js';

test('bare wake phrase fires with empty remainder', () => {
  for (const t of ['Hey Omni', 'hey omni', 'HI OMNI', 'hello omni', 'ok omni', 'heyomni']) {
    const r = splitWakePhrase(t);
    assert.equal(r.woke, true, t);
    assert.equal(r.remainder, '', `${t} remainder`);
  }
});

test('wake + command carries the command through', () => {
  const r = splitWakePhrase('hey omni, open pdf tools');
  assert.equal(r.woke, true);
  assert.equal(r.remainder, 'open pdf tools');

  const r2 = splitWakePhrase('Hey Omni convert this image into PNG');
  assert.equal(r2.woke, true);
  assert.equal(r2.remainder, 'convert this image into PNG');

  const r3 = splitWakePhrase('okay omni. show my recent files');
  assert.equal(r3.woke, true);
  assert.equal(r3.remainder, 'show my recent files');
});

test('wake phrase with brand name variant', () => {
  const r = splitWakePhrase('hey omnivoice, what can you do?');
  assert.equal(r.woke, true);
  assert.equal(r.remainder, 'what can you do?');
});

test('mid-sentence mentions never wake', () => {
  for (const t of [
    'the omni convert site was down',
    'my friend is named omni',
    'convert this file to png', // contains "rt ... omni"? no — sanity
    'this omnivoice review is long',
    'hey, my omni pod broke'    // "hey" not directly followed by omni
  ]) {
    const r = splitWakePhrase(t);
    assert.equal(r.woke, false, t);
  }
});

test('empty and non-string input handled', () => {
  assert.deepEqual(splitWakePhrase(''), { woke: false, remainder: '' });
  assert.deepEqual(splitWakePhrase(null), { woke: false, remainder: '' });
  assert.deepEqual(splitWakePhrase(undefined), { woke: false, remainder: '' });
});

test('wake-only remainder keeps command casing', () => {
  const r = splitWakePhrase('Hey Omni, Summarize my document.');
  assert.equal(r.woke, true);
  assert.equal(r.remainder, 'Summarize my document.');
});
