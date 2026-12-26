/* ==========================================================================
   Procedural Stylized SVG Key Art Generator
   Gives every placeholder game unique, vibrant, high-res 16:9 artwork
   plus 4 screenshot variants for the Steam hover gallery — 100% offline!
   ========================================================================== */

(function () {
  function encodeSvg(svg) {
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function buildScene(theme, c1, c2, c3, accent, seed, variant) {
    const r = seeded(seed + variant * 97);
    const id = `g_${seed}_${variant}`;
    let extra = '';

    // Ambient starfield / dust motes
    let particles = '';
    for (let i = 0; i < 48; i++) {
      const x = (r() * 1280).toFixed(1);
      const y = (r() * (variant % 2 === 0 ? 480 : 620)).toFixed(1);
      const rad = (0.9 + r() * 2.4).toFixed(1);
      const op = (0.25 + r() * 0.7).toFixed(2);
      particles += `<circle cx="${x}" cy="${y}" r="${rad}" fill="#ffffff" opacity="${op}"/>`;
    }

    if (theme === 'space') {
      const px = 780 + (variant - 1) * 90;
      const py = 260 + (variant % 2) * 55;
      extra = `
        <ellipse cx="${px}" cy="${py}" rx="280" ry="62" transform="rotate(-14 ${px} ${py})" fill="none" stroke="${accent}" stroke-width="10" opacity="0.28"/>
        <circle cx="${px}" cy="${py}" r="145" fill="url(#orb_${id})"/>
        <ellipse cx="${px}" cy="${py}" rx="280" ry="62" transform="rotate(-14 ${px} ${py})" fill="none" stroke="${accent}" stroke-width="3.5" opacity="0.72" stroke-dasharray="320 120"/>
        <circle cx="${260 + variant * 110}" cy="${160 + variant * 35}" r="36" fill="${c3}" opacity="0.45"/>
        <!-- Starfighter silhouette -->
        <g transform="translate(${420 + variant * 48}, ${370 - variant * 18}) rotate(${-10 + variant * 4})">
          <path d="M-120 12 L-10 -22 L95 0 L-10 22 Z" fill="#0d1828" stroke="${accent}" stroke-width="2.5"/>
          <path d="M-40 -10 L15 -56 L30 -10 Z" fill="#13263d" stroke="${accent}" stroke-width="2"/>
          <path d="M-40 10 L15 56 L30 10 Z" fill="#13263d" stroke="${accent}" stroke-width="2"/>
          <ellipse cx="18" cy="0" rx="28" ry="8" fill="${accent}" opacity="0.88"/>
          <path d="M-120 0 L-290 0" stroke="${accent}" stroke-width="14" stroke-linecap="round" opacity="0.45"/>
          <path d="M-120 0 L-220 0" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
        </g>
        <!-- Asteroid silhouettes -->
        <polygon points="1040,520 1105,470 1190,490 1230,570 1150,620 1060,590" fill="#0c1320" opacity="0.92"/>
        <polygon points="140,590 210,545 270,585 245,660 155,650" fill="#0c1320" opacity="0.85"/>`;
    } else if (theme === 'cozy') {
      const sunX = 760 + variant * 50;
      extra = `
        <circle cx="${sunX}" cy="${245}" r="120" fill="${accent}" opacity="0.22"/>
        <circle cx="${sunX}" cy="${245}" r="74" fill="#fff3c4" opacity="0.9"/>
        <path d="M0 470 Q280 350 560 440 T1280 410 L1280 720 L0 720 Z" fill="${c2}" opacity="0.72"/>
        <path d="M0 530 Q360 430 760 510 T1280 490 L1280 720 L0 720 Z" fill="${c1}"/>
        <!-- Cozy cottage -->
        <g transform="translate(${580 + variant * 35}, 420)">
          <rect x="-85" y="0" width="170" height="95" rx="6" fill="#2c2420"/>
          <polygon points="-108,8 0,-80 108,8" fill="#1d352d" stroke="${accent}" stroke-width="2" stroke-opacity="0.45"/>
          <rect x="42" y="-58" width="24" height="44" fill="#231c18"/>
          <rect x="-52" y="28" width="38" height="36" rx="4" fill="#ffd166"/>
          <rect x="18" y="34" width="34" height="61" rx="6" fill="#1a1412"/>
          <circle cx="42" cy="64" r="3.5" fill="#ffd166"/>
        </g>
        <!-- Pine trees -->
        <polygon points="240,540 285,390 330,540" fill="#132a24"/>
        <polygon points="295,555 340,420 385,555" fill="#18362e"/>
        <polygon points="940,545 995,380 1050,545" fill="#132a24"/>
        <polygon points="1010,560 1055,430 1100,560" fill="#18362e"/>
        <!-- Lanterns -->
        <circle cx="465" cy="480" r="9" fill="#ffe08a" opacity="0.9"/>
        <circle cx="465" cy="480" r="24" fill="#ffd166" opacity="0.25"/>
        <circle cx="810" cy="468" r="8" fill="#ffe08a" opacity="0.9"/>
        <circle cx="810" cy="468" r="22" fill="#ffd166" opacity="0.25"/>`;
    } else if (theme === 'cyber') {
      let grid = '';
      for (let i = -8; i <= 8; i++) {
        grid += `<line x1="${640 + i * 24}" y1="420" x2="${640 + i * 165}" y2="720" stroke="${accent}" stroke-width="1.6" opacity="0.45"/>`;
      }
      for (let y = 440; y <= 720; y += 34) {
        grid += `<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="${accent}" stroke-width="1.4" opacity="0.32"/>`;
      }
      let buildings = '';
      for (let i = 0; i < 16; i++) {
        const bx = i * 82 + (r() * 12 - 6);
        const bh = 120 + r() * 230;
        const bw = 54 + r() * 28;
        buildings += `<rect x="${bx}" y="${420 - bh}" width="${bw}" height="${bh}" fill="#0a0e1a" opacity="0.92"/>`;
        buildings += `<rect x="${bx + 10}" y="${432 - bh}" width="${bw - 20}" height="5" fill="${i % 2 === 0 ? accent : c3}" opacity="0.7"/>`;
      }
      extra = `
        <circle cx="640" cy="390" r="145" fill="url(#orb_${id})" opacity="0.95"/>
        ${buildings}
        <rect x="0" y="420" width="1280" height="300" fill="rgba(8,10,22,0.88)"/>
        ${grid}
        <path d="M220 720 L570 435 L710 435 L1060 720" fill="none" stroke="${c3}" stroke-width="5" opacity="0.85"/>
        <path d="M360 720 L610 435" stroke="#ffffff" stroke-width="3" opacity="0.65"/>
        <path d="M920 720 L670 435" stroke="${accent}" stroke-width="3" opacity="0.75"/>`;
    } else if (theme === 'dungeon') {
      extra = `
        <circle cx="640" cy="275" r="150" fill="${accent}" opacity="0.18"/>
        <path d="M0 540 L220 350 L380 420 L540 240 L640 160 L740 240 L900 420 L1060 350 L1280 540 L1280 720 L0 720 Z" fill="#0d131a"/>
        <!-- Citadel spires -->
        <rect x="575" y="210" width="130" height="240" fill="#17202b"/>
        <polygon points="560,215 640,95 720,215" fill="#111820"/>
        <rect x="460" y="290" width="76" height="170" fill="#141c26"/>
        <polygon points="450,295 498,210 546,295" fill="#0f161e"/>
        <rect x="744" y="290" width="76" height="170" fill="#141c26"/>
        <polygon points="734,295 782,210 830,295" fill="#0f161e"/>
        <!-- Glowing portal gate -->
        <path d="M608 450 L608 365 Q640 325 672 365 L672 450 Z" fill="${accent}" opacity="0.88"/>
        <path d="M620 450 L620 374 Q640 348 660 374 L660 450 Z" fill="#fff2cc" opacity="0.85"/>
        <!-- Stone bridge -->
        <path d="M440 720 L595 450 L685 450 L840 720 Z" fill="#1c2633"/>
        <circle cx="${640 + (variant - 1) * 30}" cy="555" r="24" fill="${accent}" opacity="0.32"/>
        <circle cx="${640 + (variant - 1) * 30}" cy="555" r="7" fill="#fff6d6"/>`;
    } else if (theme === 'ocean') {
      extra = `
        <circle cx="880" cy="210" r="88" fill="#fef3c7" opacity="0.92"/>
        <circle cx="880" cy="210" r="145" fill="#fef3c7" opacity="0.16"/>
        <!-- Distant archipelago -->
        <path d="M0 430 Q210 340 420 430 Z" fill="#0e4f5c" opacity="0.72"/>
        <path d="M680 430 Q910 315 1180 430 Z" fill="#0c3d4a" opacity="0.8"/>
        <!-- Ruin arch -->
        <rect x="290" y="250" width="28" height="190" rx="4" fill="#d9f2f7" opacity="0.88"/>
        <rect x="430" y="250" width="28" height="190" rx="4" fill="#d9f2f7" opacity="0.88"/>
        <rect x="270" y="232" width="210" height="28" rx="6" fill="#edfafe" opacity="0.92"/>
        <circle cx="374" cy="340" r="26" fill="${accent}" opacity="0.35"/>
        <!-- Ocean surface -->
        <rect x="0" y="430" width="1280" height="290" fill="url(#orb_${id})" opacity="0.85"/>
        <path d="M0 480 Q180 462 360 480 T720 480 T1080 480 T1440 480" fill="none" stroke="#99f6e4" stroke-width="3" opacity="0.45"/>
        <path d="M0 535 Q210 515 420 535 T840 535 T1260 535" fill="none" stroke="#e0f2fe" stroke-width="2.5" opacity="0.35"/>
        <!-- Sailboat -->
        <g transform="translate(${680 + variant * 32}, 472)">
          <path d="M-58 0 L58 0 L38 22 L-40 22 Z" fill="#1e293b"/>
          <path d="M-4 -4 L-4 -105 L44 -14 Z" fill="#ffffff"/>
          <path d="M-10 -4 L-10 -78 L-48 -14 Z" fill="#bae6fd" opacity="0.9"/>
        </g>`;
    } else if (theme === 'desert') {
      const sunX = 760 + variant * 40;
      const wormX = 480 + variant * 55;
      extra = `
        <!-- Blazing desert sun -->
        <circle cx="${sunX}" cy="240" r="190" fill="${accent}" opacity="0.2"/>
        <circle cx="${sunX}" cy="240" r="110" fill="#fde68a" opacity="0.92"/>
        <!-- Distant dunes -->
        <path d="M0 445 Q280 355 560 420 T1280 390 L1280 720 L0 720 Z" fill="${c2}" opacity="0.88"/>
        <!-- Swirling dust halo -->
        <ellipse cx="${wormX}" cy="465" rx="185" ry="44" fill="${accent}" opacity="0.28"/>
        <!-- Colossal breaching sandworm silhouette -->
        <path d="M${wormX - 95} 560 Q${wormX - 110} 290 ${wormX + 35} 185 Q${wormX + 135} 125 ${wormX + 170} 225 Q${wormX + 105} 215 ${wormX + 70} 285 Q${wormX + 35} 375 ${wormX + 60} 560 Z" fill="#231206" stroke="${accent}" stroke-width="3" stroke-opacity="0.55"/>
        <!-- Segmented worm ridges -->
        <path d="M${wormX - 68} 440 Q${wormX - 10} 418 ${wormX + 42} 436" fill="none" stroke="${accent}" stroke-width="3" opacity="0.45"/>
        <path d="M${wormX - 60} 375 Q${wormX + 2} 352 ${wormX + 52} 372" fill="none" stroke="${accent}" stroke-width="3" opacity="0.5"/>
        <path d="M${wormX - 38} 312 Q${wormX + 18} 288 ${wormX + 70} 310" fill="none" stroke="${accent}" stroke-width="3" opacity="0.55"/>
        <path d="M${wormX + 2} 252 Q${wormX + 52} 230 ${wormX + 102} 250" fill="none" stroke="${accent}" stroke-width="3" opacity="0.6"/>
        <!-- Glowing spice maw -->
        <ellipse cx="${wormX + 148}" cy="204" rx="22" ry="32" transform="rotate(-24 ${wormX + 148} 204)" fill="#78350f" stroke="#fef3c7" stroke-width="3"/>
        <ellipse cx="${wormX + 148}" cy="204" rx="10" ry="16" transform="rotate(-24 ${wormX + 148} 204)" fill="#fbbf24" opacity="0.85"/>
        <!-- Foreground dune ridge -->
        <path d="M0 535 Q360 445 780 545 T1280 485 L1280 720 L0 720 Z" fill="${c1}"/>
        <path d="M0 535 Q360 445 780 545 T1280 485" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.55"/>
        <!-- Spice shimmer flecks -->
        <circle cx="${wormX + 210}" cy="355" r="4" fill="#fef08a" opacity="0.85"/>
        <circle cx="${wormX - 140}" cy="410" r="3.5" fill="#fde047" opacity="0.75"/>
        <circle cx="${wormX + 265}" cy="425" r="3" fill="#fbbf24" opacity="0.7"/>`;
    } else {
      // Arena / geometric / puzzle vibrant abstract
      const cx = 640 + (variant - 1) * 55;
      extra = `
        <circle cx="${cx}" cy="340" r="190" fill="url(#orb_${id})" opacity="0.35"/>
        <polygon points="${cx},150 ${cx + 150},340 ${cx},530 ${cx - 150},340" fill="none" stroke="${accent}" stroke-width="4" opacity="0.72"/>
        <polygon points="${cx},210 ${cx + 105},340 ${cx},470 ${cx - 105},340" fill="${c3}" opacity="0.22" stroke="#ffffff" stroke-width="2" stroke-opacity="0.5"/>
        <polygon points="180,480 280,310 380,480" fill="${c2}" opacity="0.65"/>
        <polygon points="910,490 1030,290 1150,490" fill="${c2}" opacity="0.55"/>
        <rect x="0" y="485" width="1280" height="235" fill="rgba(9,13,22,0.75)"/>
        <line x1="0" y1="485" x2="1280" y2="485" stroke="${accent}" stroke-width="3" opacity="0.65"/>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
      <defs>
        <linearGradient id="bg_${id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="52%" stop-color="${c2}"/>
          <stop offset="100%" stop-color="${c3}"/>
        </linearGradient>
        <radialGradient id="orb_${id}" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
          <stop offset="35%" stop-color="${accent}" stop-opacity="0.88"/>
          <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="vig_${id}" cx="50%" cy="45%" r="68%">
          <stop offset="55%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="100%" stop-color="#05080f" stop-opacity="0.58"/>
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg_${id})"/>
      ${particles}
      ${extra}
      <rect width="1280" height="720" fill="url(#vig_${id})"/>
    </svg>`;

    return encodeSvg(svg);
  }

  window.GameArt = {
    createCover(spec, variant = 0) {
      const seed = hash(spec.id || spec.title || 'game');
      const palettes = [
        [spec.colors[0], spec.colors[1], spec.colors[2], spec.accent],
        [spec.colors[1], spec.colors[0], spec.colors[2], spec.accent],
        [spec.colors[2], spec.colors[1], spec.colors[0], spec.accent],
        [spec.colors[0], spec.colors[2], spec.colors[1], spec.accent],
      ];
      const p = palettes[variant % palettes.length];
      return buildScene(spec.theme || 'space', p[0], p[1], p[2], p[3], seed, variant);
    },
    createScreenshots(spec) {
      return [0, 1, 2, 3].map((v) => this.createCover(spec, v));
    },
  };
})();
