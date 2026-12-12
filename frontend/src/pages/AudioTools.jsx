
import { useState } from "react";

export default function AudioTools() {
  const [file, setFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFile = (e) => {
    const selected = e.target.files[0];

    if (!selected) return;

    if (audioUrl) URL.revokeObjectURL(audioUrl);

    setFile(selected);
    setAudioUrl(URL.createObjectURL(selected));
    setMessage("");
  };

  const convertToWav = async () => {
    if (!file) {
      setMessage("Please select an audio file first.");
      return;
    }

    let context;

    try {
      setLoading(true);
      setMessage("Converting audio...");

      context = new AudioContext();

      const buffer = await context.decodeAudioData(
        await file.arrayBuffer()
      );

      const channels = buffer.numberOfChannels;
      const sampleRate = buffer.sampleRate;
      const frames = buffer.length;

      const output = new ArrayBuffer(44 + frames * channels * 2);
      const view = new DataView(output);

      const writeString = (offset, text) => {
        for (let i = 0; i < text.length; i++) {
          view.setUint8(offset + i, text.charCodeAt(i));
        }
      };

      writeString(0, "RIFF");
      view.setUint32(4, 36 + frames * channels * 2, true);
      writeString(8, "WAVE");
      writeString(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, channels, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * channels * 2, true);
      view.setUint16(32, channels * 2, true);
      view.setUint16(34, 16, true);
      writeString(36, "data");
      view.setUint32(40, frames * channels * 2, true);

      const channelData = [];

      for (let c = 0; c < channels; c++) {
        channelData.push(buffer.getChannelData(c));
      }

      let offset = 44;

      for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channels; c++) {
          const sample = Math.max(
            -1,
            Math.min(1, channelData[c][i])
          );

          view.setInt16(
            offset,
            sample < 0 ? sample * 32768 : sample * 32767,
            true
          );

          offset += 2;
        }
      }

      const blob = new Blob([output], {
        type: "audio/wav"
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "OmniConvert-Audio.wav";
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 2000);

      setMessage("Audio converted to WAV successfully!");
    } catch (error) {
      setMessage(
        "Conversion failed. This audio format may not be supported by your browser."
      );
    } finally {
      if (context && context.state !== "closed") {
        await context.close();
      }

      setLoading(false);
    }
  };

  const clearFile = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);

    setFile(null);
    setAudioUrl("");
    setMessage("");
  };

  return (
    <main className="tool-page" style={{
      minHeight: "100vh",
      padding: "50px 20px",
      background: "#100b1b",
      color: "white",
      textAlign: "center"
    }}>
      <a href="/" style={{ color: "#c084fc" }}>
        ← Home
      </a>

      <h1>🎵 OmniConvert AI</h1>
      <h2>Professional Audio Converter</h2>

      <p>Convert your audio files into WAV format.</p>

      <section style={{
        maxWidth: "650px",
        margin: "40px auto",
        padding: "35px",
        border: "2px dashed #a855f7",
        borderRadius: "20px",
        background: "#1c142b"
      }}>
        <h2>Upload Audio</h2>

        <input
          type="file"
          accept="audio/*"
          onChange={handleFile}
        />

        {file && (
          <div style={{ marginTop: "25px" }}>
            <p>Selected: {file.name}</p>

            <p>
              Size: {(file.size / 1024).toFixed(2)} KB
            </p>

            <audio
              controls
              src={audioUrl}
              style={{ width: "100%" }}
            />
          </div>
        )}

        <div style={{
          display: "flex",
          gap: "12px",
          justifyContent: "center",
          flexWrap: "wrap",
          marginTop: "25px"
        }}>
          <button
            onClick={convertToWav}
            disabled={loading}
            style={{
              padding: "13px 25px",
              background: "#9333ea",
              color: "white",
              border: "none",
              borderRadius: "10px",
              cursor: "pointer"
            }}
          >
            {loading ? "Converting..." : "Convert to WAV"}
          </button>

          <button
            onClick={clearFile}
            style={{
              padding: "13px 25px",
              background: "#444",
              color: "white",
              border: "none",
              borderRadius: "10px"
            }}
          >
            Clear
          </button>
        </div>

        {message && (
          <p style={{ marginTop: "20px" }}>
            {message}
          </p>
        )}
      </section>

      <p>Private browser-based audio processing.</p>
    </main>
  );
}
