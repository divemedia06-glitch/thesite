import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { cookies } from 'next/headers';
import { MongoClient } from 'mongodb';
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
  __bgsAuthMongoClient?: Promise<MongoClient>;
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
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Missing dedicated SESSION_SECRET (min 16 chars) in production. Set SESSION_SECRET in your environment variables.'
    );
  }
  if (!globalForAuth.__bgsDevSecret) {
    globalForAuth.__bgsDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForAuth.__bgsDevSecret;
}

function getAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isAdminUser(user: PublicUser | null | undefined): boolean {
  if (!user?.email) return false;
  const admins = getAdminEmails();
  return admins.has(user.email.trim().toLowerCase());
}

export function isValidAdminKeyHeader(req: Request): boolean {
  const configured = process.env.ADMIN_KEY;
  if (!configured || configured.length < 16) return false;
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
  const custom = req.headers.get('x-admin-key')?.trim() || '';
  const provided = bearer || custom;
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(configured);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function getAdminAuthStatus(req?: Request): Promise<{
  ok: boolean;
  status: 200 | 401 | 403;
  user: PublicUser | null;
}> {
  if (req && isValidAdminKeyHeader(req)) {
    return { ok: true, status: 200, user: null };
  }
  const user = await getSessionUser();
  if (!user) {
    return { ok: false, status: 401, user: null };
  }
  if (!isAdminUser(user)) {
    return { ok: false, status: 403, user };
  }
  return { ok: true, status: 200, user };
}

async function getMongoUsersCollection() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  const dbName = process.env.MONGODB_DB || 'browsergamestore';
  if (!globalForAuth.__bgsAuthMongoClient) {
    globalForAuth.__bgsAuthMongoClient = new MongoClient(uri).connect();
  }
  const client = await globalForAuth.__bgsAuthMongoClient;
  const col = client.db(dbName).collection<UserRecord>('users');
  await col.createIndex({ email: 1 }, { unique: true }).catch(() => {});
  return col;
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
  const mongoCol = await getMongoUsersCollection();
  if (mongoCol) {
    const doc = await mongoCol.findOne({ email: normalized }, { projection: { _id: 0 } });
    return (doc as UserRecord) || null;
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

  const mongoCol = await getMongoUsersCollection();
  if (mongoCol) {
    await mongoCol.insertOne(record);
    return record;
  }

  const users = await readLocalUsers();
  await writeLocalUsers([record, ...users]);
  return record;
}

export async function updateUserPassword(email: string, newPassword: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  const { hash, salt } = hashPassword(newPassword);

  if (getRedisCreds()) {
    const raw = await redisCmd<string | null>(['HGET', REDIS_USERS_HASH, normalized]);
    if (!raw) return false;
    const user = JSON.parse(raw) as UserRecord;
    await redisCmd([
      'HSET',
      REDIS_USERS_HASH,
      normalized,
      JSON.stringify({ ...user, passwordHash: hash, salt }),
    ]);
    return true;
  }

  const mongoCol = await getMongoUsersCollection();
  if (mongoCol) {
    const res = await mongoCol.updateOne({ email: normalized }, { $set: { passwordHash: hash, salt } });
    return res.matchedCount > 0;
  }

  const users = await readLocalUsers();
  const idx = users.findIndex((u) => u.email === normalized);
  if (idx === -1) return false;
  users[idx] = { ...users[idx], passwordHash: hash, salt };
  await writeLocalUsers(users);
  return true;
}

const RESET_TTL_SEC = 60 * 30; // 30 minutes
const RESET_KEY_PREFIX = 'bgs:reset:';
const globalForResets = globalThis as typeof globalThis & {
  __bgsResetTokens?: Map<string, { email: string; exp: number }>;
};

function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createPasswordResetToken(email: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const normalized = email.trim().toLowerCase();

  if (getRedisCreds()) {
    await redisCmd(['SET', `${RESET_KEY_PREFIX}${tokenHash}`, normalized, 'EX', RESET_TTL_SEC]);
    return rawToken;
  }

  const mongoCol = await getMongoUsersCollection();
  if (mongoCol) {
    const db = mongoCol.dbName;
    const client = await globalForAuth.__bgsAuthMongoClient!;
    const resetCol = client.db(db).collection<{ _id: string; email: string; expiresAt: Date }>('password_resets');
    await resetCol.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
    await resetCol.updateOne(
      { _id: tokenHash },
      { $set: { email: normalized, expiresAt: new Date(Date.now() + RESET_TTL_SEC * 1000) } },
      { upsert: true }
    );
    return rawToken;
  }

  if (!globalForResets.__bgsResetTokens) globalForResets.__bgsResetTokens = new Map();
  globalForResets.__bgsResetTokens.set(tokenHash, {
    email: normalized,
    exp: Date.now() + RESET_TTL_SEC * 1000,
  });
  return rawToken;
}

export async function consumePasswordResetToken(rawToken: string): Promise<string | null> {
  const tokenHash = hashResetToken(rawToken);

  if (getRedisCreds()) {
    const key = `${RESET_KEY_PREFIX}${tokenHash}`;
    const email = await redisCmd<string | null>(['GET', key]);
    if (!email) return null;
    await redisCmd(['DEL', key]);
    return email;
  }

  const mongoCol = await getMongoUsersCollection();
  if (mongoCol) {
    const db = mongoCol.dbName;
    const client = await globalForAuth.__bgsAuthMongoClient!;
    const resetCol = client.db(db).collection<{ _id: string; email: string; expiresAt: Date }>('password_resets');
    const doc = await resetCol.findOneAndDelete({
      _id: tokenHash,
      expiresAt: { $gt: new Date() },
    });
    return doc?.email ?? null;
  }

  const map = globalForResets.__bgsResetTokens;
  if (!map) return null;
  const entry = map.get(tokenHash);
  map.delete(tokenHash);
  if (!entry || entry.exp < Date.now()) return null;
  return entry.email;
}
