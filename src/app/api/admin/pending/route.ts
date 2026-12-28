import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuthStatus } from '@/lib/auth';
import { listPendingGamesFromDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Authentication required' : 'Admin access required' },
      { status: auth.status }
    );
  }

  try {
    const games = await listPendingGamesFromDb();
    return NextResponse.json({ games, total: games.length }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('GET /api/admin/pending failed:', err);
    return NextResponse.json({ error: 'Failed to load pending submissions' }, { status: 500 });
  }
}
