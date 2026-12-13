
import { Link } from "react-router-dom";
import {
  FileText,
  Image,
  Music,
  Video,
  Sparkles,
  WandSparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  FolderOpen,
} from "lucide-react";

const tools = [
  {
    title: "PDF Tools",
    description: "Merge, split and manage PDF files.",
    icon: FileText,
    path: "/pdf-tools",
    color: "purple",
  },
  {
    title: "Image Tools",
    description: "Convert and enhance your images.",
    icon: Image,
    path: "/image-tools",
    color: "blue",
  },
  {
    title: "Audio Tools",
    description: "Convert audio into different formats.",
    icon: Music,
    path: "/audio-tools",
    color: "pink",
  },
  {
    title: "Video Tools",
    description: "Convert and manage video files.",
    icon: Video,
    path: "/video-tools",
    color: "orange",
  },
  {
    title: "AI Image Enhancer",
    description: "Preview and improve your images.",
    icon: Sparkles,
    path: "/enhancer",
    color: "green",
  },
  {
    title: "AI Writing Assistant",
    description: "Improve and refine your content.",
    icon: WandSparkles,
    path: "/writing-tools",
    color: "cyan",
  },
];

export default function Home() {
  return (
    <div className="home-page">
      <nav className="home-navbar">
        <Link to="/" className="home-brand">
          OMNI<span>CONVERT</span> AI
        </Link>
        <div className="home-nav-links">
          <a href="#features">Features</a>
          <Link to="/login">Sign In</Link>
          <Link to="/signup" className="nav-signup">Get Started</Link>
        </div>
      </nav>

      <section className="home-hero">
        <div className="hero-badge">
          <Sparkles size={15} /> YOUR ALL-IN-ONE AI WORKSPACE
        </div>

        <h1>
          Everything you need.
          <br />
          <span>One powerful platform.</span>
        </h1>

        <p>
          Convert, edit and enhance your files with OmniConvert AI.
          Simple tools, powerful results.
        </p>

        <Link to="/pdf-tools" className="hero-button">
          Explore Tools <ArrowRight size={18} />
        </Link>

        <div className="hero-stats">
          <div><FileText /> PDF</div>
          <div><Image /> IMAGE</div>
          <div><Video /> VIDEO</div>
        </div>
      </section>

      <section className="benefits">
        <div>
          <Zap />
          <h3>Easy to Use</h3>
          <p>Simple tools and workflow</p>
        </div>
        <div>
          <FolderOpen />
          <h3>File Workspace</h3>
          <p>Manage your files in one place</p>
        </div>
        <div>
          <ShieldCheck />
          <h3>Private Processing</h3>
          <p>Your files stay in your browser</p>
        </div>
      </section>

      <section className="tools-section" id="features">
        <div className="section-heading">
          <span>OUR FEATURES</span>
          <h2>Explore Our Tools</h2>
          <p>Choose a tool to get started.</p>
        </div>

        <div className="tools-grid">
          {tools.map((tool) => {
            const Icon = tool.icon;

            return (
              <Link
                to={tool.path}
                className="tool-card"
                key={tool.title}
              >
                <div className={`tool-icon ${tool.color}`}>
                  <Icon size={27} />
                </div>
                <h3>{tool.title}</h3>
                <p>{tool.description}</p>
                <span className="tool-link">
                  Open Tool <ArrowRight size={16} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="home-footer">
        © 2026 OmniConvert AI. All rights reserved.
      </footer>
    </div>
  );
}
