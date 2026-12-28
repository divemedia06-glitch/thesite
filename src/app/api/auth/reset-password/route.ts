import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { consumePasswordResetToken, updateUserPassword } from '@/lib/auth';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const resetSchema = z.object({
  token: z.string().trim().min(32, 'Invalid reset token').max(128),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});

export async function POST(req: NextRequest) {
  const rl = await checkRateLimit(req, 'auth-reset', 8, 900);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check your reset link and password requirements.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const email = await consumePasswordResetToken(parsed.data.token);
    if (!email) {
      return NextResponse.json(
        { error: 'This reset link is invalid or has expired.' },
        { status: 400 }
      );
    }

    const updated = await updateUserPassword(email, parsed.data.password);
    if (!updated) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, message: 'Password updated. You can now sign in.' });
  } catch (err) {
    console.error('POST /api/auth/reset-password failed:', err);
    return NextResponse.json({ error: 'Could not reset password.' }, { status: 500 });
  }
}
