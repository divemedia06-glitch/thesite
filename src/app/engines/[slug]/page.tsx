import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listGamesFromDb } from '@/lib/db';
import { createFallbackCover } from '@/lib/art';
import AdSlot from '@/components/AdSlot';
import { BrandLogo } from '@/components/PixelIcons';
import { SITE_NAME, absoluteUrl, buildGameListJsonLd, safeJsonLd } from '@/lib/seo';

export const revalidate = 60;

const ENGINE_META: Record<
  string,
  { tech: string; title: string; heading: string; desc: string }
> = {
  webgl: {
    tech: 'WebGL',
    title: 'Best Free WebGL Browser Games Online (No Download)',
    heading: 'Free WebGL Browser Games',
    desc: 'Play 3D WebGL browser games directly in your web browser with hardware-accelerated graphics and zero downloads.',
  },
  html5: {
    tech: 'HTML5',
    title: 'Best Free HTML5 Browser Games Online (Instant Play)',
    heading: 'Free HTML5 Browser Games',
    desc: 'Lightweight HTML5 browser games built for instant startup on desktop and mobile browsers without installing anything.',
  },
  'three-js': {
    tech: 'Three.js',
    title: 'Best Free Three.js Browser Games & Demos Online',
    heading: 'Free Three.js Browser Games',
    desc: 'Explore creative Three.js 3D browser games and real-time interactive demos crafted by indie developers.',
  },
  webgpu: {
    tech: 'WebGPU',
    title: 'Best Free WebGPU Browser Games Online (Next-Gen Web 3D)',
    heading: 'Free WebGPU Browser Games',
    desc: 'Experience next-generation WebGPU browser games delivering desktop-class lighting and speed right inside your tab.',
  },
  webassembly: {
    tech: 'WebAssembly',
    title: 'Best Free WebAssembly Browser Games Online (Wasm)',
    heading: 'Free WebAssembly Browser Games',
    desc: 'Play near-native speed WebAssembly browser games compiled to Wasm with zero downloads or installs.',
  },
};

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const info = ENGINE_META[slug];
  if (!info) return { title: 'Engine Not Found' };

  const url = absoluteUrl(`/engines/${slug}`);
  return {
    title: info.title,
    description: info.desc,
    keywords: [
      `${info.tech} browser games`,
      `free ${info.tech} games online`,
      'browser games no download',
      'play browser games free',
    ],
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: info.title,
      description: info.desc,
      url,
    },
  };
}

export default async function EnginePage({ params }: PageProps) {
  const { slug } = await params;
  const info = ENGINE_META[slug];
  if (!info) notFound();

  const games = await listGamesFromDb({ tech: info.tech });
  const listJsonLd = buildGameListJsonLd(info.heading, `/engines/${slug}`, games);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(listJsonLd) }}
      />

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
          <span aria-current="page">{info.tech} Browser Games</span>
        </nav>

        <div className="discover-top">
          <div>
            <h1 className="page-heading">{info.heading}</h1>
            <p className="page-sub">
              {info.desc} Showing {games.length} live {games.length === 1 ? 'game' : 'games'}.
            </p>
          </div>
        </div>

        <div className="filter-strip" style={{ marginBottom: 24 }}>
          {Object.entries(ENGINE_META).map(([key, item]) => (
            <Link
              key={key}
              href={`/engines/${key}`}
              className={`filter-chip ${key === slug ? 'active' : ''}`}
            >
              {item.tech}
            </Link>
          ))}
        </div>

        <div className="discover-grid">
          {games.map((game) => (
            <Link key={game.id} href={`/games/${game.id}`} className="capsule-card">
              <div className="capsule-media">
                <img
                  src={game.coverImage || createFallbackCover(game.art)}
                  alt={`${game.title} — ${info.tech} browser game screenshot`}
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
        </div>
      </footer>
    </>
  );
}
