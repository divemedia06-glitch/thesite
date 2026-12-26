import { detectImageFormat } from '@/lib/storage';
import { MAX_IMAGE_BYTES } from '@/lib/validation';

export interface ImageCheckResult {
  passedTechnicalChecks: boolean;
  reviewStatus: 'pending_ai_review';
  reason?: string;
}

/**
 * Technical validation runs immediately on every uploaded image:
 * - Hard size cap (<= 2 MB)
 * - Real binary magic-byte signature verification (PNG / JPEG / WebP only)
 *
 * Hook point for your AI moderation provider (e.g. SafeSearch / Sightengine /
 * OpenAI Moderation API): call it here before publishing uploaded images.
 */
export async function runImageSafetyHook(buffer: Buffer): Promise<ImageCheckResult> {
  if (buffer.length === 0) {
    return { passedTechnicalChecks: false, reviewStatus: 'pending_ai_review', reason: 'Empty file' };
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    return { passedTechnicalChecks: false, reviewStatus: 'pending_ai_review', reason: 'Exceeds 2 MB limit' };
  }
  const format = detectImageFormat(buffer);
  if (!format) {
    return {
      passedTechnicalChecks: false,
      reviewStatus: 'pending_ai_review',
      reason: 'Invalid image binary signature (must be PNG, JPEG, or WebP)',
    };
  }

  // All new submissions stay on hold ("pending") until verified by your AI reviewer / admin check.
  return {
    passedTechnicalChecks: true,
    reviewStatus: 'pending_ai_review',
  };
}
