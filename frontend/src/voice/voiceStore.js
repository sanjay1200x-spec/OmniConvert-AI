// language: JavaScript (ESM), file: frontend/src/voice/voiceStore.js
// Multi-conversation persistence: titled conversations in localStorage, with
// migration from the legacy flat message list. The Postgres path mirrors these
// exact shapes server-side. All reads are defensive — corrupt storage degrades
// to empty state, never to a crash.

const SETTINGS_KEY = 'oc_voice_settings';
const HISTORY_KEY = 'oc_voice_history'; // legacy flat list (pre-conversations)
const CONVOS_KEY = 'oc_voice_conversations';
const ACTIVE_KEY = 'oc_voice_active_conversation';

const MAX_MESSAGES = 50;   // per conversation
const MAX_CONVERSATIONS = 30;
const TITLE_MAX = 42;

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked — persistence is best-effort, never fatal */
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/* ---- settings (unchanged shape) ---- */

export function loadSettings(defaults) {
  const stored = safeRead(SETTINGS_KEY, {});
  return { ...defaults, ...(stored && typeof stored === 'object' ? stored : {}) };
}

export function saveSettings(settings) {
  safeWrite(SETTINGS_KEY, settings);
}

/* ---- conversations ---- */

export function makeConversation(messages = []) {
  const now = Date.now();
  return {
    id: `c-${now}-${Math.random().toString(36).slice(2, 8)}`,
    title: deriveTitle(messages),
    createdAt: now,
    updatedAt: now,
    messages: messages.slice(-MAX_MESSAGES)
  };
}

/** Title from the first user utterance; falls back to a neutral label. */
export function deriveTitle(messages) {
  const first = (Array.isArray(messages) ? messages : []).find(
    (m) => m && m.role === 'user' && String(m.text || '').trim()
  );
  if (!first) return 'New conversation';
  const text = String(first.text).replace(/\s+/g, ' ').trim();
  return text.length > TITLE_MAX ? `${text.slice(0, TITLE_MAX - 1)}…` : text;
}

/**
 * Load conversations, migrating the legacy flat history once so no existing
 * user loses their messages on upgrade.
 * @returns {{conversations: Array, activeId: string|null}}
 */
export function loadConversations() {
  let list = safeRead(CONVOS_KEY, []);
  if (!Array.isArray(list)) list = [];
  list = list.filter((c) => c && typeof c.id === 'string' && Array.isArray(c.messages));

  if (list.length === 0) {
    const legacy = safeRead(HISTORY_KEY, []);
    if (Array.isArray(legacy) && legacy.length > 0) {
      const convo = makeConversation(legacy);
      list = [convo];
      safeWrite(CONVOS_KEY, list);
      safeRemove(HISTORY_KEY); // migrated — don't keep two copies
      return { conversations: list, activeId: convo.id };
    }
  }

  let activeId = safeRead(ACTIVE_KEY, null);
  if (activeId && !list.some((c) => c.id === activeId)) activeId = null;
  return { conversations: list, activeId };
}

export function saveConversations(conversations) {
  const list = Array.isArray(conversations) ? conversations : [];
  // oldest-first order, newest kept when over the cap
  safeWrite(CONVOS_KEY, list.slice(-MAX_CONVERSATIONS));
}

export function saveActiveId(id) {
  if (id) safeWrite(ACTIVE_KEY, id);
  else safeRemove(ACTIVE_KEY);
}

/** Trim one conversation's message tail (called on every push). */
export function trimMessages(messages) {
  return Array.isArray(messages) ? messages.slice(-MAX_MESSAGES) : [];
}

export function clearStoredHistory() {
  // legacy key + active conversation messages live in the conversations list
  // now; this only exists for callers that want the legacy key gone.
  safeRemove(HISTORY_KEY);
}

export function clearAllStored() {
  safeRemove(CONVOS_KEY);
  safeRemove(ACTIVE_KEY);
  safeRemove(HISTORY_KEY);
}
