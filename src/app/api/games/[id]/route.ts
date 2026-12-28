import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuthStatus, getSessionUser } from '@/lib/auth';
import {
  deleteGameFromDb,
  getGameFromDb,
  incrementPlayCount,
  rateGameInDb,
  toPublicGame,
} from '@/lib/db';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { patchGameSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, context: Context) {
  try {
    const { id } = await context.params;
    const game = await getGameFromDb(id);
    if (!game) {
      return NextResponse.json({ error: 'Game not found' }, { status: 404 });
    }
    return NextResponse.json(
      { game: toPublicGame(game) },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (err) {
    console.error('GET /api/games/[id] failed:', err);
    return NextResponse.json({ error: 'Failed to fetch game' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: Context) {
  const rl = await checkRateLimit(req, 'game-action', 12, 60);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchGameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid update payload' }, { status: 400 });
    }

    let updated = null;
    if (parsed.data.action === 'play') {
      updated = await incrementPlayCount(id);
    } else if (parsed.data.action === 'rate') {
      const user = await getSessionUser();
      if (!user) {
        return NextResponse.json(
          { error: 'Please sign in with an account to rate games.' },
          { status: 401 }
        );
      }
      if (typeof parsed.data.rating !== 'number') {
        return NextResponse.json({ error: 'Integer rating between 1 and 5 is required' }, { status: 400 });
      }
      const result = await rateGameInDb(id, parsed.data.rating, user.id);
      if (result.duplicate) {
        return NextResponse.json(
          { error: 'You have already rated this game.' },
          { status: 409 }
        );
      }
      updated = result.game;
    }

    if (!updated) {
      return NextResponse.json({ error: 'Game not found' }, { status: 404 });
    }
    return NextResponse.json({ game: toPublicGame(updated) });
  } catch (err) {
    console.error('PATCH /api/games/[id] failed:', err);
    return NextResponse.json({ error: 'Failed to update game' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: Context) {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Authentication required' : 'Admin access required' },
      { status: auth.status }
    );
  }

  try {
    const { id } = await context.params;
    const deleted = await deleteGameFromDb(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Game not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error('DELETE /api/games/[id] failed:', err);
    return NextResponse.json({ error: 'Failed to delete game' }, { status: 500 });
  }
}
