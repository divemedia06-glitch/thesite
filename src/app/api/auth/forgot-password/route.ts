import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createPasswordResetToken, findUserByEmail } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { SITE_NAME, absoluteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
});

export async function POST(req: NextRequest) {
  const rl = await checkRateLimit(req, 'auth-forgot', 5, 900);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = await req.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    // Always return the same generic response to prevent email enumeration.
    const genericMsg = {
      ok: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    };

    const user = await findUserByEmail(parsed.data.email);
    if (!user) {
      return NextResponse.json(genericMsg);
    }

    const token = await createPasswordResetToken(user.email);
    const resetUrl = absoluteUrl(`/account?reset=${encodeURIComponent(token)}`);

    await sendEmail({
      to: user.email,
      subject: `Reset your ${SITE_NAME} password`,
      text: `Use this link within 30 minutes to reset your ${SITE_NAME} password:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
      html: `<p>Use the link below within <strong>30 minutes</strong> to reset your ${SITE_NAME} password:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
    });

    return NextResponse.json(genericMsg);
  } catch (err) {
    console.error('POST /api/auth/forgot-password failed:', err);
    return NextResponse.json({ error: 'Could not process reset request.' }, { status: 500 });
  }
}
