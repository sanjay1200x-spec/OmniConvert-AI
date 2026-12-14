// language: JavaScript (ESM), file: frontend/src/pages/VoiceSettings.jsx
// Full-page voice settings — language, voice, speed, volume, speak-aloud,
// wake word, continuous listening, plus honest browser-support status.

import { useVoice } from '../voice/AssistantProvider.jsx';
import VoiceSettingsPanel from '../components/voice/VoiceSettings.jsx';

function StatusRow({ label, ok, good, bad }) {
  return (
    <div className="vs-status-row">
      <span className={`vs-dot ${ok ? 'on' : 'off'}`} aria-hidden="true" />
      <span className="vs-status-label">{label}</span>
      <span className={`vs-status-value ${ok ? 'ok' : 'bad'}`}>
        {ok ? good : bad}
      </span>
    </div>
  );
}

export default function VoiceSettingsPage() {
  const v = useVoice();
  const urduVoices = v.voices.filter((voice) => /^ur/i.test(voice.lang || '')).length;
  const englishVoices = v.voices.filter((voice) => /^en/i.test(voice.lang || '')).length;

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Assistant</span>
        <h1>Voice Settings</h1>
        <p>
          How OmniVoice listens and speaks — saved on this device and synced to your
          account when the backend is online.
        </p>
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Speech</h2>
              <p className="panel-sub">Recognition language, voice, pace and volume.</p>
            </div>
          </div>
          <VoiceSettingsPanel />
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Browser support</h2>
              <p className="panel-sub">Live status of this browser’s speech APIs.</p>
            </div>
          </div>

          <div className="vs-status">
            <StatusRow
              label="Speech recognition (mic)"
              ok={v.recognitionSupported}
              good="Available"
              bad="Not supported — type commands instead"
            />
            <StatusRow
              label="Speech synthesis (voice replies)"
              ok={v.ttsSupported}
              good="Available"
              bad="Not supported — text replies only"
            />
            <StatusRow
              label="Voices installed"
              ok={v.voices.length > 0}
              good={`${v.voices.length} total · ${englishVoices} English · ${urduVoices} Urdu`}
              bad="No voices found — install a system voice"
            />
            <StatusRow
              label="Voice replies"
              ok={v.settings.voiceEnabled}
              good="On"
              bad="Off — toggle “Speak responses aloud”"
            />
            <StatusRow
              label="Continuous listening"
              ok={v.settings.continuous}
              good="On — mic stays open between commands"
              bad="Off — one phrase per tap"
            />
          </div>

          <p className="ov-set-hint">
            Speech recognition runs in the browser (Chrome and Edge support it best).
            Audio is never recorded or uploaded — only the text transcript enters the
            conversation. Gemini only sees your typed or spoken command text when the
            backend is running with an API key.
          </p>

          <div className="vs-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => v.setOpen(true)}
            >
              Open the assistant panel
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => v.repeatLast()}
              disabled={!v.lastResponse}
            >
              🔁 Repeat last response
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
