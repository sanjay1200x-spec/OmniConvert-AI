// language: JavaScript (ESM), file: frontend/src/components/voice/CommandSuggestions.jsx
// Suggestion chips — every string resolves through the intent engine, so a
// pick is a real command, never a decorative button.

export default function CommandSuggestions({ suggestions, onPick, label = 'Suggested commands' }) {
  if (!suggestions || suggestions.length === 0) return null;
  return (
    <div className="ov-sugg" aria-label={label}>
      {suggestions.map((s) => (
        <button key={s} type="button" className="ov-sugg-chip" onClick={() => onPick(s)}>
          {s}
        </button>
      ))}
    </div>
  );
}
