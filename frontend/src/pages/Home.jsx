import { Link } from 'react-router-dom';
import ToolCard from '../components/ToolCard.jsx';
import { getUser } from '../lib/auth.js';

const FEATURES = [
  {
    icon: '📄',
    color: '',
    title: 'PDF Suite',
    desc: 'Merge, split, extract, delete, rotate and reorder PDF pages — entirely in your browser with pdf-lib.',
    to: '/pdf-tools',
    tag: '100% local'
  },
  {
    icon: '🖼️',
    color: 'blue',
    title: 'Image Converter',
    desc: 'Convert JPG, PNG and WebP with live preview and quality control. No upload, no queue.',
    to: '/image-converter',
    tag: 'JPG · PNG · WebP'
  },
  {
    icon: '✨',
    color: 'pink',
    title: 'Image Enhancer',
    desc: 'Brightness, contrast and sharpness tuning with a before/after comparison slider.',
    to: '/image-enhancer',
    tag: 'Browser-based'
  },
  {
    icon: '🎵',
    color: 'cyan',
    title: 'Audio Converter',
    desc: 'Convert audio to MP3 or WAV with progress reporting, powered by FFmpeg running locally.',
    to: '/audio-tools',
    tag: 'FFmpeg.wasm'
  },
  {
    icon: '🎬',
    color: 'amber',
    title: 'Video Converter',
    desc: 'Transcode to MP4 or WebM, pick a resolution and compression level, watch it happen live.',
    to: '/video-tools',
    tag: 'FFmpeg.wasm'
  },
  {
    icon: '🧠',
    color: 'green',
    title: 'Text Assistant',
    desc: 'Summarize, correct, paraphrase and improve text with transparent, browser-based tools.',
    to: '/ai-tools',
    tag: 'No API keys'
  }
];

const STEPS = [
  { n: '01', t: 'Pick a tool', d: 'Every converter is one click from the home page or the dashboard.' },
  { n: '02', t: 'Drop your file', d: 'Files are read straight from your device — nothing is uploaded to a server.' },
  { n: '03', t: 'Download the result', d: 'Processing runs locally, then the output downloads instantly.' }
];

export default function Home() {
  const user = getUser();
  return (
    <div>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <span className="hero-badge">◆ Browser-native file studio</span>
            <h1>
              Convert anything.
              <br />
              <span className="grad-text">Upload nothing.</span>
            </h1>
            <p className="hero-sub">
              OmniConvert AI brings PDF surgery, image conversion, audio and video transcoding and
              smart text tools into one dark, fast workspace — running entirely on your device.
            </p>
            <div className="hero-actions">
              <Link to={user ? '/dashboard' : '/signup'} className="btn btn-primary">
                {user ? 'Open Dashboard' : 'Get started free'} →
              </Link>
              <Link to="/pdf-tools" className="btn btn-ghost">
                Try PDF tools
              </Link>
            </div>
            <div className="hero-meta">
              <span>
                <i className="dot" /> Files stay on your device
              </span>
              <span>◈ No account required for tools</span>
              <span>◈ Free for academic use</span>
            </div>
          </div>

          <div className="hero-art" aria-hidden="true">
            <div className="orb orb-1" />
            <div className="orb orb-2" />
            <div className="orb orb-3" />
            <div className="float-card fc-1">
              <strong>report.pdf → pages split</strong>
              <small>pdf-lib · local · 0.4 s</small>
            </div>
            <div className="float-card fc-2">
              <strong>clip.mov → clip.mp4</strong>
              <small>FFmpeg.wasm · 720p · 62%</small>
            </div>
            <div className="float-card fc-3">
              <strong>photo.heic → photo.jpg</strong>
              <small>canvas · quality 92</small>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-inner">
          <div className="section-head">
            <h2>
              Every tool you need, <span className="grad-text">one workspace</span>
            </h2>
            <p>Purpose-built converters with real processing, real previews and real downloads.</p>
          </div>
          <div className="grid grid-3 stagger">
            {FEATURES.map((f) => (
              <ToolCard key={f.title} to={f.to} icon={f.icon} color={f.color} title={f.title} description={f.desc} tag={f.tag} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-inner">
          <div className="section-head">
            <h2>How it works</h2>
            <p>Three steps, no waiting rooms, no file size ransom.</p>
          </div>
          <div className="grid grid-3 stagger">
            {STEPS.map((s) => (
              <div className="feature-card" key={s.n}>
                <div className="stat-value" style={{ fontSize: 34 }}>
                  {s.n}
                </div>
                <h3 style={{ marginTop: 10 }}>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-inner">
          <div className="panel" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <h2 style={{ fontSize: 30 }}>
              Ready to convert? <span className="grad-text">Start now.</span>
            </h2>
            <p className="muted" style={{ maxWidth: 520, margin: '0 auto 22px' }}>
              Create a demo profile to track your recent conversions on the dashboard — or jump
              straight into any tool.
            </p>
            <div className="btn-row" style={{ justifyContent: 'center' }}>
              <Link to="/signup" className="btn btn-primary">
                Create demo account
              </Link>
              <Link to="/image-converter" className="btn btn-ghost">
                Convert an image
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="footer-links">
          <Link to="/pdf-tools">PDF Tools</Link>
          <Link to="/image-tools">Image Tools</Link>
          <Link to="/media-tools">Media Tools</Link>
          <Link to="/ai-tools">Text Assistant</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>
        OmniConvert AI — a browser-based conversion platform. All processing happens locally on
        your device.
      </footer>
    </div>
  );
}
