
import { useState } from "react";

export default function WritingAssistant() {
  const [text, setText] = useState("");
  const [result, setResult] = useState("");

  const improve = () => {
    if (!text.trim()) return alert("Write something first.");

    setResult(
      text.trim()
        .replace(/\s+/g, " ")
        .replace(/(^\w|[.!?]\s+\w)/g, s => s.toUpperCase())
    );
  };

  return (
    <main className="tool-page">
      <a href="/">← Home</a>
      <h1>✍️ AI Writing Assistant</h1>
      <p>Improve and format your writing.</p>

      <textarea
        rows="8"
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Enter your text here..."
        style={{ width: "100%", maxWidth: "600px" }}
      />

      <br />

      <button onClick={improve}>Improve Writing</button>

      {result && (
        <section>
          <h2>Improved Text</h2>
          <p>{result}</p>
          <button onClick={() => navigator.clipboard.writeText(result)}>
            Copy Text
          </button>
        </section>
      )}
    </main>
  );
}
