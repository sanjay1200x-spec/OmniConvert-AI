
import { HashRouter, Routes, Route } from "react-router-dom";

import Home from "./pages/Home.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";

import PDFTools from "./pages/PdfTools.jsx";
import ImageTools from "./pages/ImageTools.jsx";
import AudioTools from "./pages/AudioTools.jsx";
import VideoTools from "./pages/VideoTools.jsx";
import ImageEnhancer from "./pages/ImageEnhancer.jsx";
import WritingTools from "./pages/AITools.jsx";

import "./index.css";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/pdf-tools" element={<PDFTools />} />
        <Route path="/image-tools" element={<ImageTools />} />
        <Route path="/audio-tools" element={<AudioTools />} />
        <Route path="/video-tools" element={<VideoTools />} />
        <Route path="/enhancer" element={<ImageEnhancer />} />
        <Route path="/writing-tools" element={<WritingTools />} />
        <Route
          path="*"
          element={
            <div style={{ color: "white", padding: 50 }}>
              <h1>404 - Page Not Found</h1>
              <a href="#/">Return Home</a>
            </div>
          }
        />
      </Routes>
    </HashRouter>
  );
}
