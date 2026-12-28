'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

type ConsentState = 'unknown' | 'accepted' | 'declined';

const CONSENT_COOKIE = 'bgs_consent';
const ONE_YEAR_SEC = 60 * 60 * 24 * 365;

function readConsentCookie(): ConsentState {
  if (typeof document === 'undefined') return 'unknown';
  const match = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
  if (!match) return 'unknown';
  const val = match.split('=')[1];
  if (val === 'accepted') return 'accepted';
  if (val === 'declined') return 'declined';
  return 'unknown';
}

function writeConsentCookie(value: 'accepted' | 'declined') {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${ONE_YEAR_SEC}; SameSite=Lax${secure}`;
}

async function sendPageview(pathname: string) {
  try {
    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    });
  } catch {
    // Ignore transient network errors so tracking never impacts UX
  }
}

export default function CookieTracker() {
  const pathname = usePathname() || '/';
  const [consent, setConsent] = useState<ConsentState>('unknown');
  const [ready, setReady] = useState(false);
  const lastTrackedRef = useRef<string | null>(null);

  useEffect(() => {
    setConsent(readConsentCookie());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || consent !== 'accepted') return;
    if (pathname === '/stats') return;
    if (lastTrackedRef.current === pathname) return;
    lastTrackedRef.current = pathname;
    void sendPageview(pathname);
  }, [ready, consent, pathname]);

  const handleAccept = () => {
    writeConsentCookie('accepted');
    setConsent('accepted');
    if (pathname !== '/stats') {
      lastTrackedRef.current = pathname;
      void sendPageview(pathname);
    }
  };

  const handleDecline = () => {
    writeConsentCookie('declined');
    setConsent('declined');
  };

  if (!ready || consent !== 'unknown') return null;

  return (
    <aside
      className="cookie-banner"
      role="dialog"
      aria-live="polite"
      aria-label="Cookie notice"
    >
      <div className="cookie-banner-body">
        <strong className="cookie-banner-title">Cookies &amp; anonymous visit stats</strong>
        <p className="cookie-banner-text">
          We use a first-party cookie only to count anonymous visits and popular games. No ads
          tracking, no personal data sold.
        </p>
      </div>
      <div className="cookie-banner-actions">
        <button
          type="button"
          className="cookie-btn cookie-btn-ghost"
          onClick={handleDecline}
        >
          Essential only
        </button>
        <button
          type="button"
          className="cookie-btn cookie-btn-accept"
          onClick={handleAccept}
        >
          Accept
        </button>
      </div>
    </aside>
  );
}
