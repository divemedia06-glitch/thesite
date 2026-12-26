import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGameFromDb, listGamesFromDb } from '@/lib/db';
import GameStatsActions from '@/components/GameStatsActions';
import AdSlot from '@/components/AdSlot';
import { createFallbackCover } from '@/lib/art';
import {
  SITE_NAME,
  absoluteUrl,
  buildGameJsonLd,
  gameSearchKeywords,
  getGameImageUrl,
  slugifyGenre,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const game = await getGameFromDb(id);
  if (!game) {
    return { title: 'Game Not Found' };
  }

  const pageUrl = absoluteUrl(`/games/${game.id}`);
  const imageUrl = getGameImageUrl(game);
  const title = `Play ${game.title} Free Online (${game.genre} Browser Game)`;
  const description = `${game.description} Play ${game.title} free in your browser — no download required. Built with ${game.tech}.`;

  return {
    title,
    description,
    keywords: gameSearchKeywords(game),
    alternates: { canonical: pageUrl },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title,
      description,
      url: pageUrl,
      images: [
        {
          url: imageUrl,
          width: 1280,
          height: 720,
          alt: `${game.title} gameplay landing screen`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function GameDetailPage({ params }: PageProps) {
  const { id } = await params;
  const game = await getGameFromDb(id);
  if (!game) notFound();

  const allGames = await listGamesFromDb();
  const jsonLd = buildGameJsonLd(game);
  const genreSlug = slugifyGenre(game.genre);
  const related = allGames
    .filter(
      (g) =>
        g.id !== game.id &&
        (g.genre === game.genre ||
          g.subgenres.some((s) => game.subgenres.includes(s)) ||
          g.tech === game.tech)
    )
    .slice(0, 6);

  const displayImg = game.coverImage || createFallbackCover(game.art);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="global-header">
        <div className="page-wrap global-header-inner">
          <div className="global-left">
            <Link href="/" className="steam-brand">
              <span className="steam-brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm3.1 6.2a2.6 2.6 0 1 1-2.6 2.6 2.6 2.6 0 0 1 2.6-2.6Zm-5.4 7.7a2.1 2.1 0 1 1 2.1-2.1 2.1 2.1 0 0 1-2.1 2.1Z" />
                </svg>
              </span>
              <span className="steam-brand-word">BROWSER GAME STORE</span>
            </Link>
            <nav className="global-nav" aria-label="Primary navigation">
              <Link href="/" className="global-nav-btn">Store</Link>
              <Link href={`/genres/${genreSlug}`} className="global-nav-btn active">{game.genre}</Link>
              <Link href="/submit" className="global-nav-btn">Submit</Link>
            </nav>
          </div>
          <div className="global-actions">
            <a
              href={game.playUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="action-install-btn"
            >
              Play {game.title.split(' ')[0]}
            </a>
          </div>
        </div>
      </header>

      <main className="page-wrap seo-page-main">
        <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/genres/${genreSlug}`}>{game.genre} Games</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{game.title}</span>
        </nav>

        <article className="seo-game-layout">
          <div className="seo-game-primary">
            <div className="seo-game-hero-frame">
              <img
                src={displayImg}
                alt={`${game.title} — ${game.genre} browser game first page screenshot`}
                width={1280}
                height={720}
              />
            </div>

            <div className="seo-section">
              <h1 className="page-heading">{game.title}</h1>
              <p className="seo-lead">{game.tagline}</p>
              <div className="featured-tags" style={{ marginTop: 12 }}>
                <span className="steam-tag">{game.genre}</span>
                <span className="steam-tag">{game.tech}</span>
                {game.tags.map((tag) => (
                  <span key={tag} className="steam-tag">{tag}</span>
                ))}
              </div>
            </div>

            <section className="seo-section">
              <h2 className="steam-section-title">About {game.title}</h2>
              <p className="seo-prose">{game.description}</p>
            </section>

            <section className="seo-section">
              <h2 className="steam-section-title">How to Play &amp; Controls</h2>
              <p className="seo-prose">{game.controls}</p>
            </section>

            <section className="seo-section">
              <h2 className="steam-section-title">Frequently Asked Questions</h2>
              <div className="seo-faq-list">
                <div className="seo-faq-item">
                  <h3>How do I play {game.title} online?</h3>
                  <p>
                    Click <strong>Play {game.title} Free</strong> to open the game directly in your
                    browser tab with zero installation required.
                  </p>
                </div>
                <div className="seo-faq-item">
                  <h3>Is {game.title} free to play?</h3>
                  <p>
                    Yes. {game.title} is hosted free on the web at {game.creator} and can be launched
                    instantly from {SITE_NAME}.
                  </p>
                </div>
                <div className="seo-faq-item">
                  <h3>What technology powers {game.title}?</h3>
                  <p>
                    It runs in modern browsers using {game.tech}. Typical session length is{' '}
                    {game.session}.
                  </p>
                </div>
              </div>
            </section>
          </div>

          <aside className="seo-game-sidebar">
            <div className="detail-well">
              <div className="steam-price-block" style={{ alignSelf: 'flex-start' }}>
                <span className="steam-price-badge">FREE</span>
                <span className="steam-price-label">No download</span>
              </div>

              <GameStatsActions
                gameId={game.id}
                gameTitle={game.title}
                playUrl={game.playUrl}
                initialPlays={game.plays}
                initialRating={game.rating}
                initialReviewCount={game.reviewCount}
                initialSentiment={game.sentiment}
              />

              <Link
                href="/"
                className="btn-steam-secondary"
                style={{ textAlign: 'center', display: 'block', textDecoration: 'none' }}
              >
                Back to full store
              </Link>

              <div className="detail-kv">
                <span>Hosted on</span>
                <strong>{game.creator}</strong>
              </div>
              <div className="detail-kv">
                <span>Genre</span>
                <Link href={`/genres/${genreSlug}`} style={{ color: 'var(--mint)', fontWeight: 600 }}>
                  {game.genre}
                </Link>
              </div>
              <div className="detail-kv">
                <span>Engine</span>
                <strong>{game.tech}</strong>
              </div>
              <div className="detail-kv">
                <span>Session length</span>
                <strong>{game.session}</strong>
              </div>
              <div className="detail-kv" style={{ border: 'none', paddingBottom: 0 }}>
                <span>Added</span>
                <strong>{game.released}</strong>
              </div>
            </div>

            <AdSlot
              variant="rectangle"
              slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_RECTANGLE}
            />
          </aside>
        </article>

        {related.length > 0 && (
          <section className="seo-related-section">
            <div className="steam-section-head">
              <h2 className="steam-section-title">Similar Browser Games You Might Like</h2>
              <Link href={`/genres/${genreSlug}`} className="steam-more-btn">
                All {game.genre} games
              </Link>
            </div>
            <div className="discover-grid">
              {related.map((rel) => (
                <Link key={rel.id} href={`/games/${rel.id}`} className="capsule-card">
                  <div className="capsule-media">
                    <img
                      src={rel.coverImage || createFallbackCover(rel.art)}
                      alt={`${rel.title} first page screenshot`}
                      loading="lazy"
                    />
                  </div>
                  <div className="capsule-foot">
                    <h3 className="capsule-title">{rel.title}</h3>
                    <p className="capsule-desc">{rel.tagline}</p>
                    <div className="capsule-foot-row">
                      <div className="steam-price-block">
                        <span className="steam-price-badge">FREE</span>
                        <span className="steam-price-label">{rel.tech}</span>
                      </div>
                      <span className="btn-steam-secondary" style={{ padding: '4px 10px', fontSize: 12 }}>
                        View game
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="steam-footer">
        <div className="page-wrap steam-footer-inner">
          <div>
            <strong style={{ color: 'var(--text)' }}>{SITE_NAME}</strong> —{' '}
            <Link href="/" style={{ color: 'var(--mint)' }}>
              Browse all {allGames.length} games
            </Link>
          </div>
          <div className="terminalabs-credit">
            made by <strong>terminaLABS</strong> ·{' '}
            <a href="https://terminalabs.live" target="_blank" rel="noopener noreferrer">
              terminalabs.live
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
