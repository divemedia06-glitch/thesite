'use client';

import React, { useState } from 'react';

interface Props {
  gameId: string;
  gameTitle: string;
  playUrl: string;
  initialPlays: number;
  initialRating: number;
  initialReviewCount: number;
  initialSentiment: string;
}

export default function GameStatsActions({
  gameId,
  gameTitle,
  playUrl,
  initialPlays,
  initialRating,
  initialReviewCount,
  initialSentiment,
}: Props) {
  const [plays, setPlays] = useState(initialPlays);
  const [rating, setRating] = useState(initialRating);
  const [reviewCount, setReviewCount] = useState(initialReviewCount);
  const [sentiment, setSentiment] = useState(initialSentiment);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [voted, setVoted] = useState(false);
  const [selectedStar, setSelectedStar] = useState<number>(0);
  const [hoverStar, setHoverStar] = useState<number>(0);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem('bgs_next_saved_v1');
      if (raw) {
        const ids = JSON.parse(raw) as string[];
        setSaved(Array.isArray(ids) && ids.includes(gameId));
      }
    } catch {
      // ignore storage errors
    }
  }, [gameId]);

  const toggleLibrary = () => {
    try {
      const raw = localStorage.getItem('bgs_next_saved_v1');
      const ids: string[] = raw ? JSON.parse(raw) : [];
      const exists = ids.includes(gameId);
      const next = exists ? ids.filter((x) => x !== gameId) : [gameId, ...ids];
      localStorage.setItem('bgs_next_saved_v1', JSON.stringify(next));
      setSaved(!exists);
      setMessage(exists ? 'Removed from Library.' : 'Saved to Library.');
    } catch {
      setMessage('Could not update Library.');
    }
  };

  const handlePlay = () => {
    window.open(playUrl, '_blank', 'noopener,noreferrer');
    fetch(`/api/games/${encodeURIComponent(gameId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'play' }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.game) {
          setPlays(data.game.plays);
        }
      })
      .catch(() => {});
  };

  const handleRate = async (stars: number) => {
    if (ratingBusy) return;
    setRatingBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(gameId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rate', rating: stars }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.game) {
          setRating(data.game.rating);
          setReviewCount(data.game.reviewCount);
          setSentiment(data.game.sentiment);
          setSelectedStar(stars);
          setVoted(true);
          setMessage(`Thanks — recorded ${stars}/5.`);
        }
      } else {
        const errData = await res.json().catch(() => null);
        setMessage(errData?.error || 'Could not save rating.');
      }
    } catch {
      setMessage('Network error while saving rating.');
    } finally {
      setRatingBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <button
        onClick={handlePlay}
        className="btn-steam-play"
        style={{ width: '100%', padding: '12px 16px', fontSize: 15 }}
      >
        Play {gameTitle} Free
      </button>

      <button
        type="button"
        onClick={toggleLibrary}
        className="btn-steam-secondary"
        style={{ width: '100%', padding: '9px 14px', fontSize: 13.5 }}
      >
        {saved ? 'Saved in Library' : 'Save to Library'}
      </button>

      <div className="detail-kv">
        <span>Recorded plays</span>
        <strong>{plays === 0 ? '0 (be first)' : plays.toLocaleString()}</strong>
      </div>

      <div className="detail-kv">
        <span>Player rating</span>
        <strong style={{ color: reviewCount > 0 ? 'var(--mint)' : 'var(--text-muted)' }}>
          {reviewCount > 0 ? `${rating.toFixed(1)} / 5 (${reviewCount})` : 'No ratings yet'}
        </strong>
      </div>

      <div style={{ paddingTop: 2 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            color: 'var(--text-muted)',
            marginBottom: 8,
          }}
        >
          <span>{voted ? sentiment : 'Rate this game'}</span>
          {(hoverStar > 0 || selectedStar > 0) && (
            <strong style={{ color: 'var(--ink)', fontSize: 12 }}>
              {hoverStar || selectedStar} / 5
            </strong>
          )}
        </div>
        <div
          className="star-rating-row"
          role="radiogroup"
          aria-label="Rate this game"
          onMouseLeave={() => setHoverStar(0)}
        >
          {[1, 2, 3, 4, 5].map((star) => {
            const active = star <= (hoverStar || selectedStar);
            return (
              <button
                key={star}
                type="button"
                disabled={ratingBusy}
                onClick={() => handleRate(star)}
                onMouseEnter={() => setHoverStar(star)}
                onFocus={() => setHoverStar(star)}
                onBlur={() => setHoverStar(0)}
                className={`star-btn ${active ? 'active' : ''}`}
                aria-label={`Rate ${star} out of 5`}
                aria-checked={selectedStar === star}
                role="radio"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="24"
                  height="24"
                  aria-hidden="true"
                  className="star-svg"
                >
                  <path
                    d="M12 2.2l2.92 6.08 6.68.93-4.86 4.68 1.18 6.63L12 17.34l-5.92 3.18 1.18-6.63-4.86-4.68 6.68-.93L12 2.2z"
                    fill={active ? '#f5b800' : 'transparent'}
                    stroke={active ? '#1c1c1a' : '#8a8a82'}
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            );
          })}
        </div>
        {message && (
          <div style={{ fontSize: 11.5, color: voted ? 'var(--mint)' : 'var(--ink-soft)', marginTop: 6 }}>
            {message}
          </div>
        )}
      </div>
    </div>
  );
}
