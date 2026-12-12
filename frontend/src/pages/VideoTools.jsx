
import { useState, useRef } from "react";

export default function VideoTools() {
  const [file, setFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [outputUrl, setOutputUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const videoRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const handleFile = (e) => {
    const selected = e.target.files[0];

    if (!selected) return;

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (outputUrl) URL.revokeObjectURL(outputUrl);

    setFile(selected);
    setVideoUrl(URL.createObjectURL(selected));
    setOutputUrl("");
    setMessage("");
  };

  const convertVideo = async () => {
    const video = videoRef.current;

    if (!file || !video) {
      setMessage("Please upload a video first.");
      return;
    }

    if (!video.captureStream || !window.MediaRecorder) {
      setMessage("Your browser does not support video conversion.");
      return;
    }

    if (video.readyState < 2) {
      setMessage("Please wait for video to load.");
      return;
    }

    try {
      setLoading(true);
      setMessage("Converting video... Please wait.");

      chunksRef.current = [];

      const stream = video.captureStream();

      let mimeType = "video/webm;codecs=vp8,opus";

      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = "video/webm";
      }

      const recorder = new MediaRecorder(stream, {
        mimeType
      });

      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: "video/webm"
        });

        setOutputUrl(URL.createObjectURL(blob));
        setMessage("Video converted successfully!");
        setLoading(false);

        stream.getTracks().forEach(track => track.stop());
      };

      recorder.onerror = () => {
        setMessage("Video conversion failed.");
        setLoading(false);
        stream.getTracks().forEach(track => track.stop());
      };

      video.currentTime = 0;

      recorder.start();

      await video.play();

      video.onended = () => {
        if (recorder.state === "recording") {
          recorder.stop();
        }
      };

    } catch (error) {
      setMessage("Unable to convert this video.");
      setLoading(false);
    }
  };

  const clearFiles = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (outputUrl) URL.revokeObjectURL(outputUrl);

    setFile(null);
    setVideoUrl("");
    setOutputUrl("");
    setMessage("");
    setLoading(false);
  };

  const downloadVideo = () => {
    if (!outputUrl) return;

    const link = document.createElement("a");
    link.href = outputUrl;
    link.download = "OmniConvert-Video.webm";
    link.click();
  };

  return (
    <main style={{
      minHeight: "100vh",
      padding: "40px 20px",
      background: "#100b1b",
      color: "white",
      textAlign: "center"
    }}>
      <a href="/" style={{ color: "#c084fc" }}>
        ← Home
      </a>

      <h1>🎬 OmniConvert AI</h1>
      <h2>Professional Video Converter</h2>

      <p>Upload, preview and convert videos to WebM.</p>

      <section style={{
        maxWidth: "700px",
        margin: "40px auto",
        padding: "35px",
        background: "#1c142b",
        border: "2px dashed #a855f7",
        borderRadius: "20px"
      }}>
        <h2>Upload Your Video</h2>

        <input
          type="file"
          accept="video/*"
          onChange={handleFile}
          disabled={loading}
        />

        {file && (
          <>
            <p>Selected: {file.name}</p>

            <video
              ref={videoRef}
              src={videoUrl}
              controls
              style={{
                width: "100%",
                maxHeight: "350px",
                marginTop: "20px",
                borderRadius: "12px"
              }}
            />

            <p>
              Size: {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </>
        )}

        <div style={{
          display: "flex",
          gap: "12px",
          justifyContent: "center",
          flexWrap: "wrap",
          marginTop: "25px"
        }}>
          <button
            onClick={convertVideo}
            disabled={loading || !file}
            style={{
              padding: "14px 25px",
              background: "#9333ea",
              color: "white",
              border: "none",
              borderRadius: "10px",
              cursor: "pointer"
            }}
          >
            {loading ? "Converting..." : "Convert to WebM"}
          </button>

          <button
            onClick={clearFiles}
            disabled={loading}
            style={{
              padding: "14px 25px",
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

        {outputUrl && (
          <div style={{ marginTop: "25px" }}>
            <h3>Converted Video</h3>

            <video
              src={outputUrl}
              controls
              style={{ width: "100%", borderRadius: "12px" }}
            />

            <br /><br />

            <button onClick={downloadVideo}>
              Download Converted Video
            </button>
          </div>
        )}
      </section>

      <p>Browser-based video processing.</p>
    </main>
  );
}
