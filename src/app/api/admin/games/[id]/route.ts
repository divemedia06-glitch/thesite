import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminAuthStatus } from '@/lib/auth';
import { approveGameInDb, deleteGameFromDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

const moderationSchema = z.object({
  action: z.enum(['approve', 'reject']),
});

interface Context {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, context: Context) {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Authentication required' : 'Admin access required' },
      { status: auth.status }
    );
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = moderationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid action. Use "approve" or "reject".' }, { status: 400 });
    }

    if (parsed.data.action === 'approve') {
      const game = await approveGameInDb(id);
      if (!game) {
        return NextResponse.json({ error: 'Game not found' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, action: 'approved', id: game.id });
    }

    const removed = await deleteGameFromDb(id);
    if (!removed) {
      return NextResponse.json({ error: 'Game not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, action: 'rejected', id });
  } catch (err) {
    console.error('POST /api/admin/games/[id] failed:', err);
    return NextResponse.json({ error: 'Moderation action failed' }, { status: 500 });
  }
}
