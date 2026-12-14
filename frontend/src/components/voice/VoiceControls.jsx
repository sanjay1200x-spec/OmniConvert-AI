// language: JavaScript (ESM), file: frontend/src/components/voice/VoiceControls.jsx
// Shared control row: voice toggle, stop speaking, repeat response, clear chat
// (two-step confirm). Used by both the slide-in panel and the OmniVoice page.

import { useEffect, useState } from 'react';
import { useVoice } from '../../voice/AssistantProvider.jsx';

export default function VoiceControls() {
  const v = useVoice();
  const [confirmClear, setConfirmClear] = useState(false);

  // the confirm prompt self-expires so a stray click can't leave it armed
  useEffect(() => {
    if (!confirmClear) return undefined;
    const t = setTimeout(() => setConfirmClear(false), 3000);
    return () => clearTimeout(t);
  }, [confirmClear]);

  function onClear() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    v.clearConversation();
    v.notify('Conversation cleared.');
  }

  return (
    <div className="ov-controls">
      <button
        type="button"
        className={`ov-ctl ${v.settings.voiceEnabled ? 'on' : ''}`}
        aria-pressed={v.settings.voiceEnabled}
        title={v.settings.voiceEnabled ? 'Voice responses on' : 'Voice responses off'}
        onClick={() => v.updateSettings({ voiceEnabled: !v.settings.voiceEnabled })}
      >
        {v.settings.voiceEnabled ? '🔊' : '🔇'} Voice
      </button>
      <button
        type="button"
        className="ov-ctl"
        disabled={!v.speaking}
        title="Stop speaking now"
        onClick={v.stopSpeaking}
      >
        ⏹ Stop
      </button>
      <button
        type="button"
        className="ov-ctl"
        disabled={!v.lastResponse}
        title="Repeat the last response"
        onClick={() => { v.repeatLast(); }}
      >
        🔁 Repeat
      </button>
      <button
        type="button"
        className={`ov-ctl ${confirmClear ? 'danger' : ''}`}
        title="Clear conversation"
        onClick={onClear}
      >
        {confirmClear ? 'Confirm clear?' : '🧹 Clear'}
      </button>
    </div>
  );
}
