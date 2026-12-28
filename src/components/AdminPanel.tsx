'use client';

import { useState } from 'react';

export interface PendingGameItem {
  id: string;
  title: string;
  creator: string;
  genre: string;
  tech: string;
  tagline: string;
  playUrl: string;
  coverImage: string;
  submittedByEmail?: string;
  createdAt: string;
}

export default function AdminPanel({ initialGames }: { initialGames: PendingGameItem[] }) {
  const [games, setGames] = useState<PendingGameItem[]>(initialGames);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const act = async (id: string, action: 'approve' | 'reject') => {
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/games/${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || 'Action failed');
        return;
      }
      setGames((prev) => prev.filter((g) => g.id !== id));
      setMessage(action === 'approve' ? `Approved "${id}".` : `Rejected and removed "${id}".`);
    } catch {
      setMessage('Network error while performing moderation action.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="stats-card">
      <h2 className="stats-section-title">Pending Submissions ({games.length})</h2>
      {message && (
        <p className="stats-muted" style={{ marginBottom: 14, fontWeight: 700 }}>
          {message}
        </p>
      )}
      {games.length === 0 ? (
        <p className="stats-muted">No pending submissions right now.</p>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {games.map((g) => (
            <article
              key={g.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 16,
                padding: 14,
                border: '1.5px solid var(--border-subtle)',
                borderRadius: 'var(--r-sm)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ minWidth: 220, flex: 1 }}>
                <strong style={{ display: 'block', fontSize: 15 }}>{g.title}</strong>
                <div className="stats-muted" style={{ fontSize: 12.5, margin: '2px 0 6px' }}>
                  {g.genre} · {g.tech} · by {g.creator}
                  {g.submittedByEmail ? ` (${g.submittedByEmail})` : ''}
                </div>
                <p className="stats-muted" style={{ fontSize: 13, marginBottom: 6 }}>
                  {g.tagline}
                </p>
                <a
                  href={g.playUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 600 }}
                >
                  {g.playUrl}
                </a>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <button
                  type="button"
                  className="cookie-btn cookie-btn-accept"
                  disabled={busyId === g.id}
                  onClick={() => act(g.id, 'approve')}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="cookie-btn cookie-btn-ghost"
                  disabled={busyId === g.id}
                  onClick={() => act(g.id, 'reject')}
                >
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
