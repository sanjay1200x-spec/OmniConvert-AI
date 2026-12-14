// language: JavaScript (ESM), file: frontend/src/components/voice/VoiceOrb.jsx
// Central animated voice orb for the OmniVoice workspace — concentric rings +
// reactive core. Colour and motion encode the assistant state (the same
// ov-state-* variables the panel uses), so one glance reads the machine.

import { STATE_META, VOICE_STATES } from '../../voice/constants.js';

export default function VoiceOrb({ state, interim = '' }) {
  const meta = STATE_META[state] || STATE_META.IDLE;
  const cls = `v-orb ov-state-${state.toLowerCase()}`;
  const busy = state === VOICE_STATES.LISTENING || state === VOICE_STATES.SPEAKING;

  return (
    <div className={cls} role="img" aria-label={`Assistant state: ${meta.label}`}>
      <span className="v-orb-ring ring-1" aria-hidden="true" />
      <span className="v-orb-ring ring-2" aria-hidden="true" />
      <span className="v-orb-ring ring-3" aria-hidden="true" />
      <span className={`v-orb-core ${busy ? 'is-live' : ''}`} aria-hidden="true">
        <span className="v-orb-pupil" aria-hidden="true" />
      </span>
      <span className="v-orb-label" aria-hidden="true">
        {interim ? '…' : meta.label}
      </span>
    </div>
  );
}
