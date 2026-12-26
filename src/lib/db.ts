import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { MongoClient, type Collection } from 'mongodb';
import { GAMES as SEED_GAMES, type GameEntry } from '@/data/games';
import { slugifyId, type CreateGameInput } from '@/lib/validation';

export interface StoredGameDocument extends GameEntry {
  status: 'published';
  createdAt: string;
  updatedAt: string;
  isUserSubmitted?: boolean;
}

const LOCAL_DB_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'browsergamestore', 'db')
  : path.join(process.cwd(), 'data', 'db');
const LOCAL_DB_FILE = path.join(LOCAL_DB_DIR, 'games.json');

const globalForDb = globalThis as typeof globalThis & {
  __bgsMongoClientPromise?: Promise<MongoClient>;
  __bgsMongoSeeded?: boolean;
  __bgsMemoryGames?: StoredGameDocument[];
};

export function getDbMode(): 'mongodb' | 'local-nosql' {
  return process.env.MONGODB_URI ? 'mongodb' : 'local-nosql';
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
    const count = await col.countDocuments();
    if (count === 0) {
      await col.insertMany(SEED_GAMES.map(toSeedDoc));
    }
    globalForDb.__bgsMongoSeeded = true;
  }

  return col;
}

// ==================== LOCAL JSON NOSQL DOCUMENT STORE (WITH SAFE FALLBACK) ====================
async function readLocalDb(): Promise<StoredGameDocument[]> {
  try {
    await fs.mkdir(LOCAL_DB_DIR, { recursive: true });
    const raw = await fs.readFile(LOCAL_DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredGameDocument[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      globalForDb.__bgsMemoryGames = parsed;
      return parsed;
    }
  } catch {
    // File does not exist yet or filesystem is read-only — fall through to seed/memory
  }

  if (globalForDb.__bgsMemoryGames && globalForDb.__bgsMemoryGames.length > 0) {
    return globalForDb.__bgsMemoryGames;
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
    // Never crash SSR/API on read-only serverless filesystems; keep in-memory state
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
  let docs: StoredGameDocument[];

  if (getDbMode() === 'mongodb') {
    const col = await getMongoCollection();
    const raw = await col.find({ status: 'published' }, { projection: { _id: 0 } }).toArray();
    docs = raw as StoredGameDocument[];
  } else {
    docs = await readLocalDb();
  }

  const genre = filters?.genre?.trim();
  const tech = filters?.tech?.trim();
  const q = filters?.q?.trim().toLowerCase();

  let list = docs.filter((g) => {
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
      list.sort((a, b) => b.plays - a.plays);
      break;
    case 'newest':
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case 'title':
      list.sort((a, b) => a.title.localeCompare(b.title));
      break;
    default:
      list.sort((a, b) => b.plays * b.rating - a.plays * a.rating);
  }

  return list;
}

export async function getGameFromDb(id: string): Promise<StoredGameDocument | null> {
  if (getDbMode() === 'mongodb') {
    const col = await getMongoCollection();
    const doc = await col.findOne({ id }, { projection: { _id: 0 } });
    return (doc as StoredGameDocument) || null;
  }
  const docs = await readLocalDb();
  return docs.find((g) => g.id === id) ?? null;
}

function makeUniqueSlug(baseSlug: string, existingIds: Set<string>): string {
  if (!existingIds.has(baseSlug)) return baseSlug;
  let n = 2;
  while (existingIds.has(`${baseSlug}-${n}`)) n++;
  return `${baseSlug}-${n}`;
}

export async function createGameInDb(input: CreateGameInput): Promise<StoredGameDocument> {
  const now = new Date().toISOString();
  const baseSlug = slugifyId(input.title);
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

  if (getDbMode() === 'mongodb') {
    const col = await getMongoCollection();
    const existing = await col.find({ id: { $regex: `^${baseSlug}` } }, { projection: { id: 1 } }).toArray();
    const id = makeUniqueSlug(baseSlug, new Set(existing.map((e) => e.id)));
    const doc: StoredGameDocument = {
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
      status: 'published',
      isUserSubmitted: true,
      createdAt: now,
      updatedAt: now,
    };
    await col.insertOne(doc);
    return doc;
  }

  const docs = await readLocalDb();
  const id = makeUniqueSlug(baseSlug, new Set(docs.map((d) => d.id)));
  const doc: StoredGameDocument = {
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
      accent: '#ff6b35',
    },
    status: 'published',
    isUserSubmitted: true,
    createdAt: now,
    updatedAt: now,
  };
  await writeLocalDb([doc, ...docs]);
  return doc;
}

export async function incrementPlayCount(id: string): Promise<StoredGameDocument | null> {
  const now = new Date().toISOString();
  if (getDbMode() === 'mongodb') {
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

export async function rateGameInDb(id: string, rating: number): Promise<StoredGameDocument | null> {
  const now = new Date().toISOString();
  if (getDbMode() === 'mongodb') {
    const col = await getMongoCollection();
    const current = await col.findOne({ id });
    if (!current) return null;
    const count = current.reviewCount || 0;
    const nextCount = count + 1;
    const nextAvg = Number((((current.rating * count) + rating) / nextCount).toFixed(2));
    const sentiment =
      nextAvg >= 4.7
        ? 'Overwhelmingly Positive'
        : nextAvg >= 4.2
        ? 'Very Positive'
        : nextAvg >= 3.5
        ? 'Mostly Positive'
        : 'Mixed';
    const res = await col.findOneAndUpdate(
      { id },
      { $set: { rating: nextAvg, reviewCount: nextCount, sentiment, updatedAt: now } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return (res as StoredGameDocument) || null;
  }

  const docs = await readLocalDb();
  const idx = docs.findIndex((g) => g.id === id);
  if (idx === -1) return null;
  const current = docs[idx];
  const count = current.reviewCount || 0;
  const nextCount = count + 1;
  const nextAvg = Number((((current.rating * count) + rating) / nextCount).toFixed(2));
  const sentiment =
    nextAvg >= 4.7
      ? 'Overwhelmingly Positive'
      : nextAvg >= 4.2
      ? 'Very Positive'
      : nextAvg >= 3.5
      ? 'Mostly Positive'
      : 'Mixed';
  docs[idx] = {
    ...current,
    rating: nextAvg,
    reviewCount: nextCount,
    sentiment,
    updatedAt: now,
  };
  await writeLocalDb(docs);
  return docs[idx];
}

export async function deleteGameFromDb(id: string): Promise<boolean> {
  if (getDbMode() === 'mongodb') {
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
