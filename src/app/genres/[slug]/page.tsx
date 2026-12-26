import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STORE_GENRES, type StoreGenre } from '@/data/games';
import { listGamesFromDb } from '@/lib/db';
import AdSlot from '@/components/AdSlot';
import { createFallbackCover } from '@/lib/art';
import {
  SITE_NAME,
  absoluteUrl,
  buildGameListJsonLd,
  buildGenreBreadcrumbJsonLd,
  slugifyGenre,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

function getGenreBySlug(slug: string): StoreGenre | undefined {
  return STORE_GENRES.find((g) => slugifyGenre(g.name) === slug);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const genre = getGenreBySlug(slug);
  if (!genre) return { title: 'Genre Not Found' };

  const games = await listGamesFromDb({ genre: genre.name });
  const title = `Best Free ${genre.name} Browser Games Online (${games.length} Games)`;
  const description = `Play ${games.length} free ${genre.name.toLowerCase()} browser games directly in your tab with no downloads. ${genre.desc}.`;
  const pageUrl = absoluteUrl(`/genres/${slug}`);

  return {
    title,
    description,
    keywords: [
      `${genre.name} browser games`,
      `free ${genre.name.toLowerCase()} games online`,
      `${genre.name.toLowerCase()} WebGL games`,
      'browser games no download',
      ...games.map((g) => g.title),
    ],
    alternates: { canonical: pageUrl },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title,
      description,
      url: pageUrl,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function GenrePage({ params }: PageProps) {
  const { slug } = await params;
  const genre = getGenreBySlug(slug);
  if (!genre) notFound();

  const games = await listGamesFromDb({ genre: genre.name });
  const listJsonLd = buildGameListJsonLd(
    `Free ${genre.name} Browser Games`,
    `/genres/${slug}`,
    games
  );
  const breadcrumbJsonLd = buildGenreBreadcrumbJsonLd(genre);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([listJsonLd, breadcrumbJsonLd]) }}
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
              <Link href="/submit" className="global-nav-btn">Submit</Link>
            </nav>
          </div>
          <Link href="/" className="action-library-btn">All games</Link>
        </div>
      </header>

      <main className="page-wrap seo-page-main">
        <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{genre.name} Games</span>
        </nav>

        <div className="discover-top">
          <div>
            <h1 className="page-heading">Free {genre.name} Browser Games</h1>
            <p className="page-sub">
              {genre.desc}. {games.length} curated {games.length === 1 ? 'game' : 'games'} playable instantly with no downloads.
            </p>
          </div>
        </div>

        <div className="filter-strip" style={{ marginBottom: 24 }}>
          {STORE_GENRES.map((item) => {
            const itemSlug = slugifyGenre(item.name);
            return (
              <Link
                key={item.name}
                href={`/genres/${itemSlug}`}
                className={`filter-chip ${itemSlug === slug ? 'active' : ''}`}
              >
                {item.name}
              </Link>
            );
          })}
        </div>

        <div className="discover-grid">
          {games.map((game) => (
            <Link key={game.id} href={`/games/${game.id}`} className="capsule-card">
              <div className="capsule-media">
                <img
                  src={game.coverImage || createFallbackCover(game.art)}
                  alt={`${game.title} — ${genre.name} browser game screenshot`}
                  loading="lazy"
                />
              </div>
              <div className="capsule-foot">
                <h2 className="capsule-title">{game.title}</h2>
                <p className="capsule-desc">{game.tagline}</p>
                <div className="capsule-foot-row">
                  <div className="steam-price-block">
                    <span className="steam-price-badge">FREE</span>
                    <span className="steam-price-label">{game.tech}</span>
                  </div>
                  <span className="btn-steam-play" style={{ padding: '5px 12px', fontSize: 12 }}>
                    Open
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <AdSlot
          variant="inline"
          slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_INLINE}
        />
      </main>

      <footer className="steam-footer">
        <div className="page-wrap steam-footer-inner">
          <div>
            <strong style={{ color: 'var(--text)' }}>{SITE_NAME}</strong> —{' '}
            <Link href="/" style={{ color: 'var(--mint)' }}>Back to storefront</Link>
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
