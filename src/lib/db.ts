import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { MongoClient, type Collection } from 'mongodb';
import { GAMES as SEED_GAMES, type GameEntry } from '@/data/games';
import { sortByMostPlayed } from '@/lib/ranking';
import { slugifyId, type CreateGameInput } from '@/lib/validation';

export interface StoredGameDocument extends GameEntry {
  status: 'published' | 'pending';
  createdAt: string;
  updatedAt: string;
  isUserSubmitted?: boolean;
  submittedByUserId?: string;
  submittedByEmail?: string;
  ratedBy?: string[];
}

/**
 * Strip private submitter and voter metadata before
 * returning game objects from public API endpoints.
 */
export function toPublicGame(doc: StoredGameDocument): Omit<
  StoredGameDocument,
  'submittedByEmail' | 'submittedByUserId' | 'ratedBy'
> {
  const { submittedByEmail: _email, submittedByUserId: _uid, ratedBy: _ratedBy, ...safe } = doc;
  return safe;
}

export type DbMode = 'upstash-redis' | 'mongodb' | 'local-nosql';

const REDIS_HASH_KEY = 'bgs:games';
const LOCAL_DB_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'browsergamestore', 'db')
  : path.join(process.cwd(), 'data', 'db');
const LOCAL_DB_FILE = path.join(LOCAL_DB_DIR, 'games.json');

const globalForDb = globalThis as typeof globalThis & {
  __bgsMongoClientPromise?: Promise<MongoClient>;
  __bgsMongoSeeded?: boolean;
  __bgsRedisSeeded?: boolean;
  __bgsMemoryGames?: StoredGameDocument[];
};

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

export function getDbMode(): DbMode {
  if (getRedisCreds()) return 'upstash-redis';
  if (process.env.MONGODB_URI) return 'mongodb';
  return 'local-nosql';
}

function toSeedDoc(game: GameEntry): StoredGameDocument {
  const baseDate = new Date(game.released || Date.now()).toISOString();
  return {
    ...game,
    status: 'published',
    createdAt: baseDate,
    updatedAt: baseDate,
    isUserSubmitted: false,
    plays: 0,
    rating: 0,
    reviewCount: 0,
    sentiment: 'No ratings yet',
  };
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildNewDoc(
  id: string,
  input: CreateGameInput,
  submitter?: { id: string; email: string }
): StoredGameDocument {
  const now = new Date().toISOString();
  const palettes: Record<string, [string, string, string]> = {
    Action: ['#102542', '#1d4e89', '#0f172a'],
    Racing: ['#2a0845', '#7b1fa2', '#1e293b'],
    Arcade: ['#3b0764', '#be185d', '#1e1b4b'],
    Strategy: ['#2b193d', '#4a2545', '#111827'],
    Horror: ['#0b0f17', '#3f1d28', '#1f2937'],
    Sports: ['#0c4a6e', '#0369a1', '#0f172a'],
    Puzzle: ['#0f2e3d', '#16697a', '#0c4a6e'],
    Multiplayer: ['#14213d', '#1d3557', '#0f172a'],
    Simulation: ['#1b3a2f', '#2d6a4f', '#0f172a'],
  };
  return {
    id,
    title: input.title,
    creator: input.creator,
    genre: input.genre,
    subgenres: Array.from(new Set([input.genre, ...input.subgenres])),
    tech: input.tech,
    rating: 0,
    reviewCount: 0,
    sentiment: 'No ratings yet',
    plays: 0,
    session: input.session || '5–15 min',
    released: now.slice(0, 10),
    featuredHero: false,
    featuredCarousel: true,
    spotlight: false,
    tagline: input.tagline,
    description: input.description,
    controls: input.controls,
    tags: input.tags.length > 0 ? input.tags : [input.genre, input.tech, 'Free'],
    seoKeywords: [input.title, `${input.title} browser game`, `play ${input.title} online`],
    playUrl: input.playUrl,
    coverImage: input.coverImage || '',
    art: {
      id,
      theme: 'space',
      colors: palettes[input.genre] || ['#181b21', '#272c36', '#111317'],
      accent: '#6366f1',
    },
    status: 'pending',
    isUserSubmitted: true,
    submittedByUserId: submitter?.id,
    submittedByEmail: submitter?.email,
    createdAt: now,
    updatedAt: now,
  };
}

function makeUniqueSlug(baseSlug: string, existingIds: Set<string>): string {
  if (!existingIds.has(baseSlug)) return baseSlug;
  let n = 2;
  while (existingIds.has(`${baseSlug}-${n}`)) n++;
  return `${baseSlug}-${n}`;
}

export function normalizeGameUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) {
      if (/^utm_/i.test(k)) u.searchParams.delete(k);
    }
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = u.pathname.replace(/\/+$/, '');
    const search = u.searchParams.toString();
    return `${host}${pathname}${search ? `?${search}` : ''}`.toLowerCase();
  } catch {
    return raw.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
  }
}

export function normalizeGameTitle(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export async function findDuplicateGame(
  title: string,
  playUrl: string
): Promise<StoredGameDocument | null> {
  const all = await listGamesFromDb();
  const targetUrl = normalizeGameUrl(playUrl);
  const targetTitle = normalizeGameTitle(title);

  return (
    all.find(
      (g) =>
        (targetUrl && normalizeGameUrl(g.playUrl) === targetUrl) ||
        (targetTitle && normalizeGameTitle(g.title) === targetTitle)
    ) ?? null
  );
}

function computeSentiment(avg: number): string {
  if (avg >= 4.7) return 'Overwhelmingly Positive';
  if (avg >= 4.2) return 'Very Positive';
  if (avg >= 3.5) return 'Mostly Positive';
  return 'Mixed';
}

// ==================== UPSTASH REDIS REST DRIVER (ZERO EXTRA DEPS) ====================
async function redisCmd<T = unknown>(args: (string | number)[]): Promise<T> {
  const creds = getRedisCreds();
  if (!creds) throw new Error('Redis credentials missing');

  const res = await fetch(creds.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Upstash Redis HTTP ${res.status}`);
  }
  const data = (await res.json()) as { result: T; error?: string };
  if (data.error) throw new Error(data.error);
  return data.result;
}

async function ensureRedisSeeded(): Promise<void> {
  if (globalForDb.__bgsRedisSeeded) return;
  const existingKeys = await redisCmd<string[]>(['HKEYS', REDIS_HASH_KEY]);
  const existingSet = new Set(Array.isArray(existingKeys) ? existingKeys : []);
  const missing = SEED_GAMES.filter((g) => !existingSet.has(g.id));
  if (missing.length > 0) {
    const args: (string | number)[] = ['HSET', REDIS_HASH_KEY];
    for (const game of missing) {
      const doc = toSeedDoc(game);
      args.push(doc.id, JSON.stringify(doc));
    }
    await redisCmd(args);
  }
  globalForDb.__bgsRedisSeeded = true;
}

async function redisGetAll(): Promise<StoredGameDocument[]> {
  await ensureRedisSeeded();
  const flat = await redisCmd<string[]>(['HVALS', REDIS_HASH_KEY]);
  if (!Array.isArray(flat)) return [];
  return flat
    .map((raw) => {
      try {
        return JSON.parse(raw) as StoredGameDocument;
      } catch {
        return null;
      }
    })
    .filter((d): d is StoredGameDocument => Boolean(d));
}

async function redisGetOne(id: string): Promise<StoredGameDocument | null> {
  await ensureRedisSeeded();
  const raw = await redisCmd<string | null>(['HGET', REDIS_HASH_KEY, id]);
  if (!raw) return null;
  return JSON.parse(raw) as StoredGameDocument;
}

async function redisPutOne(doc: StoredGameDocument): Promise<void> {
  await redisCmd(['HSET', REDIS_HASH_KEY, doc.id, JSON.stringify(doc)]);
}

// ==================== MONGODB NOSQL DRIVER ====================
async function getMongoCollection(): Promise<Collection<StoredGameDocument>> {
  const uri = process.env.MONGODB_URI!;
  const dbName = process.env.MONGODB_DB || 'browsergamestore';

  if (!globalForDb.__bgsMongoClientPromise) {
    const client = new MongoClient(uri);
    globalForDb.__bgsMongoClientPromise = client.connect();
  }

  const client = await globalForDb.__bgsMongoClientPromise;
  const col = client.db(dbName).collection<StoredGameDocument>('games');

  if (!globalForDb.__bgsMongoSeeded) {
    await col.createIndex({ id: 1 }, { unique: true });
    await col.createIndex({ genre: 1, tech: 1, plays: -1 });
    await col.createIndex({ createdAt: -1 });
    const existingIds = await col.distinct('id');
    const existingSet = new Set(existingIds.map((x) => String(x)));
    const missing = SEED_GAMES.filter((g) => !existingSet.has(g.id));
    if (missing.length > 0) {
      await col.insertMany(missing.map(toSeedDoc), { ordered: false }).catch(() => {});
    }
    globalForDb.__bgsMongoSeeded = true;
  }

  return col;
}

// ==================== LOCAL JSON NOSQL FALLBACK ====================
async function readLocalDb(): Promise<StoredGameDocument[]> {
  let docs: StoredGameDocument[] | null = null;
  try {
    await fs.mkdir(LOCAL_DB_DIR, { recursive: true });
    const raw = await fs.readFile(LOCAL_DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredGameDocument[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      docs = parsed;
    }
  } catch {
    // Seed or fallback to in-memory
  }

  if (!docs && globalForDb.__bgsMemoryGames && globalForDb.__bgsMemoryGames.length > 0) {
    docs = globalForDb.__bgsMemoryGames;
  }

  if (docs) {
    const existingSet = new Set(docs.map((g) => g.id));
    const missing = SEED_GAMES.filter((g) => !existingSet.has(g.id)).map(toSeedDoc);
    if (missing.length > 0) {
      const merged = [...missing, ...docs];
      globalForDb.__bgsMemoryGames = merged;
      await writeLocalDb(merged);
      return merged;
    }
    globalForDb.__bgsMemoryGames = docs;
    return docs;
  }

  const seeded = SEED_GAMES.map(toSeedDoc);
  globalForDb.__bgsMemoryGames = seeded;
  await writeLocalDb(seeded);
  return seeded;
}

async function writeLocalDb(docs: StoredGameDocument[]): Promise<void> {
  globalForDb.__bgsMemoryGames = docs;
  try {
    await fs.mkdir(LOCAL_DB_DIR, { recursive: true });
    const tmpFile = `${LOCAL_DB_FILE}.${Date.now()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(docs, null, 2), 'utf8');
    await fs.rename(tmpFile, LOCAL_DB_FILE);
  } catch (err) {
    console.warn('Local DB write skipped (filesystem unavailable):', err instanceof Error ? err.message : err);
  }
}

// ==================== PUBLIC DATABASE OPERATIONS ====================
export async function listGamesFromDb(filters?: {
  genre?: string;
  tech?: string;
  q?: string;
  sort?: string;
}): Promise<StoredGameDocument[]> {
  const mode = getDbMode();
  let docs: StoredGameDocument[];

  if (mode === 'upstash-redis') {
    docs = await redisGetAll();
  } else if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const raw = await col.find({ status: 'published' }, { projection: { _id: 0 } }).toArray();
    docs = raw as StoredGameDocument[];
  } else {
    docs = await readLocalDb();
  }

  const genre = filters?.genre?.trim();
  const tech = filters?.tech?.trim();
  const q = filters?.q?.trim().toLowerCase();

  const list = docs.filter((g) => {
    if (g.status === 'pending') return false;
    const matchGenre =
      !genre ||
      genre === 'All' ||
      g.genre.toLowerCase() === genre.toLowerCase() ||
      g.subgenres.some((s) => s.toLowerCase() === genre.toLowerCase());
    const matchTech = !tech || tech === 'All' || g.tech.toLowerCase() === tech.toLowerCase();
    const matchQ =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.creator.toLowerCase().includes(q) ||
      g.genre.toLowerCase().includes(q) ||
      g.tagline.toLowerCase().includes(q) ||
      g.tags.some((t) => t.toLowerCase().includes(q));
    return matchGenre && matchTech && matchQ;
  });

  switch (filters?.sort) {
    case 'rating':
      list.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'plays':
      return sortByMostPlayed(list);
    case 'newest':
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case 'title':
      list.sort((a, b) => a.title.localeCompare(b.title));
      break;
    default:
      return sortByMostPlayed(list);
  }

  return list;
}

export async function getGameFromDb(id: string): Promise<StoredGameDocument | null> {
  const mode = getDbMode();
  if (mode === 'upstash-redis') {
    const doc = await redisGetOne(id);
    return doc && doc.status !== 'pending' ? doc : null;
  }
  if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const doc = await col.findOne({ id, status: 'published' }, { projection: { _id: 0 } });
    return (doc as StoredGameDocument) || null;
  }
  const docs = await readLocalDb();
  return docs.find((g) => g.id === id && g.status !== 'pending') ?? null;
}

export async function createGameInDb(
  input: CreateGameInput,
  submitter?: { id: string; email: string }
): Promise<StoredGameDocument> {
  const mode = getDbMode();
  const baseSlug = slugifyId(input.title);

  if (mode === 'upstash-redis') {
    const keys = await redisCmd<string[]>(['HKEYS', REDIS_HASH_KEY]);
    const id = makeUniqueSlug(baseSlug, new Set(Array.isArray(keys) ? keys : []));
    const doc = buildNewDoc(id, input, submitter);
    await redisPutOne(doc);
    return doc;
  }

  if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const existing = await col.find({ id: { $regex: `^${escapeRegex(baseSlug)}` } }, { projection: { id: 1 } }).toArray();
    const id = makeUniqueSlug(baseSlug, new Set(existing.map((e) => e.id)));
    const doc = buildNewDoc(id, input, submitter);
    await col.insertOne(doc);
    return doc;
  }

  const docs = await readLocalDb();
  const id = makeUniqueSlug(baseSlug, new Set(docs.map((d) => d.id)));
  const doc = buildNewDoc(id, input, submitter);
  await writeLocalDb([doc, ...docs]);
  return doc;
}

export async function incrementPlayCount(id: string): Promise<StoredGameDocument | null> {
  const mode = getDbMode();
  const now = new Date().toISOString();

  if (mode === 'upstash-redis') {
    const current = await redisGetOne(id);
    if (!current) return null;
    const updated: StoredGameDocument = { ...current, plays: (current.plays || 0) + 1, updatedAt: now };
    await redisPutOne(updated);
    return updated;
  }

  if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const res = await col.findOneAndUpdate(
      { id },
      { $inc: { plays: 1 }, $set: { updatedAt: now } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return (res as StoredGameDocument) || null;
  }

  const docs = await readLocalDb();
  const idx = docs.findIndex((g) => g.id === id);
  if (idx === -1) return null;
  docs[idx] = { ...docs[idx], plays: (docs[idx].plays || 0) + 1, updatedAt: now };
  await writeLocalDb(docs);
  return docs[idx];
}

export async function rateGameInDb(
  id: string,
  rating: number,
  userId?: string
): Promise<{ game: StoredGameDocument | null; duplicate: boolean }> {
  const mode = getDbMode();
  const now = new Date().toISOString();

  if (mode === 'upstash-redis') {
    const current = await redisGetOne(id);
    if (!current) return { game: null, duplicate: false };
    if (userId) {
      const added = await redisCmd<number>(['SADD', `bgs:ratings:${id}`, userId]);
      if (!added) return { game: current, duplicate: true };
    }
    const count = current.reviewCount || 0;
    const nextCount = count + 1;
    const nextAvg = Number((((current.rating * count) + rating) / nextCount).toFixed(2));
    const updated: StoredGameDocument = {
      ...current,
      rating: nextAvg,
      reviewCount: nextCount,
      sentiment: computeSentiment(nextAvg),
      updatedAt: now,
    };
    await redisPutOne(updated);
    return { game: updated, duplicate: false };
  }

  if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const current = await col.findOne({ id });
    if (!current) return { game: null, duplicate: false };
    if (userId && Array.isArray(current.ratedBy) && current.ratedBy.includes(userId)) {
      return { game: current as StoredGameDocument, duplicate: true };
    }
    const count = current.reviewCount || 0;
    const nextCount = count + 1;
    const nextAvg = Number((((current.rating * count) + rating) / nextCount).toFixed(2));
    const filter = userId ? { id, ratedBy: { $ne: userId } } : { id };
    const update = userId
      ? {
          $addToSet: { ratedBy: userId },
          $set: { rating: nextAvg, reviewCount: nextCount, sentiment: computeSentiment(nextAvg), updatedAt: now },
        }
      : {
          $set: { rating: nextAvg, reviewCount: nextCount, sentiment: computeSentiment(nextAvg), updatedAt: now },
        };
    const res = await col.findOneAndUpdate(filter, update, {
      returnDocument: 'after',
      projection: { _id: 0 },
    });
    if (!res) return { game: current as StoredGameDocument, duplicate: true };
    return { game: res as StoredGameDocument, duplicate: false };
  }

  const docs = await readLocalDb();
  const idx = docs.findIndex((g) => g.id === id);
  if (idx === -1) return { game: null, duplicate: false };
  const current = docs[idx];
  const ratedBy = Array.isArray(current.ratedBy) ? current.ratedBy : [];
  if (userId && ratedBy.includes(userId)) {
    return { game: current, duplicate: true };
  }
  const count = current.reviewCount || 0;
  const nextCount = count + 1;
  const nextAvg = Number((((current.rating * count) + rating) / nextCount).toFixed(2));
  docs[idx] = {
    ...current,
    ratedBy: userId ? [...ratedBy, userId] : ratedBy,
    rating: nextAvg,
    reviewCount: nextCount,
    sentiment: computeSentiment(nextAvg),
    updatedAt: now,
  };
  await writeLocalDb(docs);
  return { game: docs[idx], duplicate: false };
}

export async function deleteGameFromDb(id: string): Promise<boolean> {
  const mode = getDbMode();
  if (mode === 'upstash-redis') {
    const removed = await redisCmd<number>(['HDEL', REDIS_HASH_KEY, id]);
    return removed > 0;
  }

  if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const res = await col.deleteOne({ id });
    return res.deletedCount > 0;
  }

  const docs = await readLocalDb();
  const filtered = docs.filter((g) => g.id !== id);
  if (filtered.length === docs.length) return false;
  await writeLocalDb(filtered);
  return true;
}

export async function listPendingGamesFromDb(): Promise<StoredGameDocument[]> {
  const mode = getDbMode();
  if (mode === 'upstash-redis') {
    const docs = await redisGetAll();
    return docs
      .filter((g) => g.status === 'pending')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const docs = await col
      .find({ status: 'pending' }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    return docs as StoredGameDocument[];
  }
  const docs = await readLocalDb();
  return docs
    .filter((g) => g.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function approveGameInDb(id: string): Promise<StoredGameDocument | null> {
  const mode = getDbMode();
  const now = new Date().toISOString();

  if (mode === 'upstash-redis') {
    const current = await redisGetOne(id);
    if (!current) return null;
    const updated: StoredGameDocument = { ...current, status: 'published', updatedAt: now };
    await redisPutOne(updated);
    return updated;
  }

  if (mode === 'mongodb') {
    const col = await getMongoCollection();
    const res = await col.findOneAndUpdate(
      { id },
      { $set: { status: 'published', updatedAt: now } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return (res as StoredGameDocument) || null;
  }

  const docs = await readLocalDb();
  const idx = docs.findIndex((g) => g.id === id);
  if (idx === -1) return null;
  docs[idx] = { ...docs[idx], status: 'published', updatedAt: now };
  await writeLocalDb(docs);
  return docs[idx];
}
