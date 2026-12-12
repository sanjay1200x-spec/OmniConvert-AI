
import { Link } from "react-router-dom";

const tools = [
  { name: "PDF Tools", icon: "📄", path: "/pdf-tools", desc: "Merge and split PDF files" },
  { name: "Image Converter", icon: "🖼️", path: "/image-tools", desc: "Convert image formats" },
  { name: "Image Enhancer", icon: "✨", path: "/enhancer", desc: "Adjust image quality" },
  { name: "Audio Converter", icon: "🎵", path: "/audio-tools", desc: "Process audio files" },
  { name: "Video Converter", icon: "🎬", path: "/video-tools", desc: "Process video files" },
  { name: "AI Writing", icon: "✍️", path: "/writing-tools", desc: "Text editing utilities" },
];

export default function Dashboard() {
  let history = [];
  try {
    history = JSON.parse(localStorage.getItem("omniHistory") || "[]");
    if (!Array.isArray(history)) history = [];
  } catch {
    history = [];
  }

  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <Link to="/" className="dashboard-logo">
          OMNI<span>CONVERT</span> AI
        </Link>
        <Link to="/" className="dashboard-home">Home</Link>
      </header>

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <span>YOUR WORKSPACE</span>
          <h1>Welcome to OmniConvert AI</h1>
          <p>All your conversion and productivity tools in one place.</p>
        </section>

        <section className="dashboard-stats">
          <div className="stat-card">
            <span>Available Tools</span>
            <h2>{tools.length}</h2>
          </div>
          <div className="stat-card">
            <span>Activities</span>
            <h2>{history.length}</h2>
          </div>
          <div className="stat-card">
            <span>Workspace</span>
            <h2>Active</h2>
          </div>
        </section>

        <h2 className="dashboard-section-title">Explore Your Tools</h2>

        <section className="dashboard-tools">
          {tools.map((tool) => (
            <Link
              to={tool.path}
              className="dashboard-tool-card"
              key={tool.path}
            >
              <span className="dashboard-tool-icon">{tool.icon}</span>
              <h3>{tool.name}</h3>
              <p>{tool.desc}</p>
              <span className="dashboard-open">Open Tool →</span>
            </Link>
          ))}
        </section>

        <section className="dashboard-history">
          <h2>Recent Activity</h2>

          {history.length === 0 ? (
            <p>No activity yet. Start using your tools!</p>
          ) : (
            history.slice(0, 8).map((item, index) => (
              <div className="history-item" key={index}>
                <span>{item.name || item.tool || "Tool used"}</span>
                <small>{item.date || "Recently"}</small>
              </div>
            ))
          )}

          <button
            className="history-clear"
            onClick={() => {
              localStorage.removeItem("omniHistory");
              window.location.reload();
            }}
          >
            Clear History
          </button>
        </section>
      </main>
    </div>
  );
}
