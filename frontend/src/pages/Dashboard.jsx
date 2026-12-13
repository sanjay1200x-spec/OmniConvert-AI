import "./Dashboard.css";
import { Link } from "react-router-dom";
import {
  FileText,
  Image,
  Music,
  Video,
  Sparkles,
  PenTool,
  LayoutDashboard,
  Settings,
  Clock,
  ArrowUpRight
} from "lucide-react";

const tools = [
  { title: "PDF Tools", desc: "Merge, split and manage PDF files.", icon: FileText, path: "/pdf-tools", color: "purple" },
  { title: "Image Converter", desc: "Convert images into different formats.", icon: Image, path: "/image-tools", color: "blue" },
  { title: "Audio Converter", desc: "Convert your audio files easily.", icon: Music, path: "/audio-tools", color: "pink" },
  { title: "Video Converter", desc: "Convert and manage video files.", icon: Video, path: "/video-tools", color: "orange" },
  { title: "AI Image Enhancer", desc: "Preview and enhance your images.", icon: Sparkles, path: "/enhancer", color: "green" },
  { title: "AI Writing Assistant", desc: "Create and improve your content.", icon: PenTool, path: "/writing-tools", color: "cyan" }
];

export default function Dashboard() {
  return (
    <div className="dashboard">
      <aside className="dash-sidebar">
        <Link to="/" className="dash-brand">
          OMNI<span>CONVERT</span>
          <small>AI WORKSPACE</small>
        </Link>

        <p className="side-label">WORKSPACE</p>
        <Link to="/dashboard" className="side-link active">
          <LayoutDashboard size={19} /> Dashboard
        </Link>

        <p className="side-label">TOOLS</p>
        {tools.map((tool) => (
          <Link className="side-link" to={tool.path} key={tool.title}>
            <tool.icon size={18} /> {tool.title}
          </Link>
        ))}

        <div className="side-bottom">
          <Link to="/" className="side-link">
            <Settings size={18} /> Home
          </Link>
        </div>
      </aside>

      <main className="dash-main">
        <header className="dash-topbar">
          <div>
            <span className="dash-muted">WORKSPACE / OVERVIEW</span>
            <h2>Dashboard</h2>
          </div>
          <Link to="/" className="dash-home">Visit Website ↗</Link>
        </header>

        <section className="dash-welcome">
          <div>
            <span className="dash-tag">✦ YOUR ALL-IN-ONE AI WORKSPACE</span>
            <h1>Everything you need.<br />
              <span>One powerful platform.</span>
            </h1>
            <p>Convert, edit and enhance your files with OmniConvert AI.</p>
            <Link to="/pdf-tools" className="dash-primary">
              Explore Tools <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="dash-art">
            <Sparkles size={100} strokeWidth={1} />
            <span>OMNI AI</span>
          </div>
        </section>

        <section className="dash-stats">
          <div><FileText /><h3>PDF</h3><p>Document tools</p></div>
          <div><Image /><h3>IMAGE</h3><p>Image tools</p></div>
          <div><Video /><h3>VIDEO</h3><p>Video tools</p></div>
          <div><Clock /><h3>24/7</h3><p>Available anytime</p></div>
        </section>

        <section className="dash-section">
          <div className="dash-section-heading">
            <div>
              <span className="dash-muted">OUR FEATURES</span>
              <h2>Explore Our Tools</h2>
              <p>Choose a tool to get started.</p>
            </div>
          </div>

          <div className="dash-grid">
            {tools.map((tool) => (
              <Link to={tool.path} className="dash-tool-card" key={tool.title}>
                <div className={`dash-icon ${tool.color}`}>
                  <tool.icon size={25} />
                </div>
                <h3>{tool.title}</h3>
                <p>{tool.desc}</p>
                <span className="dash-open">Open Tool <ArrowUpRight size={16} /></span>
              </Link>
            ))}
          </div>
        </section>

        <footer className="dash-footer">
          © 2026 OmniConvert AI. All rights reserved.
        </footer>
      </main>
    </div>
  );
}
