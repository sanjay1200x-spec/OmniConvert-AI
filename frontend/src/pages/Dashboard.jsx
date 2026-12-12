import { Link } from 'react-router-dom';
import { getUser } from '../lib/auth.js';
import { getRecent, getStats } from '../lib/files.js';
import ToolCard from '../components/ToolCard.jsx';

const CATEGORY_ICONS = {
  pdf: '📄',
  image: '🖼️',
  audio: '🎵',
  video: '🎬',
  text: '🧠',
  other: '📦'
};

const QUICK_TOOLS = [
  { to: '/pdf-tools', icon: '📄', color: '', title: 'PDF Tools', desc: 'Merge, split, extract, rotate and reorder pages.', tag: 'pdf-lib' },
  { to: '/image-converter', icon: '🔁', color: 'blue', title: 'Image Converter', desc: 'JPG, PNG and WebP conversion with quality control.', tag: 'canvas' },
  { to: '/image-enhancer', icon: '✨', color: 'pink', title: 'Image Enhancer', desc: 'Brightness, contrast and sharpness with comparison.', tag: 'local' },
  { to: '/audio-tools', icon: '🎵', color: 'cyan', title: 'Audio Converter', desc: 'Convert audio to MP3 or WAV with progress.', tag: 'FFmpeg' },
  { to: '/video-tools', icon: '🎬', color: 'amber', title: 'Video Converter', desc: 'MP4/WebM, resolution and compression control.', tag: 'FFmpeg' },
  { to: '/ai-tools', icon: '🧠', color: 'green', title: 'Text Assistant', desc: 'Summarize, correct, paraphrase and improve text.', tag: 'local' }
];

export default function Dashboard() {
  const user = getUser();
  const recent = getRecent();
  const stats = getStats();
  const byCategory = stats.byCategory || {};

  const derived = [
    { label: 'Total conversions', value: stats.total || 0, sub: 'processed on this device' },
    { label: 'PDF jobs', value: byCategory.pdf || 0, sub: 'merge / split / rotate …' },
    { label: 'Image jobs', value: byCategory.image || 0, sub: 'convert / enhance' },
    { label: 'Media jobs', value: (byCategory.audio || 0) + (byCategory.video || 0), sub: 'audio + video transcodes' }
  ];

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Workspace</span>
        <h1>
          Hey, {user?.name?.split(' ')[0] || 'there'} 👋
        </h1>
        <p>
          Everything below is stored locally in this browser — recent files and statistics never
          leave your device.
        </p>
      </div>

      <div className="stat-grid stagger">
        {derived.map((s) => (
          <div className="stat-card" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Quick access</h2>
            <p className="panel-sub">Every tool on the platform, one click away.</p>
          </div>
        </div>
        <div className="grid grid-3 stagger">
          {QUICK_TOOLS.map((t) => (
            <ToolCard key={t.to} {...t} />
          ))}
        </div>
      </div>

      <div className="grid grid-2">
        <div>
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Recently processed</h2>
              <p className="panel-sub">Your last {Math.min(recent.length, 12)} conversions.</p>
            </div>
          </div>
          <div className="list-card">
            {recent.length === 0 ? (
              <div className="empty">
                Nothing yet — convert a file and it will appear here.
                <div style={{ marginTop: 14 }}>
                  <Link to="/pdf-tools" className="btn btn-primary btn-sm">
                    Process your first file
                  </Link>
                </div>
              </div>
            ) : (
              recent.map((r, i) => (
                <div className="list-row" key={`${r.at}-${i}`}>
                  <div className="lr-icon">{CATEGORY_ICONS[r.category] || '📦'}</div>
                  <div className="lr-main">
                    <div className="lr-title">{r.name}</div>
                    <div className="lr-sub">
                      {r.tool} · {new Date(r.at).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Processing statistics</h2>
              <p className="panel-sub">Breakdown by tool category.</p>
            </div>
          </div>
          <div className="list-card">
            {['pdf', 'image', 'audio', 'video', 'text'].map((cat) => {
              const count = byCategory[cat] || 0;
              const total = Math.max(1, stats.total || 1);
              const pct = Math.round((count / total) * 100);
              return (
                <div className="list-row" key={cat}>
                  <div className="lr-icon">{CATEGORY_ICONS[cat]}</div>
                  <div className="lr-main">
                    <div className="lr-title" style={{ textTransform: 'capitalize' }}>
                      {cat} tools
                    </div>
                    <div className="progress" style={{ marginTop: 8 }}>
                      <div className="progress-bar" style={{ width: `${count ? pct : 0}%` }} />
                    </div>
                  </div>
                  <div className="mono" style={{ color: 'var(--cyan)' }}>
                    {count}
                  </div>
                </div>
              );
            })}
            {(stats.total || 0) === 0 && (
              <div className="empty">Statistics appear once you process something.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
