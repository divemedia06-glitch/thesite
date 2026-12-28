import StorefrontApp from '@/components/StorefrontApp';
import { listGamesFromDb } from '@/lib/db';
import { SITE_NAME, buildGameListJsonLd, buildWebsiteJsonLd, safeJsonLd } from '@/lib/seo';

export const revalidate = 60;

export default async function HomePage() {
  const games = await listGamesFromDb();
  const websiteJsonLd = buildWebsiteJsonLd();
  const listJsonLd = buildGameListJsonLd(
    `${SITE_NAME} — Featured Free Browser Games`,
    '/',
    games
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd([websiteJsonLd, listJsonLd]) }}
      />
      <StorefrontApp initialGames={games} />
    </>
  );
}
