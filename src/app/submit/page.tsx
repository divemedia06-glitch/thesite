import type { Metadata } from 'next';
import Link from 'next/link';
import SubmitGameForm from '@/components/SubmitGameForm';
import { BrandLogo } from '@/components/PixelIcons';
import { getSessionUser } from '@/lib/auth';
import { SITE_NAME } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Submit a Browser Game',
  description: `Submit a free browser game to ${SITE_NAME}. Every game and image is verified before going live.`,
};

export default async function SubmitPage() {
  const user = await getSessionUser();

  return (
    <>
      <header className="global-header">
        <div className="page-wrap global-header-inner">
          <div className="global-left">
            <Link href="/" className="steam-brand" aria-label="Browser Game Store Home">
              <BrandLogo />
            </Link>
            <nav className="global-nav" aria-label="Primary navigation">
              <Link href="/" className="global-nav-btn">Store</Link>
              <Link href="/submit" className="global-nav-btn active">Submit</Link>
              <Link href="/account" className="global-nav-btn">Account</Link>
            </nav>
          </div>
          <Link href={user ? '/account' : '/account?next=/submit'} className="action-library-btn">
            {user ? user.displayName : 'Sign in'}
          </Link>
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
              Every submission and cover image is held for verification before it goes live on the store.
            </p>
          </div>
        </div>

        {user ? (
          <SubmitGameForm />
        ) : (
          <div className="submit-block" style={{ maxWidth: 520 }}>
            <h2 className="submit-block-title" style={{ fontSize: 21 }}>
              Sign in required to submit
            </h2>
            <p className="page-sub" style={{ margin: 0 }}>
              Create an account or sign in with your email and password before uploading a game or cover image.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
              <Link href="/account?next=/submit" className="btn-steam-play" style={{ textDecoration: 'none' }}>
                Sign in or create account
              </Link>
              <Link href="/" className="btn-steam-secondary" style={{ textDecoration: 'none' }}>
                Back to store
              </Link>
            </div>
          </div>
        )}
      </main>

      <footer className="steam-footer">
        <div className="page-wrap steam-footer-inner">
          <div>
            <strong style={{ color: '#f2f2ed' }}>{SITE_NAME}</strong> —{' '}
            <Link href="/" style={{ color: 'var(--lime)' }}>Back to storefront</Link>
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
