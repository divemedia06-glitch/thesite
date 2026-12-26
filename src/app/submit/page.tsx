import type { Metadata } from 'next';
import Link from 'next/link';
import SubmitGameForm from '@/components/SubmitGameForm';
import { SITE_NAME } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Submit a Browser Game',
  description: `Submit a free browser game to ${SITE_NAME}. Upload a screenshot (max 2 MB), add game details, and publish directly to the storefront.`,
};

export default function SubmitPage() {
  return (
    <>
      <header className="global-header">
        <div className="page-wrap global-header-inner">
          <div className="global-left">
            <Link href="/" className="steam-brand">
              <span className="steam-brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm3.1 6.2a2.6 2.6 0 1 1-2.6 2.6 2.6 2.6 0 0 1 2.6-2.6Zm-5.4 7.7a2.1 2.1 0 1 1 2.1-2.1 2.1 2.1 0 0 1-2.1 2.1Z" />
                </svg>
              </span>
              <span className="steam-brand-word">BROWSER GAME STORE</span>
            </Link>
            <nav className="global-nav" aria-label="Primary navigation">
              <Link href="/" className="global-nav-btn">Store</Link>
              <Link href="/submit" className="global-nav-btn active">Submit</Link>
            </nav>
          </div>
          <Link href="/" className="action-library-btn">Back to store</Link>
        </div>
      </header>

      <main className="page-wrap seo-page-main">
        <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Submit a Game</span>
        </nav>

        <div className="discover-top" style={{ marginBottom: 22 }}>
          <div>
            <h1 className="page-heading">Submit a browser game</h1>
            <p className="page-sub">
              Add a playable web game directly to our NoSQL catalog with a validated cover screenshot (max 2 MB).
            </p>
          </div>
        </div>

        <SubmitGameForm />
      </main>

      <footer className="steam-footer">
        <div className="page-wrap steam-footer-inner">
          <div>
            <strong style={{ color: 'var(--text)' }}>{SITE_NAME}</strong> —{' '}
            <Link href="/" style={{ color: 'var(--mint)' }}>Back to storefront</Link>
          </div>
          <div className="terminalabs-credit">
            made by <strong>terminaLABS</strong> ·{' '}
            <a href="https://terminalabs.live" target="_blank" rel="noopener noreferrer">
              terminalabs.live
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
