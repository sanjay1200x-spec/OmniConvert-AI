// language: JavaScript (ESM), file: frontend/src/voice/wakePhrase.js
// Pure wake-word matcher — no browser APIs, fully unit-tested.
// Prefix-only on purpose: "hey omni, open pdf tools" wakes AND carries the
// command; "the omni site was down" never wakes (no mid-sentence triggers).

const WAKE_RE = /^(?:hey|hi|hello|ok|okay)[\s.,!?;:]*omni(?:[\s-]*voice)?\b[\s.,!?;:]*/i;

/**
 * @param {string} raw transcript from a recognition pass
 * @returns {{woke: boolean, remainder: string}} remainder = command after the
 * wake phrase (empty string when the user only said the wake word)
 */
export function splitWakePhrase(raw) {
  const text = String(raw || '').trim();
  if (!text) return { woke: false, remainder: '' };
  const m = text.match(WAKE_RE);
  if (!m) return { woke: false, remainder: text };
  return { woke: true, remainder: text.slice(m[0].length).trim() };
}
