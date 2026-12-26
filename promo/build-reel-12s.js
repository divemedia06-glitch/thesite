/* ==========================================================================
   Browser Game Store — Tight 12.73s (28 beats @ 132 BPM) 9:16 Vertical Reel
   Clean raw gameplay, zero mid-video captions, no "132 BPM", no credit line.
   Outputs: promo/browsergame-store-9x16-12s.mp4 (never pushed to git)
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BPM = 132;
const BEAT = 60 / BPM; // 0.454545s per beat
const W = 1080;
const H = 1920;
const FPS = 30;

const PROMO_DIR = __dirname;
const VIDEOS_DIR = path.join(PROMO_DIR, '..', 'videos');
const WORK_DIR = path.join(PROMO_DIR, '_work_12s');
const OUT_MP4 = path.join(PROMO_DIR, 'browsergame-store-9x16-12s.mp4');

fs.mkdirSync(WORK_DIR, { recursive: true });

const V = {
  fps: path.join(VIDEOS_DIR, '001-9bd0b3e7e28d330f16c523c6adc34b71.mp4'),
  rally: path.join(VIDEOS_DIR, '002-8d3a593a9f1906d149c54993c9112178.mp4'),
  boss: path.join(VIDEOS_DIR, '003-77985be1a7e9d0d75e27c32750ed4474.mp4'),
  mtb: path.join(VIDEOS_DIR, '004-adfa43c76c64c9d181e0f79ab5f45938.mp4'),
  mud: path.join(VIDEOS_DIR, 'Mindblown____-_Opus_5.6_x_Three.js_just_built_a_full_off-road_game_No_Unreal._No_do_XXPfS4.mp4'),
};

// 28 beats = 12.73 seconds (ultra-tight viral Reels/TikTok length!)
const TIMELINE = [
  // Fast hook (3 beats = 1.36s)
  { type: 'card', beats: 1, bg: '#1c1c1a', fg: '#c4f041', kicker: 'ZERO DOWNLOADS', big: 'THESE ARE', sub: 'ALL FREE' },
  { type: 'card', beats: 2, bg: '#5b4bff', fg: '#ffffff', kicker: 'IN YOUR BROWSER', big: 'GAMES?!', sub: 'browsergame.store' },

  // Hero 1.5-beat cuts (6 beats = 2.73s)
  { type: 'vid', beats: 1.5, src: V.fps, ss: 5.5 },
  { type: 'vid', beats: 1.5, src: V.rally, ss: 4.5 },
  { type: 'vid', beats: 1.5, src: V.mtb, ss: 5.0 },
  { type: 'vid', beats: 1.5, src: V.mud, ss: 14.0 },

  // Fast 1-beat hits (5 beats = 2.27s)
  { type: 'vid', beats: 1, src: V.boss, ss: 7.5 },
  { type: 'vid', beats: 1, src: V.fps, ss: 14.5 },
  { type: 'vid', beats: 1, src: V.rally, ss: 10.5 },
  { type: 'vid', beats: 1, src: V.mtb, ss: 12.0 },
  { type: 'vid', beats: 1, src: V.mud, ss: 34.0 },

  // Drop half-beat smash cuts (4 beats = 8 cuts × 0.227s)
  { type: 'vid', beats: 0.5, src: V.fps, ss: 9.2 },
  { type: 'vid', beats: 0.5, src: V.rally, ss: 6.2 },
  { type: 'vid', beats: 0.5, src: V.boss, ss: 14.0 },
  { type: 'vid', beats: 0.5, src: V.mtb, ss: 16.5 },
  { type: 'vid', beats: 0.5, src: V.mud, ss: 52.0 },
  { type: 'vid', beats: 0.5, src: V.fps, ss: 22.0 },
  { type: 'vid', beats: 0.5, src: V.rally, ss: 13.0 },
  { type: 'vid', beats: 0.5, src: V.mtb, ss: 19.0 },

  // Two quick final flex shots (4 beats = 1.82s)
  { type: 'vid', beats: 2, src: V.mud, ss: 40.0 },
  { type: 'vid', beats: 2, src: V.fps, ss: 11.0 },

  // Clean end slate (6 beats = 2.73s)
  { type: 'end', beats: 6 },
];

const TOTAL_BEATS = TIMELINE.reduce((sum, s) => sum + s.beats, 0);
const TOTAL_SEC = TOTAL_BEATS * BEAT;

function generateBeatWav(outPath, durationSec) {
  const sr = 44100;
  const n = Math.ceil(durationSec * sr);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const bass = [55, 55, 65.41, 73.42, 55, 55, 82.41, 73.42];
  const arp = [440, 523.25, 659.25, 523.25, 440, 659.25, 783.99, 659.25];

  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const bp = t / BEAT;
    const bi = Math.floor(bp);
    const bt = bp - bi;
    const bts = bt * BEAT;

    const isDrop = bi >= 3 && bi < TOTAL_BEATS - 6;
    const isClimax = bi >= 14 && bi < 18;
    let sl = 0;
    let srVal = 0;

    if (bi < TOTAL_BEATS - 1) {
      const kEnv = Math.exp(-bts * (isDrop ? 12.5 : 18));
      const kFreq = 46 + 145 * Math.exp(-bts * 29);
      const kick = Math.sin(2 * Math.PI * kFreq * bts) * kEnv * (isDrop ? 0.92 : 0.65);
      sl += kick; srVal += kick;
    }

    if (isDrop && bt > 0.48 && bt < 0.72) {
      const ht = (bt - 0.48) * BEAT;
      const hat = (Math.random() * 2 - 1) * Math.exp(-ht * 30) * 0.25;
      sl += hat * 0.95; srVal += hat * 1.05;
    }

    if (isDrop && bi % 2 === 1) {
      const clap = ((Math.random() * 2 - 1) * 0.72 + Math.sin(2 * Math.PI * 190 * bts) * 0.28) * Math.exp(-bts * 23) * 0.44;
      sl += clap; srVal += clap;
    }

    if (isDrop) {
      const bf = bass[Math.floor(bp / 2) % bass.length];
      const sc = Math.min(1, bt * 2.5);
      const b = Math.tanh(Math.sin(2 * Math.PI * bf * t) * 2.0) * sc * 0.31;
      sl += b; srVal += b;
    }

    if (isDrop || isClimax) {
      const si = Math.floor(bp * 2);
      const st = (bp * 2 - si) * (BEAT / 2);
      const af = arp[si % arp.length] * (isClimax ? 2 : 1);
      const a = Math.sin(2 * Math.PI * af * t) * Math.exp(-st * 15) * (isClimax ? 0.22 : 0.14);
      sl += a * (si % 2 === 0 ? 0.9 : 0.55);
      srVal += a * (si % 2 === 0 ? 0.55 : 0.9);
    }

    if (bi >= TOTAL_BEATS - 6) {
      const ot = (bp - (TOTAL_BEATS - 6)) * BEAT;
      const fade = Math.max(0, 1 - ot / (6 * BEAT));
      const ch = (Math.sin(2 * Math.PI * 220 * t) + Math.sin(2 * Math.PI * 277.18 * t) + Math.sin(2 * Math.PI * 329.63 * t)) * 0.11 * fade;
      sl += ch; srVal += ch;
    }

    L[i] = Math.max(-0.96, Math.min(0.96, sl * 0.85));
    R[i] = Math.max(-0.96, Math.min(0.96, srVal * 0.85));
  }

  const dataLen = n * 4;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataLen, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36);
  buf.writeUInt32LE(dataLen, 40);
  let off = 44;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(L[i] * 32767), off);
    buf.writeInt16LE(Math.round(R[i] * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(outPath, buf);
}

function cardHtml(s) {
  if (s.type === 'end') {
    return `<!doctype html><html><head><style>
      *{box-sizing:border-box;margin:0}
      body{width:${W}px;height:${H}px;background:#f2f2ed;background-image:radial-gradient(rgba(28,28,26,.14) 2.5px,transparent 2.5px);background-size:38px 38px;font-family:'Segoe UI',Arial,sans-serif;display:flex;align-items:center;justify-content:center;color:#1c1c1a;padding:70px;text-align:center}
      .wrap{display:flex;flex-direction:column;align-items:center;gap:42px}
      .pill{background:#c4f041;border:5px solid #1c1c1a;box-shadow:8px 8px 0 #1c1c1a;padding:18px 36px;border-radius:999px;font-size:32px;font-weight:900;letter-spacing:.08em}
      .brand{font-size:108px;font-weight:900;letter-spacing:-.045em;line-height:1.05}
      .store{color:#5b4bff;background:#ece9ff;border:6px solid #5b4bff;padding:6px 30px 14px;border-radius:26px;display:inline-block;margin-top:14px}
      .cta{font-size:44px;font-weight:800;color:#4c4c47}
      .url{background:#1c1c1a;color:#c4f041;border:6px solid #1c1c1a;box-shadow:12px 12px 0 #5b4bff;padding:30px 54px;border-radius:30px;font-size:74px;font-weight:900;letter-spacing:-.02em}
    </style></head><body><div class="wrap">
      <div class="pill">ALL FREE · ZERO DOWNLOADS</div>
      <div class="brand">Browser Game<br><span class="store">Store</span></div>
      <div class="cta">Play all these games at</div>
      <div class="url">browsergame.store</div>
    </div></body></html>`;
  }
  return `<!doctype html><html><head><style>
    *{box-sizing:border-box;margin:0}
    body{width:${W}px;height:${H}px;background:${s.bg};color:${s.fg};font-family:'Segoe UI',Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:60px}
    .wrap{display:flex;flex-direction:column;align-items:center;gap:34px}
    .kicker{font-size:38px;font-weight:900;letter-spacing:.12em;border:5px solid currentColor;padding:14px 34px;border-radius:999px}
    .big{font-size:154px;font-weight:900;letter-spacing:-.05em;line-height:.95}
    .sub{font-size:44px;font-weight:800;opacity:.9}
  </style></head><body><div class="wrap">
    <div class="kicker">${s.kicker}</div>
    <div class="big">${s.big}</div>
    <div class="sub">${s.sub}</div>
  </div></body></html>`;
}

(async () => {
  console.log(`Rendering 12.7s 9:16 reel (${TOTAL_BEATS} beats = ${TOTAL_SEC.toFixed(2)}s)...`);
  const wavPath = path.join(WORK_DIR, 'beat-132bpm.wav');
  generateBeatWav(wavPath, TOTAL_SEC);

  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', `--window-size=${W},${H}`],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });

  const segPaths = [];
  for (let i = 0; i < TIMELINE.length; i++) {
    const s = TIMELINE[i];
    const dur = s.beats * BEAT;
    const segMp4 = path.join(WORK_DIR, `seg_${String(i).padStart(2, '0')}.mp4`);

    if (s.type === 'card' || s.type === 'end') {
      const png = path.join(WORK_DIR, `card_${i}.png`);
      await page.setContent(cardHtml(s), { waitUntil: 'load' });
      await page.screenshot({ path: png, type: 'png' });
      execFileSync(
        'ffmpeg',
        ['-y', '-loop', '1', '-i', png, '-t', dur.toFixed(4), '-r', String(FPS), '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-an', segMp4],
        { stdio: 'ignore' }
      );
    } else {
      const filter = [
        `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=26:4,eq=brightness=-0.18:saturation=1.2[bg]`,
        `[0:v]scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080[fg]`,
        `[bg][fg]overlay=0:420,format=yuv420p[out]`,
      ].join(';');

      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-ss', String(s.ss),
          '-t', dur.toFixed(4),
          '-i', s.src,
          '-filter_complex', filter,
          '-map', '[out]',
          '-r', String(FPS),
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
          '-an',
          segMp4,
        ],
        { stdio: 'ignore' }
      );
    }

    segPaths.push(segMp4);
    process.stdout.write(`[${i + 1}/${TIMELINE.length}] `);
  }
  await browser.close();

  const concatTxt = path.join(WORK_DIR, 'concat.txt');
  fs.writeFileSync(concatTxt, segPaths.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-f', 'concat', '-safe', '0', '-i', concatTxt,
      '-i', wavPath,
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k',
      '-shortest', '-movflags', '+faststart',
      OUT_MP4,
    ],
    { stdio: 'ignore' }
  );

  const mb = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`\nDONE! Saved ${OUT_MP4} (${mb} MB, ${TOTAL_SEC.toFixed(2)}s, ${W}x${H})`);
})();
