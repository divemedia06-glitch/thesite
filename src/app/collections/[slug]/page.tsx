import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listGamesFromDb } from '@/lib/db';
import { createFallbackCover } from '@/lib/art';
import AdSlot from '@/components/AdSlot';
import { BrandLogo } from '@/components/PixelIcons';
import { SITE_NAME, absoluteUrl, buildGameListJsonLd } from '@/lib/seo';

export const revalidate = 60;

interface CollectionSeoDef {
  title: string;
  heading: string;
  description: string;
  intro: string;
  keywords: string[];
  match: (g: Awaited<ReturnType<typeof listGamesFromDb>>[number]) => boolean;
}

const SEO_COLLECTIONS: Record<string, CollectionSeoDef> = {
  'best-free-browser-games': {
    title: 'Best Free Browser Games to Play Online (No Download)',
    heading: 'Best Free Browser Games',
    description:
      'Discover the best free browser games playable right now with no downloads, no installs, and no account required.',
    intro:
      'Every game on this list runs straight inside a modern web browser tab. From 3D off-road sims and mountain bike racing to daily trivia and arcade brawlers, just click and play.',
    keywords: ['best free browser games', 'free online games no download', 'play games in browser', 'browser games list'],
    match: () => true,
  },
  'best-browser-racing-games': {
    title: 'Best Free Browser Racing & Drift Games (Play Online)',
    heading: 'Best Browser Racing Games',
    description:
      'Play free 3D racing, drift, rally, GT3 simulator, and downhill MTB games directly in your browser without downloading anything.',
    intro:
      'Looking for real driving physics in your tab? Race rally stages, drift mountain passes, drive a GT3 Porsche at Portimão, or shred downhill bike trails — all free.',
    keywords: ['browser racing games', 'free online drift games', 'car games in browser no download', '3d racing browser game'],
    match: (g) => g.genre === 'Racing' || g.subgenres.includes('Racing'),
  },
  '3d-browser-games': {
    title: 'Best Free 3D Browser Games (WebGL, Three.js & WebGPU)',
    heading: 'Best Free 3D Browser Games',
    description:
      'Play stunning free 3D browser games powered by WebGL, Three.js, and WebGPU — zero downloads required.',
    intro:
      'Modern browsers can render full 3D worlds, realistic mud and sand physics, and atmospheric first-person scenes right inside a single tab.',
    keywords: ['3d browser games', 'best webgl games', 'three.js games', 'webgpu games online'],
    match: (g) => ['WebGL', 'Three.js', 'WebGPU'].includes(g.tech),
  },
  'multiplayer-browser-games-with-friends': {
    title: 'Best Free Multiplayer Browser Games to Play With Friends',
    heading: 'Multiplayer Browser Games',
    description:
      'Jump into free online multiplayer browser games with friends in seconds — share a link, no installs needed.',
    intro:
      'Fast party brawlers, online drift lobbies, desert sandworm duels, and live sprints you can play with friends straight from any browser.',
    keywords: ['multiplayer browser games', 'online games to play with friends no download', 'free io games'],
    match: (g) =>
      g.genre === 'Multiplayer' ||
      g.subgenres.includes('Multiplayer') ||
      g.tags.some((t) => /multiplayer|online/i.test(t)),
  },
  'quick-browser-games': {
    title: 'Quick Free Browser Games for Short Breaks (No Install)',
    heading: 'Quick Play Browser Games',
    description:
      'Play bite-sized free browser games perfect for 2 to 10 minute breaks at home, school, or work.',
    intro:
      'Instant-launch games built for fast sessions — jump in, score high, and close the tab anytime with zero downloads.',
    keywords: ['quick browser games', 'games to play on break', 'unblocked style browser games', 'short online games'],
    match: (g) => g.session.includes('2') || g.session.includes('3') || g.session.includes('5'),
  },
  'off-road-and-rally-browser-games': {
    title: 'Best Free Off-Road, Rally & Mud Racing Browser Games',
    heading: 'Off-Road & Rally Browser Games',
    description:
      'Drive 4x4 mud trucks, classic rally cars, and living sand dunes free in your browser.',
    intro:
      'A curated lineup of off-road physics games — including Mud Wheels 4x4, 1300Rally, Sand Sim Racing, and Downhill MTB - Skyline Ridge.',
    keywords: ['off road browser game', 'rally browser game', 'mud wheels game', 'sand sim racing', 'downhill mtb browser'],
    match: (g) =>
      ['mud-wheels', '1300rally', 'sand-sim-racing', 'downhill-mtb', 'treeline-downhill'].includes(g.id),
  },
};

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const col = SEO_COLLECTIONS[slug];
  if (!col) return { title: 'Collection Not Found' };

  const url = absoluteUrl(`/collections/${slug}`);
  return {
    title: col.title,
    description: col.description,
    keywords: col.keywords,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: col.title,
      description: col.description,
      url,
      images: [{ url: absoluteUrl('/screens/mud-wheels.webp'), width: 960, height: 540, alt: col.heading }],
    },
  };
}

export default async function SeoCollectionPage({ params }: PageProps) {
  const { slug } = await params;
  const col = SEO_COLLECTIONS[slug];
  if (!col) notFound();

  const allGames = await listGamesFromDb();
  const games = allGames.filter(col.match);
  const jsonLd = buildGameListJsonLd(col.heading, `/collections/${slug}`, games);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="global-header">
        <div className="page-wrap global-header-inner">
          <div className="global-left">
            <Link href="/" className="steam-brand" aria-label="Browser Game Store Home">
              <BrandLogo />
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
          <span aria-current="page">{col.heading}</span>
        </nav>

        <div className="discover-top">
          <div>
            <h1 className="page-heading">{col.heading}</h1>
            <p className="page-sub" style={{ maxWidth: '68ch' }}>{col.intro}</p>
          </div>
        </div>

        <div className="filter-strip" style={{ marginBottom: 24 }}>
          {Object.entries(SEO_COLLECTIONS).map(([key, item]) => (
            <Link
              key={key}
              href={`/collections/${key}`}
              className={`filter-chip ${key === slug ? 'active' : ''}`}
            >
              {item.heading}
            </Link>
          ))}
        </div>

        <div className="discover-grid">
          {games.map((game) => (
            <Link key={game.id} href={`/games/${game.id}`} className="capsule-card">
              <div className="capsule-media">
                <img
                  src={game.coverImage || createFallbackCover(game.art)}
                  alt={`${game.title} — free browser game screenshot`}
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

        <AdSlot variant="inline" slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_INLINE} />
      </main>

      <footer className="steam-footer">
        <div className="page-wrap steam-footer-inner">
          <div>
            <strong style={{ color: '#f2f2ed' }}>{SITE_NAME}</strong> —{' '}
            <Link href="/" style={{ color: 'var(--lime)' }}>Back to storefront</Link>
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
