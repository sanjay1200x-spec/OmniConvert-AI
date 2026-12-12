
import { useState } from "react";
import { Upload, Download, Image as ImageIcon, RefreshCw } from "lucide-react";

export default function ImageConverter() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(90);
  const [loading, setLoading] = useState(false);

  const uploadImage = (selected) => {
    if (!selected || !selected.type.startsWith("image/")) {
      alert("Please select a valid image.");
      return;
    }

    if (preview) URL.revokeObjectURL(preview);

    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const convertImage = () => {
    if (!file) return alert("Upload an image first.");

    setLoading(true);

    const img = new window.Image();
    img.src = preview;

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);

      canvas.toBlob((blob) => {
        if (!blob) {
          alert("Conversion failed.");
          setLoading(false);
          return;
        }

        const url = URL.createObjectURL(blob);
        const ext = format.split("/")[1].replace("jpeg", "jpg");
        const link = document.createElement("a");

        link.href = url;
        link.download = `OmniConvert.${ext}`;
        link.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setLoading(false);
      }, format, quality / 100);
    };

    img.onerror = () => {
      alert("Image loading failed.");
      setLoading(false);
    };
  };

  return (
    <div className="converter-page">
      <div className="converter-heading">
        <span>OMNICONVERT AI / IMAGE TOOLS</span>
        <h1>Image <b>Converter</b></h1>
        <p>Convert your images into high-quality formats.</p>
      </div>

      <div className="converter-panel">
        <label className="image-upload">
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => uploadImage(e.target.files[0])}
          />
          <Upload size={35}/>
          <h3>Upload your image</h3>
          <p>Click to browse JPG, PNG or WEBP</p>
        </label>

        {preview && (
          <div className="image-preview">
            <img src={preview} alt="Preview"/>
            <p>{file.name}</p>
            <button
              className="secondary-btn"
              onClick={() => {
                URL.revokeObjectURL(preview);
                setPreview("");
                setFile(null);
              }}
            >
              Remove Image
            </button>
          </div>
        )}

        <div className="converter-options">
          <div>
            <label>Output Format</label>
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="image/png">PNG</option>
              <option value="image/jpeg">JPG</option>
              <option value="image/webp">WEBP</option>
            </select>
          </div>

          <div>
            <label>Quality: {quality}%</label>
            <input
              type="range"
              min="10"
              max="100"
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
            />
          </div>
        </div>

        <button
          className="convert-button"
          onClick={convertImage}
          disabled={!file || loading}
        >
          {loading ? <RefreshCw size={18}/> : <Download size={18}/>}
          {loading ? "Converting..." : "Convert & Download"}
        </button>
      </div>
    </div>
  );
}
