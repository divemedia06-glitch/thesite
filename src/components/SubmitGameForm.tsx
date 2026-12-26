'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { STORE_GENRES } from '@/data/games';
import { ALLOWED_IMAGE_TYPES, ALLOWED_TECH, MAX_IMAGE_BYTES, MAX_IMAGE_LABEL } from '@/lib/validation';

interface CreatedResult {
  id: string;
  title: string;
  genre: string;
  tech: string;
  coverImage: string;
  db: string;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function SubmitGameForm() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [playUrl, setPlayUrl] = useState('');
  const [genre, setGenre] = useState<string>(STORE_GENRES[0].name);
  const [tech, setTech] = useState<string>('WebGL');
  const [session, setSession] = useState('5–15 min');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [controls, setControls] = useState('');
  const [tagsText, setTagsText] = useState('');

  // Image upload state
  const [coverUrl, setCoverUrl] = useState('');
  const [uploadMeta, setUploadMeta] = useState<{ size: number; mime: string; provider: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateGame, setDuplicateGame] = useState<{ id: string; title: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [created, setCreated] = useState<CreatedResult | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);

    if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
      setUploadError('Unsupported file type. Upload a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError(`Image is ${formatSize(file.size)}. Maximum allowed size is ${MAX_IMAGE_LABEL}.`);
      return;
    }

    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Upload failed. Please try another image.');
        return;
      }
      setCoverUrl(data.url);
      setUploadMeta({ size: data.size, mime: data.mime, provider: data.provider });
    } catch {
      setUploadError('Network error while uploading image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setDuplicateGame(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);

      const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          creator,
          playUrl,
          genre,
          tech,
          session,
          tagline,
          description,
          controls,
          tags,
          coverImage: coverUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Could not publish game. Check the fields below.');
        if (data.duplicate?.id) {
          setDuplicateGame({ id: data.duplicate.id, title: data.duplicate.title });
        }
        if (data.details) setFieldErrors(data.details);
        return;
      }

      setCreated({
        id: data.game.id,
        title: data.game.title,
        genre: data.game.genre,
        tech: data.game.tech,
        coverImage: data.game.coverImage,
        db: data.db,
      });
    } catch {
      setFormError('Network error while publishing game. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="submit-success-card">
        <div className="steam-price-block" style={{ marginBottom: 14 }}>
          <span className="steam-price-badge">PUBLISHED</span>
          <span className="steam-price-label">{created.db === 'mongodb' ? 'MongoDB' : 'Local NoSQL DB'}</span>
        </div>
        <h1 className="page-heading">{created.title} is live!</h1>
        <p className="page-sub" style={{ marginBottom: 20 }}>
          Your submission has been saved to the database and now has its own indexable SEO page.
        </p>
        {created.coverImage && (
          <img
            src={created.coverImage}
            alt={created.title}
            style={{
              width: '100%',
              maxWidth: 540,
              aspectRatio: '16 / 9',
              objectFit: 'cover',
              borderRadius: 8,
              border: '1px solid var(--border)',
              marginBottom: 20,
            }}
          />
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link href={`/games/${created.id}`} className="btn-steam-play" style={{ textDecoration: 'none' }}>
            View game page
          </Link>
          <Link href="/" className="btn-steam-secondary" style={{ textDecoration: 'none' }}>
            Open storefront
          </Link>
          <button
            className="btn-steam-secondary"
            onClick={() => {
              setCreated(null);
              setTitle('');
              setCreator('');
              setPlayUrl('');
              setTagline('');
              setDescription('');
              setControls('');
              setTagsText('');
              setCoverUrl('');
              setUploadMeta(null);
            }}
          >
            Submit another game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="submit-layout">
      <form className="submit-panel" onSubmit={handleSubmit}>
        {formError && (
          <div className="form-alert-error" role="alert">
            <div>{formError}</div>
            {duplicateGame && (
              <div style={{ marginTop: 8 }}>
                <Link
                  href={`/games/${duplicateGame.id}`}
                  style={{ color: '#7f1d1d', textDecoration: 'underline', fontWeight: 700 }}
                >
                  View existing listing: {duplicateGame.title}
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Cover Image Uploader (2 MB hard cap) */}
        <div className="submit-block">
          <div className="submit-block-head">
            <h2 className="submit-block-title">Cover screenshot</h2>
            <span className="submit-limit-badge">PNG, JPG, WebP · Max {MAX_IMAGE_LABEL}</span>
          </div>

          <div
            className={`upload-dropzone ${isDragging ? 'dragging' : ''} ${uploadError ? 'has-error' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {uploading ? (
              <span>Uploading image to backend storage…</span>
            ) : coverUrl ? (
              <div className="upload-preview-row">
                <img src={coverUrl} alt="Uploaded cover preview" />
                <div>
                  <strong style={{ color: 'var(--mint)' }}>Screenshot uploaded</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {uploadMeta ? `${formatSize(uploadMeta.size)} / ${MAX_IMAGE_LABEL} max · ${uploadMeta.provider}` : coverUrl}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                    Click or drop another image to replace
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <strong style={{ color: 'var(--text)' }}>Drop a 16:9 first-page screenshot here</strong>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  or click to choose a file (strictly capped at {MAX_IMAGE_LABEL})
                </div>
              </div>
            )}
          </div>
          {uploadError && <p className="field-error">{uploadError}</p>}
          {fieldErrors.coverImage && <p className="field-error">{fieldErrors.coverImage[0]}</p>}
        </div>

        {/* Core Game Details */}
        <div className="submit-block">
          <h2 className="submit-block-title">Game details</h2>
          <div className="form-2col">
            <label className="submit-label">
              <span>Game title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sakura Touge"
              />
              {fieldErrors.title && <span className="field-error">{fieldErrors.title[0]}</span>}
            </label>
            <label className="submit-label">
              <span>Creator or host site *</span>
              <input
                type="text"
                required
                value={creator}
                onChange={(e) => setCreator(e.target.value)}
                placeholder="e.g. sakura-touge.pages.dev"
              />
              {fieldErrors.creator && <span className="field-error">{fieldErrors.creator[0]}</span>}
            </label>
          </div>

          <label className="submit-label">
            <span>Playable URL *</span>
            <input
              type="url"
              required
              value={playUrl}
              onChange={(e) => setPlayUrl(e.target.value)}
              placeholder="https://example.com/my-browser-game"
            />
            {fieldErrors.playUrl && <span className="field-error">{fieldErrors.playUrl[0]}</span>}
          </label>

          <div className="form-3col">
            <label className="submit-label">
              <span>Genre *</span>
              <select value={genre} onChange={(e) => setGenre(e.target.value)}>
                {STORE_GENRES.map((g) => (
                  <option key={g.name} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="submit-label">
              <span>Engine *</span>
              <select value={tech} onChange={(e) => setTech(e.target.value)}>
                {ALLOWED_TECH.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="submit-label">
              <span>Session length</span>
              <input
                type="text"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                placeholder="5–15 min"
              />
            </label>
          </div>

          <label className="submit-label">
            <span>Short tagline * ({tagline.length}/180)</span>
            <input
              type="text"
              required
              maxLength={180}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="One-sentence pitch shown on storefront cards"
            />
            {fieldErrors.tagline && <span className="field-error">{fieldErrors.tagline[0]}</span>}
          </label>

          <label className="submit-label">
            <span>Full description *</span>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe gameplay, modes, tracks, or what makes this browser game stand out."
            />
            {fieldErrors.description && <span className="field-error">{fieldErrors.description[0]}</span>}
          </label>

          <div className="form-2col">
            <label className="submit-label">
              <span>Controls *</span>
              <input
                type="text"
                required
                value={controls}
                onChange={(e) => setControls(e.target.value)}
                placeholder="WASD to move, Space to jump"
              />
              {fieldErrors.controls && <span className="field-error">{fieldErrors.controls[0]}</span>}
            </label>
            <label className="submit-label">
              <span>Tags (comma-separated)</span>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Drift, Online, Free"
              />
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Link href="/" className="btn-steam-secondary" style={{ textDecoration: 'none' }}>
            Cancel
          </Link>
          <button type="submit" className="btn-steam-play" disabled={submitting || uploading}>
            {submitting ? 'Publishing…' : 'Publish game'}
          </button>
        </div>
      </form>

      {/* Live Storefront Card Preview */}
      <aside className="submit-preview-col">
        <div className="submit-block-title" style={{ marginBottom: 10 }}>
          Live store preview
        </div>
        <div className="capsule-card" style={{ cursor: 'default' }}>
          <div className="capsule-media" style={{ display: 'grid', placeItems: 'center' }}>
            {coverUrl ? (
              <img src={coverUrl} alt="Live preview" />
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
                16:9 screenshot preview
              </span>
            )}
          </div>
          <div className="capsule-foot">
            <h3 className="capsule-title">{title.trim() || 'Your Game Title'}</h3>
            <p className="capsule-desc">
              {tagline.trim() || 'Your short one-sentence pitch appears here on the storefront.'}
            </p>
            <div className="capsule-foot-row">
              <div className="steam-price-block">
                <span className="steam-price-badge">FREE</span>
                <span className="steam-price-label">{tech}</span>
              </div>
              <span className="btn-steam-play" style={{ padding: '5px 12px', fontSize: 12 }}>
                Play
              </span>
            </div>
          </div>
        </div>

        <div className="detail-well" style={{ marginTop: 14 }}>
          <div className="detail-kv">
            <span>Database</span>
            <strong>NoSQL (MongoDB / JSON)</strong>
          </div>
          <div className="detail-kv">
            <span>Image storage</span>
            <strong>Blob / Local Disk</strong>
          </div>
          <div className="detail-kv" style={{ border: 'none', paddingBottom: 0 }}>
            <span>Max upload size</span>
            <strong style={{ color: 'var(--mint)' }}>{MAX_IMAGE_LABEL}</strong>
          </div>
        </div>
      </aside>
    </div>
  );
}
