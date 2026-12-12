import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { getUser, logout } from '../lib/auth.js';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/pdf-tools', label: 'PDF Tools' },
  { to: '/image-tools', label: 'Image Tools' },
  { to: '/media-tools', label: 'Media Tools' },
  { to: '/ai-tools', label: 'AI Tools' },
  { to: '/dashboard', label: 'Dashboard' }
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const user = getUser();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    setOpen(false);
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="nav-inner">
        <Link to="/" className="nav-brand" onClick={() => setOpen(false)}>
          <span className="brand-mark">⌘</span>
          OmniConvert <span className="grad-text">AI</span>
        </Link>

        <button
          className="nav-toggle"
          aria-label="Toggle navigation"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? '✕' : '☰'}
        </button>

        <nav className={open ? 'nav-links open' : 'nav-links'}>
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              onClick={() => setOpen(false)}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <span className="nav-user desktop-only">
                <span className="avatar">{(user.name || 'U').charAt(0).toUpperCase()}</span>
                {user.name}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm desktop-only" onClick={() => setOpen(false)}>
                Log in
              </Link>
              <Link to="/signup" className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
