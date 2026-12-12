import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

async function readApiResponse(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `AI request failed (${response.status}).`);
  }
  return body;
}

function fileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Unable to read the selected image."));
        return;
      }
      resolve(reader.result.slice(reader.result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Unable to read the selected image."));
    reader.readAsDataURL(file);
  });
}

export default function AiTools() {
  const location = useLocation();
  const [apiStatus, setApiStatus] = useState("checking");
  const [prompt, setPrompt] = useState("");
  const [writing, setWriting] = useState(false);
  const [writingResult, setWritingResult] = useState("");
  const [writingMessage, setWritingMessage] = useState("");
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [instructions, setInstructions] = useState(
    "Improve sharpness, lighting, and color balance while keeping the image natural.",
  );
  const [imageLoading, setImageLoading] = useState(false);
  const [imageResultUrl, setImageResultUrl] = useState("");
  const [imageMessage, setImageMessage] = useState("");

  useEffect(() => {
    fetch("/api/health")
      .then(readApiResponse)
      .then((health) => setApiStatus(health.geminiConfigured ? "ready" : "missing-key"))
      .catch(() => setApiStatus("unavailable"));
  }, []);

  useEffect(() => {
    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  }, [location.hash]);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  useEffect(
    () => () => {
      if (imageResultUrl) URL.revokeObjectURL(imageResultUrl);
    },
    [imageResultUrl],
  );

  async function generateWriting() {
    if (!prompt.trim()) {
      setWritingMessage("Enter what you want help writing.");
      return;
    }

    setWriting(true);
    setWritingMessage("");
    try {
      const response = await fetch("/api/ai/write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const result = await readApiResponse(response);
      setWritingResult(result.text);
    } catch (error) {
      setWritingMessage(error.message || "Writing request failed.");
    } finally {
      setWriting(false);
    }
  }

  function chooseImage(file) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setImageMessage("Choose a PNG, JPG, or WEBP image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setImageMessage("Choose an image smaller than 8 MB.");
      return;
    }
    setPreviewUrl(URL.createObjectURL(file));
    setImage(file);
    setImageResultUrl("");
    setImageMessage("");
  }

  async function enhanceImage() {
    if (!image) {
      setImageMessage("Choose an image first.");
      return;
    }
    if (!instructions.trim()) {
      setImageMessage("Enter image enhancement instructions.");
      return;
    }

    setImageLoading(true);
    setImageMessage("");
    try {
      const response = await fetch("/api/ai/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageData: await fileAsBase64(image),
          mimeType: image.type,
          prompt: instructions,
        }),
      });
      const result = await readApiResponse(response);
      const blobResponse = await fetch(
        `data:${result.mimeType};base64,${result.imageData}`,
      );
      if (!blobResponse.ok) throw new Error("Unable to prepare the enhanced image.");
      const blob = await blobResponse.blob();
      const resultUrl = URL.createObjectURL(blob);
      setImageResultUrl(resultUrl);
      setImageMessage("Enhanced image is ready to preview and download.");
    } catch (error) {
      setImageMessage(error.message || "Image enhancement failed.");
    } finally {
      setImageLoading(false);
    }
  }

  return (
    <div className="tool-page">
      <Link to="/" className="back-link">← Back to Home</Link>
      <div className="page-heading">
        <span className="tag">OMNICONVERT AI / GEMINI</span>
        <h1>AI Tools</h1>
        <p>AI requests are sent to Google Gemini through your local backend.</p>
        <p className="api-status" role="status">
          {apiStatus === "checking" && "Checking Gemini backend..."}
          {apiStatus === "ready" && "Gemini backend is configured."}
          {apiStatus === "missing-key" && "Backend is running, but GEMINI_API_KEY is not configured."}
          {apiStatus === "unavailable" && "Backend is not reachable. Start the API server to use these tools."}
        </p>
      </div>

      <div className="ai-grid">
        <section className="tool-panel" id="image-enhancer">
          <h2>AI Image Enhancer</h2>
          <p>Gemini edits a copy of your image. The original file is not changed.</p>
          <p className="note">
            Your image and instructions will be sent to Google Gemini. Generative
            edits may change image details.
          </p>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => chooseImage(event.target.files?.[0])}
          />
          {previewUrl && (
            <img className="ai-image-preview" src={previewUrl} alt="Selected image preview" />
          )}
          <label className="field-label" htmlFor="enhance-instructions">Instructions</label>
          <textarea
            id="enhance-instructions"
            rows="4"
            maxLength="2000"
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
          />
          <button className="primary-btn" onClick={enhanceImage} disabled={imageLoading}>
            {imageLoading ? "Enhancing..." : "Enhance Image"}
          </button>
          {imageMessage && <p className="status-message" role="status">{imageMessage}</p>}
          {imageResultUrl && (
            <div className="ai-result">
              <img className="ai-image-preview" src={imageResultUrl} alt="Gemini enhanced result" />
              <a className="primary-btn" href={imageResultUrl} download="OmniConvert-Enhanced.png">
                Download Enhanced Image
              </a>
            </div>
          )}
        </section>

        <section className="tool-panel" id="writing-assistant">
          <h2>AI Writing Assistant</h2>
          <p>Draft, rewrite, summarize, or improve text with Gemini.</p>
          <p className="note">
            Your prompt will be sent to Google Gemini. Do not include passwords,
            private personal data, or other sensitive information.
          </p>
          <label className="field-label" htmlFor="writing-prompt">What do you need help writing?</label>
          <textarea
            id="writing-prompt"
            rows="8"
            maxLength="8000"
            placeholder="For example: Rewrite this paragraph in a concise, friendly tone..."
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
          <button className="primary-btn" onClick={generateWriting} disabled={writing}>
            {writing ? "Generating..." : "Generate Text"}
          </button>
          {writingMessage && <p className="status-message" role="status">{writingMessage}</p>}
          {writingResult && (
            <div className="writing-result">
              <h3>Generated text</h3>
              <pre>{writingResult}</pre>
              <button
                className="secondary-btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(writingResult);
                    setWritingMessage("Copied generated text.");
                  } catch {
                    setWritingMessage("Clipboard access failed. Select and copy the text instead.");
                  }
                }}
              >
                Copy Text
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}