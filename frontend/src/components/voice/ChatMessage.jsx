// language: JavaScript (ESM), file: frontend/src/components/voice/ChatMessage.jsx
// One conversation bubble — role styling, intent chip, timestamp.

import { INTENT_LABELS } from '../../voice/constants.js';

function formatTime(at) {
  try {
    return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function ChatMessage({ message, interim = false }) {
  if (!message) return null;
  return (
    <div
      className={`ov-msg ${message.role}${interim ? ' ov-msg-interim' : ''}`}
      aria-hidden={interim ? 'true' : undefined}
    >
      <div className="ov-msg-text">{message.text}</div>
      {!interim && (
        <div className="ov-msg-meta">
          {message.intent && INTENT_LABELS[message.intent] && (
            <span className="ov-chip">{INTENT_LABELS[message.intent]}</span>
          )}
          <span className="ov-time">{formatTime(message.at)}</span>
        </div>
      )}
    </div>
  );
}
