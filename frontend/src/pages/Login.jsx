import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { saveDemoUser, getUser } from '../lib/auth.js';

export default function Login() {
  const navigate = useNavigate();
  const existing = getUser();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');

  function submit(e) {
    e.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError('Enter an email and password to continue.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('That email address does not look valid.');
      return;
    }
    // Demo auth: no backend exists, so we create/refresh a local demo profile.
    // The password is only required by the form — it is never stored and never
    // checked against anything; there is nothing to check it against.
    const name = form.email.split('@')[0];
    saveDemoUser({ name, email: form.email.trim() });
    navigate('/dashboard');
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <span className="hero-badge">Demo access</span>
        <h1>Welcome back</h1>
        <p className="auth-sub">
          {existing
            ? `You are signed in as ${existing.email}. Signing in again replaces the demo profile.`
            : 'Sign in to your OmniConvert AI demo profile.'}
        </p>

        <div className="auth-note">
          ⚠️ <strong>Demo authentication only.</strong> This project has no backend: sign-in is a
          local demo stored in your browser. No password is saved, and this must never be used as
          production authentication.
        </div>

        <form onSubmit={submit} noValidate>
          <div className="field">
            <label className="label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="login-pass">Password</label>
            <input
              id="login-pass"
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="Any password works in demo mode"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          {error && <div className="status error">{error}</div>}

          <button className="btn btn-primary btn-block" type="submit" style={{ marginTop: 14 }}>
            Sign in (demo)
          </button>
        </form>

        <p className="auth-switch">
          No profile yet? <Link to="/signup">Create one</Link>
        </p>
      </div>
    </div>
  );
}
