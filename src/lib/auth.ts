import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { cookies } from 'next/headers';
import { z } from 'zod';

export interface UserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export const SESSION_COOKIE = 'bgs_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const REDIS_USERS_HASH = 'bgs:users';

const LOCAL_USERS_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'browsergamestore', 'db')
  : path.join(process.cwd(), 'data', 'db');
const LOCAL_USERS_FILE = path.join(LOCAL_USERS_DIR, 'users.json');

const globalForAuth = globalThis as typeof globalThis & {
  __bgsMemoryUsers?: UserRecord[];
  __bgsDevSecret?: string;
};

export const registerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(40, 'Name must be under 40 characters')
    .regex(/^[a-zA-Z0-9 _.-]+$/, 'Name can only contain letters, numbers, spaces, _ . -'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  password: z.string().min(1, 'Password is required').max(128),
});

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (!globalForAuth.__bgsDevSecret) {
    globalForAuth.__bgsDevSecret = crypto
      .createHash('sha256')
      .update(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || 'bgs-local-session-secret-v1')
      .digest('hex');
  }
  return globalForAuth.__bgsDevSecret;
}

function getRedisCreds(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(/\/+$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  return url && token ? { url, token } : null;
}

async function redisCmd<T = unknown>(args: (string | number)[]): Promise<T> {
  const creds = getRedisCreds();
  if (!creds) throw new Error('Redis missing');
  const res = await fetch(creds.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const data = (await res.json()) as { result: T; error?: string };
  if (data.error) throw new Error(data.error);
  return data.result;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt).hash, 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt,
  };
}

// ==================== SIGNED HMAC-SHA256 SESSION COOKIES ====================
export function createSessionToken(user: PublicUser): string {
  const payload = {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): PublicUser | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      id: string;
      email: string;
      displayName: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!parsed.id || !parsed.email) return null;
    return {
      id: parsed.id,
      email: parsed.email,
      displayName: parsed.displayName || 'Creator',
      createdAt: '',
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<PublicUser | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SEC,
  };
}

// ==================== USER STORAGE (UPSTASH REDIS / SAFE LOCAL) ====================
async function readLocalUsers(): Promise<UserRecord[]> {
  try {
    await fs.mkdir(LOCAL_USERS_DIR, { recursive: true });
    const raw = await fs.readFile(LOCAL_USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as UserRecord[];
    if (Array.isArray(parsed)) {
      globalForAuth.__bgsMemoryUsers = parsed;
      return parsed;
    }
  } catch {
    // ignore missing or read-only FS
  }
  return globalForAuth.__bgsMemoryUsers || [];
}

async function writeLocalUsers(users: UserRecord[]): Promise<void> {
  globalForAuth.__bgsMemoryUsers = users;
  try {
    await fs.mkdir(LOCAL_USERS_DIR, { recursive: true });
    const tmp = `${LOCAL_USERS_FILE}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(users, null, 2), 'utf8');
    await fs.rename(tmp, LOCAL_USERS_FILE);
  } catch {
    // keep in-memory on read-only serverless FS
  }
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = email.trim().toLowerCase();
  if (getRedisCreds()) {
    const raw = await redisCmd<string | null>(['HGET', REDIS_USERS_HASH, normalized]);
    return raw ? (JSON.parse(raw) as UserRecord) : null;
  }
  const users = await readLocalUsers();
  return users.find((u) => u.email === normalized) ?? null;
}

export async function createUser(
  displayName: string,
  email: string,
  password: string
): Promise<UserRecord> {
  const normalized = email.trim().toLowerCase();
  const { hash, salt } = hashPassword(password);
  const record: UserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    email: normalized,
    displayName: displayName.trim(),
    passwordHash: hash,
    salt,
    createdAt: new Date().toISOString(),
  };

  if (getRedisCreds()) {
    await redisCmd(['HSET', REDIS_USERS_HASH, normalized, JSON.stringify(record)]);
    return record;
  }

  const users = await readLocalUsers();
  await writeLocalUsers([record, ...users]);
  return record;
}
