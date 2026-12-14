// language: JavaScript (ESM), file: frontend/src/voice/useWakeWord.js
// "Hey Omni" wake loop. Honest browser limits, built in:
//   - Web Speech recognizers auto-stop after silence and are throttled in
//     hidden tabs, so this is a RESTART LOOP, not continuous listening.
//   - It only runs while `enabled` is true (panel open + idle + visible tab),
//     never in the background, never while the main mic is hot.
//   - Permission denial stops the loop permanently and surfaces the reason —
//     no silent retry storms.

import { useCallback, useEffect, useRef, useState } from 'react';
import { splitWakePhrase } from './wakePhrase.js';

function getApi() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const RESTART_DELAY_MS = 500;
const HIDDEN_RETRY_MS = 2000;

/**
 * @param {{enabled: boolean, lang: string, onWake: (remainder: string) => void}} opts
 * @returns {{supported: boolean, active: boolean, blocked: string|null}}
 */
export default function useWakeWord({ enabled, lang, onWake }) {
  const api = getApi();
  const supported = !!api;
  const [active, setActive] = useState(false);
  const [blocked, setBlocked] = useState(null);

  const recRef = useRef(null);
  const timerRef = useRef(null);
  const enabledRef = useRef(enabled);
  const handlersRef = useRef({});
  enabledRef.current = enabled;
  handlersRef.current = { onWake };

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const killCurrent = useCallback(() => {
    clearTimer();
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      try { rec.abort(); } catch { /* already dead */ }
    }
    setActive(false);
  }, [clearTimer]);

  useEffect(() => {
    if (!enabled || !supported) {
      killCurrent();
      return undefined;
    }

    let disposed = false;
    let visHandler = null; // detached in cleanup, not only on the next visibility change

    function schedule(delay) {
      if (disposed || !enabledRef.current) return;
      clearTimer();
      timerRef.current = setTimeout(startPass, delay);
    }

    function startPass() {
      if (disposed || !enabledRef.current || recRef.current) return;

      // hidden tab: browsers throttle recognition there — wait for visibility
      if (typeof document !== 'undefined' && document.hidden) {
        if (visHandler) document.removeEventListener('visibilitychange', visHandler);
        visHandler = () => {
          document.removeEventListener('visibilitychange', visHandler);
          visHandler = null;
          if (!disposed && enabledRef.current) schedule(100);
        };
        document.addEventListener('visibilitychange', visHandler);
        return;
      }

      const rec = new api();
      rec.lang = lang || 'en-US';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        // test the WHOLE transcript (interim + final) so "hey omni" split
        // across result events still fires
        let full = '';
        for (let i = 0; i < event.results.length; i++) {
          const t = (event.results[i][0] && event.results[i][0].transcript) || '';
          full += ` ${t}`;
        }
        const { woke, remainder } = splitWakePhrase(full);
        if (woke) {
          try { rec.abort(); } catch { /* already ended */ }
          handlersRef.current.onWake(remainder);
        }
      };

      rec.onerror = (event) => {
        const err = event && event.error;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setBlocked('Wake word needs microphone permission — allow the mic for this site to use “Hey Omni”.');
          disposed = true; // permanent: no retry storm on a denied mic
          killCurrent();
        }
        // no-speech / aborted / audio-capture end the pass; onend restarts
      };

      rec.onend = () => {
        if (recRef.current === rec) recRef.current = null;
        if (disposed || !enabledRef.current) {
          setActive(false);
          return;
        }
        schedule(RESTART_DELAY_MS);
      };

      try {
        rec.start();
        recRef.current = rec;
        setActive(true);
        // the loop actually runs now — drop a stale permission note from a
        // previous denial so it can't mask the live status forever
        setBlocked(null);
      } catch {
        recRef.current = null;
        schedule(HIDDEN_RETRY_MS); // mic busy (main loop owns it) — back off
      }
    }

    startPass();

    return () => {
      disposed = true;
      if (visHandler) {
        document.removeEventListener('visibilitychange', visHandler);
        visHandler = null;
      }
      killCurrent();
    };
  }, [enabled, supported, lang, api, killCurrent, clearTimer]);

  const clearBlocked = useCallback(() => setBlocked(null), []);

  return { supported, active, blocked, clearBlocked };
}
