
import { useState } from "react";

export default function WritingTools() {
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [mode, setMode] = useState("summarize");

  const processText = () => {
    if (!text.trim()) {
      alert("Please enter some text first.");
      return;
    }

    let output = "";

    if (mode === "summarize") {
      const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
      output = sentences.slice(0, Math.max(1, Math.ceil(sentences.length / 2))).join(" ").trim();
    }

    if (mode === "rewrite") {
      output = text
        .replace(/\s+/g, " ")
        .trim();
    }

    if (mode === "grammar") {
      output = text
        .replace(/\s+/g, " ")
        .replace(/\bi\b/g, "I")
        .trim();

      output = output.charAt(0).toUpperCase() + output.slice(1);
      output = output.replace(/([.!?])\s*([a-z])/g, (_, p, c) => p + " " + c.toUpperCase());
    }

    setResult(output);
  };

  const copyText = async () => {
    await navigator.clipboard.writeText(result);
    alert("Text copied successfully!");
  };

  const clearText = () => {
    setText("");
    setResult("");
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <main style={{
      minHeight: "100vh",
      background: "#100b1b",
      color: "white",
      padding: "40px 20px",
      textAlign: "center"
    }}>
      <a href="/" style={{ color: "#c084fc" }}>← Home</a>

      <h1>✍️ OmniConvert AI</h1>
      <h2>AI Writing Assistant</h2>
      <p>Write, summarize and manage your text.</p>

      <section style={{
        maxWidth: "750px",
        margin: "35px auto",
        padding: "30px",
        background: "#1c142b",
        borderRadius: "18px"
      }}>
        <select
          value={mode}
          onChange={e => setMode(e.target.value)}
          style={{ padding: "12px", marginBottom: "20px" }}
        >
          <option value="summarize">Text Summarizer</option>
          <option value="grammar">Basic Text Correction</option>
          <option value="rewrite">Text Formatter</option>
        </select>

        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Enter your text here..."
          rows="9"
          style={{
            width: "100%",
            padding: "15px",
            boxSizing: "border-box",
            borderRadius: "12px",
            fontSize: "16px"
          }}
        />

        <p>Words: {words} | Characters: {text.length}</p>

        <button onClick={processText}>
          Process Text
        </button>

        <button onClick={clearText} style={{ marginLeft: "10px" }}>
          Clear
        </button>

        {result && (
          <div style={{
            marginTop: "25px",
            padding: "20px",
            background: "#302044",
            borderRadius: "12px",
            textAlign: "left"
          }}>
            <h3>Processed Result</h3>
            <p style={{ whiteSpace: "pre-wrap" }}>{result}</p>
            <button onClick={copyText}>Copy Result</button>
          </div>
        )}
      </section>
    </main>
  );
}
