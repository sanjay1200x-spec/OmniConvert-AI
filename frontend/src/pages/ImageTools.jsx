import ToolCard from '../components/ToolCard.jsx';

export default function ImageTools() {
  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Images</span>
        <h1>Image Tools</h1>
        <p>Convert between formats or tune an image's look — both run on a local canvas, so your photos never leave this device.</p>
      </div>

      <div className="grid grid-2 stagger">
        <ToolCard
          to="/image-converter"
          icon="🔁"
          color="blue"
          title="Image Converter"
          description="Convert JPG, PNG, WebP and other browser-supported formats with live preview, quality control and instant download."
          tag="JPG · PNG · WebP"
        />
        <ToolCard
          to="/image-enhancer"
          icon="✨"
          color="pink"
          title="Image Enhancer"
          description="Adjust brightness, contrast and sharpness with a draggable before/after comparison slider, then export the result."
          tag="Browser-based enhancement"
        />
      </div>

      <div className="callout" style={{ marginTop: 24 }}>
        🖼️ <span><strong>Supported inputs:</strong> anything your browser can decode via canvas — JPG, PNG, WebP,
        GIF (first frame), BMP and AVIF where the browser supports it. HEIC usually requires a browser
        extension and is not guaranteed.</span>
      </div>
    </div>
  );
}
