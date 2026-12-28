import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createGameInDb, findDuplicateGame, getDbMode, listGamesFromDb, toPublicGame } from '@/lib/db';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { createGameSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const games = await listGamesFromDb({
      genre: sp.get('genre') ?? undefined,
      tech: sp.get('tech') ?? undefined,
      q: sp.get('q') ?? undefined,
      sort: sp.get('sort') ?? undefined,
    });
    return NextResponse.json(
      {
        games: games.map(toPublicGame),
        total: games.length,
        db: getDbMode(),
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (err) {
    console.error('GET /api/games failed:', err);
    return NextResponse.json({ error: "Couldn't load games. Please try again." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in with an account to submit a game.' },
      { status: 401 }
    );
  }

  const rl = await checkRateLimit(req, 'submit-game', 5, 900);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = await req.json();
    const parsed = createGameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const existing = await findDuplicateGame(parsed.data.title, parsed.data.playUrl);
    if (existing) {
      return NextResponse.json(
        {
          error: `"${existing.title}" is already listed on Browser Game Store.`,
          duplicate: {
            id: existing.id,
            title: existing.title,
            playUrl: existing.playUrl,
          },
        },
        { status: 409 }
      );
    }

    const created = await createGameInDb(parsed.data, { id: user.id, email: user.email });
    return NextResponse.json(
      {
        game: toPublicGame(created),
        message: 'Your game has been submitted and will be live after verification.',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/games failed:', err);
    return NextResponse.json({ error: 'Failed to save game submission' }, { status: 500 });
  }
}
