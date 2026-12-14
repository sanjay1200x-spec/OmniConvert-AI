// language: JavaScript (ESM), file: frontend/src/components/voice/AssistantPanel.jsx
// The assistant dashboard — status, waveform, history, suggestions, text input,
// big mic button, voice controls. All six states render from the provider.

import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useVoice } from '../../voice/AssistantProvider.jsx';
import { STATE_META, VOICE_STATES, suggestionsFor } from '../../voice/constants.js';
import StatusOrb from './StatusOrb.jsx';
import VoiceWaveform from './VoiceWaveform.jsx';
import MessageList from './MessageList.jsx';
import VoiceSettings from './VoiceSettings.jsx';
import VoiceControls from './VoiceControls.jsx';
import CommandSuggestions from './CommandSuggestions.jsx';

function MicGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15Z" />
      <path d="M6 11.5a6 6 0 0 0 12 0" />
      <path d="M12 17.5V21" />
    </svg>
  );
}

export default function AssistantPanel() {
  const v = useVoice();
  const location = useLocation();
  const inputRef = useRef(null);
  const [draft, setDraft] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  const { open, state } = v;

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') v.setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, v]);

  if (!open) return null;

  const meta = STATE_META[state] || STATE_META.IDLE;
  const suggestions = suggestionsFor(location.pathname);
  const listening = state === VOICE_STATES.LISTENING;

  /* keep Tab inside the panel while it is open (lightweight focus trap) */
  function trapTab(e) {
    if (e.key !== 'Tab') return;
    const root = e.currentTarget;
    const focusables = root.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = document.activeElement;
    if (!root.contains(current)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && current === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && current === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function submitDraft(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    v.submitCommand(text);
  }

  return (
    <div
      id="ov-panel"
      className={`ov-panel ov-state-${state.toLowerCase()}`}
      role="dialog"
      aria-modal="false"
      aria-label="OmniVoice AI assistant"
      onKeyDown={trapTab}
    >
      {/* header */}
      <div className="ov-head">
        <StatusOrb state={state} />
        <div className="ov-head-text">
          <div className="ov-title">
            OmniVoice <span className="ov-title-grad">AI</span>
          </div>
          <div className="ov-status" aria-live="polite">
            <strong>{meta.label}</strong> — {meta.hint}
          </div>
        </div>
        <div className="ov-head-actions">
          <button
            type="button"
            className="ov-icon-btn"
            aria-pressed={showSettings}
            aria-label="Voice settings"
            title="Settings"
            onClick={() => setShowSettings((s) => !s)}
          >
            ⚙
          </button>
          <button
            type="button"
            className="ov-icon-btn"
            aria-label="Close assistant"
            title="Close"
            onClick={() => v.setOpen(false)}
          >
            ✕
          </button>
        </div>
      </div>

      {showSettings && <VoiceSettings />}

      {v.error && (
        <div className="ov-error" role="alert">
          <span className="ov-error-text">{v.error.message}</span>
          <span className="ov-error-actions">
            {v.error.retry && (
              <button type="button" className="ov-mini-btn" onClick={v.retry}>Retry</button>
            )}
            <button type="button" className="ov-mini-btn" onClick={v.dismissError}>Dismiss</button>
          </span>
        </div>
      )}

      <VoiceWaveform state={state} />

      <MessageList messages={v.messages} interim={v.interim} />

      {suggestions.length > 0 && (
        <CommandSuggestions suggestions={suggestions} onPick={v.submitCommand} />
      )}

      <VoiceControls />

      {/* text fallback */}
      <form className="ov-input-row" onSubmit={submitDraft}>
        <input
          ref={inputRef}
          className="ov-text"
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a command — English or Roman Urdu…"
          aria-label="Type a command"
          autoComplete="off"
        />
        <button type="submit" className="ov-send" aria-label="Send command" disabled={!draft.trim()}>
          ➤
        </button>
      </form>

      {/* mic */}
      <div className="ov-mic-row">
        <button
          type="button"
          className={`ov-mic ${listening ? 'listening' : ''}`}
          onClick={listening ? v.stopListening : v.startListening}
          disabled={!v.recognitionSupported}
          aria-pressed={listening}
          aria-label={listening ? 'Stop listening' : 'Start listening'}
        >
          <MicGlyph />
          <span className="ov-mic-label">
            {!v.recognitionSupported
              ? 'Voice unavailable in this browser'
              : listening ? 'Listening — tap to stop' : 'Tap to speak'}
          </span>
        </button>
        {!v.recognitionSupported && (
          <span className="ov-note">Type your command above — speech recognition isn’t available here.</span>
        )}
        {v.recognitionSupported && v.settings.wakeEnabled && (
          <span className="ov-note" role="status">
            {v.wake.blocked
              ? v.wake.blocked
              : v.wake.active
                ? 'Listening for “Hey Omni”…'
                : 'Wake word on — say “Hey Omni” to talk hands-free.'}
          </span>
        )}
        <span className="ov-note ov-kbd">Alt+O toggles this panel</span>
      </div>
    </div>
  );
}
