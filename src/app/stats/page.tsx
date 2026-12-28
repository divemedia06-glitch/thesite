import type { Metadata } from 'next';
import Link from 'next/link';
import { getAdminAuthStatus } from '@/lib/auth';
import { getVisitStats } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Site Stats',
  robots: { index: false, follow: false },
};

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ key?: string }>;
}) {
  const params = await searchParams;
  const requiredKey = process.env.ANALYTICS_KEY;
  const keyMatches = Boolean(requiredKey && params.key === requiredKey);

  if (!keyMatches) {
    const requireAuth = Boolean(requiredKey) || process.env.NODE_ENV === 'production';
    if (requireAuth) {
      const admin = await getAdminAuthStatus();
      if (!admin.ok) {
        return (
          <main className="stats-page">
            <div className="stats-card">
              <h1>Site Stats</h1>
              <p className="stats-muted">
                This dashboard is protected. Sign in as an admin or open{' '}
                <code>/stats?key=YOUR_ANALYTICS_KEY</code> to view visits.
              </p>
              <Link href="/" className="stats-back">
                ← Back to store
              </Link>
            </div>
          </main>
        );
      }
    }
  }

  const stats = await getVisitStats();
  const maxDaily = Math.max(1, ...stats.last14Days.map((d) => d.pageviews));

  return (
    <main className="stats-page">
      <header className="stats-header">
        <div>
          <span className="stats-badge">Storage: {stats.mode}</span>
          <h1 className="stats-title">Visit Stats</h1>
          <p className="stats-muted">
            Privacy-friendly anonymous visits counted from visitors who accepted cookies.
          </p>
        </div>
        <Link href="/" className="stats-back">
          ← Back to store
        </Link>
      </header>

      <section className="stats-grid" aria-label="Visit totals">
        <div className="stats-kpi">
          <span className="stats-kpi-label">Total Visits</span>
          <strong className="stats-kpi-value">{stats.totalPageviews.toLocaleString()}</strong>
        </div>
        <div className="stats-kpi">
          <span className="stats-kpi-label">Unique Visitors</span>
          <strong className="stats-kpi-value">{stats.totalUniqueVisitors.toLocaleString()}</strong>
        </div>
        <div className="stats-kpi">
          <span className="stats-kpi-label">Today&apos;s Visits</span>
          <strong className="stats-kpi-value">{stats.today.pageviews.toLocaleString()}</strong>
        </div>
        <div className="stats-kpi">
          <span className="stats-kpi-label">Today&apos;s Unique</span>
          <strong className="stats-kpi-value">
            {stats.today.uniqueVisitors.toLocaleString()}
          </strong>
        </div>
      </section>

      <section className="stats-card">
        <h2 className="stats-section-title">Last 14 Days</h2>
        <div className="stats-chart" role="img" aria-label="Daily pageviews bar chart">
          {stats.last14Days.map((day) => {
            const pct = Math.max(4, Math.round((day.pageviews / maxDaily) * 100));
            return (
              <div key={day.date} className="stats-bar-col" title={`${day.date}: ${day.pageviews} visits (${day.uniqueVisitors} unique)`}>
                <span className="stats-bar-count">{day.pageviews}</span>
                <div className="stats-bar-track">
                  <div className="stats-bar-fill" style={{ height: `${day.pageviews > 0 ? pct : 0}%` }} />
                </div>
                <span className="stats-bar-date">{day.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="stats-card">
        <h2 className="stats-section-title">Top Pages</h2>
        {stats.topPaths.length === 0 ? (
          <p className="stats-muted">No visits recorded yet.</p>
        ) : (
          <table className="stats-table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Visits</th>
              </tr>
            </thead>
            <tbody>
              {stats.topPaths.map((row) => (
                <tr key={row.path}>
                  <td>
                    <code>{row.path}</code>
                  </td>
                  <td>{row.visits.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
