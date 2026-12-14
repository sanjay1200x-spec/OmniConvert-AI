import "./Dashboard.css";
import { Link, useNavigate } from "react-router-dom";
import {
  FileText, Image, Music, Video, Sparkles, PenTool,
  LayoutDashboard, Settings, Clock, ArrowUpRight,
  Home, Menu, X
} from "lucide-react";
import { useState } from "react";
import { getUser, logout } from "../lib/auth.js";
import { getRecent, getStats } from "../lib/files.js";

const tools = [
  { title: "PDF Tools", desc: "Merge, split and manage PDF files.", icon: FileText, path: "/pdf-tools", color: "purple", tag: "PDF-LIB" },
  { title: "Image Converter", desc: "Convert images into different formats.", icon: Image, path: "/image-converter", color: "blue", tag: "CANVAS" },
  { title: "Image Enhancer", desc: "Enhance your images with local tools.", icon: Sparkles, path: "/image-enhancer", color: "pink", tag: "LOCAL" },
  { title: "Audio Converter", desc: "Convert audio into different formats.", icon: Music, path: "/audio-tools", color: "green", tag: "FFMPEG" },
  { title: "Video Converter", desc: "Convert and manage video files.", icon: Video, path: "/video-tools", color: "orange", tag: "FFMPEG" },
  { title: "Text Assistant", desc: "Write, improve and refine your content.", icon: PenTool, path: "/ai-tools", color: "cyan", tag: "AI TOOLS" }
];

function formatWhen(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

export default function Dashboard() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const user = getUser();
  const name = String(user?.name || '').trim();
  const initial = (name || user?.email || '?').trim().charAt(0).toUpperCase();
  const firstName = name.split(/\s+/)[0] || 'there';

  const recent = getRecent();
  const stats = getStats();

  function onLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="dashboard">

      <header className="dash-navbar">
        <Link to="/" className="nav-brand">
          <span className="brand-symbol">⌘</span>
          OmniConvert <span className="brand-ai">AI</span>
        </Link>

        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X /> : <Menu />}
        </button>

        <nav className={`nav-links ${menuOpen ? "nav-open" : ""}`}>
          <Link to="/">Home</Link>
          <Link to="/pdf-tools">PDF Tools</Link>
          <Link to="/image-tools">Image Tools</Link>
          <Link to="/media-tools">Media Tools</Link>
          <Link to="/ai-tools">AI Tools</Link>
          <Link to="/dashboard" className="nav-active">Dashboard</Link>
        </nav>

        <div className="nav-user">
          <span className="user-avatar">{initial}</span>
          <span>{name || user?.email || 'Demo profile'}</span>
          <button type="button" className="logout-btn" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <div className="dash-layout">

        <aside className={`dash-sidebar ${menuOpen ? "sidebar-open" : ""}`}>
          <p className="side-label">OVERVIEW</p>
          <Link to="/dashboard" className="side-link active">
            <LayoutDashboard size={19} /> Dashboard
          </Link>

          <p className="side-label">DOCUMENTS</p>
          <Link to="/pdf-tools" className="side-link">
            <FileText size={19} /> PDF Tools
          </Link>

          <p className="side-label">IMAGES</p>
          <Link to="/image-tools" className="side-link">
            <Image size={19} /> Image Hub
          </Link>
          <Link to="/image-converter" className="side-link">
            <Image size={19} /> Image Converter
          </Link>
          <Link to="/image-enhancer" className="side-link">
            <Sparkles size={19} /> Image Enhancer
          </Link>

          <p className="side-label">MEDIA</p>
          <Link to="/audio-tools" className="side-link">
            <Music size={19} /> Audio Converter
          </Link>
          <Link to="/video-tools" className="side-link">
            <Video size={19} /> Video Converter
          </Link>

          <p className="side-label">AI WORKSPACE</p>
          <Link to="/ai-tools" className="side-link">
            <PenTool size={19} /> Text Assistant
          </Link>

          <div className="side-bottom">
            <Link to="/" className="side-link">
              <Home size={19} /> Home
            </Link>
            <Link to="/voice-settings" className="side-link">
              <Settings size={19} /> Settings
            </Link>
          </div>
        </aside>

        <main className="dash-main">

          <div className="dash-page-heading">
            <div>
              <span className="dash-muted">WORKSPACE / OVERVIEW</span>
              <h1>Dashboard</h1>
              <p>Welcome back, {firstName}! Here's your workspace.</p>
            </div>
            <Link to="/" className="dash-website-btn">Visit Website ↗</Link>
          </div>

          <section className="quick-access">
            <div className="quick-heading">
              <div>
                <h2>Quick access</h2>
                <p>Every tool on the platform, one click away.</p>
              </div>
              <span className="available-badge">● All tools available</span>
            </div>

            <div className="dash-grid">
              {tools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link to={tool.path} className="dash-tool-card" key={tool.title}>
                    <div className={`dash-icon ${tool.color}`}>
                      <Icon size={27} />
                    </div>
                    <h3>{tool.title}</h3>
                    <p>{tool.desc}</p>
                    <span className="dash-open">
                      {tool.tag} <ArrowUpRight size={16} />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="dash-activity">
            <div className="quick-heading">
              <div>
                <h2>Recent activity</h2>
                <p>Your last conversions — stored on this device only.</p>
              </div>
              <span className="available-badge">● {stats.total || 0} total</span>
            </div>

            {recent.length === 0 ? (
              <p className="dash-muted">Nothing converted yet — open a tool and your files will show up here.</p>
            ) : (
              <ul className="activity-list">
                {recent.slice(0, 5).map((r, i) => (
                  <li className="activity-row" key={`${r.at || ''}-${i}`}>
                    <span className="activity-name">{r.name}</span>
                    <span className="activity-tool">{r.tool}</span>
                    <time dateTime={r.at || undefined}>{formatWhen(r.at)}</time>
                  </li>
                ))}
              </ul>
            )}

            {stats.byCategory && Object.keys(stats.byCategory).length > 0 && (
              <div className="stat-chips">
                {Object.entries(stats.byCategory).map(([cat, n]) => (
                  <span className="stat-chip" key={cat}>{cat}: {n}</span>
                ))}
              </div>
            )}
          </section>

          <section className="dash-bottom-info">
            <div className="info-card">
              <Clock size={23} />
              <div>
                <h3>Available anytime</h3>
                <p>Your workspace is ready whenever you need it.</p>
              </div>
            </div>
            <div className="info-card">
              <Sparkles size={23} />
              <div>
                <h3>One powerful platform</h3>
                <p>All your essential file tools in one place.</p>
              </div>
            </div>
          </section>

          <footer className="dash-footer">
            © 2026 OmniConvert AI. All rights reserved.
          </footer>

        </main>
      </div>
    </div>
  );
}
