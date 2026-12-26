/* ==========================================================================
   BROWSER GAME STORE — Interactive Storefront Engine
   Combines Steam (featured hover carousel & tabbed preview list),
   Google Play (Top Charts with squircle icons & ratings), and
   Epic Games Store (hero spotlight with progress rail & editorial cards).
   ========================================================================== */

(function () {
  const STORAGE_KEYS = {
    saved: 'bgs_saved_games_v1',
    recent: 'bgs_recent_games_v1',
    customGames: 'bgs_custom_games_v1',
    bannerDismissed: 'bgs_banner_dismissed_v1',
  };

  const state = {
    games: [],
    currentView: 'store',
    heroIndex: 0,
    heroTimer: null,
    featuredIndex: 0,
    featuredThumbIndex: 0,
    activeTab: 'trending',
    previewGameId: null,
    searchQuery: '',
    discoverGenre: 'All',
    discoverTech: 'All',
    discoverSort: 'trending',
    drawerTab: 'saved',
    savedIds: new Set(),
    recentIds: [],
    playerAnimId: null,
  };

  // -------------------- Helpers --------------------
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage quota errors
    }
  }

  function formatPlays(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCover(game) {
    if (game.coverImage) return game.coverImage;
    return window.GameArt.createCover(game.art || { id: game.id, title: game.title, theme: 'space', colors: ['#12263a', '#1b4965', '#0b132b'], accent: '#66c0f4' }, 0);
  }

  function getScreenshots(game) {
    const generated = window.GameArt.createScreenshots(
      game.art || { id: game.id, title: game.title, theme: 'space', colors: ['#12263a', '#1b4965', '#0b132b'], accent: '#66c0f4' }
    );
    if (game.coverImage) {
      return [game.coverImage, generated[1], generated[2], generated[3]];
    }
    return generated;
  }

  function toast(message) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  function getGameById(id) {
    return state.games.find((g) => g.id === id);
  }

  // -------------------- Initialization --------------------
  function initData() {
    const saved = loadJSON(STORAGE_KEYS.saved, ['hypernova-88', 'tidal-drift']);
    state.savedIds = new Set(Array.isArray(saved) ? saved : []);
    state.recentIds = loadJSON(STORAGE_KEYS.recent, []);
    const custom = loadJSON(STORAGE_KEYS.customGames, []);
    state.games = [...custom, ...window.PLACEHOLDER_GAMES];

    if (loadJSON(STORAGE_KEYS.bannerDismissed, false)) {
      const banner = document.getElementById('placeholderBanner');
      if (banner) banner.style.display = 'none';
    }

    updateCounts();
    const stats = document.getElementById('footerStats');
    const liveCount = state.games.filter((g) => Boolean(g.playUrl)).length;
    if (stats) stats.textContent = `${liveCount} live · ${state.games.length - liveCount} placeholder games · HTML5 / WebGL / WebAssembly`;
  }

  function updateCounts() {
    const wc = document.getElementById('wishlistCount');
    const sc = document.getElementById('savedTabCount');
    const rc = document.getElementById('recentTabCount');
    if (wc) wc.textContent = state.savedIds.size;
    if (sc) sc.textContent = state.savedIds.size;
    if (rc) rc.textContent = state.recentIds.length;
  }

  function toggleSave(gameId, e) {
    if (e) e.stopPropagation();
    const game = getGameById(gameId);
    if (!game) return;
    if (state.savedIds.has(gameId)) {
      state.savedIds.delete(gameId);
      toast(`Removed "${game.title}" from Library`);
    } else {
      state.savedIds.add(gameId);
      toast(`Saved "${game.title}" to your Library`);
    }
    saveJSON(STORAGE_KEYS.saved, [...state.savedIds]);
    updateCounts();
    renderAllDynamicButtons();
    if (!document.getElementById('libraryDrawer').hidden) {
      renderLibraryDrawer();
    }
  }

  function renderAllDynamicButtons() {
    // Re-sync visible save icons & detail modal if open
    renderHero();
    renderCatalog();
    renderCollections();
  }

  // -------------------- Navigation --------------------
  function switchView(viewName) {
    state.currentView = viewName;
    document.querySelectorAll('.store-view').forEach((v) => {
      v.classList.toggle('active', v.id === `view-${viewName}`);
    });
    document.querySelectorAll('.primary-nav .nav-link').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // -------------------- 1. Epic-Inspired Hero Spotlight --------------------
  function getHeroGames() {
    const picks = state.games.filter((g) => g.featuredHero);
    return (picks.length >= 3 ? picks : state.games).slice(0, 5);
  }

  function renderHero() {
    const heroGames = getHeroGames();
    if (!heroGames.length) return;
    if (state.heroIndex >= heroGames.length) state.heroIndex = 0;

    const current = heroGames[state.heroIndex];
    const mediaEl = document.getElementById('heroMedia');
    const contentEl = document.getElementById('heroContent');
    const railEl = document.getElementById('heroRail');

    mediaEl.innerHTML = `<img src="${getCover(current)}" alt="${escapeHtml(current.title)} key art" />`;

    const isSaved = state.savedIds.has(current.id);
    contentEl.innerHTML = `
      <div class="hero-badges">
        <span class="pill ${current.playUrl ? 'pill-live' : 'pill-info'}">${escapeHtml(current.kicker || (current.playUrl ? 'Live Game' : 'Spotlight'))}</span>
        <span class="pill pill-tag">${escapeHtml(current.tech)}</span>
        <span class="pill pill-free">${current.playUrl ? 'Playable Now · Free' : 'Free · Instant Play'}</span>
      </div>
      <h1 class="hero-title">${escapeHtml(current.title)}</h1>
      <p class="hero-tagline">${escapeHtml(current.tagline)}</p>
      <div class="hero-meta-row">
        <span class="rating-badge">★ ${current.rating.toFixed(1)}</span>
        <span>${formatPlays(current.plays)} plays</span>
        <span>${escapeHtml(current.genre)}</span>
        <span>${escapeHtml(current.session || '5–15 min')}</span>
      </div>
      <div class="hero-cta-row">
        <button class="btn btn-play btn-lg" data-play-id="${current.id}">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
          Play Now
        </button>
        <button class="btn btn-secondary btn-lg" data-detail-id="${current.id}">Details</button>
        <button class="btn btn-ghost btn-lg" data-save-id="${current.id}">
          ${isSaved ? '✓ Saved' : '+ Library'}
        </button>
      </div>
    `;

    railEl.innerHTML = heroGames
      .map(
        (g, idx) => `
        <button class="hero-rail-item ${idx === state.heroIndex ? 'active' : ''}" data-hero-idx="${idx}">
          <span class="progress-fill"></span>
          <div class="hero-rail-thumb">
            <img src="${getCover(g)}" alt="${escapeHtml(g.title)}" />
          </div>
          <div class="hero-rail-info">
            <span class="hero-rail-title">${escapeHtml(g.title)}</span>
            <span class="hero-rail-sub">${escapeHtml(g.genre)} · ★ ${g.rating.toFixed(1)}</span>
          </div>
        </button>
      `
      )
      .join('');

    railEl.querySelectorAll('[data-hero-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.heroIndex = Number(btn.dataset.heroIdx);
        renderHero();
        resetHeroTimer();
      });
    });

    bindActionButtons(contentEl);
  }

  function resetHeroTimer() {
    clearInterval(state.heroTimer);
    state.heroTimer = setInterval(() => {
      if (state.currentView !== 'store') return;
      const len = getHeroGames().length;
      if (len > 1) {
        state.heroIndex = (state.heroIndex + 1) % len;
        renderHero();
      }
    }, 6500);
  }

  // -------------------- 2. Steam Featured & Recommended --------------------
  function getFeaturedGames() {
    const picks = state.games.filter((g) => g.featuredCarousel);
    return (picks.length >= 2 ? picks : state.games).slice(0, 6);
  }

  function renderFeaturedCarousel() {
    const items = getFeaturedGames();
    if (!items.length) return;
    if (state.featuredIndex >= items.length) state.featuredIndex = 0;

    const game = items[state.featuredIndex];
    const shots = getScreenshots(game);
    const activeShot = shots[state.featuredThumbIndex] || shots[0];

    const cardEl = document.getElementById('steamFeaturedCard');
    cardEl.innerHTML = `
      <div class="sf-main-media" data-detail-id="${game.id}">
        <img id="sfMainImg" src="${activeShot}" alt="${escapeHtml(game.title)} screenshot" />
        <div class="sf-main-media-badge">
          <span class="pill pill-info">${escapeHtml(game.genre)}</span>
          <span class="pill pill-tag">${escapeHtml(game.tech)}</span>
        </div>
      </div>
      <div class="sf-sidebar">
        <div>
          <h3 class="sf-title">${escapeHtml(game.title)}</h3>
          <div class="sf-creator">By ${escapeHtml(game.creator)}</div>
        </div>
        <div class="sf-thumbs">
          ${shots
            .map(
              (src, i) => `
              <button class="sf-thumb ${i === state.featuredThumbIndex ? 'active' : ''}" data-sf-thumb="${i}" aria-label="Preview screenshot ${i + 1}">
                <img src="${src}" alt="Screenshot ${i + 1}" />
              </button>
            `
            )
            .join('')}
        </div>
        <div class="sf-tags">
          ${(game.tags || []).slice(0, 4).map((t) => `<span class="pill pill-tag">${escapeHtml(t)}</span>`).join('')}
        </div>
        <div class="sf-footer">
          <div class="sf-sentiment">
            <strong>${escapeHtml(game.sentiment || 'Very Positive')}</strong>
            <span>★ ${game.rating.toFixed(1)} · ${formatPlays(game.plays)} plays</span>
          </div>
          <button class="btn btn-play btn-sm" data-play-id="${game.id}">Play</button>
        </div>
      </div>
    `;

    cardEl.querySelectorAll('[data-sf-thumb]').forEach((thumb) => {
      const swap = () => {
        const idx = Number(thumb.dataset.sfThumb);
        state.featuredThumbIndex = idx;
        const mainImg = document.getElementById('sfMainImg');
        if (mainImg) mainImg.src = shots[idx];
        cardEl.querySelectorAll('.sf-thumb').forEach((t) => t.classList.remove('active'));
        thumb.classList.add('active');
      };
      thumb.addEventListener('mouseenter', swap);
      thumb.addEventListener('click', swap);
    });

    bindActionButtons(cardEl);

    const dotsEl = document.getElementById('featuredDots');
    dotsEl.innerHTML = items
      .map(
        (_, i) =>
          `<button class="carousel-dot ${i === state.featuredIndex ? 'active' : ''}" data-featured-dot="${i}" aria-label="Go to slide ${i + 1}"></button>`
      )
      .join('');
    dotsEl.querySelectorAll('[data-featured-dot]').forEach((dot) => {
      dot.addEventListener('click', () => {
        state.featuredIndex = Number(dot.dataset.featuredDot);
        state.featuredThumbIndex = 0;
        renderFeaturedCarousel();
      });
    });
  }

  // -------------------- 3. Google Play Top Charts --------------------
  function renderChartColumn(title, subtitle, games) {
    return `
      <div class="chart-column">
        <div class="chart-col-header">
          <div>
            <h3 class="chart-col-title">${escapeHtml(title)}</h3>
            <span class="chart-col-sub">${escapeHtml(subtitle)}</span>
          </div>
        </div>
        <div class="chart-rows">
          ${games
            .map(
              (g, idx) => `
              <div class="chart-row" data-detail-id="${g.id}">
                <span class="chart-rank">${idx + 1}</span>
                <div class="chart-icon">
                  <img src="${getCover(g)}" alt="${escapeHtml(g.title)} icon" />
                </div>
                <div class="chart-info">
                  <div class="chart-title">${escapeHtml(g.title)}</div>
                  <div class="chart-meta">
                    <span>${escapeHtml(g.genre)}</span>
                    <span class="rating-badge">★ ${g.rating.toFixed(1)}</span>
                    <span>${formatPlays(g.plays)}</span>
                  </div>
                </div>
                <button class="play-pill-btn" data-play-id="${g.id}">Play</button>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderCharts() {
    const byPlays = [...state.games].sort((a, b) => b.plays - a.plays);
    const byRating = [...state.games].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    const byNew = [...state.games].sort((a, b) => (b.released || '').localeCompare(a.released || ''));

    const stripEl = document.getElementById('playChartsStrip');
    if (stripEl) {
      stripEl.innerHTML =
        renderChartColumn('Top Free Games', 'Most played this week', byPlays.slice(0, 4)) +
        renderChartColumn('Highest Rated', 'Loved by players', byRating.slice(0, 4)) +
        renderChartColumn('Fresh Uploads', 'Newly added finds', byNew.slice(0, 4));
      bindActionButtons(stripEl);
    }

    const fullEl = document.getElementById('fullChartsGrid');
    if (fullEl) {
      fullEl.innerHTML =
        renderChartColumn('Top Free Games', 'All-time placeholder plays', byPlays.slice(0, 8)) +
        renderChartColumn('Highest Rated', 'Community review score', byRating.slice(0, 8)) +
        renderChartColumn('Fresh Uploads', 'Latest curated entries', byNew.slice(0, 8));
      bindActionButtons(fullEl);
    }
  }

  // -------------------- 4. Epic Editorial Spotlights --------------------
  function renderEditorial() {
    const grid = document.getElementById('editorialGrid');
    if (!grid) return;
    const picks = state.games.filter((g) => g.spotlight).slice(0, 3);
    grid.innerHTML = picks
      .map(
        (g) => `
        <article class="editorial-card" data-detail-id="${g.id}">
          <div class="editorial-media">
            <img src="${getCover(g)}" alt="${escapeHtml(g.title)}" />
          </div>
          <div class="editorial-body">
            <span class="editorial-kicker">${escapeHtml(g.kicker || 'Curator Pick')}</span>
            <h3 class="editorial-title">${escapeHtml(g.title)}</h3>
            <p class="editorial-desc">${escapeHtml(g.tagline)}</p>
            <div class="editorial-footer">
              <span class="rating-badge">★ ${g.rating.toFixed(1)} <span style="color:var(--text-muted);font-weight:500;">· ${escapeHtml(g.tech)}</span></span>
              <span style="color:var(--accent-blue);font-weight:700;">Play Free →</span>
            </div>
          </div>
        </article>
      `
      )
      .join('');
    bindActionButtons(grid);
  }

  // -------------------- 5. Steam Tabbed List + Hover Preview --------------------
  function getTabGames(tab) {
    const list = [...state.games];
    switch (tab) {
      case 'topRated':
        return list.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, 7);
      case 'newReleases':
        return list.sort((a, b) => (b.released || '').localeCompare(a.released || '')).slice(0, 7);
      case 'quickPlay':
        return list.filter((g) => (g.session || '').includes('2') || (g.session || '').includes('3') || (g.session || '').includes('1')).slice(0, 7);
      case 'multiplayer':
        return list.filter((g) => g.genre === 'Multiplayer' || (g.subgenres || []).includes('Multiplayer') || (g.tags || []).includes('Multiplayer'));
      default:
        return list.sort((a, b) => b.plays - a.plays).slice(0, 7);
    }
  }

  function renderSteamList() {
    const games = getTabGames(state.activeTab);
    if (!games.length) return;
    if (!state.previewGameId || !games.some((g) => g.id === state.previewGameId)) {
      state.previewGameId = games[0].id;
    }

    const listEl = document.getElementById('steamGameList');
    listEl.innerHTML = games
      .map(
        (g) => `
        <div class="steam-row ${g.id === state.previewGameId ? 'active' : ''}" data-preview-id="${g.id}" data-detail-id="${g.id}">
          <div class="steam-row-thumb">
            <img src="${getCover(g)}" alt="${escapeHtml(g.title)}" />
          </div>
          <div class="steam-row-info">
            <div class="steam-row-title">${escapeHtml(g.title)}</div>
            <div class="steam-row-sub">${escapeHtml(g.genre)} · ${escapeHtml(g.tech)} · ${escapeHtml(g.session || '5–15 min')}</div>
            <div class="steam-row-tags">
              ${(g.tags || []).slice(0, 3).map((t) => `<span class="pill pill-tag">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
          <div class="steam-row-right">
            <span class="pill pill-free">Free</span>
            <span class="rating-badge">★ ${g.rating.toFixed(1)}</span>
          </div>
        </div>
      `
      )
      .join('');

    listEl.querySelectorAll('[data-preview-id]').forEach((row) => {
      row.addEventListener('mouseenter', () => {
        const id = row.dataset.previewId;
        if (state.previewGameId !== id) {
          state.previewGameId = id;
          listEl.querySelectorAll('.steam-row').forEach((r) => r.classList.toggle('active', r.dataset.previewId === id));
          renderSteamPreview(id);
        }
      });
    });

    bindActionButtons(listEl);
    renderSteamPreview(state.previewGameId);
  }

  function renderSteamPreview(gameId) {
    const game = getGameById(gameId);
    const panel = document.getElementById('steamPreviewPanel');
    if (!game || !panel) return;
    panel.innerHTML = `
      <h3 class="preview-panel-title">${escapeHtml(game.title)}</h3>
      <div class="preview-sentiment-box">
        Overall player rating: <strong>${escapeHtml(game.sentiment || 'Very Positive')}</strong> (${(game.reviewCount || 0).toLocaleString()} reviews)
      </div>
      <img class="preview-main-img" src="${getCover(game)}" alt="${escapeHtml(game.title)} preview" />
      <p class="preview-desc">${escapeHtml(game.tagline)}</p>
      <div class="preview-specs">
        <div class="preview-spec"><span>Engine / Tech</span>${escapeHtml(game.tech)}</div>
        <div class="preview-spec"><span>Session Length</span>${escapeHtml(game.session || '5–15 min')}</div>
        <div class="preview-spec"><span>Total Plays</span>${formatPlays(game.plays)}</div>
        <div class="preview-spec"><span>Rating</span>★ ${game.rating.toFixed(1)} / 5.0</div>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-play" style="flex:1;" data-play-id="${game.id}">Play Now</button>
        <button class="btn btn-secondary" data-detail-id="${game.id}">Details</button>
      </div>
    `;
    bindActionButtons(panel);
  }

  // -------------------- 6. Genre Tiles --------------------
  function renderCategoryTiles() {
    const el = document.getElementById('categoryTiles');
    if (!el) return;
    el.innerHTML = window.STORE_GENRES.map((genre) => {
      const count = state.games.filter((g) => g.genre === genre.name || (g.subgenres || []).includes(genre.name)).length;
      const grad = `linear-gradient(135deg, ${genre.colors[0]}, ${genre.colors[1]}, ${genre.colors[2]})`;
      return `
        <button class="category-tile" data-cat-genre="${genre.name}">
          <div class="category-tile-bg" style="background:${grad};"></div>
          <div class="category-tile-scrim"></div>
          <div class="category-tile-content">
            <div class="category-tile-name">${escapeHtml(genre.name)}</div>
            <div class="category-tile-count">${count} ${count === 1 ? 'game' : 'games'} · ${escapeHtml(genre.desc)}</div>
          </div>
        </button>
      `;
    }).join('');

    el.querySelectorAll('[data-cat-genre]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.discoverGenre = btn.dataset.catGenre;
        switchView('discover');
        renderFilters();
        renderCatalog();
      });
    });
  }

  // -------------------- Discover / Full Catalog --------------------
  function renderFilters() {
    const genres = ['All', ...window.STORE_GENRES.map((g) => g.name)];
    const techs = ['All', 'HTML5', 'WebGL', 'WebAssembly'];

    const gEl = document.getElementById('genreFilterPills');
    if (gEl) {
      gEl.innerHTML = genres
        .map(
          (g) => `<button class="filter-pill ${state.discoverGenre === g ? 'active' : ''}" data-filter-genre="${g}">${escapeHtml(g)}</button>`
        )
        .join('');
      gEl.querySelectorAll('[data-filter-genre]').forEach((b) => {
        b.addEventListener('click', () => {
          state.discoverGenre = b.dataset.filterGenre;
          renderFilters();
          renderCatalog();
        });
      });
    }

    const tEl = document.getElementById('techFilterPills');
    if (tEl) {
      tEl.innerHTML = techs
        .map(
          (t) => `<button class="filter-pill ${state.discoverTech === t ? 'active' : ''}" data-filter-tech="${t}">${escapeHtml(t)}</button>`
        )
        .join('');
      tEl.querySelectorAll('[data-filter-tech]').forEach((b) => {
        b.addEventListener('click', () => {
          state.discoverTech = b.dataset.filterTech;
          renderFilters();
          renderCatalog();
        });
      });
    }
  }

  function buildGameCard(g) {
    const isSaved = state.savedIds.has(g.id);
    return `
      <article class="game-card" data-detail-id="${g.id}">
        <div class="game-card-media">
          <img src="${getCover(g)}" alt="${escapeHtml(g.title)}" loading="lazy" />
          <div class="game-card-badges">
            <span class="pill pill-tag" style="background:rgba(10,14,20,0.72);">${escapeHtml(g.tech)}</span>
            <button class="game-card-save ${isSaved ? 'saved' : ''}" data-save-id="${g.id}" aria-label="Save ${escapeHtml(g.title)} to library">
              <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
              </svg>
            </button>
          </div>
        </div>
        <div class="game-card-body">
          <span class="game-card-genre">${escapeHtml(g.genre)}</span>
          <h3 class="game-card-title">${escapeHtml(g.title)}</h3>
          <p class="game-card-tagline">${escapeHtml(g.tagline)}</p>
          <div class="game-card-footer">
            <span class="rating-badge">★ ${g.rating.toFixed(1)}</span>
            <button class="play-pill-btn" data-play-id="${g.id}">Play</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderCatalog() {
    const grid = document.getElementById('catalogGrid');
    const countEl = document.getElementById('discoverCount');
    if (!grid) return;

    const q = state.searchQuery.trim().toLowerCase();
    let list = state.games.filter((g) => {
      const matchGenre =
        state.discoverGenre === 'All' ||
        g.genre === state.discoverGenre ||
        (g.subgenres || []).includes(state.discoverGenre);
      const matchTech = state.discoverTech === 'All' || g.tech === state.discoverTech;
      const matchQuery =
        !q ||
        g.title.toLowerCase().includes(q) ||
        (g.creator || '').toLowerCase().includes(q) ||
        (g.genre || '').toLowerCase().includes(q) ||
        (g.tagline || '').toLowerCase().includes(q) ||
        (g.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchGenre && matchTech && matchQuery;
    });

    switch (state.discoverSort) {
      case 'rating':
        list.sort((a, b) => b.rating - a.rating);
        break;
      case 'plays':
        list.sort((a, b) => b.plays - a.plays);
        break;
      case 'newest':
        list.sort((a, b) => (b.released || '').localeCompare(a.released || ''));
        break;
      case 'title':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        list.sort((a, b) => b.plays * b.rating - a.plays * a.rating);
    }

    if (countEl) countEl.textContent = `${list.length} ${list.length === 1 ? 'game' : 'games'}`;

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>No matching games found</h3>
          <p>Try clearing a filter or searching for a different genre or tag.</p>
          <button class="btn btn-primary btn-sm" id="resetFiltersBtn">Reset Filters</button>
        </div>
      `;
      const rb = document.getElementById('resetFiltersBtn');
      if (rb) {
        rb.addEventListener('click', () => {
          state.searchQuery = '';
          state.discoverGenre = 'All';
          state.discoverTech = 'All';
          document.getElementById('globalSearch').value = '';
          renderFilters();
          renderCatalog();
        });
      }
      return;
    }

    grid.innerHTML = list.map(buildGameCard).join('');
    bindActionButtons(grid);
  }

  // -------------------- Collections --------------------
  function renderCollections() {
    const stack = document.getElementById('collectionsStack');
    if (!stack) return;
    stack.innerHTML = window.CURATED_COLLECTIONS.map((col) => {
      const games = col.gameIds.map(getGameById).filter(Boolean);
      return `
        <div class="collection-block">
          <div class="collection-block-head">
            <div>
              <h2>${escapeHtml(col.title)}</h2>
              <p class="section-subtitle">${escapeHtml(col.subtitle)}</p>
            </div>
            <span class="pill pill-info">${games.length} Games</span>
          </div>
          <div class="collection-grid">
            ${games.map(buildGameCard).join('')}
          </div>
        </div>
      `;
    }).join('');
    bindActionButtons(stack);
  }

  // -------------------- Game Detail Modal --------------------
  function openGameDetail(gameId) {
    const game = getGameById(gameId);
    if (!game) return;
    const modal = document.getElementById('gameModal');
    const body = document.getElementById('gameModalBody');
    const shots = getScreenshots(game);
    const isSaved = state.savedIds.has(game.id);

    const dist = [
      { star: 5, pct: Math.min(92, Math.round(game.rating * 16)) },
      { star: 4, pct: 16 },
      { star: 3, pct: 6 },
      { star: 2, pct: 2 },
      { star: 1, pct: 2 },
    ];

    body.innerHTML = `
      <div class="gd-hero">
        <img id="gdMainImg" src="${shots[0]}" alt="${escapeHtml(game.title)}" />
        <div class="gd-hero-scrim"></div>
        <div class="gd-hero-info">
          <div>
            <div class="hero-badges">
              <span class="pill pill-info">${escapeHtml(game.genre)}</span>
              <span class="pill pill-tag">${escapeHtml(game.tech)}</span>
              <span class="pill pill-free">Free</span>
            </div>
            <h2 class="gd-title" id="modalGameTitle">${escapeHtml(game.title)}</h2>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-play" data-play-id="${game.id}">
              <svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
              Play in Browser
            </button>
            <button class="btn btn-secondary" id="modalSaveBtn" data-save-id="${game.id}">
              ${isSaved ? '✓ In Library' : '+ Save'}
            </button>
          </div>
        </div>
      </div>

      <div class="gd-body">
        <div>
          <div class="gd-thumbs">
            ${shots
              .map(
                (src, i) => `
                <button class="gd-thumb ${i === 0 ? 'active' : ''}" data-gd-thumb="${i}">
                  <img src="${src}" alt="Preview ${i + 1}" />
                </button>
              `
              )
              .join('')}
          </div>

          <div class="gd-section-label">About This Game</div>
          <p class="gd-desc">${escapeHtml(game.description || game.tagline)}</p>

          <div class="gd-section-label">Controls</div>
          <p class="gd-desc">${escapeHtml(game.controls || 'Mouse / Keyboard — varies by game')}</p>

          <div class="gd-section-label">Tags</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${(game.tags || []).map((t) => `<span class="pill pill-tag">${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>

        <aside class="gd-side-card">
          <div class="gd-rating-big">
            <span class="gd-rating-num">${game.rating.toFixed(1)}</span>
            <div>
              <div style="font-weight:700;color:var(--accent-gold);">★★★★★</div>
              <div style="font-size:0.78rem;color:var(--text-muted);">${(game.reviewCount || 0).toLocaleString()} reviews</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:6px;">
            ${dist
              .map(
                (d) => `
                <div class="gd-bar-row">
                  <span>${d.star}</span>
                  <div class="gd-bar-track"><div class="gd-bar-fill" style="width:${d.pct}%;"></div></div>
                  <span>${d.pct}%</span>
                </div>
              `
              )
              .join('')}
          </div>

          <div class="gd-kv"><span>Creator</span><strong>${escapeHtml(game.creator)}</strong></div>
          <div class="gd-kv"><span>Tech</span><strong>${escapeHtml(game.tech)}</strong></div>
          <div class="gd-kv"><span>Total Plays</span><strong>${formatPlays(game.plays)}</strong></div>
          <div class="gd-kv"><span>Session</span><strong>${escapeHtml(game.session || '5–15 min')}</strong></div>
          <div class="gd-kv" style="border:none;padding:0;"><span>Source</span><strong style="${game.playUrl ? 'color:var(--accent-green);' : ''}">${game.playUrl ? 'Live Hosted Game' : 'Placeholder Build'}</strong></div>
        </aside>
      </div>
    `;

    body.querySelectorAll('[data-gd-thumb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.gdThumb);
        document.getElementById('gdMainImg').src = shots[idx];
        body.querySelectorAll('.gd-thumb').forEach((t) => t.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    bindActionButtons(body);
    const msBtn = document.getElementById('modalSaveBtn');
    if (msBtn) {
      msBtn.addEventListener('click', () => {
        msBtn.textContent = state.savedIds.has(game.id) ? '✓ In Library' : '+ Save';
      });
    }

    modal.hidden = false;
  }

  // -------------------- Built-in Interactive Play Launcher --------------------
  function launchGame(gameId, e) {
    if (e) e.stopPropagation();
    const game = getGameById(gameId);
    if (!game) return;

    // Record in Recently Played
    state.recentIds = [gameId, ...state.recentIds.filter((id) => id !== gameId)].slice(0, 12);
    saveJSON(STORAGE_KEYS.recent, state.recentIds);
    updateCounts();

    // If a real external URL is attached, open it safely in a new tab
    if (game.playUrl) {
      toast(`Launching ${game.title} in a new tab…`);
      window.open(game.playUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // Otherwise run the sleek built-in playable mini-game placeholder
    document.getElementById('gameModal').hidden = true;
    const playerModal = document.getElementById('playerModal');
    document.getElementById('playerGameTitle').textContent = game.title;
    document.getElementById('playerFooter').innerHTML = `
      <span>Controls: ${escapeHtml(game.controls || 'Arrow Keys / Click orbs')}</span>
      <span>Link a real URL in <code>data/games.js</code> → <code>playUrl</code> to embed/launch external web games.</span>
    `;
    playerModal.hidden = false;
    startPlaceholderMiniGame(game);
  }

  function startPlaceholderMiniGame(game) {
    stopPlaceholderMiniGame();
    const canvas = document.getElementById('placeholderCanvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById('playerScore');

    const W = canvas.width;
    const H = canvas.height;
    const accent = (game.art && game.art.accent) || '#66c0f4';
    const bg1 = (game.art && game.art.colors && game.art.colors[0]) || '#0e141b';
    const bg2 = (game.art && game.art.colors && game.art.colors[1]) || '#1b2838';

    let score = 0;
    scoreEl.textContent = 'Score: 0';
    const player = { x: W / 2, y: H / 2, r: 18, vx: 0, vy: 0 };
    const keys = {};
    const orbs = [];
    const stars = Array.from({ length: 60 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.8 + Math.random() * 2,
      s: 0.3 + Math.random() * 1.1,
    }));

    function spawnOrb() {
      orbs.push({
        x: 50 + Math.random() * (W - 100),
        y: 50 + Math.random() * (H - 120),
        r: 12 + Math.random() * 10,
        pulse: Math.random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 5; i++) spawnOrb();

    const onKeyDown = (e) => (keys[e.key.toLowerCase()] = true);
    const onKeyUp = (e) => (keys[e.key.toLowerCase()] = false);
    const onClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * W;
      const my = ((e.clientY - rect.top) / rect.height) * H;
      player.x += (mx - player.x) * 0.45;
      player.y += (my - player.y) * 0.45;
      for (let i = orbs.length - 1; i >= 0; i--) {
        if (Math.hypot(mx - orbs[i].x, my - orbs[i].y) < orbs[i].r + 22) {
          orbs.splice(i, 1);
          spawnOrb();
          score += 100;
          scoreEl.textContent = `Score: ${score}`;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('click', onClick);

    state.cleanupMiniGame = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('click', onClick);
    };

    function loop() {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, bg1);
      grad.addColorStop(1, bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Moving stars
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      stars.forEach((s) => {
        s.x -= s.s;
        if (s.x < 0) s.x = W;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Player movement
      const speed = 5.4;
      if (keys['arrowleft'] || keys['a']) player.x -= speed;
      if (keys['arrowright'] || keys['d']) player.x += speed;
      if (keys['arrowup'] || keys['w']) player.y -= speed;
      if (keys['arrowdown'] || keys['s']) player.y += speed;
      player.x = Math.max(player.r, Math.min(W - player.r, player.x));
      player.y = Math.max(player.r, Math.min(H - player.r, player.y));

      // Draw orbs
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        o.pulse += 0.08;
        const glow = o.r + Math.sin(o.pulse) * 3;
        ctx.beginPath();
        ctx.arc(o.x, o.y, glow + 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(o.x, o.y, glow, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();

        if (Math.hypot(player.x - o.x, player.y - o.y) < player.r + o.r) {
          orbs.splice(i, 1);
          spawnOrb();
          score += 100;
          scoreEl.textContent = `Score: ${score}`;
        }
      }

      // Draw player ship/orb
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.r + 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(102, 192, 244, 0.22)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Subtle center title watermark
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.font = '700 44px Space Grotesk, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(game.title.toUpperCase(), W / 2, H / 2 + 12);

      state.playerAnimId = requestAnimationFrame(loop);
    }
    loop();
  }

  function stopPlaceholderMiniGame() {
    if (state.playerAnimId) {
      cancelAnimationFrame(state.playerAnimId);
      state.playerAnimId = null;
    }
    if (state.cleanupMiniGame) {
      state.cleanupMiniGame();
      state.cleanupMiniGame = null;
    }
  }

  // -------------------- Library Drawer --------------------
  function renderLibraryDrawer() {
    const body = document.getElementById('libraryDrawerBody');
    const ids = state.drawerTab === 'saved' ? [...state.savedIds] : state.recentIds;
    const games = ids.map(getGameById).filter(Boolean);

    if (!games.length) {
      body.innerHTML = `
        <div class="empty-state" style="padding:36px 18px;">
          <h3>${state.drawerTab === 'saved' ? 'No saved games yet' : 'Nothing played yet'}</h3>
          <p>${state.drawerTab === 'saved' ? 'Click Save on any game to build your personal browser library.' : 'Hit Play on any game to see it here.'}</p>
        </div>
      `;
      return;
    }

    body.innerHTML = games
      .map(
        (g) => `
        <div class="drawer-item">
          <img src="${getCover(g)}" alt="${escapeHtml(g.title)}" />
          <div style="min-width:0;">
            <div class="drawer-item-title">${escapeHtml(g.title)}</div>
            <div class="drawer-item-meta">${escapeHtml(g.genre)} · ★ ${g.rating.toFixed(1)}</div>
          </div>
          <button class="play-pill-btn" data-play-id="${g.id}">Play</button>
        </div>
      `
      )
      .join('');
    bindActionButtons(body);
  }

  // -------------------- Curator Submit Form --------------------
  function handleSubmitGame(e) {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-' + Date.now();
    const genre = String(fd.get('genre') || 'Action');
    const themes = { Action: 'space', RPG: 'cozy', Strategy: 'dungeon', Puzzle: 'geo', Racing: 'cyber', Arcade: 'cyber', Adventure: 'ocean', Simulation: 'cozy' };
    const newGame = {
      id: slug,
      title,
      creator: String(fd.get('creator') || 'Community Creator').trim(),
      genre,
      subgenres: [genre],
      tech: String(fd.get('tech') || 'HTML5'),
      rating: 4.7,
      reviewCount: 1,
      sentiment: 'New Addition',
      plays: 1,
      session: String(fd.get('session') || '5–10 min').trim(),
      released: new Date().toISOString().slice(0, 10),
      featuredHero: false,
      featuredCarousel: false,
      spotlight: false,
      tagline: String(fd.get('tagline') || '').trim(),
      description: String(fd.get('description') || fd.get('tagline') || '').trim(),
      controls: 'Check the hosted game page for controls',
      tags: String(fd.get('tags') || 'Curated, Browser Game')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      playUrl: String(fd.get('playUrl') || '').trim(),
      coverImage: '',
      art: { id: slug, theme: themes[genre] || 'space', colors: ['#12263a', '#1b4965', '#2b193d'], accent: '#66c0f4' },
    };

    const existingCustom = loadJSON(STORAGE_KEYS.customGames, []);
    saveJSON(STORAGE_KEYS.customGames, [newGame, ...existingCustom]);
    state.games.unshift(newGame);

    updateCounts();
    renderCharts();
    renderSteamList();
    renderCategoryTiles();
    renderCatalog();

    const jsonBox = document.getElementById('submitJsonPreview');
    jsonBox.hidden = false;
    jsonBox.innerHTML = `
      <strong style="color:var(--accent-green);">✓ Added "${escapeHtml(title)}" to your local storefront!</strong>
      <div style="color:var(--text-muted);margin-top:4px;">Copy this JSON into <code>data/games.js</code> to make it permanent:</div>
      <pre>${escapeHtml(JSON.stringify(newGame, null, 2))}</pre>
    `;
    form.reset();
    toast(`Added "${title}" to Browser Game Store!`);
  }

  // -------------------- Event Binding --------------------
  function bindActionButtons(root) {
    root.querySelectorAll('[data-play-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => launchGame(btn.dataset.playId, e));
    });
    root.querySelectorAll('[data-save-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => toggleSave(btn.dataset.saveId, e));
    });
    root.querySelectorAll('[data-detail-id]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-play-id]') || e.target.closest('[data-save-id]')) return;
        openGameDetail(el.dataset.detailId);
      });
    });
  }

  function bindGlobalEvents() {
    // Primary nav
    document.querySelectorAll('.primary-nav .nav-link').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-go-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.goView));
    });
    document.querySelector('.brand').addEventListener('click', (e) => {
      e.preventDefault();
      switchView('store');
    });

    // Quick genre chips
    document.querySelectorAll('[data-quick-genre]').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('[data-quick-genre]').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.discoverGenre = chip.dataset.quickGenre;
        switchView('discover');
        renderFilters();
        renderCatalog();
      });
    });

    // Footer genres
    document.querySelectorAll('[data-footer-genre]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.discoverGenre = btn.dataset.footerGenre;
        switchView('discover');
        renderFilters();
        renderCatalog();
      });
    });

    // Global Search
    const searchInput = document.getElementById('globalSearch');
    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value;
      if (state.currentView !== 'discover' && state.searchQuery.trim().length > 0) {
        switchView('discover');
      }
      renderCatalog();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInput.focus();
      }
      if (e.key === 'Escape') {
        document.getElementById('gameModal').hidden = true;
        document.getElementById('submitModal').hidden = true;
        document.getElementById('libraryDrawer').hidden = true;
        if (!document.getElementById('playerModal').hidden) {
          stopPlaceholderMiniGame();
          document.getElementById('playerModal').hidden = true;
        }
      }
    });

    // Featured carousel arrows
    document.getElementById('featuredPrevBtn').addEventListener('click', () => {
      const len = getFeaturedGames().length;
      state.featuredIndex = (state.featuredIndex - 1 + len) % len;
      state.featuredThumbIndex = 0;
      renderFeaturedCarousel();
    });
    document.getElementById('featuredNextBtn').addEventListener('click', () => {
      const len = getFeaturedGames().length;
      state.featuredIndex = (state.featuredIndex + 1) % len;
      state.featuredThumbIndex = 0;
      renderFeaturedCarousel();
    });

    // Steam tabs
    document.querySelectorAll('.steam-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.steam-tab').forEach((t) => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        state.activeTab = tab.dataset.tab;
        state.previewGameId = null;
        renderSteamList();
      });
    });

    // Sort select
    document.getElementById('sortSelect').addEventListener('change', (e) => {
      state.discoverSort = e.target.value;
      renderCatalog();
    });

    // Banner close
    const closeBanner = document.getElementById('closeBannerBtn');
    if (closeBanner) {
      closeBanner.addEventListener('click', () => {
        document.getElementById('placeholderBanner').style.display = 'none';
        saveJSON(STORAGE_KEYS.bannerDismissed, true);
      });
    }

    // Modals open/close
    document.getElementById('closeGameModal').addEventListener('click', () => {
      document.getElementById('gameModal').hidden = true;
    });
    document.getElementById('gameModal').addEventListener('click', (e) => {
      if (e.target.id === 'gameModal') e.currentTarget.hidden = true;
    });

    document.getElementById('closePlayerBtn').addEventListener('click', () => {
      stopPlaceholderMiniGame();
      document.getElementById('playerModal').hidden = true;
    });
    document.getElementById('playerFullscreenBtn').addEventListener('click', () => {
      const stage = document.getElementById('playerStage');
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else if (stage.requestFullscreen) {
        stage.requestFullscreen();
      }
    });

    const openSubmit = () => {
      document.getElementById('submitJsonPreview').hidden = true;
      document.getElementById('submitModal').hidden = false;
    };
    document.getElementById('openSubmitBtn').addEventListener('click', openSubmit);
    document.getElementById('footerAddGameBtn').addEventListener('click', openSubmit);
    document.getElementById('closeSubmitModal').addEventListener('click', () => {
      document.getElementById('submitModal').hidden = true;
    });
    document.getElementById('cancelSubmitBtn').addEventListener('click', () => {
      document.getElementById('submitModal').hidden = true;
    });
    document.getElementById('submitGameForm').addEventListener('submit', handleSubmitGame);

    const openLibrary = () => {
      renderLibraryDrawer();
      document.getElementById('libraryDrawer').hidden = false;
    };
    document.getElementById('openLibraryBtn').addEventListener('click', openLibrary);
    document.getElementById('footerLibraryBtn').addEventListener('click', openLibrary);
    document.getElementById('closeLibraryBtn').addEventListener('click', () => {
      document.getElementById('libraryDrawer').hidden = true;
    });
    document.getElementById('libraryDrawer').addEventListener('click', (e) => {
      if (e.target.id === 'libraryDrawer') e.currentTarget.hidden = true;
    });
    document.querySelectorAll('.drawer-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.drawer-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.drawerTab = tab.dataset.drawerTab;
        renderLibraryDrawer();
      });
    });
  }

  // -------------------- Boot --------------------
  document.addEventListener('DOMContentLoaded', () => {
    initData();
    bindGlobalEvents();
    renderHero();
    resetHeroTimer();
    renderFeaturedCarousel();
    renderCharts();
    renderEditorial();
    renderSteamList();
    renderCategoryTiles();
    renderFilters();
    renderCatalog();
    renderCollections();
  });
})();
