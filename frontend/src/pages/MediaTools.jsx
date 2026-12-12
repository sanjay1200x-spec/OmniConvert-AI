import { useState } from "react";
import { Link } from "react-router-dom";
import { loadFFmpeg } from "../services/ffmpeg.js";

const audioFormats = {
  mp3: { label: "MP3", codec: "libmp3lame", bitrate: true },
  wav: { label: "WAV", codec: "pcm_s16le" },
  flac: { label: "FLAC", codec: "flac" },
  m4a: { label: "M4A (AAC)", codec: "aac", bitrate: true },
};

const videoFormats = {
  mp4: { label: "MP4", codec: "libx264" },
  webm: { label: "WebM", codec: "libvpx" },
  gif: { label: "GIF", codec: "gif" },
};

const MAX_FILE_BYTES = 50 * 1024 * 1024;

function formatName(fileName) {
  return fileName.match(/\.([a-z0-9]{1,10})$/i)?.[1]?.toLowerCase() || "bin";
}

export default function MediaTools({ kind }) {
  const isAudio = kind === "audio";
  const formats = isAudio ? audioFormats : videoFormats;
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState(Object.keys(formats)[0]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  async function convert() {
    if (!file) {
      setMessage(`Select an ${isAudio ? "audio" : "video"} file first.`);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setMessage("This browser converter supports files up to 50 MB.");
      return;
    }

    setLoading(true);
    setProgress(0);
    setMessage("Loading FFmpeg. The first run downloads the conversion engine.");
    let ffmpeg;
    let progressListener;
    let inputPath;
    let outputPath;
    try {
      ffmpeg = await loadFFmpeg();
      const inputExtension = formatName(file.name);
      const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      inputPath = `input-${fileId}.${inputExtension}`;
      outputPath = `converted-${fileId}.${format}`;
      await ffmpeg.writeFile(inputPath, new Uint8Array(await file.arrayBuffer()));

      progressListener = ({ progress: nextProgress }) => {
        setProgress(Math.max(0, Math.min(100, Math.round(nextProgress * 100))));
      };
      ffmpeg.on("progress", progressListener);
      const codec = formats[format].codec;
      const args = ["-i", inputPath];

      if (isAudio) {
        args.push("-vn", "-c:a", codec);
        if (formats[format].bitrate) args.push("-b:a", "192k");
      } else if (format === "mp4") {
        args.push("-c:v", codec, "-preset", "ultrafast", "-crf", "28", "-c:a", "aac", "-movflags", "+faststart");
      } else if (format === "webm") {
        args.push("-c:v", codec, "-deadline", "realtime", "-cpu-used", "8", "-c:a", "libvorbis");
      } else {
        args.push("-vf", "fps=12,scale=640:-1:flags=lanczos", "-an");
      }

      args.push(outputPath);
      setMessage("Converting locally in your browser...");
      const exitCode = await ffmpeg.exec(args);
      if (exitCode !== 0) {
        throw new Error("FFmpeg could not convert this file or the requested codec.");
      }
      const output = await ffmpeg.readFile(outputPath);
      if (!(output instanceof Uint8Array) || output.length === 0) {
        throw new Error("FFmpeg produced an empty output file.");
      }

      const mimeType = isAudio
        ? ({ mp3: "audio/mpeg", wav: "audio/wav", flac: "audio/flac", m4a: "audio/mp4" })[format]
        : ({ mp4: "video/mp4", webm: "video/webm", gif: "image/gif" })[format];
      const downloadUrl = URL.createObjectURL(new Blob([output], { type: mimeType }));
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `${file.name.replace(/\.[^.]+$/, "")}.${format}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 30_000);
      setProgress(100);
      setMessage("Conversion complete. Your download has started.");
    } catch (error) {
      setMessage(error.message || "Conversion failed. Try another input or format.");
    } finally {
      if (ffmpeg && progressListener) ffmpeg.off("progress", progressListener);
      if (ffmpeg && (inputPath || outputPath)) {
        const entries = await ffmpeg.listDir("/");
        for (const path of [inputPath, outputPath].filter(Boolean)) {
          if (entries.some((entry) => entry.name === path)) {
            await ffmpeg.deleteFile(path);
          }
        }
      }
      setLoading(false);
    }
  }

  return (
    <div className="tool-page">
      <Link to="/" className="back-link">← Back to Home</Link>
      <div className="page-heading">
        <span className="tag">OMNICONVERT AI / {isAudio ? "AUDIO" : "VIDEO"}</span>
        <h1>{isAudio ? "Audio Converter" : "Video Converter"}</h1>
        <p>Convert your files in your browser. Files stay on this device.</p>
      </div>
      <section className="tool-panel media-panel">
        <h2>{isAudio ? "Convert audio" : "Convert video"}</h2>
        <p>
          FFmpeg WebAssembly runs locally. Files are limited to 50 MB; browser
          memory and conversion time depend on file length and device.
        </p>
        <input
          type="file"
          accept={isAudio ? "audio/*" : "video/*"}
          onChange={(event) => {
            setFile(event.target.files?.[0] || null);
            setMessage("");
            setProgress(0);
          }}
        />
        {file && <p className="selected-file">Selected: {file.name}</p>}
        <label className="field-label" htmlFor={`${kind}-format`}>Output format</label>
        <select
          id={`${kind}-format`}
          value={format}
          onChange={(event) => setFormat(event.target.value)}
        >
          {Object.entries(formats).map(([value, item]) => (
            <option value={value} key={value}>{item.label}</option>
          ))}
        </select>
        <button className="primary-btn" onClick={convert} disabled={loading}>
          {loading ? "Converting..." : `Convert ${isAudio ? "Audio" : "Video"}`}
        </button>
        {loading && <progress className="conversion-progress" max="100" value={progress} />}
        {message && <p className="status-message" role="status">{message}</p>}
      </section>
    </div>
  );
}
