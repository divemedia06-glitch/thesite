import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listGamesFromDb } from '@/lib/db';
import { createFallbackCover } from '@/lib/art';
import AdSlot from '@/components/AdSlot';
import { BrandLogo } from '@/components/PixelIcons';
import { SITE_NAME, absoluteUrl, buildGameListJsonLd, safeJsonLd } from '@/lib/seo';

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
      'Free 3D browser games.',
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
    match: (g) => {
      const nums = (g.session || '').match(/\d+/g)?.map(Number) || [];
      if (nums.length === 0) return false;
      return Math.max(...nums) <= 10 || Math.min(...nums) <= 3;
    },
  },
  'off-road-and-rally-browser-games': {
    title: 'Best Free Off-Road, Rally & Mud Racing Browser Games',
    heading: 'Off-Road & Rally Browser Games',
    description:
      'Drive 4x4 mud trucks, classic rally cars, and living sand dunes free in your browser.',
    intro:
      'Off-road physics games — including Mud Wheels 4x4, 1300Rally, Sand Sim Racing, MOON RALLY, and Downhill MTB - Skyline Ridge.',
    keywords: ['off road browser game', 'rally browser game', 'mud wheels game', 'sand sim racing', 'downhill mtb browser'],
    match: (g) =>
      ['mud-wheels', '1300rally', 'sand-sim-racing', 'downhill-mtb', 'treeline-downhill', 'moon-rally', 'cota-900'].includes(g.id),
  },
  'gta-style-open-world-browser-games': {
    title: 'Free GTA-Style Open-World City Games in Your Browser',
    heading: 'GTA-Style Open-World Browser Games',
    description:
      'Play free GTA-style open-world city games in your browser — explore Austin, Barcelona, Manhattan, London, Kathmandu, and more.',
    intro:
      'Roam real and fictional 3D cities right in your browser. Drive, fly, sail, or explore freely without downloading huge installers.',
    keywords: [
      'free gta in browser',
      'gta style browser games',
      'open world city browser games',
      'games like gta online free',
      'free open world games in browser',
    ],
    match: (g) =>
      [
        'getaway-tour-austin',
        'barcelona-open-city',
        'manhattan-patch',
        'bike-around-nyc',
        'boris-bikes',
        'yatra-kathmandu',
        'auranthe',
        'kolkata-open-city',
        'the-6ix',
        'meter-down-mumbai',
        'kudowa-zdroj',
        'rta-criminal',
      ].includes(g.id),
  },
  'flight-simulator-browser-games': {
    title: 'Free Flight & Space Simulators in Your Browser',
    heading: 'Flight & Space Simulator Browser Games',
    description:
      'Fly a private jet over the Swiss Alps or pilot a Starship to Mars free in your browser.',
    intro:
      'Browser-based flight and spaceflight sims with 3D terrain, cockpit controls, and scenic routes.',
    keywords: [
      'free flight simulator in browser',
      'plane simulator online free',
      'starship mars game browser',
      'aeris flight simulator',
    ],
    match: (g) => ['aeris', 'starship-orbit', 'thinair'].includes(g.id),
  },
  'bike-and-motorcycle-browser-games': {
    title: 'Free Bike, Downhill MTB & Motorcycle Browser Games',
    heading: 'Bike & Motorcycle Browser Games',
    description:
      'Ride downhill mountain bikes, city hire bikes, and rally motorcycles free in your browser.',
    intro:
      'Downhill MTB trails, open-world city cycling, and rain-soaked motorcycle rally stages you can play online.',
    keywords: [
      'free bike games in browser',
      'motorcycle game in browser',
      'downhill mtb browser game',
      'cycling game online free',
    ],
    match: (g) =>
      [
        'downhill-mtb',
        'treeline-downhill',
        'nonrox-bike',
        'bike-around-nyc',
        'boris-bikes',
        'yatra-kathmandu',
        'rain-stage-viii',
        'crab-park',
      ].includes(g.id),
  },
  'fps-and-shooter-browser-games': {
    title: 'Free FPS, Sniper & Shooter Games in Your Browser',
    heading: 'FPS & Shooter Browser Games',
    description:
      'Play free first-person shooters, sniper games, and multiplayer war games right in your browser.',
    intro:
      'Persistent trench warfare, destructible 1v1–4v4 arena shooters, alpine sniping, and AC-130 gunship runs online.',
    keywords: [
      'free fps in browser',
      'shooter games in browser',
      'sniper game online free',
      'multiplayer fps browser game',
      'ac 130 game in browser',
    ],
    match: (g) => ['wholehog', 'demolition-day', 'coldbore', 'overtime-brawl', 'bodycam'].includes(g.id),
  },
  'sports-browser-games': {
    title: 'Best Free Sports Browser Games Online',
    heading: 'Free Sports Browser Games',
    description:
      'Play free sports browser games — tennis, skiing, downhill MTB, cycling, ice sports, alpine speedriding, and aerial broomball.',
    intro:
      'Competitive court rallies, mountain ski parks, downhill trails, and high-speed stunts directly in your browser.',
    keywords: [
      'free sports browser games',
      'sports games online',
      'tennis browser game',
      'skiing browser game',
      'downhill mtb browser game',
    ],
    match: (g) =>
      g.genre === 'Sports' ||
      g.subgenres.includes('Sports') ||
      g.tags.includes('Sports'),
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
      images: [{ url: absoluteUrl('/og-collage.jpg'), width: 1200, height: 630, alt: col.heading }],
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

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
        </div>
      </footer>
    </>
  );
}
