export interface ArtSpec {
  id: string;
  theme: 'space' | 'cozy' | 'cyber' | 'dungeon' | 'ocean' | 'desert' | 'geo';
  colors: [string, string, string];
  accent: string;
}

function encodeSvg(svg: string) {
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

export function createFallbackCover(spec: ArtSpec): string {
  const [c1, c2, c3] = spec.colors;
  const accent = spec.accent;
  const id = spec.id.replace(/[^a-z0-9]/gi, '_');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    <defs>
      <linearGradient id="bg_${id}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="52%" stop-color="${c2}"/>
        <stop offset="100%" stop-color="${c3}"/>
      </linearGradient>
      <radialGradient id="orb_${id}" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#bg_${id})"/>
    <circle cx="640" cy="340" r="240" fill="url(#orb_${id})"/>
    <polygon points="640,180 790,340 640,500 490,340" fill="none" stroke="${accent}" stroke-width="3" opacity="0.45"/>
    <path d="M0 520 Q360 430 760 510 T1280 480 L1280 720 L0 720 Z" fill="${c1}" opacity="0.72"/>
  </svg>`;
  return encodeSvg(svg);
}
