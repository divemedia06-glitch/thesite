import { z } from 'zod';
import { STORE_GENRES } from '@/data/games';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB strict hard limit
export const MAX_IMAGE_LABEL = '2 MB';
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const ALLOWED_TECH = ['WebGL', 'HTML5', 'Three.js', 'WebGPU', 'WebAssembly'] as const;

const GENRE_NAMES = STORE_GENRES.map((g) => g.name) as [string, ...string[]];

function isSafeHttpUrl(val: string): boolean {
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidCoverUrl(val: string): boolean {
  if (!val) return true;
  if (val.startsWith('/screens/') || val.startsWith('/api/uploads/')) return true;
  try {
    const u = new URL(val);
    return (
      u.protocol === 'https:' &&
      u.hostname.toLowerCase().endsWith('.public.blob.vercel-storage.com')
    );
  } catch {
    return false;
  }
}

export function slugifyId(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || `game-${Date.now()}`;
}

export const createGameSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(80, 'Title is too long'),
  creator: z.string().trim().min(2, 'Creator or host name is required').max(80),
  playUrl: z
    .string()
    .trim()
    .url('Enter a valid URL starting with https:// or http://')
    .refine(isSafeHttpUrl, 'Only http:// and https:// URLs are allowed'),
  genre: z.enum(GENRE_NAMES),
  subgenres: z.array(z.string().trim().min(1).max(30)).max(4).optional().default([]),
  tech: z.enum(ALLOWED_TECH),
  tagline: z.string().trim().min(10, 'Tagline must be at least 10 characters').max(180, 'Keep tagline under 180 characters'),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(2000),
  controls: z.string().trim().min(3, 'Add basic controls (e.g. WASD + Mouse)').max(300),
  session: z.string().trim().min(2).max(40).optional().default('5–15 min'),
  tags: z.array(z.string().trim().min(1).max(28)).max(8).optional().default([]),
  coverImage: z
    .string()
    .trim()
    .max(500)
    .refine(isValidCoverUrl, 'Cover image must be a valid upload path or http(s) URL')
    .optional()
    .default(''),
});

export const patchGameSchema = z.object({
  action: z.enum(['play', 'rate']),
  rating: z.number().int('Rating must be a whole number from 1 to 5').min(1).max(5).optional(),
});

export type CreateGameInput = z.infer<typeof createGameSchema>;
