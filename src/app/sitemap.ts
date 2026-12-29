import type { MetadataRoute } from 'next';
import { STORE_GENRES } from '@/data/games';
import { listGamesFromDb } from '@/lib/db';
import { absoluteUrl, slugifyGenre } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const games = await listGamesFromDb();
  const latestRelease = games.reduce(
    (max, g) => (g.released > max ? g.released : max),
    '2026-12-01'
  );

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified: new Date(latestRelease),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: absoluteUrl('/submit'),
      lastModified: new Date(latestRelease),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];

  const genreRoutes: MetadataRoute.Sitemap = STORE_GENRES.map((genre) => ({
    url: absoluteUrl(`/genres/${slugifyGenre(genre.name)}`),
    lastModified: new Date(latestRelease),
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  const engineRoutes: MetadataRoute.Sitemap = ['webgl', 'html5', 'three-js', 'webgpu', 'webassembly'].map(
    (slug) => ({
      url: absoluteUrl(`/engines/${slug}`),
      lastModified: new Date(latestRelease),
      changeFrequency: 'weekly',
      priority: 0.82,
    })
  );

  const collectionRoutes: MetadataRoute.Sitemap = [
    'best-free-browser-games',
    'best-browser-racing-games',
    '3d-browser-games',
    'multiplayer-browser-games-with-friends',
    'quick-browser-games',
    'off-road-and-rally-browser-games',
    'gta-style-open-world-browser-games',
    'flight-simulator-browser-games',
    'bike-and-motorcycle-browser-games',
    'fps-and-shooter-browser-games',
    'sports-browser-games',
  ].map((slug) => ({
    url: absoluteUrl(`/collections/${slug}`),
    lastModified: new Date(latestRelease),
    changeFrequency: 'weekly',
    priority: 0.88,
  }));

  const gameRoutes: MetadataRoute.Sitemap = games.map((game) => ({
    url: absoluteUrl(`/games/${game.id}`),
    lastModified: new Date(game.updatedAt || game.released),
    changeFrequency: 'weekly',
    priority: game.featuredHero ? 0.95 : 0.9,
  }));

  return [...staticRoutes, ...genreRoutes, ...engineRoutes, ...collectionRoutes, ...gameRoutes];
}
