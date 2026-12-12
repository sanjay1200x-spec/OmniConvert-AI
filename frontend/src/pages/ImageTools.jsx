
import { useState } from "react";

export default function ImageTools() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(0.9);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFile = (e) => {
    const selected = e.target.files[0];

    if (!selected) return;

    if (!selected.type.startsWith("image/")) {
      setMessage("Please select a valid image.");
      return;
    }

    if (preview) URL.revokeObjectURL(preview);

    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setMessage("");
  };

  const convertImage = () => {
    if (!file) {
      setMessage("Please upload an image first.");
      return;
    }

    setLoading(true);

    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;

      const ctx = canvas.getContext("2d");

      if (format === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.drawImage(img, 0, 0);

      canvas.toBlob((blob) => {
        if (!blob) {
          setMessage("Conversion failed.");
          setLoading(false);
          return;
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        const extension = format.split("/")[1];

        link.href = url;
        link.download = `OmniConvert-Image.${extension}`;
        link.click();

        setTimeout(() => URL.revokeObjectURL(url), 2000);

        setMessage("Image converted and downloaded successfully!");
        setLoading(false);
      }, format, quality);
    };

    img.onerror = () => {
      setMessage("Unable to load this image.");
      setLoading(false);
    };

    img.src = preview;
  };

  const clearImage = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview("");
    setMessage("");
  };

  return (
    <main style={{
      minHeight: "100vh",
      background: "#080d1b",
      color: "white",
      padding: "40px 20px",
      textAlign: "center"
    }}>
      <a href="/" style={{ color: "#9288ff" }}>← Home</a>

      <h1 style={{ marginTop: "30px" }}>
        🖼️ OmniConvert AI
      </h1>

      <h2>Professional Image Converter</h2>
      <p>Convert images into PNG, JPEG and WebP formats.</p>

      <section style={{
        maxWidth: "650px",
        margin: "35px auto",
        padding: "30px",
        background: "#151d32",
        borderRadius: "18px"
      }}>
        <h3>Upload Your Image</h3>

        <input
          type="file"
          accept="image/*"
          onChange={handleFile}
        />

        {file && (
          <>
            <p>{file.name}</p>

            <img
              src={preview}
              alt="Preview"
              style={{
                maxWidth: "100%",
                maxHeight: "300px",
                margin: "20px auto",
                borderRadius: "12px"
              }}
            />

            <p>Original size: {(file.size / 1024).toFixed(1)} KB</p>

            <label>Choose Output Format</label>

            <select
              value={format}
              onChange={e => setFormat(e.target.value)}
              style={{
                display: "block",
                width: "100%",
                padding: "12px",
                margin: "15px 0",
                background: "#0d1528",
                color: "white",
                borderRadius: "8px"
              }}
            >
              <option value="image/png">PNG</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/webp">WebP</option>
            </select>

            <label>Image Quality: {Math.round(quality * 100)}%</label>

            <input
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={quality}
              onChange={e => setQuality(Number(e.target.value))}
            />

            <div style={{
              display: "flex",
              gap: "10px",
              justifyContent: "center",
              flexWrap: "wrap",
              marginTop: "20px"
            }}>
              <button onClick={convertImage} disabled={loading}>
                {loading ? "Converting..." : "Convert & Download"}
              </button>

              <button onClick={clearImage}>
                Clear Image
              </button>
            </div>
          </>
        )}

        {message && <p style={{ marginTop: "20px" }}>{message}</p>}
      </section>
    </main>
  );
}
