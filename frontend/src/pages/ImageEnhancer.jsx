
import { useState } from "react";

export default function ImageEnhancer() {
  const [image, setImage] = useState(null);
  const [url, setUrl] = useState("");

  const handleImage = (e) => {
    const selected = e.target.files[0];

    if (selected) {
      if (url) URL.revokeObjectURL(url);
      setImage(selected);
      setUrl("");
    }
  };

  const enhance = () => {
    if (!image) {
      alert("Please select an image first.");
      return;
    }

    const previewUrl = URL.createObjectURL(image);
    setUrl(previewUrl);
  };

  const clearImage = () => {
    if (url) URL.revokeObjectURL(url);
    setImage(null);
    setUrl("");
  };

  return (
    <main className="tool-page">
      <a href="/">← Home</a>

      <h1>✨ OmniConvert AI</h1>
      <h2>AI Image Enhancer</h2>
      <p>Upload and preview your images.</p>

      <input
        type="file"
        accept="image/*"
        onChange={handleImage}
      />

      {image && <p>Selected: {image.name}</p>}

      <br /><br />

      <button onClick={enhance}>
        Enhance Image
      </button>

      <button onClick={clearImage}>
        Clear Image
      </button>

      {url && (
        <div>
          <h3>Image Preview</h3>
          <img
            src={url}
            alt="Uploaded preview"
            style={{
              maxWidth: "500px",
              width: "100%",
              borderRadius: "15px",
              marginTop: "20px"
            }}
          />
        </div>
      )}

      <p>
        Note: This version supports image upload and preview.
        Actual AI enhancement requires an AI model or API.
      </p>
    </main>
  );
}
