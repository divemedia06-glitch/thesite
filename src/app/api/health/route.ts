import { NextResponse } from 'next/server';
import { getDbMode } from '@/lib/db';
import { getStorageMode } from '@/lib/storage';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGE_LABEL } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    ok: true,
    database: getDbMode(),
    storage: getStorageMode(),
    uploads: {
      maxBytes: MAX_IMAGE_BYTES,
      maxLabel: MAX_IMAGE_LABEL,
      allowedTypes: ALLOWED_IMAGE_TYPES,
    },
  });
}
