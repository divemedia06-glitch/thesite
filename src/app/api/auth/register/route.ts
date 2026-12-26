import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE,
  createSessionToken,
  createUser,
  findUserByEmail,
  registerSchema,
  sessionCookieOptions,
  toPublicUser,
} from '@/lib/auth';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const rl = await checkRateLimit(req, 'auth-register', 5, 900);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please check your details.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const existing = await findUserByEmail(parsed.data.email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const user = await createUser(parsed.data.displayName, parsed.data.email, parsed.data.password);
    const publicUser = toPublicUser(user);
    const token = createSessionToken(publicUser);

    const res = NextResponse.json({ user: publicUser }, { status: 201 });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (err) {
    console.error('POST /api/auth/register failed:', err);
    return NextResponse.json({ error: 'Could not create account.' }, { status: 500 });
  }
}
