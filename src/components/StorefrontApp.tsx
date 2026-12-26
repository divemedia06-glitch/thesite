'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CURATED_COLLECTIONS,
  GAMES as INITIAL_GAMES,
  STORE_GENRES,
  type GameEntry,
} from '@/data/games';
import { createFallbackCover } from '@/lib/art';
import { slugifyGenre } from '@/lib/seo';
import AdSlot from '@/components/AdSlot';
import {
  BrandLogo,
  GenrePixelIcon,
  PixelBookmark,
  PixelPlay,
  PixelPlus,
  PixelSearch,
  PixelSparkle,
  PixelTrophy,
} from '@/components/PixelIcons';

type StoreView = 'store' | 'discover' | 'charts' | 'collections';
type CatalogTab = 'trending' | 'topRated' | 'newReleases' | 'multiplayer' | 'quickPlay';
type DrawerTab = 'saved' | 'recent';

const STORAGE_KEYS = {
  saved: 'bgs_next_saved_v1',
  recent: 'bgs_next_recent_v1',
  custom: 'bgs_next_custom_v1',
};

function formatPlays(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export default function StorefrontApp({ initialGames = INITIAL_GAMES }: { initialGames?: GameEntry[] }) {
  const [games, setGames] = useState<GameEntry[]>(initialGames);
  const [view, setView] = useState<StoreView>('store');
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<CatalogTab>('trending');
  const [previewId, setPreviewId] = useState<string>(INITIAL_GAMES[0]?.id ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [discoverGenre, setDiscoverGenre] = useState('All');
  const [discoverTech, setDiscoverTech] = useState('All');
  const [discoverSort, setDiscoverSort] = useState<'trending' | 'rating' | 'plays' | 'newest' | 'title'>('trending');
  const [savedIds, setSavedIds] = useState<string[]>(['sandwake', 'sakura-touge']);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('saved');
  const [detailGameId, setDetailGameId] = useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitJson, setSubmitJson] = useState<string | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEYS.saved);
      if (s) setSavedIds(JSON.parse(s));
      const r = localStorage.getItem(STORAGE_KEYS.recent);
      if (r) setRecentIds(JSON.parse(r));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setDetailGameId(null);
        setSubmitOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const featuredGames = useMemo(() => {
    const picks = games.filter((g) => g.featuredCarousel || g.featuredHero);
    return (picks.length >= 3 ? picks : games).slice(0, 7);
  }, [games]);

  useEffect(() => {
    if (view !== 'store' || featuredGames.length <= 1) return;
    const t = setInterval(() => {
      setFeaturedIndex((i) => (i + 1) % featuredGames.length);
    }, 7000);
    return () => clearInterval(t);
  }, [view, featuredGames.length]);

  const imgSrc = (game: GameEntry) => {
    if (failedImages[game.id] || !game.coverImage) {
      return createFallbackCover(game.art);
    }
    return game.coverImage;
  };

  const markImgFailed = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const toast = (text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  };

  const toggleSave = (game: GameEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSavedIds((prev) => {
      const exists = prev.includes(game.id);
      const next = exists ? prev.filter((x) => x !== game.id) : [game.id, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(next));
      } catch {
        // ignore
      }
      toast(exists ? `Removed ${game.title} from Library` : `Saved ${game.title} to Library`);
      return next;
    });
  };

  const launchGame = (game: GameEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setRecentIds((prev) => {
      const next = [game.id, ...prev.filter((x) => x !== game.id)].slice(0, 12);
      try {
        localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (game.playUrl) {
      window.open(game.playUrl, '_blank', 'noopener,noreferrer');
      toast(`Launched ${game.title}`);
      // Persist play count in NoSQL backend
      fetch(`/api/games/${encodeURIComponent(game.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'play' }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.game) {
            setGames((prev) => prev.map((item) => (item.id === game.id ? data.game : item)));
          }
        })
        .catch(() => {});
    }
  };

  const openGenre = (genre: string) => {
    setDiscoverGenre(genre);
    setView('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openTech = (tech: string) => {
    setDiscoverTech(tech);
    setDiscoverGenre('All');
    setView('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentFeatured = featuredGames[featuredIndex] ?? games[0];
  const spotlightDeck = useMemo(() => {
    const picks = games.filter((g) => g.spotlight);
    return (picks.length >= 3 ? picks : games).slice(0, 3);
  }, [games]);

  const tabGames = useMemo(() => {
    const list = [...games];
    switch (activeTab) {
      case 'topRated':
        return list.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, 10);
      case 'newReleases':
        return list.sort((a, b) => b.released.localeCompare(a.released)).slice(0, 10);
      case 'multiplayer':
        return list.filter(
          (g) => g.genre === 'Multiplayer' || g.subgenres.includes('Multiplayer') || g.tags.includes('Multiplayer')
        );
      case 'quickPlay':
        return list.filter((g) => g.session.includes('2') || g.session.includes('3')).slice(0, 10);
      default:
        return list.sort((a, b) => b.plays - a.plays).slice(0, 10);
    }
  }, [games, activeTab]);

  const previewGame = tabGames.find((g) => g.id === previewId) ?? tabGames[0] ?? games[0];

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = games.filter((g) => {
      const matchGenre =
        discoverGenre === 'All' || g.genre === discoverGenre || g.subgenres.includes(discoverGenre);
      const matchTech = discoverTech === 'All' || g.tech === discoverTech;
      const matchQ =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.creator.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q));
      return matchGenre && matchTech && matchQ;
    });
    switch (discoverSort) {
      case 'rating':
        return list.sort((a, b) => b.rating - a.rating);
      case 'plays':
        return list.sort((a, b) => b.plays - a.plays);
      case 'newest':
        return list.sort((a, b) => b.released.localeCompare(a.released));
      case 'title':
        return list.sort((a, b) => a.title.localeCompare(b.title));
      default:
        return list.sort((a, b) => b.plays * b.rating - a.plays * a.rating);
    }
  }, [games, discoverGenre, discoverTech, discoverSort, searchQuery]);

  const topPlays = useMemo(() => [...games].sort((a, b) => b.plays - a.plays), [games]);
  const topRated = useMemo(
    () => [...games].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount),
    [games]
  );
  const newest = useMemo(
    () => [...games].sort((a, b) => b.released.localeCompare(a.released)),
    [games]
  );

  const detailGame = detailGameId ? games.find((g) => g.id === detailGameId) ?? null : null;
  const drawerList = (drawerTab === 'saved' ? savedIds : recentIds)
    .map((id) => games.find((g) => g.id === id))
    .filter((g): g is GameEntry => Boolean(g));

  const categoryTiles = useMemo(
    () => [
      { label: 'RACING', genre: 'Racing', img: '/screens/sakura-touge.webp', tint: 'linear-gradient(0deg, rgba(168,28,88,0.86), rgba(168,28,88,0.1))' },
      { label: 'ACTION', genre: 'Action', img: '/screens/medieval-knight-pov.webp', tint: 'linear-gradient(0deg, rgba(24,78,136,0.88), rgba(24,78,136,0.12))' },
      { label: 'ARCADE', genre: 'Arcade', img: '/screens/yum-cha-rumble.webp', tint: 'linear-gradient(0deg, rgba(154,82,12,0.88), rgba(154,82,12,0.1))' },
      { label: 'PUZZLE', genre: 'Puzzle', img: '/screens/krillion.webp', tint: 'linear-gradient(0deg, rgba(14,104,122,0.88), rgba(14,104,122,0.12))' },
    ],
    []
  );

  const handleAddGameSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `custom-${Date.now()}`;
    const genre = String(fd.get('genre') || 'Action');
    const newGame: GameEntry = {
      id: slug,
      title,
      creator: String(fd.get('creator') || 'Community').trim(),
      genre,
      subgenres: [genre],
      tech: String(fd.get('tech') || 'WebGL'),
      rating: 4.8,
      reviewCount: 1,
      sentiment: 'New Addition',
      plays: 1,
      session: String(fd.get('session') || '5–10 min').trim(),
      released: new Date().toISOString().slice(0, 10),
      tagline: String(fd.get('tagline') || '').trim(),
      description: String(fd.get('description') || fd.get('tagline') || '').trim(),
      controls: 'See in-game HUD on launch',
      tags: String(fd.get('tags') || 'Browser Game, Free')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      playUrl: String(fd.get('playUrl') || '').trim(),
      coverImage: String(fd.get('coverImage') || '').trim(),
      art: { id: slug, theme: 'space', colors: ['#12263a', '#1b4965', '#2a475e'], accent: '#66c0f4' },
    };

    setGames((prev) => {
      const next = [newGame, ...prev];
      try {
        const customOnly = next.filter((g) => !INITIAL_GAMES.some((ig) => ig.id === g.id));
        localStorage.setItem(STORAGE_KEYS.custom, JSON.stringify(customOnly));
      } catch {
        // ignore
      }
      return next;
    });
    setSubmitJson(JSON.stringify(newGame, null, 2));
    form.reset();
    toast(`Added ${title}`);
  };

  const renderCapsuleCard = (g: GameEntry) => (
    <article key={g.id} className="capsule-card" onClick={() => setDetailGameId(g.id)}>
      <div className="capsule-media">
        <img src={imgSrc(g)} alt={`${g.title} first page`} loading="lazy" onError={() => markImgFailed(g.id)} />
      </div>
      <div className="capsule-foot">
        <h3 className="capsule-title">{g.title}</h3>
        <p className="capsule-desc">{g.tagline}</p>
        <div className="capsule-foot-row">
          <div className="steam-price-block">
            <span className="steam-price-badge">FREE</span>
            <span className="steam-price-label">{g.tech}</span>
          </div>
          <button className="btn-steam-play" onClick={(e) => launchGame(g, e)}>
            <PixelPlay size={10} /> Play
          </button>
        </div>
      </div>
    </article>
  );

  return (
    <>
      {/* ==================== GLOBAL STEAM HEADER ==================== */}
      <header className="global-header">
        <div className="page-wrap global-header-inner">
          <div className="global-left">
            <button
              className="steam-brand"
              onClick={() => {
                setView('store');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="Browser Game Store Home"
            >
              <BrandLogo />
            </button>

            <nav className="global-nav" aria-label="Primary navigation">
              <button className={`global-nav-btn ${view === 'store' ? 'active' : ''}`} onClick={() => setView('store')}>
                <PixelSparkle size={12} /> Store
              </button>
              <button className={`global-nav-btn ${view === 'discover' ? 'active' : ''}`} onClick={() => setView('discover')}>
                Discover
              </button>
              <button className={`global-nav-btn ${view === 'charts' ? 'active' : ''}`} onClick={() => setView('charts')}>
                <PixelTrophy size={12} /> Charts
              </button>
              <button
                className={`global-nav-btn ${view === 'collections' ? 'active' : ''}`}
                onClick={() => setView('collections')}
              >
                Collections
              </button>
            </nav>
          </div>

          <div className="global-actions">
            <label className="steam-search" aria-label="Search games">
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (view !== 'discover' && e.target.value.trim().length > 0) {
                    setView('discover');
                  }
                }}
                placeholder="Search games..."
              />
              <span className="steam-search-icon" aria-hidden="true">
                <PixelSearch size={14} />
              </span>
            </label>
            <button className="action-library-btn" onClick={() => setDrawerOpen(true)}>
              <PixelBookmark size={13} />
              <span className="hide-xs">Library</span>
              <span className="lib-count">{savedIds.length}</span>
            </button>
            <Link href="/submit" className="action-install-btn" style={{ textDecoration: 'none' }}>
              <PixelPlus size={12} /> Add game
            </Link>
          </div>
        </div>
      </header>

      {/* ==================== MAIN SHELL WITH SLIM SIDEBAR ==================== */}
      <div className="page-wrap store-shell">
        <aside className="gutter-rail" aria-label="Store categories">
          <div className="gutter-group">
            <h3>DISCOVERY</h3>
            <div className="gutter-list">
              <button className={`gutter-link ${view === 'store' ? 'active' : ''}`} onClick={() => setView('store')}>
                Featured Storefront
              </button>
              <button className={`gutter-link ${view === 'charts' ? 'active' : ''}`} onClick={() => setView('charts')}>
                Top Played Charts
              </button>
              <button
                className={`gutter-link ${view === 'collections' ? 'active' : ''}`}
                onClick={() => setView('collections')}
              >
                Curated Collections
              </button>
              <button className="gutter-link" onClick={() => setDrawerOpen(true)}>
                Saved Library ({savedIds.length})
              </button>
            </div>
          </div>

          <div className="gutter-group">
            <h3>BROWSE BY GENRE</h3>
            <div className="gutter-list">
              {STORE_GENRES.map((g) => (
                <button
                  key={g.name}
                  className={`gutter-link ${view === 'discover' && discoverGenre === g.name ? 'active' : ''}`}
                  onClick={() => openGenre(g.name)}
                >
                  <GenrePixelIcon genre={g.name} size={13} />
                  <span>{g.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="gutter-group">
            <h3>BY ENGINE</h3>
            <div className="gutter-list">
              {['WebGL', 'HTML5', 'Three.js', 'WebGPU'].map((t) => (
                <button
                  key={t}
                  className={`gutter-link ${view === 'discover' && discoverTech === t ? 'active' : ''}`}
                  onClick={() => openTech(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="gutter-meta">
            <div>{games.length} live browser games</div>
            <div>Zero installs required</div>
          </div>
        </aside>

        <main className="store-main">
          {/* ==================== VIEW: STORE ==================== */}
          {view === 'store' && (
            <>
              {/* 1. Signature Steam Featured & Recommended */}
              <section>
                <div className="steam-section-head">
                  <h1 className="steam-section-title">
                    <PixelSparkle size={18} /> Featured &amp; Recommended
                  </h1>
                  <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    Real first-page previews
                  </span>
                </div>

                <div className="featured-stage">
                  <button
                    className="featured-arrow prev"
                    onClick={() => setFeaturedIndex((i) => (i - 1 + featuredGames.length) % featuredGames.length)}
                    aria-label="Previous game"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>

                  <div className="featured-media" onClick={() => setDetailGameId(currentFeatured.id)}>
                    <img
                      src={imgSrc(currentFeatured)}
                      alt={`${currentFeatured.title} first page`}
                      onError={() => markImgFailed(currentFeatured.id)}
                    />
                  </div>

                  <div className="featured-info">
                    <div>
                      <h2 className="featured-title">{currentFeatured.title}</h2>
                      <div className="featured-host">{currentFeatured.creator}</div>
                      <p className="featured-desc">{currentFeatured.description}</p>
                      <div className="featured-status">Now playable in browser</div>
                      <div className="featured-tags">
                        {currentFeatured.tags.slice(0, 4).map((t) => (
                          <span key={t} className="steam-tag">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="featured-bottom">
                      <div className="steam-price-block">
                        <span className="steam-price-badge">FREE</span>
                        <span className="steam-price-label">{currentFeatured.tech}</span>
                      </div>
                      <div className="featured-cta-group">
                        <button className="btn-steam-secondary" onClick={(e) => toggleSave(currentFeatured, e)}>
                          {savedIds.includes(currentFeatured.id) ? 'Saved' : 'Save'}
                        </button>
                        <button className="btn-steam-play" onClick={(e) => launchGame(currentFeatured, e)}>
                          Play game
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    className="featured-arrow next"
                    onClick={() => setFeaturedIndex((i) => (i + 1) % featuredGames.length)}
                    aria-label="Next game"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </div>

                <div className="carousel-thumbs">
                  {featuredGames.map((g, idx) => (
                    <button
                      key={g.id}
                      className={`carousel-thumb-dot ${idx === featuredIndex ? 'active' : ''}`}
                      onClick={() => setFeaturedIndex(idx)}
                      aria-label={`View ${g.title}`}
                    />
                  ))}
                </div>
              </section>

              {/* 2. Special Spotlights (3-up Steam Capsules) */}
              <section>
                <div className="steam-section-head">
                  <h2 className="steam-section-title">
                    <PixelTrophy size={18} /> Curated Spotlights
                  </h2>
                  <button className="steam-more-btn" onClick={() => setView('collections')}>
                    View all
                  </button>
                </div>
                <div className="capsule-deck">{spotlightDeck.map(renderCapsuleCard)}</div>
              </section>

              {/* Tasteful CLS-safe leaderboard ad slot */}
              <AdSlot
                variant="leaderboard"
                slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LEADERBOARD}
              />

              {/* 3. Browse by Category */}
              <section>
                <div className="steam-section-head">
                  <h2 className="steam-section-title">Browse by Category</h2>
                  <button className="steam-more-btn" onClick={() => openGenre('All')}>
                    Browse all
                  </button>
                </div>
                <div className="steam-categories">
                  {categoryTiles.map((c) => (
                    <button key={c.label} className="steam-cat-tile" onClick={() => openGenre(c.genre)}>
                      <img src={c.img} alt={c.label} />
                      <div className="steam-cat-tint" style={{ background: c.tint }} />
                      <span className="steam-cat-label">
                        <GenrePixelIcon genre={c.genre} size={12} /> {c.genre}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* 4. Signature Steam Tabbed List + Right Light-Steel Hover Preview Panel */}
              <section>
                <div className="steam-tabs" role="tablist">
                  {(
                    [
                      ['trending', 'Popular & Trending'],
                      ['topRated', 'Top Rated'],
                      ['newReleases', 'New Releases'],
                      ['multiplayer', 'Multiplayer'],
                      ['quickPlay', 'Quick Play'],
                    ] as [CatalogTab, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      className={`steam-tab-btn ${activeTab === key ? 'active' : ''}`}
                      onClick={() => setActiveTab(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="steam-list-wrap">
                  <div className="steam-rows">
                    {tabGames.map((g) => (
                      <div
                        key={g.id}
                        className={`steam-item-row ${previewGame?.id === g.id ? 'active' : ''}`}
                        onMouseEnter={() => setPreviewId(g.id)}
                        onClick={() => setDetailGameId(g.id)}
                      >
                        <div className="steam-row-cap">
                          <img src={imgSrc(g)} alt={g.title} onError={() => markImgFailed(g.id)} />
                        </div>
                        <div className="steam-row-body">
                          <div className="steam-row-name">{g.title}</div>
                          <div className="steam-row-tags">
                            {g.genre}, {g.tech}, {g.tags.slice(0, 2).join(', ')}
                          </div>
                        </div>
                        <div className="steam-row-price">
                          <span style={{ fontWeight: 700, color: previewGame?.id === g.id ? '#1b4710' : '#beee11' }}>
                            Free
                          </span>
                          <span>{g.plays === 0 ? '0 plays' : `${formatPlays(g.plays)} plays`}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {previewGame && (
                    <aside className="steam-hover-panel">
                      <h3 className="hover-panel-title">{previewGame.title}</h3>
                      <div className="hover-review-box">
                        Player rating:
                        <strong>
                          {previewGame.reviewCount > 0
                            ? `${previewGame.rating.toFixed(1)} / 5 (${previewGame.reviewCount.toLocaleString()} ${previewGame.reviewCount === 1 ? 'rating' : 'ratings'})`
                            : 'No ratings yet'}
                        </strong>
                      </div>
                      <div className="hover-tag-row">
                        {previewGame.tags.slice(0, 4).map((t) => (
                          <span key={t} className="hover-tag-chip">
                            {t}
                          </span>
                        ))}
                      </div>
                      <img
                        className="hover-shot"
                        src={imgSrc(previewGame)}
                        alt={`${previewGame.title} preview`}
                        onError={() => markImgFailed(previewGame.id)}
                      />
                      <p className="hover-desc">{previewGame.tagline}</p>
                      <div className="hover-actions">
                        <button
                          className="btn-steam-play"
                          style={{ flex: 1 }}
                          onClick={(e) => launchGame(previewGame, e)}
                        >
                          Play game
                        </button>
                        <Link
                          href={`/games/${previewGame.id}`}
                          className="btn-steam-secondary"
                          style={{ textDecoration: 'none' }}
                        >
                          Details
                        </Link>
                      </div>
                    </aside>
                  )}
                </div>
              </section>

              {/* 5. Helpful SEO Guide & FAQ for "browser games" queries */}
              <section className="seo-section" style={{ marginTop: 8 }}>
                <h2 className="steam-section-title">About Browser Game Store</h2>
                <p className="seo-prose">
                  Browser Game Store curates free browser games made by independent creators across the web.
                  Every title launches directly in your tab with no downloads or installers — from drift
                  racers and multiplayer brawlers to Three.js, WebGL, HTML5, and next-gen WebGPU experiments.
                </p>
                <div className="seo-faq-list" style={{ marginTop: 14 }}>
                  <div className="seo-faq-item">
                    <h3>What are browser games?</h3>
                    <p>
                      Browser games are video games that run directly inside your web browser using technologies
                      like WebGL, WebGPU, Three.js, and HTML5. You just click Play — no downloads, accounts, or
                      installers required.
                    </p>
                  </div>
                  <div className="seo-faq-item">
                    <h3>Can I submit my own free browser game?</h3>
                    <p>
                      Yes. Use the <Link href="/submit" style={{ color: 'var(--mint)' }}>Submit a game</Link> page
                      to upload a 16:9 screenshot (max 2 MB) and publish your browser game directly to the catalog.
                    </p>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* ==================== VIEW: DISCOVER ==================== */}
          {view === 'discover' && (
            <section>
              <div className="discover-top">
                <div>
                  <h1 className="page-heading">Discover browser games</h1>
                  <p className="page-sub">
                    Showing {filteredCatalog.length} of {games.length} curated games with first-page screenshots.
                  </p>
                </div>
                <select
                  className="steam-select"
                  value={discoverSort}
                  onChange={(e) => setDiscoverSort(e.target.value as typeof discoverSort)}
                >
                  <option value="trending">Sort by Trending</option>
                  <option value="rating">Sort by Rating</option>
                  <option value="plays">Sort by Most Played</option>
                  <option value="newest">Sort by Newest</option>
                  <option value="title">Sort by Name</option>
                </select>
              </div>

              <div className="filter-strip">
                {['All', ...STORE_GENRES.map((g) => g.name)].map((genre) => (
                  <button
                    key={genre}
                    className={`filter-chip ${discoverGenre === genre ? 'active' : ''}`}
                    onClick={() => setDiscoverGenre(genre)}
                  >
                    {genre}
                  </button>
                ))}
                {['All', 'WebGL', 'HTML5', 'Three.js', 'WebGPU'].map((tech) => (
                  <button
                    key={`tech-${tech}`}
                    className={`filter-chip ${discoverTech === tech ? 'active' : ''}`}
                    onClick={() => setDiscoverTech(tech)}
                  >
                    {tech === 'All' ? 'All engines' : tech}
                  </button>
                ))}
              </div>

              <div className="discover-grid">{filteredCatalog.map(renderCapsuleCard)}</div>
            </section>
          )}

          {/* ==================== VIEW: CHARTS ==================== */}
          {view === 'charts' && (
            <section>
              <div className="discover-top">
                <div>
                  <h1 className="page-heading">Top Charts</h1>
                  <p className="page-sub">Live rankings across the Browser Game Store catalog.</p>
                </div>
              </div>
              <div className="charts-grid">
                {[
                  { title: 'Most Played', list: topPlays.slice(0, 10) },
                  { title: 'Highest Rated', list: topRated.slice(0, 10) },
                  { title: 'Recently Added', list: newest.slice(0, 10) },
                ].map((col) => (
                  <div key={col.title} className="chart-panel">
                    <h3>{col.title}</h3>
                    {col.list.map((g, idx) => (
                      <div key={g.id} className="chart-row" onClick={() => setDetailGameId(g.id)}>
                        <span className="chart-rank">{idx + 1}</span>
                        <img className="chart-thumb" src={imgSrc(g)} alt={g.title} onError={() => markImgFailed(g.id)} />
                        <div style={{ minWidth: 0 }}>
                          <div className="chart-name">{g.title}</div>
                          <div className="chart-sub">
                            {g.genre}, {g.tech}
                          </div>
                        </div>
                        <button className="btn-steam-play" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={(e) => launchGame(g, e)}>
                          Play
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ==================== VIEW: COLLECTIONS ==================== */}
          {view === 'collections' && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
              <div>
                <h1 className="page-heading">Curated Collections</h1>
                <p className="page-sub">Hand-grouped playlists from the catalog.</p>
              </div>
              {CURATED_COLLECTIONS.map((col) => {
                const list = col.gameIds
                  .map((id) => games.find((g) => g.id === id))
                  .filter((g): g is GameEntry => Boolean(g));
                return (
                  <div key={col.id}>
                    <div className="steam-section-head">
                      <h2 className="steam-section-title">{col.title.toUpperCase()}</h2>
                      <span style={{ fontSize: 12, color: 'var(--steam-text-muted)' }}>{col.subtitle}</span>
                    </div>
                    <div className="discover-grid">{list.map(renderCapsuleCard)}</div>
                  </div>
                );
              })}
            </section>
          )}
        </main>
      </div>

      {/* ==================== FOOTER WITH CRAWLABLE SEO DIRECTORY ==================== */}
      <footer className="steam-footer">
        <div className="page-wrap">
          <div className="seo-footer-directory">
            <div>
              <h3>Browse Genres</h3>
              <div className="seo-footer-links">
                {STORE_GENRES.map((g) => (
                  <Link key={g.name} href={`/genres/${slugifyGenre(g.name)}`}>
                    {g.name} games
                  </Link>
                ))}
              </div>
              <h3 style={{ marginTop: 16 }}>By Engine</h3>
              <div className="seo-footer-links">
                <Link href="/engines/webgl">WebGL browser games</Link>
                <Link href="/engines/html5">HTML5 browser games</Link>
                <Link href="/engines/three-js">Three.js browser games</Link>
                <Link href="/engines/webgpu">WebGPU browser games</Link>
              </div>
            </div>
            <div>
              <h3>All Free Browser Games</h3>
              <div className="seo-footer-links seo-footer-games">
                {games.map((g) => (
                  <Link key={g.id} href={`/games/${g.id}`}>
                    {g.title}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="steam-footer-inner" style={{ paddingTop: 20, marginTop: 22, borderTop: '1px solid var(--border)' }}>
            <div>
              <strong>Browser Game</strong> <strong style={{ color: 'var(--lime)' }}>Store</strong> — {games.length} live games listed.
            </div>
            <div className="terminalabs-credit">
              made by <strong>terminaLABS</strong> ·{' '}
              <a href="https://terminalabs.live" target="_blank" rel="noopener noreferrer">
                terminalabs.live
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* ==================== DETAIL MODAL ==================== */}
      {detailGame && (
        <div className="overlay-backdrop" onClick={() => setDetailGameId(null)}>
          <div className="steam-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" onClick={() => setDetailGameId(null)} aria-label="Close">
              ✕
            </button>
            <div className="detail-banner">
              <img
                src={imgSrc(detailGame)}
                alt={`${detailGame.title} first page`}
                onError={() => markImgFailed(detailGame.id)}
              />
            </div>
            <div className="detail-body">
              <div>
                <h2 className="detail-title">{detailGame.title}</h2>
                <p style={{ margin: '0 0 14px', fontSize: 13.5, color: '#c6d4df', lineHeight: 1.55 }}>
                  {detailGame.description}
                </p>
                <div style={{ fontSize: 12, color: 'var(--steam-text-muted)', marginBottom: 6 }}>Controls</div>
                <p style={{ margin: '0 0 16px', fontSize: 13, color: '#dbe7f0' }}>{detailGame.controls}</p>
                <div className="featured-tags">
                  {detailGame.tags.map((t) => (
                    <span key={t} className="steam-tag">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="detail-well">
                <button
                  className="btn-steam-play"
                  style={{ width: '100%', padding: '10px 14px', fontSize: 14 }}
                  onClick={(e) => launchGame(detailGame, e)}
                >
                  Play in browser
                </button>
                <button
                  className="btn-steam-secondary"
                  style={{ width: '100%' }}
                  onClick={(e) => toggleSave(detailGame, e)}
                >
                  {savedIds.includes(detailGame.id) ? 'Saved in Library' : 'Save to Library'}
                </button>
                <Link
                  href={`/games/${detailGame.id}`}
                  className="btn-steam-secondary"
                  style={{ width: '100%', textAlign: 'center', textDecoration: 'none', display: 'block' }}
                >
                  Open full game page
                </Link>
                <div className="detail-kv">
                  <span>Host</span>
                  <strong>{detailGame.creator}</strong>
                </div>
                <div className="detail-kv">
                  <span>Engine</span>
                  <strong>{detailGame.tech}</strong>
                </div>
                <div className="detail-kv">
                  <span>Rating</span>
                  <strong style={{ color: detailGame.reviewCount > 0 ? 'var(--mint)' : 'var(--text-muted)' }}>
                    {detailGame.reviewCount > 0
                      ? `${detailGame.rating.toFixed(1)} / 5 (${detailGame.reviewCount})`
                      : 'No ratings yet'}
                  </strong>
                </div>
                <div className="detail-kv">
                  <span>Plays</span>
                  <strong>{detailGame.plays.toLocaleString()}</strong>
                </div>
                <div className="detail-kv">
                  <span>Added</span>
                  <strong>{detailGame.released}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ADD GAME MODAL ==================== */}
      {submitOpen && (
        <div className="overlay-backdrop" onClick={() => setSubmitOpen(false)}>
          <div className="steam-modal form-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" onClick={() => setSubmitOpen(false)} aria-label="Close">
              ✕
            </button>
            <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--font-display)', color: '#fff' }}>
              Add a browser game
            </h2>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--steam-text-muted)' }}>
              Adds it to your local store immediately and outputs JSON for <code>src/data/games.ts</code>.
            </p>
            <form className="steam-form" onSubmit={handleAddGameSubmit}>
              <div className="form-2col">
                <label>
                  Title
                  <input type="text" name="title" required placeholder="Game title" />
                </label>
                <label>
                  Host or creator
                  <input type="text" name="creator" required placeholder="example.com" />
                </label>
              </div>
              <div className="form-2col">
                <label>
                  Genre
                  <select name="genre">
                    {STORE_GENRES.map((g) => (
                      <option key={g.name} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Engine
                  <select name="tech">
                    <option value="WebGL">WebGL</option>
                    <option value="HTML5">HTML5</option>
                    <option value="Three.js">Three.js</option>
                    <option value="WebGPU">WebGPU</option>
                  </select>
                </label>
              </div>
              <label>
                Game URL
                <input type="url" name="playUrl" required placeholder="https://example.com/game" />
              </label>
              <label>
                First-page screenshot path (optional)
                <input type="text" name="coverImage" placeholder="/screens/my-game.webp" />
              </label>
              <label>
                Short description
                <input type="text" name="tagline" required placeholder="One-sentence summary" />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn-steam-secondary" onClick={() => setSubmitOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-steam-play">
                  Add game
                </button>
              </div>
            </form>
            {submitJson && (
              <pre
                style={{
                  marginTop: 14,
                  padding: 10,
                  background: '#0a1017',
                  color: '#beee11',
                  fontSize: 11,
                  overflowX: 'auto',
                }}
              >
                {submitJson}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* ==================== LIBRARY DRAWER ==================== */}
      {drawerOpen && (
        <div className="drawer-wrap" onClick={() => setDrawerOpen(false)}>
          <aside className="drawer-box" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <strong style={{ color: '#fff', fontFamily: 'var(--font-display)', fontSize: 16 }}>Library</strong>
              <button onClick={() => setDrawerOpen(false)} aria-label="Close library">
                ✕
              </button>
            </div>
            <div className="drawer-tabs">
              <button
                className={`drawer-tab ${drawerTab === 'saved' ? 'active' : ''}`}
                onClick={() => setDrawerTab('saved')}
              >
                Saved ({savedIds.length})
              </button>
              <button
                className={`drawer-tab ${drawerTab === 'recent' ? 'active' : ''}`}
                onClick={() => setDrawerTab('recent')}
              >
                Recently played ({recentIds.length})
              </button>
            </div>
            <div className="drawer-list">
              {drawerList.length === 0 ? (
                <p style={{ color: 'var(--steam-text-muted)', padding: 12 }}>
                  {drawerTab === 'saved' ? 'Save games to find them quickly here.' : 'Games you launch will appear here.'}
                </p>
              ) : (
                drawerList.map((g) => (
                  <div key={g.id} className="drawer-item">
                    <img src={imgSrc(g)} alt={g.title} onError={() => markImgFailed(g.id)} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: '#fff', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {g.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--steam-text-muted)' }}>
                        {g.genre}, {g.tech}
                      </div>
                    </div>
                    <button className="btn-steam-play" style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={(e) => launchGame(g, e)}>
                      Play
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Toasts */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast-item">
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}
