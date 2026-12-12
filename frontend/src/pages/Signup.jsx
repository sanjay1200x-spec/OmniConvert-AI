import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { saveDemoUser } from '../lib/auth.js';

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');

  function submit(e) {
    e.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();

    if (!name || !email || !form.password) {
      setError('All fields are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('That email address does not look valid.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }

    // Demo auth: only name + email are persisted locally. The password is
    // validated client-side and discarded — it is never written to storage.
    saveDemoUser({ name, email });
    navigate('/dashboard');
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <span className="hero-badge">Free demo profile</span>
        <h1>Create your profile</h1>
        <p className="auth-sub">Track recent conversions and stats on your dashboard.</p>

        <div className="auth-note">
          ⚠️ <strong>Demo authentication only.</strong> There is no server behind this form: your
          name and email are saved to this browser's localStorage, and your password is never
          stored. Do not use a real password — this is not secure production authentication.
        </div>

        <form onSubmit={submit} noValidate>
          <div className="field">
            <label className="label" htmlFor="su-name">Full name</label>
            <input
              id="su-name"
              className="input"
              type="text"
              autoComplete="name"
              placeholder="Ada Lovelace"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="su-email">Email</label>
            <input
              id="su-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="su-pass">Password</label>
            <input
              id="su-pass"
              className="input"
              type="password"
              autoComplete="new-password"
              placeholder="At least 6 characters (not stored)"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="su-confirm">Confirm password</label>
            <input
              id="su-confirm"
              className="input"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat the password"
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            />
          </div>

          {error && <div className="status error">{error}</div>}

          <button className="btn btn-primary btn-block" type="submit" style={{ marginTop: 14 }}>
            Create demo account
          </button>
        </form>

        <p className="auth-switch">
          Already have a profile? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
