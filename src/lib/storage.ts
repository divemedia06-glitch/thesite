import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { put } from '@vercel/blob';
import { MAX_IMAGE_BYTES } from '@/lib/validation';

export const UPLOADS_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'browsergamestore', 'uploads')
  : path.join(process.cwd(), 'data', 'uploads');

export function getStorageMode(): 'vercel-blob' | 'local-disk' {
  return process.env.BLOB_READ_WRITE_TOKEN ? 'vercel-blob' : 'local-disk';
}

export type VerifiedImageFormat = {
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
};

/**
 * Inspect actual binary magic bytes so spoofed/renamed non-image files
 * are rejected even if the client sends a fake Content-Type header.
 */
export function detectImageFormat(buf: Buffer): VerifiedImageFormat | null {
  if (buf.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  return null;
}

export async function saveUploadedImage(
  buffer: Buffer,
  originalName: string
): Promise<{
  url: string;
  size: number;
  mime: string;
  provider: 'vercel-blob' | 'local-disk';
  filename: string;
}> {
  if (buffer.length === 0) {
    throw new Error('EMPTY_FILE');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }

  const format = detectImageFormat(buffer);
  if (!format) {
    throw new Error('INVALID_IMAGE_FORMAT');
  }

  const safeStem = originalName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'cover';

  const unique = crypto.randomBytes(6).toString('hex');
  const filename = `${safeStem}-${Date.now()}-${unique}.${format.ext}`;

  if (getStorageMode() === 'vercel-blob') {
    const blob = await put(`covers/${filename}`, buffer, {
      access: 'public',
      contentType: format.mime,
      addRandomSuffix: false,
    });
    return {
      url: blob.url,
      size: buffer.length,
      mime: format.mime,
      provider: 'vercel-blob',
      filename,
    };
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const target = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(target, buffer);

  return {
    url: `/api/uploads/${filename}`,
    size: buffer.length,
    mime: format.mime,
    provider: 'local-disk',
    filename,
  };
}
