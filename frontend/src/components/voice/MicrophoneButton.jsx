// language: JavaScript (ESM), file: frontend/src/components/voice/MicrophoneButton.jsx
// The big mic — one control for start/stop listening, honest about support.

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

export default function MicrophoneButton({ listening, supported, onToggle }) {
  return (
    <div className="v-mic-wrap">
      <button
        type="button"
        className={`v-mic ${listening ? 'listening' : ''}`}
        onClick={onToggle}
        disabled={!supported}
        aria-pressed={listening}
        aria-label={listening ? 'Stop listening' : 'Start listening'}
      >
        <MicGlyph />
      </button>
      <span className="v-mic-label" role="status">
        {!supported
          ? 'Voice input isn’t available in this browser — type below.'
          : listening
            ? 'Listening — tap to stop'
            : 'Tap to speak'}
      </span>
    </div>
  );
}
