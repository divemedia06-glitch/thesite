import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export function GET() {
  const pubId = (process.env.ADSENSE_PUBLISHER_ID || 'pub-6847959811611082').trim().replace(/^ca-/, '');
  const content = pubId
    ? `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`
    : `# Browser Game Store — ads.txt\n# Set ADSENSE_PUBLISHER_ID (e.g. pub-0000000000000000) in environment variables to authorize ad sellers.\n`;

  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
