
import { useState } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";

export default function FFmpegConverter({ type }) {
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState(type === "audio" ? "mp3" : "mp4");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const formats = type === "audio"
    ? ["mp3", "wav", "ogg"]
    : ["mp4", "webm"];

  const convert = async () => {
    if (!file) {
      setMessage("Please select a file first.");
      return;
    }

    let ffmpeg;

    try {
      setLoading(true);
      setMessage("Loading converter. Please wait...");

      ffmpeg = new FFmpeg();

      const base = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";

      await ffmpeg.load({
        coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
      });

      const inputName = `input.${file.name.split(".").pop()}`;
      const outputName = `converted.${format}`;

      await ffmpeg.writeFile(
        inputName,
        new Uint8Array(await file.arrayBuffer())
      );

      setMessage("Converting your file...");

      let args;

      if (type === "audio") {
        args = ["-i", inputName, "-vn"];

        if (format === "mp3") args.push("-c:a", "libmp3lame");
        if (format === "wav") args.push("-c:a", "pcm_s16le");
        if (format === "ogg") args.push("-c:a", "libvorbis");
      } else {
        args = ["-i", inputName];

        if (format === "mp4") {
          args.push("-c:v", "libx264", "-c:a", "aac");
        }

        if (format === "webm") {
          args.push("-c:v", "libvpx", "-c:a", "libvorbis");
        }
      }

      args.push(outputName);

      await ffmpeg.exec(args);

      const data = await ffmpeg.readFile(outputName);

      const mime = type === "audio"
        ? format === "mp3" ? "audio/mpeg"
          : format === "wav" ? "audio/wav" : "audio/ogg"
        : format === "mp4" ? "video/mp4" : "video/webm";

      const blob = new Blob([data], { type: mime });
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = outputName;
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 2000);

      setMessage("Conversion completed successfully!");
    } catch (error) {
      console.error(error);
      setMessage("Conversion failed. Try another file or format.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="extra-page">
      <a href="/" className="back-home">← Home</a>

      <h1>
        {type === "audio" ? "🎵 Audio Converter" : "🎬 Video Converter"}
      </h1>

      <p>Convert your media files into different formats.</p>

      <div className="extra-card">
        <input
          type="file"
          accept={type === "audio" ? "audio/*" : "video/*"}
          onChange={(e) => {
            setFile(e.target.files[0]);
            setMessage("");
          }}
        />

        {file && <p>Selected: {file.name}</p>}

        <label>Choose Output Format</label>

        <select
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          {formats.map((item) => (
            <option key={item} value={item}>
              {item.toUpperCase()}
            </option>
          ))}
        </select>

        <button onClick={convert} disabled={loading}>
          {loading ? "Converting..." : "Convert & Download"}
        </button>

        <p>{message}</p>
      </div>
    </div>
  );
}
