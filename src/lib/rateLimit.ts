import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSec: number;
}

const memStore = new Map<string, { count: number; resetAt: number }>();

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  const real = req.headers.get('x-real-ip');
  if (real) return real.trim();
  return 'unknown';
}

function getRedisCreds(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ''
  ).replace(/\/+$/, '');
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    '';
  if (url && token) return { url, token };
  return null;
}

export async function checkRateLimit(
  req: NextRequest,
  bucket: string,
  limit: number,
  windowSec: number
): Promise<RateLimitResult> {
  const ip = getClientIp(req);
  const key = `bgs:rl:${bucket}:${ip}`;
  const redis = getRedisCreds();

  // Distributed rate limiting across all Vercel serverless instances via Upstash Redis
  if (redis) {
    try {
      const incRes = await fetch(redis.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redis.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['INCR', key]),
        cache: 'no-store',
      });
      if (incRes.ok) {
        const { result: count } = (await incRes.json()) as { result: number };
        if (count === 1) {
          await fetch(redis.url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${redis.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(['EXPIRE', key, windowSec]),
            cache: 'no-store',
          });
        }
        return {
          allowed: count <= limit,
          limit,
          remaining: Math.max(0, limit - count),
          resetSec: windowSec,
        };
      }
    } catch {
      // Fall through to in-memory limiter if Redis request briefly fails
    }
  }

  // Fallback in-memory fixed-window limiter
  const now = Date.now();
  if (memStore.size > 5000) {
    for (const [k, v] of memStore.entries()) {
      if (v.resetAt <= now) memStore.delete(k);
    }
  }
  const existing = memStore.get(key);
  if (!existing || existing.resetAt <= now) {
    memStore.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { allowed: true, limit, remaining: Math.max(0, limit - 1), resetSec: windowSec };
  }
  existing.count += 1;
  const resetSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetSec,
  };
}

export function rateLimitResponse(result: RateLimitResult) {
  return NextResponse.json(
    {
      error: `Too many requests. Please try again in ${result.resetSec} seconds.`,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(result.resetSec),
        'X-RateLimit-Limit': String(result.limit),
        'X-RateLimit-Remaining': String(result.remaining),
      },
    }
  );
}
