import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

function PixelSvg({
  size = 16,
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0 }}
    >
      {children}
    </svg>
  );
}

export function PixelGamepad({ size = 18, className }: IconProps) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="2" y="4" width="12" height="2" />
      <rect x="1" y="6" width="14" height="5" />
      <rect x="2" y="11" width="3" height="2" />
      <rect x="11" y="11" width="3" height="2" />
      {/* D-pad cutout */}
      <rect x="4" y="7" width="1" height="3" fill="#c4f041" />
      <rect x="3" y="8" width="3" height="1" fill="#c4f041" />
      {/* AB buttons */}
      <rect x="10" y="7" width="2" height="2" fill="#5b4bff" />
      <rect x="12" y="8" width="1" height="2" fill="#ff5c72" />
    </PixelSvg>
  );
}

export function PixelPlay({ size = 12, className }: IconProps) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="3" y="2" width="2" height="12" />
      <rect x="5" y="3" width="2" height="10" />
      <rect x="7" y="4" width="2" height="8" />
      <rect x="9" y="5" width="2" height="6" />
      <rect x="11" y="6" width="2" height="4" />
      <rect x="13" y="7" width="1" height="2" />
    </PixelSvg>
  );
}

export function PixelHeart({ size = 14, filled = false, className }: IconProps & { filled?: boolean }) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="3" y="3" width="3" height="2" />
      <rect x="10" y="3" width="3" height="2" />
      <rect x="2" y="5" width="12" height="3" />
      <rect x="3" y="8" width="10" height="2" />
      <rect x="5" y="10" width="6" height="2" />
      <rect x="7" y="12" width="2" height="2" />
      {!filled && (
        <>
          <rect x="4" y="5" width="3" height="2" fill="var(--surface-white, #fff)" />
          <rect x="9" y="5" width="3" height="2" fill="var(--surface-white, #fff)" />
          <rect x="5" y="7" width="6" height="2" fill="var(--surface-white, #fff)" />
          <rect x="6" y="9" width="4" height="2" fill="var(--surface-white, #fff)" />
        </>
      )}
    </PixelSvg>
  );
}

export function PixelTrophy({ size = 14, className }: IconProps) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="4" y="2" width="8" height="2" />
      <rect x="2" y="3" width="2" height="3" />
      <rect x="12" y="3" width="2" height="3" />
      <rect x="4" y="4" width="8" height="4" />
      <rect x="5" y="8" width="6" height="2" />
      <rect x="7" y="10" width="2" height="2" />
      <rect x="5" y="12" width="6" height="2" />
    </PixelSvg>
  );
}

export function PixelSparkle({ size = 14, className }: IconProps) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="7" y="1" width="2" height="14" />
      <rect x="1" y="7" width="14" height="2" />
      <rect x="5" y="5" width="6" height="6" />
    </PixelSvg>
  );
}

export function PixelPlus({ size = 14, className }: IconProps) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="7" y="2" width="2" height="12" />
      <rect x="2" y="7" width="12" height="2" />
    </PixelSvg>
  );
}

export function PixelSearch({ size = 14, className }: IconProps) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="4" y="2" width="5" height="2" />
      <rect x="2" y="4" width="2" height="5" />
      <rect x="9" y="4" width="2" height="5" />
      <rect x="4" y="9" width="5" height="2" />
      <rect x="9" y="9" width="2" height="2" />
      <rect x="11" y="11" width="2" height="2" />
      <rect x="13" y="13" width="2" height="2" />
    </PixelSvg>
  );
}

export function PixelBookmark({ size = 14, className }: IconProps) {
  return (
    <PixelSvg size={size} className={className}>
      <rect x="4" y="2" width="8" height="2" />
      <rect x="4" y="4" width="2" height="10" />
      <rect x="10" y="4" width="2" height="10" />
      <rect x="6" y="10" width="4" height="2" />
      <rect x="6" y="4" width="4" height="6" />
    </PixelSvg>
  );
}

export function GenrePixelIcon({ genre, size = 14 }: { genre: string; size?: number }) {
  switch (genre.toLowerCase()) {
    case 'action':
      // Pixel sword
      return (
        <PixelSvg size={size}>
          <rect x="11" y="1" width="4" height="2" />
          <rect x="9" y="3" width="4" height="2" />
          <rect x="7" y="5" width="4" height="2" />
          <rect x="5" y="7" width="4" height="2" />
          <rect x="2" y="9" width="6" height="2" />
          <rect x="3" y="11" width="2" height="2" />
          <rect x="1" y="13" width="2" height="2" />
        </PixelSvg>
      );
    case 'racing':
      // Checkered flag
      return (
        <PixelSvg size={size}>
          <rect x="2" y="2" width="2" height="13" />
          <rect x="4" y="2" width="3" height="2" />
          <rect x="10" y="2" width="3" height="2" />
          <rect x="7" y="4" width="3" height="2" />
          <rect x="4" y="6" width="3" height="2" />
          <rect x="10" y="6" width="3" height="2" />
        </PixelSvg>
      );
    case 'arcade':
      // Pixel bolt
      return (
        <PixelSvg size={size}>
          <rect x="8" y="1" width="4" height="3" />
          <rect x="6" y="4" width="4" height="3" />
          <rect x="4" y="7" width="8" height="2" />
          <rect x="7" y="9" width="3" height="3" />
          <rect x="5" y="12" width="3" height="3" />
        </PixelSvg>
      );
    case 'strategy':
      // Pixel crown
      return (
        <PixelSvg size={size}>
          <rect x="2" y="5" width="2" height="7" />
          <rect x="7" y="3" width="2" height="9" />
          <rect x="12" y="5" width="2" height="7" />
          <rect x="4" y="7" width="8" height="5" />
          <rect x="2" y="12" width="12" height="2" />
        </PixelSvg>
      );
    case 'horror':
      // Pixel skull
      return (
        <PixelSvg size={size}>
          <rect x="4" y="2" width="8" height="2" />
          <rect x="2" y="4" width="12" height="6" />
          <rect x="4" y="6" width="2" height="2" fill="#c4f041" />
          <rect x="10" y="6" width="2" height="2" fill="#c4f041" />
          <rect x="4" y="10" width="8" height="2" />
          <rect x="5" y="12" width="2" height="2" />
          <rect x="9" y="12" width="2" height="2" />
        </PixelSvg>
      );
    case 'sports':
      // Pixel mountain
      return (
        <PixelSvg size={size}>
          <rect x="7" y="2" width="2" height="3" />
          <rect x="5" y="5" width="6" height="3" />
          <rect x="3" y="8" width="10" height="3" />
          <rect x="1" y="11" width="14" height="3" />
        </PixelSvg>
      );
    case 'puzzle':
      // Pixel diamond/gem
      return (
        <PixelSvg size={size}>
          <rect x="6" y="2" width="4" height="2" />
          <rect x="4" y="4" width="8" height="2" />
          <rect x="2" y="6" width="12" height="3" />
          <rect x="4" y="9" width="8" height="2" />
          <rect x="6" y="11" width="4" height="3" />
        </PixelSvg>
      );
    case 'multiplayer':
      // Two pixel players
      return (
        <PixelSvg size={size}>
          <rect x="3" y="3" width="3" height="3" />
          <rect x="2" y="7" width="5" height="6" />
          <rect x="10" y="4" width="3" height="3" />
          <rect x="9" y="8" width="5" height="5" />
        </PixelSvg>
      );
    default:
      // Pixel cube (Simulation)
      return (
        <PixelSvg size={size}>
          <rect x="4" y="2" width="8" height="2" />
          <rect x="2" y="4" width="12" height="8" />
          <rect x="4" y="12" width="8" height="2" />
          <rect x="6" y="6" width="4" height="4" fill="#c4f041" />
        </PixelSvg>
      );
  }
}

export function BrandLogo() {
  return (
    <span className="brand-lockup">
      <span className="brand-pixel-box" aria-hidden="true">
        <PixelGamepad size={20} />
      </span>
      <span className="brand-wordmark">
        <span className="brand-part-main">Browser Game</span>{' '}
        <span className="brand-part-store">Store</span>
      </span>
    </span>
  );
}
