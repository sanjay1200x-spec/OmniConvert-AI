// language: JavaScript (ESM), file: frontend/src/pages/VoiceHistory.jsx
// Chat History — every saved conversation with its title: search, open,
// delete (two-step confirm) and clear all (two-step confirm). All state
// comes from the assistant provider; nothing here is decorative.

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVoice } from '../voice/AssistantProvider.jsx';

function formatWhen(at) {
  try {
    const d = new Date(at);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    return sameDay
      ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

function previewOf(convo) {
  const last = convo.messages[convo.messages.length - 1];
  if (!last) return 'No messages yet';
  const text = String(last.text).replace(/\s+/g, ' ').trim();
  const clipped = text.length > 90 ? `${text.slice(0, 89)}…` : text;
  return `${last.role === 'user' ? 'You' : 'Omni'}: ${clipped}`;
}

export default function VoiceHistory() {
  const v = useVoice();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null); // id armed for delete
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...v.conversations].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (!q) return list;
    return list.filter((c) => {
      if (String(c.title || '').toLowerCase().includes(q)) return true;
      return c.messages.some((m) => String(m.text || '').toLowerCase().includes(q));
    });
  }, [v.conversations, query]);

  function openIt(id) {
    v.openConversation(id);
    navigate('/omni-voice');
  }

  function startNew() {
    v.newConversation();
    navigate('/omni-voice');
  }

  function onDelete(id) {
    if (pendingDelete === id) {
      setPendingDelete(null);
      v.deleteConversation(id);
      return;
    }
    setPendingDelete(id);
    setConfirmClearAll(false);
  }

  function onClearAll() {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      setPendingDelete(null);
      return;
    }
    setConfirmClearAll(false);
    v.clearAllConversations();
  }

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Assistant</span>
        <h1>Chat History</h1>
        <p>
          Every conversation OmniVoice has kept on this device — open one to continue it,
          or start fresh.
        </p>
      </div>

      <div className="vh-toolbar">
        <input
          className="ov-text vh-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search conversations…"
          aria-label="Search conversation history"
        />
        <button type="button" className="btn btn-primary btn-sm" onClick={startNew}>
          ＋ New conversation
        </button>
        <button
          type="button"
          className={`btn btn-sm vh-clear ${confirmClearAll ? 'vh-clear-armed' : ''}`}
          disabled={v.conversations.length === 0}
          onClick={onClearAll}
        >
          {confirmClearAll ? 'Confirm — delete everything?' : 'Clear all history'}
        </button>
      </div>

      {v.conversations.length === 0 && (
        <div className="panel vh-empty-panel">
          <div className="empty">
            No conversations yet — talk to OmniVoice and your chats will appear here.
            <div style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={startNew}>
                Open OmniVoice
              </button>
            </div>
          </div>
        </div>
      )}

      {v.conversations.length > 0 && filtered.length === 0 && (
        <div className="panel vh-empty-panel">
          <div className="empty">
            Nothing matches “{query}” — try another word from a title or message.
          </div>
        </div>
      )}

      <div className="vh-list">
        {filtered.map((c) => {
          const isActive = c.id === v.activeId;
          const armed = pendingDelete === c.id;
          return (
            <article
              key={c.id}
              className={`vh-card ${isActive ? 'is-active' : ''}`}
            >
              <button
                type="button"
                className="vh-card-main"
                onClick={() => openIt(c.id)}
                aria-label={`Open conversation: ${c.title}`}
              >
                <div className="vh-card-title">
                  {c.title}
                  {isActive && <span className="vh-badge">open</span>}
                </div>
                <div className="vh-card-preview">{previewOf(c)}</div>
                <div className="vh-card-meta">
                  {formatWhen(c.updatedAt || c.createdAt)} · {c.messages.length} message
                  {c.messages.length === 1 ? '' : 's'}
                </div>
              </button>
              <div className="vh-card-actions">
                <button
                  type="button"
                  className="ov-mini-btn"
                  onClick={() => openIt(c.id)}
                >
                  Open
                </button>
                <button
                  type="button"
                  className={`ov-mini-btn ${armed ? 'vh-del-armed' : ''}`}
                  onClick={() => onDelete(c.id)}
                  aria-label={armed ? `Confirm delete of ${c.title}` : `Delete ${c.title}`}
                >
                  {armed ? 'Confirm?' : 'Delete'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
