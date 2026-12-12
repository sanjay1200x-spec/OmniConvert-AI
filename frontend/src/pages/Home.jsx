import {
  FileText, Image, Music, Video,
  Sparkles, ArrowRight, Zap, ShieldCheck
} from "lucide-react";
import { Link } from "react-router-dom";

function Home() {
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
      title: "AI Tools",
      description: "Improve and refine your content.",
      icon: Sparkles,
      path: "/writing-tools",
      color: "green",
    },
  ];

  return (
    <div className="dashboard">
      <section className="hero-section">
        <div className="hero-text">
          <span className="hero-tag">
            <Sparkles size={14} /> YOUR ALL-IN-ONE AI WORKSPACE
          </span>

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
        </div>

        <div className="hero-art">
          <div className="art-circle">
            <Sparkles size={70} />
          </div>
          <div className="floating-card card-one">
            <FileText size={22} /> PDF
          </div>
          <div className="floating-card card-two">
            <Image size={22} /> IMAGE
          </div>
          <div className="floating-card card-three">
            <Video size={22} /> VIDEO
          </div>
        </div>
      </section>

      <section className="feature-row">
        <div className="feature-item">
          <div className="feature-icon"><Zap size={22} /></div>
          <div>
            <strong>Easy to Use</strong>
            <p>Simple tools and workflow</p>
          </div>
        </div>

        <div className="feature-item">
          <div className="feature-icon"><ShieldCheck size={22} /></div>
          <div>
            <strong>File Workspace</strong>
            <p>Manage your files in one place</p>
          </div>
        </div>

        <div className="feature-item">
          <div className="feature-icon"><Sparkles size={22} /></div>
          <div>
            <strong>AI Powered</strong>
            <p>Smart content assistance</p>
          </div>
        </div>
      </section>

      <section className="tools-section">
        <div className="section-heading">
          <div>
            <span className="section-tag">OUR FEATURES</span>
            <h2>Explore Our Tools</h2>
            <p>Choose a tool to get started.</p>
          </div>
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

                <div className="tool-open">
                  Open Tool <ArrowRight size={16} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default Home;