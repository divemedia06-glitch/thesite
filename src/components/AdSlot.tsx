'use client';

import React, { useEffect, useRef } from 'react';

type AdVariant = 'leaderboard' | 'rectangle' | 'inline';

interface AdSlotProps {
  variant: AdVariant;
  slotId?: string;
  label?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export default function AdSlot({
  variant,
  slotId,
  label = 'Advertisement',
}: AdSlotProps) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const pushedRef = useRef(false);
  const activeAd = Boolean(client && slotId);

  useEffect(() => {
    if (!activeAd || pushedRef.current) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Ignore AdSense push errors during dev/adblock
    }
  }, [activeAd]);

  if (activeAd) {
    return (
      <div className={`ad-slot ad-slot-${variant}`} aria-label={label}>
        <span className="ad-slot-label">{label}</span>
        <ins
          className="adsbygoogle"
          style={{ display: 'block', width: '100%' }}
          data-ad-client={client}
          data-ad-slot={slotId}
          data-ad-format={variant === 'rectangle' ? 'rectangle' : 'auto'}
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  // Honest, CLS-safe reserved slot until AdSense IDs are added in .env / Vercel
  return (
    <aside className={`ad-slot ad-slot-${variant} ad-slot-reserved`} aria-label="Reserved advertisement space">
      <div className="ad-reserved-inner">
        <span className="ad-slot-badge">AD SPACE</span>
        <span className="ad-reserved-text">
          {variant === 'rectangle'
            ? '300×250 Sponsor / AdSense Slot'
            : 'Responsive Leaderboard · Connect AdSense or Sponsor'}
        </span>
      </div>
    </aside>
  );
}
