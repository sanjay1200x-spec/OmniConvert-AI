// language: JavaScript (ESM), file: frontend/src/components/voice/VoiceSettings.jsx
// User preferences — language, voice, speed, volume, speak-aloud toggle.
// Persisted through the provider (localStorage now, DB in module 7).

import { useVoice } from '../../voice/AssistantProvider.jsx';

const LANGS = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'ur-PK', label: 'اردو / Urdu (browser support varies)' }
];

export default function VoiceSettings() {
  const { settings, updateSettings, voices, ttsSupported } = useVoice();

  return (
    <div className="ov-settings" aria-label="Voice settings">
      <div className="ov-set-row">
        <label className="ov-set-label" htmlFor="ov-lang">Language</label>
        <select
          id="ov-lang"
          className="ov-select"
          value={settings.language}
          onChange={(e) => updateSettings({ language: e.target.value })}
        >
          {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>
      </div>

      <div className="ov-set-row">
        <label className="ov-set-label" htmlFor="ov-voice">Voice</label>
        <select
          id="ov-voice"
          className="ov-select"
          value={settings.voiceName}
          disabled={!ttsSupported || voices.length === 0}
          onChange={(e) => updateSettings({ voiceName: e.target.value })}
        >
          <option value="">
            {voices.length === 0 ? 'No voices available' : 'Browser default'}
          </option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
          ))}
        </select>
      </div>

      <div className="ov-set-row">
        <label className="ov-set-label" htmlFor="ov-rate">
          Speed <span className="ov-set-val">{Number(settings.rate).toFixed(1)}×</span>
        </label>
        <input
          id="ov-rate"
          type="range" min="0.5" max="1.5" step="0.1"
          value={settings.rate}
          onChange={(e) => updateSettings({ rate: Number(e.target.value) })}
        />
      </div>

      <div className="ov-set-row">
        <label className="ov-set-label" htmlFor="ov-vol">
          Volume <span className="ov-set-val">{Math.round(settings.volume * 100)}%</span>
        </label>
        <input
          id="ov-vol"
          type="range" min="0" max="1" step="0.1"
          value={settings.volume}
          onChange={(e) => updateSettings({ volume: Number(e.target.value) })}
        />
      </div>

      <label className="ov-set-check">
        <input
          type="checkbox"
          checked={settings.voiceEnabled}
          onChange={(e) => updateSettings({ voiceEnabled: e.target.checked })}
        />
        Speak responses aloud
      </label>

      <label className="ov-set-check">
        <input
          type="checkbox"
          checked={!!settings.wakeEnabled}
          onChange={(e) => updateSettings({ wakeEnabled: e.target.checked })}
        />
        Wake word — “Hey Omni”
      </label>

      <label className="ov-set-check">
        <input
          type="checkbox"
          checked={!!settings.continuous}
          onChange={(e) => updateSettings({ continuous: e.target.checked })}
        />
        Continuous listening — mic stays open between commands
      </label>
      <p className="ov-set-hint">
        With continuous listening on, the microphone auto-restarts after each command so you can
        speak hands-free; it pauses whenever OmniVoice talks so it never hears itself. Off = one
        phrase per tap. Wake word works only while the panel is open and the tab is in the
        foreground — browsers stop background microphones on their own, so there is no hidden
        always-on listening. Toggle the panel anywhere with Alt+O.
      </p>
    </div>
  );
}
