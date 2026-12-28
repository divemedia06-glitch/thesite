import type { GameEntry, StoreGenre } from '@/data/games';

export const SITE_NAME = 'Browser Game Store';
export const SITE_DESCRIPTION =
  'Play the best free browser games online with no downloads or installs. Curated WebGL, HTML5, Three.js, and WebGPU games discovered from indie creators across the internet.';

export function getSiteUrl(): string {
  const envUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');

  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  return 'https://www.browsergame.store';
}

export function slugifyGenre(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Safely serialize JSON-LD for embedding inside <script type="application/ld+json">
 * so strings containing "</script>" or HTML characters can never break out and execute JS.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function absoluteUrl(path = '/'): string {
  const base = getSiteUrl();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function getGameImageUrl(game: GameEntry): string {
  if (game.coverImage && game.coverImage.startsWith('http')) return game.coverImage;
  if (game.coverImage) return absoluteUrl(game.coverImage);
  return absoluteUrl('/screens/mud-wheels.webp');
}

export function buildWebsiteJsonLd() {
  const base = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: SITE_NAME,
        url: base,
        description: SITE_DESCRIPTION,
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        name: SITE_NAME,
        url: base,
        description: SITE_DESCRIPTION,
        publisher: { '@id': `${base}/#organization` },
        inLanguage: 'en-US',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${base}/?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

export function buildGameListJsonLd(name: string, path: string, games: GameEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    url: absoluteUrl(path),
    isPartOf: {
      '@id': `${getSiteUrl()}/#website`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: games.length,
      itemListElement: games.map((game, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: absoluteUrl(`/games/${game.id}`),
        name: game.title,
      })),
    },
  };
}

export function buildGameJsonLd(game: GameEntry) {
  const pageUrl = absoluteUrl(`/games/${game.id}`);
  const imgUrl = getGameImageUrl(game);
  const isMultiplayer =
    game.genre === 'Multiplayer' ||
    game.subgenres.includes('Multiplayer') ||
    game.tags.some((t) => /multiplayer|online/i.test(t));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'VideoGame',
        '@id': `${pageUrl}#game`,
        name: game.title,
        url: pageUrl,
        description: game.description,
        image: imgUrl,
        genre: Array.from(new Set([game.genre, ...game.subgenres])),
        keywords: [...game.tags, game.tech, 'browser game', 'free online game', 'no download'].join(', '),
        applicationCategory: 'Game',
        operatingSystem: 'Any (Web Browser)',
        gamePlatform: ['Web Browser', game.tech],
        playMode: isMultiplayer ? ['SinglePlayer', 'MultiPlayer'] : ['SinglePlayer'],
        datePublished: game.released,
        isAccessibleForFree: true,
        sameAs: game.playUrl ? [game.playUrl] : undefined,
        author: {
          '@type': 'Organization',
          name: game.creator,
        },
        publisher: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: getSiteUrl(),
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          url: game.playUrl || pageUrl,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: absoluteUrl('/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: `${game.genre} Games`,
            item: absoluteUrl(`/genres/${slugifyGenre(game.genre)}`),
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: game.title,
            item: pageUrl,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `How do I play ${game.title} online?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Click Play ${game.title} Free on this page to launch the game directly in your web browser. Controls: ${game.controls}`,
            },
          },
          {
            '@type': 'Question',
            name: `Is ${game.title} free to play?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes, ${game.title} is free to play directly in your browser with no download or installation required.`,
            },
          },
          {
            '@type': 'Question',
            name: `What technology does ${game.title} use?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${game.title} runs in modern desktop and mobile web browsers using ${game.tech}.`,
            },
          },
        ],
      },
    ],
  };
}

export function buildGenreBreadcrumbJsonLd(genre: StoreGenre) {
  const slug = slugifyGenre(genre.name);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: absoluteUrl('/'),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: `${genre.name} Browser Games`,
        item: absoluteUrl(`/genres/${slug}`),
      },
    ],
  };
}

export function gameSearchKeywords(game: GameEntry): string[] {
  return Array.from(
    new Set([
      game.title,
      `play ${game.title}`,
      `${game.title} online`,
      `${game.title} free`,
      `${game.title} browser game`,
      `free ${game.genre.toLowerCase()} browser game`,
      `${game.tech} game`,
      'browser game no download',
      ...game.tags,
      ...(game.seoKeywords ?? []),
    ])
  );
}
