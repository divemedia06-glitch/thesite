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
  const [message, setMessage] = useState<string | null>(null);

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
          setVoted(true);
          setMessage(`Thanks — recorded ${stars}/5.`);
        }
      } else {
        setMessage('Could not save rating.');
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
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>
          {voted ? sentiment : 'Rate this game (saved to DB)'}
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              disabled={ratingBusy}
              onClick={() => handleRate(star)}
              className="filter-chip"
              style={{ flex: 1, textAlign: 'center', padding: '5px 0' }}
              aria-label={`Rate ${star} out of 5`}
            >
              {star}★
            </button>
          ))}
        </div>
        {message && (
          <div style={{ fontSize: 11.5, color: 'var(--mint)', marginTop: 6 }}>{message}</div>
        )}
      </div>
    </div>
  );
}
