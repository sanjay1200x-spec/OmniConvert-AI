import ToolCard from '../components/ToolCard.jsx';

export default function MediaTools() {
  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Media</span>
        <h1>Media Tools</h1>
        <p>Audio and video conversion powered by FFmpeg compiled to WebAssembly — the same engine as the desktop app, running inside your browser tab.</p>
      </div>

      <div className="grid grid-2 stagger">
        <ToolCard
          to="/audio-tools"
          icon="🎵"
          color="cyan"
          title="Audio Converter"
          description="Convert audio files to MP3 or WAV with live preview, file information, progress reporting and instant download."
          tag="FFmpeg.wasm · MP3 · WAV"
        />
        <ToolCard
          to="/video-tools"
          icon="🎬"
          color="amber"
          title="Video Converter"
          description="Transcode video to MP4 or WebM with resolution selection, compression control, preview and progress."
          tag="FFmpeg.wasm · MP4 · WebM"
        />
      </div>

      <div className="callout warn" style={{ marginTop: 24 }}>
        ⚙️ <span><strong>First run downloads the engine.</strong> The FFmpeg core (~30 MB) is fetched once from a
        CDN, then cached by your browser. Conversion itself runs locally — your media files are never
        uploaded. Very long or very large files may take a while or exceed the browser's memory.</span>
      </div>
    </div>
  );
}
