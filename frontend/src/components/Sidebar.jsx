import { NavLink } from 'react-router-dom';

const SECTIONS = [
  {
    title: 'Assistant',
    links: [
      { to: '/omni-voice', icon: '🎙️', label: 'OmniVoice Assistant' },
      { to: '/voice-history', icon: '💬', label: 'Chat History' },
      { to: '/voice-settings', icon: '⚙️', label: 'Settings' }
    ]
  },
  {
    title: 'Overview',
    links: [{ to: '/dashboard', icon: '▦', label: 'Dashboard' }]
  },
  {
    title: 'Documents',
    links: [{ to: '/pdf-tools', icon: '📄', label: 'PDF Tools' }]
  },
  {
    title: 'Images',
    links: [
      { to: '/image-tools', icon: '🖼️', label: 'Image Hub' },
      { to: '/image-converter', icon: '🔁', label: 'Image Converter' },
      { to: '/image-enhancer', icon: '✨', label: 'Image Enhancer' }
    ]
  },
  {
    title: 'Media',
    links: [
      { to: '/media-tools', icon: '🎛️', label: 'Media Hub' },
      { to: '/audio-tools', icon: '🎵', label: 'Audio Converter' },
      { to: '/video-tools', icon: '🎬', label: 'Video Converter' }
    ]
  },
  {
    title: 'Productivity',
    links: [{ to: '/ai-tools', icon: '🧠', label: 'Text Assistant' }]
  }
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      {SECTIONS.map((sec) => (
        <div className="side-section" key={sec.title}>
          <div className="side-title">{sec.title}</div>
          {sec.links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) => (isActive ? 'side-link active' : 'side-link')}
            >
              <span className="side-icon">{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </div>
      ))}
    </aside>
  );
}
