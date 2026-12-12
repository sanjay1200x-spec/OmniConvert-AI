
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";

import PDFTools from "./pages/PdfTools.jsx";
import ImageTools from "./pages/ImageTools.jsx";
import AudioTools from "./pages/AudioTools.jsx";
import VideoTools from "./pages/VideoTools.jsx";
import Enhancer from "./pages/ImageEnhancer.jsx";
import WritingTools from "./pages/WritingTools.jsx";

import "./index.css";

function Home() {
  return (
    <div className="app">
      <nav className="navbar">
        <h2>OMNI<span>CONVERT</span> AI</h2>
        <button>Sign In</button>
      </nav>

      <main className="hero">
        <span className="tag">
          ✦ ALL-IN-ONE AI CONVERTER
        </span>

        <h1>
          One Platform.
          <br />
          <span>Infinite Possibilities.</span>
        </h1>

        <p>
          Convert images, PDFs, audio and videos.
          Enhance quality with powerful editing tools.
        </p>

        <div className="features">
          <Link to="/image-tools">🖼️ Image Converter</Link>
          <Link to="/pdf-tools">📄 PDF Tools</Link>
          <Link to="/audio-tools">🎵 Audio Converter</Link>
          <Link to="/video-tools">🎬 Video Converter</Link>
          <Link to="/enhancer">✨ AI Image Enhancer</Link>
          <Link to="/writing-tools">✍️ AI Writing Assistant</Link>
        </div>
      </main>

      <footer className="pdf-footer">
        © 2026 OmniConvert AI. All rights reserved.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/pdf-tools" element={<PDFTools />} />
        <Route path="/image-tools" element={<ImageTools />} />
        <Route path="/audio-tools" element={<AudioTools />} />
        <Route path="/video-tools" element={<VideoTools />} />
        <Route path="/enhancer" element={<Enhancer />} />
        <Route path="/writing-tools" element={<WritingTools />} />
      </Routes>
    </BrowserRouter>
  );
}
