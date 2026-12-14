// language: JavaScript (ESM), file: frontend/src/components/voice/VoiceFab.jsx
// Floating assistant button — global, glowing, state-aware.

import { useEffect, useRef } from 'react';
import { useVoice } from '../../voice/AssistantProvider.jsx';
import { VOICE_STATES } from '../../voice/constants.js';

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15Z" />
      <path d="M6 11.5a6 6 0 0 0 12 0" />
      <path d="M12 17.5V21" />
    </svg>
  );
}

export default function VoiceFab() {
  const { open, setOpen, state } = useVoice();
  const stateClass = `ov-state-${state.toLowerCase()}`;
  const fabRef = useRef(null);
  const wasOpen = useRef(false);

  // return focus here when the panel closes — keyboard users never lose place
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
    } else if (wasOpen.current) {
      wasOpen.current = false;
      fabRef.current?.focus();
    }
  }, [open]);

  return (
    <button
      ref={fabRef}
      type="button"
      id="ov-fab"
      className={`ov-fab ${stateClass}`}
      onClick={() => setOpen(!open)}
      aria-label={open ? 'Close OmniVoice assistant' : 'Open OmniVoice assistant'}
      aria-expanded={open}
      aria-controls="ov-panel"
      title="OmniVoice AI"
    >
      <span className="ov-fab-ring" aria-hidden="true" />
      <MicIcon />
      <span
        className={`ov-fab-dot ${state === VOICE_STATES.LISTENING ? 'ov-dot-live' : ''}`}
        aria-hidden="true"
      />
    </button>
  );
}
