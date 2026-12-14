// language: JavaScript (ESM), file: frontend/src/voice/useSpeechSynthesis.js
// SpeechSynthesis hook — voice picker, rate/volume, instant cancel.
// Gotcha: Chrome truncates utterances that pause >15s; we auto-speak only short
// responses (SPEECH_AUTO_SPEAK_MAX), which stays well under that limit.

import { useCallback, useEffect, useRef, useState } from 'react';

export default function useSpeechSynthesis({ enabled, rate, volume, voiceName, lang }) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voices, setVoices] = useState([]);
  const [speaking, setSpeaking] = useState(false);

  const cfgRef = useRef({});
  cfgRef.current = { enabled, rate, volume, voiceName, lang };
  const activeUtterRef = useRef(null); // which utterance owns `speaking`

  useEffect(() => {
    if (!supported) return undefined;
    const load = () => {
      try {
        setVoices(window.speechSynthesis.getVoices());
      } catch {
        /* voices unavailable yet — next voiceschanged will retry */
      }
    };
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    activeUtterRef.current = null;
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback((text, force = false) => new Promise((resolve) => {
    if (!supported || (!cfgRef.current.enabled && !force) || !text) {
      resolve();
      return;
    }
    const synth = window.speechSynthesis;
    try {
      synth.cancel(); // kill anything still talking before starting fresh
    } catch {
      /* ignore */
    }
    const cfg = cfgRef.current;
    const utter = new SpeechSynthesisUtterance(String(text).slice(0, 1200));
    const list = synth.getVoices();
    const voice =
      (cfg.voiceName && list.find((v) => v.name === cfg.voiceName)) ||
      list.find((v) => v.lang === cfg.lang) ||
      null;
    if (voice) utter.voice = voice;
    utter.lang = cfg.lang || 'en-US';
    utter.rate = Number(cfg.rate) || 1;
    utter.volume = Number.isFinite(Number(cfg.volume)) ? Number(cfg.volume) : 1;

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      // cancel() queues the OLD utterance's error event: only the utterance
      // that still owns playback may clear the speaking flag.
      if (activeUtterRef.current === utter) setSpeaking(false);
      resolve();
    };
    utter.onend = done;
    utter.onerror = done; // cancel() fires onerror on the old utterance — resolve anyway

    try {
      activeUtterRef.current = utter;
      setSpeaking(true);
      synth.speak(utter);
    } catch {
      done();
    }
  }), [supported]);

  return { supported, voices, speaking, speak, stop };
}
