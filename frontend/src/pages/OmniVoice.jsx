// language: JavaScript (ESM), file: frontend/src/pages/OmniVoice.jsx
// The OmniVoice workspace — full-screen assistant: greeting, central orb,
// live waveform, mic, real-time transcription, response stream, and the
// stop / repeat / clear controls. Everything is driven by the provider's
// six-state machine; no simulated activity exists here.

import { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useVoice } from '../voice/AssistantProvider.jsx';
import { STATE_META, VOICE_STATES, suggestionsFor } from '../voice/constants.js';
import VoiceOrb from '../components/voice/VoiceOrb.jsx';
import MicrophoneButton from '../components/voice/MicrophoneButton.jsx';
import VoiceWaveform from '../components/voice/VoiceWaveform.jsx';
import MessageList from '../components/voice/MessageList.jsx';
import VoiceControls from '../components/voice/VoiceControls.jsx';
import CommandSuggestions from '../components/voice/CommandSuggestions.jsx';

export default function OmniVoice() {
  const v = useVoice();
  const location = useLocation();
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);

  const meta = STATE_META[v.state] || STATE_META.IDLE;
  const listening = v.state === VOICE_STATES.LISTENING;
  const suggestions = suggestionsFor(location.pathname);
  const showGreeting = v.messages.length === 0 && !v.interim;

  function submitDraft(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    v.submitCommand(text);
  }

  return (
    <div className="container v-page">
      <div className="page-head">
        <span className="eyebrow">Assistant</span>
        <h1>
          OmniVoice <span className="v-title-grad">AI</span>
        </h1>
        <p>
          {showGreeting
            ? 'Hello! I’m OmniVoice. How can I help you today?'
            : `${meta.label} — ${meta.hint}`}
        </p>
      </div>

      {v.error && (
        <div className="ov-error v-error" role="alert">
          <span className="ov-error-text">{v.error.message}</span>
          <span className="ov-error-actions">
            {v.error.retry && (
              <button type="button" className="ov-mini-btn" onClick={v.retry}>Retry</button>
            )}
            <button type="button" className="ov-mini-btn" onClick={v.dismissError}>Dismiss</button>
          </span>
        </div>
      )}

      <div className={`v-stage ov-state-${v.state.toLowerCase()}`}>
        {/* ---- left: orb, waveform, mic ---- */}
        <section className="v-stage-left" aria-label="Voice status">
          <VoiceOrb state={v.state} interim={v.interim} />

          <div className="v-status" aria-live="polite">
            <strong>{meta.label}</strong> — {meta.hint}
          </div>

          <VoiceWaveform state={v.state} />

          {/* real-time user transcription */}
          <div className={`v-transcript ${v.interim ? 'is-live' : ''}`} aria-live="polite">
            <span className="v-transcript-tag">You</span>
            <span className="v-transcript-text">
              {v.interim || (listening ? '…' : '—')}
            </span>
          </div>

          <MicrophoneButton
            listening={listening}
            supported={v.recognitionSupported}
            onToggle={listening ? v.stopListening : v.startListening}
          />

          <VoiceControls />

          {v.recognitionSupported && v.settings.wakeEnabled && (
            <span className="ov-note" role="status">
              {v.wake.blocked
                ? v.wake.blocked
                : v.wake.active
                  ? 'Listening for “Hey Omni”…'
                  : 'Wake word on — say “Hey Omni” to talk hands-free.'}
            </span>
          )}
        </section>

        {/* ---- right: conversation stream ---- */}
        <section className="v-stage-right" aria-label="Conversation">
          <div className="v-stage-head">
            <span className="v-stage-title">
              Conversation{v.messages.length > 0 ? ` · ${v.messages.length}` : ''}
            </span>
            <button
              type="button"
              className="ov-mini-btn"
              title="Start a new conversation"
              onClick={v.newConversation}
            >
              ＋ New
            </button>
          </div>

          <MessageList messages={v.messages} interim={v.interim} />

          <CommandSuggestions suggestions={suggestions} onPick={v.submitCommand} />

          <form className="ov-input-row" onSubmit={submitDraft}>
            <input
              ref={inputRef}
              className="ov-text"
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a command — English, Urdu or Roman Urdu…"
              aria-label="Type a command"
              autoComplete="off"
            />
            <button
              type="submit"
              className="ov-send"
              aria-label="Send command"
              disabled={!draft.trim()}
            >
              ➤
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
