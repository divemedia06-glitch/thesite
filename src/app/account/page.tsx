import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import AccountPanel from '@/components/AccountPanel';
import { BrandLogo } from '@/components/PixelIcons';
import { SITE_NAME } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Account',
  description: `Sign in or create an account to submit browser games to ${SITE_NAME}.`,
  robots: { index: false, follow: false },
};

export default function AccountPage() {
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
              <Link href="/submit" className="global-nav-btn">Submit</Link>
              <Link href="/account" className="global-nav-btn active">Account</Link>
            </nav>
          </div>
          <Link href="/" className="action-library-btn">Back to store</Link>
        </div>
      </header>

      <main className="page-wrap seo-page-main">
        <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Account</span>
        </nav>

        <div className="discover-top" style={{ marginBottom: 20 }}>
          <div>
            <h1 className="page-heading">Creator account</h1>
            <p className="page-sub">
              Sign in with your email and password to submit browser games for review.
            </p>
          </div>
        </div>

        <Suspense fallback={<div className="submit-block" style={{ maxWidth: 480 }}>Loading…</div>}>
          <AccountPanel />
        </Suspense>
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
