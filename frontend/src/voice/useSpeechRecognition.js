// language: JavaScript (ESM), file: frontend/src/voice/useSpeechRecognition.js
// Web Speech API hook — utterance recognition with interim transcripts, honest
// error mapping and no hidden recording (audio never leaves the browser; only
// transcripts are kept, and only in conversation history).
//
// Two session modes:
//   single utterance (default) — one tap, one phrase, auto-stop.
//   continuous (opt-in)        — the session stays alive across phrases; the
//     recognizer auto-restarts after natural ends. pause()/resume() suspend it
//     around TTS playback so the assistant never hears itself.

import { useCallback, useEffect, useRef, useState } from 'react';

function getApi() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function mapError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was blocked — allow the mic for this site, then try again.';
    case 'no-speech':
      return 'I didn’t hear anything — tap the mic and speak clearly.';
    case 'audio-capture':
      return 'No microphone found — check your input device.';
    case 'network':
      return 'The speech service is unreachable (Chrome’s recognizer needs a connection). You can type instead.';
    case 'aborted':
      return null; // user stopped it — not an error
    default:
      return 'Speech recognition failed — try again or type your command.';
  }
}

/**
 * @param {{lang: string, continuous?: boolean, onFinal: (text: string) => void,
 *          onInterim: (text: string) => void, onError: (message: string) => void,
 *          onSilence: () => void}} handlers
 */
export default function useSpeechRecognition({ lang, continuous = false, onFinal, onInterim, onError, onSilence }) {
  const api = getApi();
  const supported = !!api;
  const [listening, setListening] = useState(false);

  const recRef = useRef(null);
  const handlersRef = useRef({});
  handlersRef.current = { onFinal, onInterim, onError, onSilence };
  const wantStopRef = useRef(false);   // intentional stop — suppress onSilence
  const heardFinalRef = useRef(false);
  const sessionRef = useRef(false);    // user wants this mic session alive
  const pausedRef = useRef(false);     // suspended around TTS / processing
  const contRef = useRef(continuous);
  contRef.current = continuous;
  const langRef = useRef(lang);
  langRef.current = lang;

  // restart control: fatal errors must end the session (not loop), and a
  // recognizer that keeps dying instantly backs off instead of spinning
  const lastErrorRef = useRef(null);
  const startedAtRef = useRef(0);
  const backoffRef = useRef(0);
  const restartTimerRef = useRef(null);

  const clearRestart = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    sessionRef.current = false;
    clearRestart();
    try {
      recRef.current?.abort();
    } catch {
      /* already stopped */
    }
  }, [clearRestart]);

  /* internal start — assumes no live recognizer */
  const startInternal = useCallback(() => {
    if (!api || recRef.current) return false;
    const rec = new api();
    rec.lang = langRef.current || 'en-US';
    rec.continuous = Boolean(contRef.current);
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    wantStopRef.current = false;
    heardFinalRef.current = false;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = (res[0] && res[0].transcript) || '';
        if (res.isFinal) {
          heardFinalRef.current = true;
          handlersRef.current.onFinal(text);
        } else {
          interim += text;
        }
      }
      if (interim) handlersRef.current.onInterim(interim);
    };

    rec.onerror = (event) => {
      lastErrorRef.current = (event && event.error) || null;
      const message = mapError(event.error);
      if (message) handlersRef.current.onError(message);
    };

    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      // suspended (pause) — resume() decides when to come back
      if (pausedRef.current) return;
      // continuous session: a natural end just restarts — silence is not an error
      if (sessionRef.current && contRef.current) {
        const err = lastErrorRef.current;
        lastErrorRef.current = null;
        // fatal: mic denied/absent. End the session — restarting here used to
        // produce an infinite error→end→start loop with a fresh error object
        // every cycle (provider re-render storm; Retry could never recover
        // because recRef stayed occupied).
        if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
          sessionRef.current = false;
          return;
        }
        // a recognizer that dies in under a second keeps dying — exponential
        // backoff (500 ms → 8 s); natural ends still restart immediately
        const lived = Date.now() - startedAtRef.current;
        backoffRef.current = lived < 1000
          ? Math.min((backoffRef.current || 500) * 2, 8000)
          : 0;
        const delay = backoffRef.current;
        clearRestart();
        restartTimerRef.current = setTimeout(() => {
          restartTimerRef.current = null;
          if (sessionRef.current && contRef.current && !pausedRef.current) {
            try {
              startInternal();
            } catch {
              sessionRef.current = false;
            }
          }
        }, delay);
        return;
      }
      // single utterance over: report silence only if nothing final arrived
      if (!heardFinalRef.current && !wantStopRef.current) {
        handlersRef.current.onSilence();
      }
      wantStopRef.current = false;
      sessionRef.current = false;
    };

    try {
      startedAtRef.current = Date.now();
      rec.start();
      recRef.current = rec;
      setListening(true);
      return true;
    } catch {
      recRef.current = null;
      setListening(false);
      handlersRef.current.onError('Could not start the microphone — it may already be in use.');
      return false;
    }
  }, [api]);

  const start = useCallback(() => {
    if (!api || recRef.current) return false;
    clearRestart();
    backoffRef.current = 0; // fresh user intent resets any backoff
    sessionRef.current = true;
    pausedRef.current = false;
    return startInternal();
  }, [api, startInternal, clearRestart]);

  const stop = useCallback(() => {
    sessionRef.current = false;
    pausedRef.current = false;
    clearRestart();
    if (!recRef.current) return;
    wantStopRef.current = true;
    try {
      recRef.current.stop();
    } catch {
      recRef.current = null;
      setListening(false);
    }
  }, [clearRestart]);

  /* suspend the session without ending it (TTS playback / command processing) */
  const pause = useCallback(() => {
    if (!sessionRef.current) return;
    pausedRef.current = true;
    clearRestart();
    if (!recRef.current) return;
    wantStopRef.current = true;
    try {
      recRef.current.stop();
    } catch {
      recRef.current = null;
      setListening(false);
    }
  }, [clearRestart]);

  /* bring a paused continuous session back; no-op for single-utterance mode.
     Returns true when a recognizer is actually running afterwards — callers
     must not claim "listening" on a false. */
  const resume = useCallback(() => {
    if (!sessionRef.current || !contRef.current) return false;
    pausedRef.current = false;
    clearRestart();
    if (recRef.current) return true;
    return startInternal();
  }, [startInternal, clearRestart]);

  return { supported, listening, start, stop, pause, resume };
}
