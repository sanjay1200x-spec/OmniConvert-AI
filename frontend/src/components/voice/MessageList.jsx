// language: JavaScript (ESM), file: frontend/src/components/voice/MessageList.jsx
// Conversation history — bubbles, intent chips, live interim transcript, autoscroll.

import { useEffect, useRef } from 'react';
import ChatMessage from './ChatMessage.jsx';

export default function MessageList({ messages, interim }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, interim]);

  return (
    <div className="ov-msgs" ref={ref} role="log" aria-live="polite" aria-label="Conversation history">
      {messages.length === 0 && !interim && (
        <div className="ov-empty">
          Ask me anything —
          <span className="ov-empty-eg"> “Open PDF tools”</span>,
          <span className="ov-empty-eg"> “Compress this video”</span>,
          <span className="ov-empty-eg"> “What can you do?”</span>
        </div>
      )}

      {messages.map((m) => <ChatMessage key={m.id} message={m} />)}

      {interim && (
        <ChatMessage
          interim
          message={{ id: 'interim', role: 'user', text: interim, at: Date.now() }}
        />
      )}
    </div>
  );
}
