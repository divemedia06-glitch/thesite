import { NextRequest, NextResponse } from 'next/server';
import { createGameInDb, getDbMode, listGamesFromDb } from '@/lib/db';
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
    return NextResponse.json({
      games,
      total: games.length,
      db: getDbMode(),
    });
  } catch (err) {
    console.error('GET /api/games failed:', err);
    return NextResponse.json({ error: 'Failed to load games from database' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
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

    const created = await createGameInDb(parsed.data);
    return NextResponse.json(
      {
        game: created,
        db: getDbMode(),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/games failed:', err);
    return NextResponse.json({ error: 'Failed to save game submission' }, { status: 500 });
  }
}
