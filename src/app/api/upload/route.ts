import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { runImageSafetyHook } from '@/lib/imageCheck';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { getStorageMode, saveUploadedImage } from '@/lib/storage';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGE_LABEL } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in with an account to upload images.' },
      { status: 401 }
    );
  }

  const rl = await checkRateLimit(req, 'upload-image', 8, 600);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const contentLengthHeader = req.headers.get('content-length');
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      // Fast reject wildly oversized requests before buffering into memory
      if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES + 256 * 1024) {
        return NextResponse.json(
          { error: `Image exceeds the maximum allowed size of ${MAX_IMAGE_LABEL}.` },
          { status: 413 }
        );
      }
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided (field name: "file").' }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: 'Uploaded file is empty.' }, { status: 400 });
    }

    if (file.size > MAX_IMAGE_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      return NextResponse.json(
        {
          error: `Image is ${mb} MB. Maximum allowed size is ${MAX_IMAGE_LABEL}.`,
          maxBytes: MAX_IMAGE_BYTES,
        },
        { status: 413 }
      );
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
      return NextResponse.json(
        { error: 'Only PNG, JPEG, and WebP images are supported.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const check = await runImageSafetyHook(buffer);
    if (!check.passedTechnicalChecks) {
      return NextResponse.json({ error: check.reason || 'Image failed verification.' }, { status: 400 });
    }

    const saved = await saveUploadedImage(buffer, file.name || 'cover.png');

    return NextResponse.json(
      {
        url: saved.url,
        size: saved.size,
        mime: saved.mime,
        reviewStatus: check.reviewStatus,
        maxBytes: MAX_IMAGE_BYTES,
      },
      { status: 201 }
    );
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'FILE_TOO_LARGE') {
      return NextResponse.json(
        { error: `Image exceeds the maximum allowed size of ${MAX_IMAGE_LABEL}.`, maxBytes: MAX_IMAGE_BYTES },
        { status: 413 }
      );
    }
    if (code === 'INVALID_IMAGE_FORMAT') {
      return NextResponse.json(
        { error: 'Invalid image file signature. Upload a real PNG, JPEG, or WebP image.' },
        { status: 400 }
      );
    }
    if (code === 'EMPTY_FILE') {
      return NextResponse.json({ error: 'Uploaded file is empty.' }, { status: 400 });
    }
    console.error('POST /api/upload failed:', err);
    return NextResponse.json(
      { error: 'Image upload failed', storage: getStorageMode() },
      { status: 500 }
    );
  }
}
