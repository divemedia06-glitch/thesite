import React from 'react';
import { PixelGamepad } from '@/components/PixelIcons';

export default function Loading() {
  return (
    <div className="pixel-loader-screen" role="status" aria-live="polite" aria-label="Loading Browser Game Store">
      <div className="pixel-loader-card">
        <div className="pixel-loader-icon">
          <PixelGamepad size={34} />
        </div>
        <div className="pixel-loader-text">LOADING...</div>
        <div className="pixel-loader-bar" aria-hidden="true">
          <span className="pixel-loader-block b1" />
          <span className="pixel-loader-block b2" />
          <span className="pixel-loader-block b3" />
          <span className="pixel-loader-block b4" />
          <span className="pixel-loader-block b5" />
          <span className="pixel-loader-block b6" />
        </div>
      </div>
    </div>
  );
}
