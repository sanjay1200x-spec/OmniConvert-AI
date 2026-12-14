// language: JavaScript (ESM), file: frontend/src/voice/AssistantProvider.jsx
// OmniVoice brain-loop: state machine, multi-conversation memory, speech I/O
// wiring, intent → allowlist validation → real executor. The Gemini backend
// slots in behind `interpretBrain` without touching anything below it.

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  VOICE_STATES, VOICE_DEFAULTS, SPEECH_AUTO_SPEAK_MAX
} from './constants.js';
import { interpret } from './intentEngine.js';
import { validateInterpretation, REGISTRY } from './actionRegistry.js';
import { runAction } from './actionExecutors.js';
import {
  loadSettings, saveSettings,
  loadConversations, saveConversations, saveActiveId,
  makeConversation, deriveTitle, trimMessages,
  clearAllStored
} from './voiceStore.js';
import useSpeechRecognition from './useSpeechRecognition.js';
import useSpeechSynthesis from './useSpeechSynthesis.js';
import useWakeWord from './useWakeWord.js';
import {
  interpretRemote, chatRemote, executeRemote,
  pullRemoteHistory, pushRemoteHistory, clearRemoteHistory,
  pullRemoteSettings, pushRemoteSettings
} from './voiceApi.js';
import { getUser } from '../lib/auth.js';
import { getRecent, getStats } from '../lib/files.js';

const VoiceContext = createContext(null);

const TRANSITIONS = {
  IDLE: ['LISTENING', 'PROCESSING', 'SPEAKING', 'ERROR'],
  LISTENING: ['PROCESSING', 'ERROR', 'IDLE'],
  PROCESSING: ['EXECUTING', 'SPEAKING', 'IDLE', 'ERROR', 'LISTENING'],
  EXECUTING: ['SPEAKING', 'IDLE', 'ERROR', 'LISTENING'],
  SPEAKING: ['IDLE', 'ERROR', 'LISTENING', 'PROCESSING'],
  ERROR: ['IDLE', 'LISTENING', 'PROCESSING']
};

let seq = 0;
function makeMessage(role, text, extra = {}) {
  seq += 1;
  return { id: `${Date.now()}-${seq}`, role, text, at: Date.now(), ...extra };
}

export default function AssistantProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;
  const [state, setStateRaw] = useState(VOICE_STATES.IDLE);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null); // {message, retry: 'mic'|'command'|null}
  const [settings, setSettings] = useState(() => loadSettings(VOICE_DEFAULTS));

  // conversations load once (includes legacy flat-history migration)
  const bootRef = useRef(null);
  if (bootRef.current === null) bootRef.current = loadConversations();
  const [conversations, setConversations] = useState(bootRef.current.conversations);
  const [activeId, setActiveIdRaw] = useState(bootRef.current.activeId);

  const stateRef = useRef(state);
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const activeIdRef = useRef(activeId);
  const contextRef = useRef({ lastIntent: null, lastParams: null, awaiting: null });
  const lastCommandRef = useRef('');
  const recApiRef = useRef({ start: () => false, stop: () => {}, pause: () => {}, resume: () => {} });

  const setState = useCallback((next) => {
    const prev = stateRef.current;
    if (next === prev) return;
    if (TRANSITIONS[prev] && TRANSITIONS[prev].includes(next)) {
      stateRef.current = next;
      setStateRaw(next);
    } else {
      // allow forced landing in ERROR from anywhere (real failures beat the map)
      if (next === VOICE_STATES.ERROR) {
        stateRef.current = next;
        setStateRaw(next);
      }
    }
  }, []);

  const setActive = useCallback((id) => {
    activeIdRef.current = id || null;
    setActiveIdRaw(id || null);
  }, []);

  // messages are derived from the open conversation — one source of truth
  const messages = useMemo(() => {
    const convo = conversations.find((c) => c.id === activeId);
    return convo ? convo.messages : [];
  }, [conversations, activeId]);

  const lastResponse = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return messages[i].text;
    }
    return null;
  }, [messages]);

  // ---- persistence (localStorage = primary, backend = cross-device backup) ----
  useEffect(() => { saveSettings(settings); }, [settings]);
  useEffect(() => { saveConversations(conversations); }, [conversations]);
  useEffect(() => { saveActiveId(activeId); }, [activeId]);

  // debounced pushes — fire-and-forget, server answers {db:false} when unconfigured.
  // The backend keeps ONE conversation per identity and PUT replaces it wholesale,
  // so only push while local has a single conversation: pushing the active one out
  // of many would destroy every other conversation's remote backup.
  useEffect(() => {
    if (conversations.length > 1) return undefined;
    const t = setTimeout(() => { pushRemoteHistory(messages); }, 1500);
    return () => clearTimeout(t);
  }, [messages, conversations.length]);
  useEffect(() => {
    const t = setTimeout(() => { pushRemoteSettings(settings); }, 1500);
    return () => clearTimeout(t);
  }, [settings]);

  // one-time pull on mount: remote fills in only what local hasn't got yet
  useEffect(() => {
    let alive = true;
    (async () => {
      const [remoteMsgs, remoteSettings] = await Promise.all([
        pullRemoteHistory(), pullRemoteSettings()
      ]);
      if (!alive) return;
      if (remoteSettings) {
        setSettings((prev) => (
          JSON.stringify(prev) === JSON.stringify(VOICE_DEFAULTS)
            ? { ...VOICE_DEFAULTS, ...remoteSettings }
            : prev
        ));
      }
      if (remoteMsgs && remoteMsgs.length && conversationsRef.current.length === 0) {
        const convo = makeConversation(
          remoteMsgs.map((m, i) => ({
            id: `remote-${i}-${m.at || Date.now()}`,
            role: m.role === 'assistant' ? 'assistant' : 'user',
            text: String(m.text || ''),
            intent: m.intent || undefined,
            at: typeof m.at === 'number' ? m.at : Date.now()
          }))
        );
        setConversations([convo]);
        setActive(convo.id);
      }
    })();
    return () => { alive = false; };
  }, [setActive]);

  /* guarantee an active conversation before the first message lands */
  const ensureActive = useCallback(() => {
    if (activeIdRef.current && conversationsRef.current.some((c) => c.id === activeIdRef.current)) {
      return activeIdRef.current;
    }
    const convo = makeConversation([]);
    activeIdRef.current = convo.id;
    setActiveIdRaw(convo.id);
    setConversations((prev) => (prev.some((c) => c.id === convo.id) ? prev : [...prev, convo]));
    return convo.id;
  }, []);

  const pushMessage = useCallback((role, text, extra) => {
    const id = ensureActive();
    const message = makeMessage(role, text, extra);
    setConversations((prev) => prev.map((c) => {
      if (c.id !== id) return c;
      const nextMessages = trimMessages([...c.messages, message]);
      return {
        ...c,
        messages: nextMessages,
        updatedAt: Date.now(),
        // title comes from the first user utterance of the conversation
        title: c.messages.length === 0 && role === 'user'
          ? deriveTitle([message])
          : c.title
      };
    }));
  }, [ensureActive]);

  // ---- conversation management (Chat History page + voice commands) ----
  const newConversation = useCallback(() => {
    setActive(null);
    contextRef.current = { lastIntent: null, lastParams: null, awaiting: null };
  }, [setActive]);

  const openConversation = useCallback((id) => {
    if (!conversationsRef.current.some((c) => c.id === id)) return;
    setActive(id);
    contextRef.current = { lastIntent: null, lastParams: null, awaiting: null };
  }, [setActive]);

  const deleteConversation = useCallback((id) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeIdRef.current === id) setActive(null);
  }, [setActive]);

  const clearAllConversations = useCallback(() => {
    setConversations([]);
    setActive(null);
    clearAllStored();
    clearRemoteHistory(); // best-effort remote wipe
    contextRef.current = { lastIntent: null, lastParams: null, awaiting: null };
  }, [setActive]);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // ---- TTS ----
  const synth = useSpeechSynthesis({
    enabled: settings.voiceEnabled,
    rate: settings.rate,
    volume: settings.volume,
    voiceName: settings.voiceName,
    lang: settings.language
  });

  const stopSpeaking = useCallback(() => {
    synth.stop();
    if (stateRef.current === VOICE_STATES.SPEAKING) setState(VOICE_STATES.IDLE);
  }, [synth, setState]);

  const speakIfDue = useCallback(async (text) => {
    const autoText = String(text || '');
    if (settings.voiceEnabled && synth.supported && autoText && autoText.length <= SPEECH_AUTO_SPEAK_MAX) {
      setState(VOICE_STATES.SPEAKING);
      await synth.speak(autoText);
    }
    setState(VOICE_STATES.IDLE);
  }, [settings.voiceEnabled, synth, setState]);

  /* Repeat the last assistant reply — speaks even with auto-speak toggled off. */
  const repeatLast = useCallback(async () => {
    if (!lastResponse) return;
    if (!synth.supported) {
      setError({ message: 'Speech synthesis isn’t available in this browser.', retry: null });
      setState(VOICE_STATES.ERROR);
      return;
    }
    synth.stop();
    setState(VOICE_STATES.SPEAKING);
    await synth.speak(lastResponse, true);
    if (stateRef.current === VOICE_STATES.SPEAKING) setState(VOICE_STATES.IDLE);
  }, [lastResponse, synth, setState]);

  // ---- clear ----
  // Empties the ACTIVE conversation and keeps its card (history shows a blank
  // conversation, not a fresh "New conversation" duplicate). The remote row is
  // a single per-identity snapshot, so it is only wiped when local mirrors it
  // exactly (one conversation) — never as a side effect of clearing one of many.
  const clearConversation = useCallback(() => {
    const id = activeIdRef.current;
    if (!id) return;
    setConversations((prev) => prev.map((c) => (
      c.id === id ? { ...c, messages: [], updatedAt: Date.now() } : c
    )));
    if (conversationsRef.current.length <= 1) clearRemoteHistory();
    contextRef.current = { lastIntent: null, lastParams: null, awaiting: null };
  }, []);

  // ---- command pipeline ----
  const submitCommand = useCallback(async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text) return;

    // continuous mode keeps the mic session alive (paused during processing +
    // playback); single-utterance mode stops it outright, as before.
    const continuous = !!settings.continuous && recApiRef.current.supported !== false;
    if (continuous) recApiRef.current.pause();
    else recApiRef.current.stop();
    synth.stop();
    setInterim('');
    setError(null);
    lastCommandRef.current = text;

    pushMessage('user', text);
    setState(VOICE_STATES.PROCESSING);

    try {
      let interp;
      try {
        // dual-mode brain: backend (Gemini) first, local engine as the
        // guaranteed fallback. interpretRemote returns null whenever the
        // backend is down / keyless / rate-limited, so voice never blocks.
        // A pending yes/no confirmation is resolved locally first: the remote
        // schema has no `confirmed` field, so Gemini cannot answer it.
        const localFirst = contextRef.current.awaiting?.kind === 'confirm';
        const remoteCtx = { ...contextRef.current, activeRoute: location.pathname };
        interp = (localFirst ? null : await interpretRemote(text, remoteCtx)) || interpret(text, contextRef.current);
        if (!interp) throw new Error('no brain available');
      } catch (e) {
        setError({ message: `Interpretation failed: ${e?.message || e}. Try rephrasing.`, retry: 'command' });
        setState(VOICE_STATES.ERROR);
        return;
      }

      if (interp.kind === 'dismiss') {
        contextRef.current.awaiting = null;
        pushMessage('assistant', interp.response);
        await speakIfDue(interp.response);
        return;
      }

      if (interp.kind === 'clarify') {
        contextRef.current.awaiting = interp.awaiting || null;
        if (interp.intent) contextRef.current.lastIntent = interp.intent;
        pushMessage('assistant', interp.response, { intent: interp.intent || undefined });
        await speakIfDue(interp.response);
        return;
      }

      if (interp.kind === 'unknown') {
        contextRef.current.awaiting = null;
        // conversational turns: try the backend's chat pass, else the honest local line
        let reply = interp.response;
        try {
          const remote = await chatRemote(text, { ...contextRef.current, activeRoute: location.pathname });
          if (remote) reply = remote;
        } catch { /* offline — keep local reply */ }
        pushMessage('assistant', reply);
        await speakIfDue(reply);
        return;
      }

      // execute path — allowlist + schema validation BEFORE any executor runs
      const check = validateInterpretation(interp);
      if (!check.ok) {
        pushMessage('assistant', `I blocked that action (${check.reason}). Try a different command.`);
        setState(VOICE_STATES.ERROR);
        setError({ message: `Blocked action: ${check.reason}`, retry: null });
        return;
      }

      // AI-sourced intents additionally pass the server's own allowlist gate
      // (null = server unreachable → local validation already ran, proceed).
      // Sensitive ones are confirmed locally FIRST: the remote path can never
      // carry a confirmation, so asking the user here beats a guaranteed
      // server rejection with a misleading "not on the allowlist" message.
      if (interp.source === 'gemini' && REGISTRY[interp.intent]?.sensitive && !interp.confirmed) {
        contextRef.current.awaiting = { kind: 'confirm', intent: interp.intent, params: interp.parameters || {} };
        const q = 'That action is sensitive — should I go ahead? Say yes to confirm.';
        pushMessage('assistant', q);
        await speakIfDue(q);
        return;
      }
      if (interp.source === 'gemini') {
        const verdict = await executeRemote(interp.intent, interp.parameters, !!interp.confirmed);
        if (verdict === false) {
          pushMessage('assistant', 'The server rejected that action — it is not on the allowlist.');
          setState(VOICE_STATES.ERROR);
          setError({ message: 'Server-side allowlist rejected the AI intent.', retry: null });
          return;
        }
      }

      setState(VOICE_STATES.EXECUTING);
      try {
        const execCtx = {
          navigate,
          activeRoute: location.pathname,
          getUser,
          getRecent,
          getStats,
          clearConversation,
          confirmed: !!interp.confirmed
        };
        const result = runAction(interp.intent, interp.parameters, execCtx);

        contextRef.current = {
          lastIntent: interp.intent,
          lastParams: interp.parameters,
          awaiting: result.awaiting || null
        };

        pushMessage('assistant', result.response, { intent: interp.intent, confidence: interp.confidence });
        await speakIfDue(result.speakText || result.response);
      } catch (e) {
        setError({ message: `Action failed: ${e?.message || e}. Try again.`, retry: 'command' });
        setState(VOICE_STATES.ERROR);
      }
    } finally {
      // hand the mic back to a continuous session — unless we landed in ERROR,
      // where the retry button owns the next start.
      if (continuous && stateRef.current !== VOICE_STATES.ERROR) {
        const running = recApiRef.current.resume();
        if (running && stateRef.current === VOICE_STATES.IDLE) setState(VOICE_STATES.LISTENING);
      }
    }
  }, [pushMessage, setState, synth, navigate, location.pathname, clearConversation, speakIfDue, settings.continuous]);

  // ---- speech recognition (refs so callbacks stay fresh without re-binding) ----
  const recHandlers = useRef({});
  recHandlers.current = {
    onFinal: (text) => {
      if (!String(text || '').trim()) {
        pushMessage('assistant', 'I didn’t catch that — try again or type below.');
        setState(VOICE_STATES.IDLE);
        return;
      }
      submitCommand(text);
    },
    onInterim: (text) => setInterim(text),
    onError: (message) => {
      setInterim('');
      setError({ message, retry: 'mic' });
      setState(VOICE_STATES.ERROR);
    },
    onSilence: () => {
      setInterim('');
      if (stateRef.current === VOICE_STATES.LISTENING) {
        pushMessage('assistant', 'I didn’t catch that — tap the mic and speak, or type below.');
        setState(VOICE_STATES.IDLE);
      }
    }
  };

  const rec = useSpeechRecognition({
    lang: settings.language,
    continuous: settings.continuous,
    onFinal: (t) => recHandlers.current.onFinal(t),
    onInterim: (t) => recHandlers.current.onInterim(t),
    onError: (m) => recHandlers.current.onError(m),
    onSilence: () => recHandlers.current.onSilence()
  });

  // expose the live recognition controls to the pipeline (declared above via ref)
  const recRef = recApiRef;
  recRef.current = rec;

  const startListening = useCallback(() => {
    if (!rec.supported) {
      setError({ message: 'Voice input isn’t supported in this browser — type your command instead.', retry: null });
      setState(VOICE_STATES.ERROR);
      return;
    }
    synth.stop();
    setError(null);
    setInterim('');
    setState(VOICE_STATES.LISTENING);
    rec.start();
  }, [rec, synth, setState]);

  const stopListening = useCallback(() => {
    rec.stop();
    if (stateRef.current === VOICE_STATES.LISTENING) setState(VOICE_STATES.IDLE);
  }, [rec, setState]);

  const retry = useCallback(() => {
    const kind = error?.retry;
    setError(null);
    if (kind === 'mic') {
      startListening();
    } else if (kind === 'command' && lastCommandRef.current) {
      submitCommand(lastCommandRef.current);
    } else {
      setState(VOICE_STATES.IDLE);
    }
  }, [error, startListening, submitCommand, setState]);

  const dismissError = useCallback(() => {
    setError(null);
    setState(VOICE_STATES.IDLE);
  }, [setState]);

  // closing the panel while listening must not leave the mic hot.
  // Side effects stay OUT of the setState updater (StrictMode double-invokes it).
  const setPanelOpen = useCallback((next) => {
    const value = typeof next === 'function' ? next(openRef.current) : next;
    openRef.current = value;
    setOpen(value);
    if (!value && stateRef.current === VOICE_STATES.LISTENING) {
      rec.stop();
      setState(VOICE_STATES.IDLE);
    }
  }, [rec, setState]);

  // ---- wake word "Hey Omni" — panel open, idle, tab visible only ----
  const wakeShouldRun = settings.wakeEnabled
    && open
    && (state === VOICE_STATES.IDLE || state === VOICE_STATES.ERROR);

  const onWake = useCallback((remainder) => {
    if (remainder) submitCommand(remainder); // "hey omni, open pdf tools" → run it
    else startListening();                   // bare wake → open the mic
  }, [submitCommand, startListening]);

  const wake = useWakeWord({
    enabled: wakeShouldRun,
    lang: settings.language,
    onWake
  });

  // keyboard: Alt+O toggles the assistant from anywhere
  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyO') {
        e.preventDefault();
        setPanelOpen((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setPanelOpen]);

  const value = useMemo(() => ({
    open, setOpen: setPanelOpen,
    state, setState,
    messages, interim, error,
    settings, updateSettings,
    conversations, activeId,
    newConversation, openConversation, deleteConversation, clearAllConversations,
    lastResponse, repeatLast,
    submitCommand, startListening, stopListening, stopSpeaking,
    clearConversation, retry, dismissError,
    notify: pushMessage,
    wake,
    recognitionSupported: rec.supported,
    speaking: synth.speaking,
    voices: synth.voices,
    ttsSupported: synth.supported
  }), [
    open, setPanelOpen, state, setState, messages, interim, error,
    settings, updateSettings, conversations, activeId,
    newConversation, openConversation, deleteConversation, clearAllConversations,
    lastResponse, repeatLast, submitCommand, startListening, stopListening,
    stopSpeaking, clearConversation, retry, dismissError, pushMessage, wake,
    rec.supported, synth.speaking, synth.voices, synth.supported
  ]);

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used inside <AssistantProvider>');
  return ctx;
}
