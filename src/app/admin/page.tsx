import type { Metadata } from 'next';
import Link from 'next/link';
import AdminPanel from '@/components/AdminPanel';
import { getAdminAuthStatus } from '@/lib/auth';
import { listPendingGamesFromDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Moderation',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const auth = await getAdminAuthStatus();

  if (!auth.ok) {
    return (
      <main className="stats-page">
        <div className="stats-card">
          <h1 className="stats-title">Admin Moderation</h1>
          <p className="stats-muted" style={{ marginBottom: 14 }}>
            {auth.status === 401
              ? 'Please sign in with an admin account to review pending game submissions.'
              : 'Your account is not listed in ADMIN_EMAILS.'}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/account" className="stats-back">
              Go to Account
            </Link>
            <Link href="/" className="stats-back">
              ← Back to store
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const pending = await listPendingGamesFromDb();

  return (
    <main className="stats-page">
      <header className="stats-header">
        <div>
          <span className="stats-badge">Admin</span>
          <h1 className="stats-title">Submission Moderation</h1>
          <p className="stats-muted">Approve or reject community-submitted browser games.</p>
        </div>
        <Link href="/" className="stats-back">
          ← Back to store
        </Link>
      </header>

      <AdminPanel
        initialGames={pending.map((g) => ({
          id: g.id,
          title: g.title,
          creator: g.creator,
          genre: g.genre,
          tech: g.tech,
          tagline: g.tagline,
          playUrl: g.playUrl,
          coverImage: g.coverImage,
          submittedByEmail: g.submittedByEmail,
          createdAt: g.createdAt,
        }))}
      />
    </main>
  );
}
