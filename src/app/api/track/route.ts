import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getAdminAuthStatus } from '@/lib/auth';
import { getVisitStats, recordVisit, sanitizeTrackedPath } from '@/lib/analytics';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const CONSENT_COOKIE = 'bgs_consent';
const VISITOR_COOKIE = 'bgs_vid';
const ONE_YEAR_SEC = 60 * 60 * 24 * 365;

export async function POST(req: NextRequest) {
  const rl = await checkRateLimit(req, 'track', 60, 60);
  if (!rl.allowed) return rateLimitResponse(rl);

  const consent = req.cookies.get(CONSENT_COOKIE)?.value;
  if (consent !== 'accepted') {
    return NextResponse.json({ ok: true, tracked: false });
  }

  let bodyPath = '/';
  try {
    const body = (await req.json()) as { path?: unknown };
    bodyPath = sanitizeTrackedPath(body?.path);
  } catch {
    bodyPath = '/';
  }

  // Skip tracking the owner's own stats dashboard
  if (bodyPath === '/stats') {
    return NextResponse.json({ ok: true, tracked: false });
  }

  const existingVid = req.cookies.get(VISITOR_COOKIE)?.value;
  const isValidVid =
    typeof existingVid === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(existingVid);
  const visitorId = isValidVid ? existingVid : crypto.randomUUID();
  const isNewVisitor = !isValidVid;

  try {
    await recordVisit({ path: bodyPath, visitorId, isNewVisitor });
  } catch (err) {
    console.error('Visit tracking failed:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const res = NextResponse.json({ ok: true, tracked: true });
  if (isNewVisitor) {
    res.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: ONE_YEAR_SEC,
    });
  }
  return res;
}

export async function GET(req: NextRequest) {
  const requiredKey = process.env.ANALYTICS_KEY;
  if (requiredKey) {
    const provided =
      req.nextUrl.searchParams.get('key') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
      '';
    const a = Buffer.from(provided);
    const b = Buffer.from(requiredKey);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      const admin = await getAdminAuthStatus(req);
      if (!admin.ok) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }
  } else if (process.env.NODE_ENV === 'production') {
    const admin = await getAdminAuthStatus(req);
    if (!admin.ok) {
      return NextResponse.json(
        { error: 'Stats require ANALYTICS_KEY or an admin account in production.' },
        { status: admin.status }
      );
    }
  }

  try {
    const stats = await getVisitStats();
    return NextResponse.json(stats, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('Failed to read visit stats:', err);
    return NextResponse.json({ error: 'Failed to load stats' }, { status: 500 });
  }
}
