import StorefrontApp from '@/components/StorefrontApp';
import { listGamesFromDb } from '@/lib/db';
import { SITE_NAME, buildGameListJsonLd, buildWebsiteJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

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
        dangerouslySetInnerHTML={{ __html: JSON.stringify([websiteJsonLd, listJsonLd]) }}
      />
      <StorefrontApp initialGames={games} />
    </>
  );
}
