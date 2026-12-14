// language: JavaScript (ESM), file: frontend/src/components/voice/StatusOrb.jsx
// State indicator — colour + pulse encode the assistant state for a glance.

export default function StatusOrb({ state }) {
  return (
    <span
      className={`ov-orb ov-state-${state.toLowerCase()}`}
      role="img"
      aria-label={`Assistant state: ${state.toLowerCase()}`}
    >
      <span className="ov-orb-core" aria-hidden="true" />
    </span>
  );
}
