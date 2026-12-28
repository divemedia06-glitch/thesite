import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { MongoClient } from 'mongodb';
import { getDbMode, type DbMode } from '@/lib/db';

export interface DailyVisitBucket {
  date: string;
  pageviews: number;
  uniqueVisitors: number;
}

export interface PathStat {
  path: string;
  visits: number;
}

export interface VisitStatsSummary {
  mode: DbMode;
  totalPageviews: number;
  totalUniqueVisitors: number;
  today: DailyVisitBucket;
  last14Days: DailyVisitBucket[];
  topPaths: PathStat[];
}

interface AnalyticsFileState {
  totalPageviews: number;
  totalUniqueVisitors: number;
  visitorIds: string[];
  daily: Record<string, { pageviews: number; visitorIds: string[] }>;
  paths: Record<string, number>;
}

const LOCAL_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'browsergamestore', 'db')
  : path.join(process.cwd(), 'data', 'db');
const LOCAL_FILE = path.join(LOCAL_DIR, 'analytics.json');

const REDIS_TOTAL_PV = 'bgs:analytics:pv';
const REDIS_TOTAL_UV = 'bgs:analytics:uv';
const REDIS_PATHS = 'bgs:analytics:paths';
const REDIS_DAILY_PV = (date: string) => `bgs:analytics:day:${date}:pv`;
const REDIS_DAILY_UV = (date: string) => `bgs:analytics:day:${date}:uv`;
const DAILY_TTL_SEC = 60 * 60 * 24 * 60; // 60 days

const globalForAnalytics = globalThis as typeof globalThis & {
  __bgsAnalyticsMongoClient?: Promise<MongoClient>;
  __bgsAnalyticsMem?: AnalyticsFileState;
};

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function lastNDates(n: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export function sanitizeTrackedPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const cleaned = raw.trim().split('?')[0].split('#')[0];
  if (!cleaned || !cleaned.startsWith('/')) return '/';
  return cleaned.slice(0, 140).replace(/\/+$/, '') || '/';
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
  if (!res.ok) throw new Error(`Upstash Redis HTTP ${res.status}`);
  const data = (await res.json()) as { result: T; error?: string };
  if (data.error) throw new Error(data.error);
  return data.result;
}

async function getMongoDb() {
  const uri = process.env.MONGODB_URI!;
  const dbName = process.env.MONGODB_DB || 'browsergamestore';
  if (!globalForAnalytics.__bgsAnalyticsMongoClient) {
    globalForAnalytics.__bgsAnalyticsMongoClient = new MongoClient(uri).connect();
  }
  const client = await globalForAnalytics.__bgsAnalyticsMongoClient;
  return client.db(dbName);
}

function emptyState(): AnalyticsFileState {
  return {
    totalPageviews: 0,
    totalUniqueVisitors: 0,
    visitorIds: [],
    daily: {},
    paths: {},
  };
}

async function readLocalState(): Promise<AnalyticsFileState> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AnalyticsFileState;
    if (parsed && typeof parsed.totalPageviews === 'number') {
      globalForAnalytics.__bgsAnalyticsMem = parsed;
      return parsed;
    }
  } catch {
    // fallback to memory or empty
  }
  if (!globalForAnalytics.__bgsAnalyticsMem) {
    globalForAnalytics.__bgsAnalyticsMem = emptyState();
  }
  return globalForAnalytics.__bgsAnalyticsMem;
}

async function writeLocalState(state: AnalyticsFileState): Promise<void> {
  globalForAnalytics.__bgsAnalyticsMem = state;
  try {
    await fs.mkdir(LOCAL_DIR, { recursive: true });
    const tmp = `${LOCAL_FILE}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(tmp, LOCAL_FILE);
  } catch (err) {
    console.warn('Local analytics write skipped:', err instanceof Error ? err.message : err);
  }
}

export async function recordVisit(opts: {
  path: string;
  visitorId: string;
  isNewVisitor: boolean;
}): Promise<void> {
  const mode = getDbMode();
  const date = todayKey();
  const safePath = sanitizeTrackedPath(opts.path);

  if (mode === 'upstash-redis') {
    const tasks: Promise<unknown>[] = [
      redisCmd(['INCR', REDIS_TOTAL_PV]),
      redisCmd(['INCR', REDIS_DAILY_PV(date)]),
      redisCmd(['EXPIRE', REDIS_DAILY_PV(date), DAILY_TTL_SEC]),
      redisCmd(['HINCRBY', REDIS_PATHS, safePath, 1]),
      redisCmd(['PFADD', REDIS_DAILY_UV(date), opts.visitorId]),
      redisCmd(['EXPIRE', REDIS_DAILY_UV(date), DAILY_TTL_SEC]),
      redisCmd(['PFADD', REDIS_TOTAL_UV, opts.visitorId]),
    ];
    await Promise.all(tasks);
    return;
  }

  if (mode === 'mongodb') {
    const db = await getMongoDb();
    const counters = db.collection<{ _id: string; count: number }>('analytics_counters');
    const dailyCol = db.collection<{
      _id: string;
      pageviews: number;
      visitors: string[];
    }>('analytics_daily');
    const pathsCol = db.collection<{ _id: string; visits: number }>('analytics_paths');
    const visitorsCol = db.collection<{ _id: string; firstSeen: string }>('analytics_visitors');

    await Promise.all([
      counters.updateOne({ _id: 'total_pageviews' }, { $inc: { count: 1 } }, { upsert: true }),
      pathsCol.updateOne({ _id: safePath }, { $inc: { visits: 1 } }, { upsert: true }),
      dailyCol.updateOne(
        { _id: date },
        { $inc: { pageviews: 1 }, $addToSet: { visitors: opts.visitorId } },
        { upsert: true }
      ),
      visitorsCol.updateOne(
        { _id: opts.visitorId },
        { $setOnInsert: { firstSeen: new Date().toISOString() } },
        { upsert: true }
      ),
    ]);
    return;
  }

  const state = await readLocalState();
  state.totalPageviews += 1;
  state.paths[safePath] = (state.paths[safePath] || 0) + 1;

  if (!state.visitorIds.includes(opts.visitorId)) {
    state.visitorIds.push(opts.visitorId);
    if (state.visitorIds.length > 50000) state.visitorIds.shift();
    state.totalUniqueVisitors += 1;
  }

  if (!state.daily[date]) {
    state.daily[date] = { pageviews: 0, visitorIds: [] };
  }
  state.daily[date].pageviews += 1;
  if (!state.daily[date].visitorIds.includes(opts.visitorId)) {
    state.daily[date].visitorIds.push(opts.visitorId);
    if (state.daily[date].visitorIds.length > 20000) state.daily[date].visitorIds.shift();
  }

  await writeLocalState(state);
}

export async function getVisitStats(): Promise<VisitStatsSummary> {
  const mode = getDbMode();
  const dates = lastNDates(14);
  const today = dates[dates.length - 1];

  if (mode === 'upstash-redis') {
    const [totalPvRaw, totalUvRaw, pathHash] = await Promise.all([
      redisCmd<string | number | null>(['GET', REDIS_TOTAL_PV]),
      redisCmd<number | null>(['PFCOUNT', REDIS_TOTAL_UV]),
      redisCmd<string[] | null>(['HGETALL', REDIS_PATHS]),
    ]);

    const dailyCounts = await Promise.all(
      dates.map(async (date) => {
        const [pvRaw, uvRaw] = await Promise.all([
          redisCmd<string | number | null>(['GET', REDIS_DAILY_PV(date)]),
          redisCmd<number | null>(['PFCOUNT', REDIS_DAILY_UV(date)]),
        ]);
        return {
          date,
          pageviews: Number(pvRaw || 0),
          uniqueVisitors: Number(uvRaw || 0),
        };
      })
    );

    const topPaths: PathStat[] = [];
    if (Array.isArray(pathHash)) {
      for (let i = 0; i + 1 < pathHash.length; i += 2) {
        topPaths.push({ path: pathHash[i], visits: Number(pathHash[i + 1] || 0) });
      }
      topPaths.sort((a, b) => b.visits - a.visits);
    }

    return {
      mode,
      totalPageviews: Number(totalPvRaw || 0),
      totalUniqueVisitors: Number(totalUvRaw || 0),
      today: dailyCounts[dailyCounts.length - 1] || { date: today, pageviews: 0, uniqueVisitors: 0 },
      last14Days: dailyCounts,
      topPaths: topPaths.slice(0, 12),
    };
  }

  if (mode === 'mongodb') {
    const db = await getMongoDb();
    const counters = db.collection<{ _id: string; count: number }>('analytics_counters');
    const dailyCol = db.collection<{ _id: string; pageviews: number; visitors: string[] }>('analytics_daily');
    const pathsCol = db.collection<{ _id: string; visits: number }>('analytics_paths');
    const visitorsCol = db.collection<{ _id: string; firstSeen: string }>('analytics_visitors');

    const [pvDoc, totalUv, dailyDocs, pathDocs] = await Promise.all([
      counters.findOne({ _id: 'total_pageviews' }),
      visitorsCol.countDocuments(),
      dailyCol.find({ _id: { $in: dates } }).toArray(),
      pathsCol.find({}).sort({ visits: -1 }).limit(12).toArray(),
    ]);

    const dailyMap = new Map(dailyDocs.map((d) => [d._id, d]));
    const last14Days = dates.map((date) => {
      const entry = dailyMap.get(date);
      return {
        date,
        pageviews: entry?.pageviews || 0,
        uniqueVisitors: Array.isArray(entry?.visitors) ? entry.visitors.length : 0,
      };
    });

    return {
      mode,
      totalPageviews: pvDoc?.count || 0,
      totalUniqueVisitors: totalUv || 0,
      today: last14Days[last14Days.length - 1] || { date: today, pageviews: 0, uniqueVisitors: 0 },
      last14Days,
      topPaths: pathDocs.map((p) => ({ path: p._id, visits: p.visits || 0 })),
    };
  }

  const state = await readLocalState();
  const last14Days = dates.map((date) => {
    const entry = state.daily[date];
    return {
      date,
      pageviews: entry?.pageviews || 0,
      uniqueVisitors: entry ? entry.visitorIds.length : 0,
    };
  });

  const topPaths = Object.entries(state.paths)
    .map(([p, visits]) => ({ path: p, visits }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 12);

  return {
    mode,
    totalPageviews: state.totalPageviews,
    totalUniqueVisitors: state.totalUniqueVisitors,
    today: last14Days[last14Days.length - 1] || { date: today, pageviews: 0, uniqueVisitors: 0 },
    last14Days,
    topPaths,
  };
}
