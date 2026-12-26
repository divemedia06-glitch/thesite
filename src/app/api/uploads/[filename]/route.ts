import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { UPLOADS_DIR } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const SAFE_NAME = /^[a-z0-9][a-z0-9._-]{0,120}\.(png|jpg|webp)$/i;
const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

interface Context {
  params: Promise<{ filename: string }>;
}

export async function GET(_req: NextRequest, context: Context) {
  const { filename } = await context.params;
  if (!SAFE_NAME.test(filename)) {
    return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
  }

  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const data = await fs.readFile(resolved);
    const ext = path.extname(filename).toLowerCase();
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Image not found' }, { status: 404 });
  }
}
