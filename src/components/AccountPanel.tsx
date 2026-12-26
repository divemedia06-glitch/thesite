'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

interface UserInfo {
  id: string;
  email: string;
  displayName: string;
}

export default function AccountPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get('next');
  const safeNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/submit';

  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => setUser(d.user || null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login' ? { email, password } : { displayName, email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        if (data.details) setFieldErrors(data.details);
        return;
      }
      setUser(data.user);
      router.push(safeNext);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    router.refresh();
  };

  if (loading) {
    return (
      <div className="submit-block" style={{ maxWidth: 480 }}>
        <span>Checking account status…</span>
      </div>
    );
  }

  if (user) {
    return (
      <div className="submit-block" style={{ maxWidth: 520 }}>
        <div className="steam-price-block" style={{ alignSelf: 'flex-start' }}>
          <span className="steam-price-badge">SIGNED IN</span>
          <span className="steam-price-label">{user.displayName}</span>
        </div>
        <h2 className="submit-block-title" style={{ fontSize: 22 }}>
          Welcome back, {user.displayName}
        </h2>
        <div className="detail-kv">
          <span>Email</span>
          <strong>{user.email}</strong>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
          <Link href="/submit" className="btn-steam-play" style={{ textDecoration: 'none' }}>
            Submit a game
          </Link>
          <button type="button" className="btn-steam-secondary" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="submit-block" style={{ maxWidth: 480 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className={`filter-chip ${mode === 'login' ? 'active' : ''}`}
          onClick={() => {
            setMode('login');
            setError(null);
            setFieldErrors({});
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          className={`filter-chip ${mode === 'register' ? 'active' : ''}`}
          onClick={() => {
            setMode('register');
            setError(null);
            setFieldErrors({});
          }}
        >
          Create account
        </button>
      </div>

      {error && (
        <div className="form-alert-error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {mode === 'register' && (
          <label className="submit-label">
            <span>Display name</span>
            <input
              type="text"
              required
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your creator name"
            />
            {fieldErrors.displayName && <span className="field-error">{fieldErrors.displayName[0]}</span>}
          </label>
        )}

        <label className="submit-label">
          <span>Email address</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {fieldErrors.email && <span className="field-error">{fieldErrors.email[0]}</span>}
        </label>

        <label className="submit-label">
          <span>Password</span>
          <input
            type="password"
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'login' ? 'Enter password' : 'Min 8 chars, letter + number'}
          />
          {fieldErrors.password && <span className="field-error">{fieldErrors.password[0]}</span>}
        </label>

        <button type="submit" className="btn-steam-play" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-muted)' }}>
        An account is only required to upload and submit games. Playing games is always free without signing in.
      </p>
    </div>
  );
}
