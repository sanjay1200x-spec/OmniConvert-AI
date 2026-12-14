// language: JavaScript (ESM), file: frontend/src/components/voice/VoiceWaveform.jsx
// Animated waveform — CSS-driven bars (no mic analyser needed: the bars mirror
// assistant state, they are not a live amplitude meter).

const BAR_COUNT = 7;

export default function VoiceWaveform({ state }) {
  const mode =
    state === 'LISTENING' ? 'is-listening'
      : state === 'PROCESSING' || state === 'EXECUTING' ? 'is-busy'
        : state === 'SPEAKING' ? 'is-speaking'
          : state === 'ERROR' ? 'is-error'
            : 'is-idle';

  return (
    <div className={`ov-wave ${mode}`} aria-hidden="true">
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span
          key={i}
          className="ov-wave-bar"
          style={{ animationDelay: `${(i % 4) * 0.09 + i * 0.03}s` }}
        />
      ))}
    </div>
  );
}
