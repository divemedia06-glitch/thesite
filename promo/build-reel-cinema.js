/* ==========================================================================
   Browser Game Store — Dark Cinema Full-Bleed 9:16 Teaser (1080x1920)
   Completely different style: pitch-black editorial minimal, full-bleed
   edge-to-edge gameplay, moody 808/synth pulse, crisp shutter dip-to-black
   cuts, zero overlays over gameplay, no BPM text, no credit line.
   Outputs: promo/browsergame-store-9x16-dark-cinema.mp4
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BPM = 126;
const BEAT = 60 / BPM; // 0.47619s per beat
const W = 1080;
const H = 1920;
const FPS = 30;

const PROMO_DIR = __dirname;
const VIDEOS_DIR = path.join(PROMO_DIR, '..', 'videos');
const WORK_DIR = path.join(PROMO_DIR, '_work_cinema');
const OUT_MP4 = path.join(PROMO_DIR, 'browsergame-store-9x16-dark-cinema.mp4');

fs.mkdirSync(WORK_DIR, { recursive: true });

const V = {
  fps: path.join(VIDEOS_DIR, '001-9bd0b3e7e28d330f16c523c6adc34b71.mp4'),
  rally: path.join(VIDEOS_DIR, '002-8d3a593a9f1906d149c54993c9112178.mp4'),
  boss: path.join(VIDEOS_DIR, '003-77985be1a7e9d0d75e27c32750ed4474.mp4'),
  mtb: path.join(VIDEOS_DIR, '004-adfa43c76c64c9d181e0f79ab5f45938.mp4'),
  mud: path.join(VIDEOS_DIR, 'Mindblown____-_Opus_5.6_x_Three.js_just_built_a_full_off-road_game_No_Unreal._No_do_XXPfS4.mp4'),
};

// 26 beats = 12.38 seconds — dark, full-bleed, theatrical pacing
const TIMELINE = [
  // Atmospheric hook (3 beats)
  { type: 'card', beats: 1.5, text: 'No downloads.', sub: 'Just your browser.' },
  { type: 'vid', beats: 1.5, src: V.mud, ss: 20.0, grade: 'cinema' },

  // Slow confident full-bleed cuts (6 beats)
  { type: 'vid', beats: 2, src: V.fps, ss: 6.0, grade: 'cinema' },
  { type: 'vid', beats: 2, src: V.rally, ss: 4.2, grade: 'cinema' },
  { type: 'vid', beats: 2, src: V.mtb, ss: 5.5, grade: 'cinema' },

  // Shutter beat hits (6 beats)
  { type: 'vid', beats: 1, src: V.boss, ss: 8.0, grade: 'cinema', dip: true },
  { type: 'vid', beats: 1, src: V.mud, ss: 38.0, grade: 'cinema' },
  { type: 'vid', beats: 1, src: V.fps, ss: 15.0, grade: 'cinema', dip: true },
  { type: 'vid', beats: 1, src: V.rally, ss: 11.2, grade: 'cinema' },
  { type: 'vid', beats: 1, src: V.mtb, ss: 13.0, grade: 'cinema', dip: true },
  { type: 'vid', beats: 1, src: V.boss, ss: 19.5, grade: 'cinema' },

  // Rapid climax sequence (4 beats = 8 half-beat full-bleed flashes)
  { type: 'vid', beats: 0.5, src: V.fps, ss: 10.0, grade: 'cinema' },
  { type: 'vid', beats: 0.5, src: V.rally, ss: 7.0, grade: 'cinema' },
  { type: 'vid', beats: 0.5, src: V.mud, ss: 50.0, grade: 'cinema' },
  { type: 'vid', beats: 0.5, src: V.mtb, ss: 17.5, grade: 'cinema' },
  { type: 'vid', beats: 0.5, src: V.boss, ss: 24.0, grade: 'cinema' },
  { type: 'vid', beats: 0.5, src: V.fps, ss: 24.0, grade: 'cinema' },
  { type: 'vid', beats: 0.5, src: V.rally, ss: 13.5, grade: 'cinema' },
  { type: 'vid', beats: 0.5, src: V.mud, ss: 62.0, grade: 'cinema' },

  // Dramatic breather hold (2 beats)
  { type: 'vid', beats: 2, src: V.mtb, ss: 8.5, grade: 'cinema', fadeOut: true },

  // Minimalist dark cinema end slate (5 beats = 2.38s)
  { type: 'end', beats: 5 },
];

const TOTAL_BEATS = TIMELINE.reduce((sum, s) => sum + s.beats, 0);
const TOTAL_SEC = TOTAL_BEATS * BEAT;

// Moody deep 808 sub + cinematic pad pulse @ 126 BPM (zero copyright)
function generateCinemaWav(outPath, durationSec) {
  const sr = 44100;
  const n = Math.ceil(durationSec * sr);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const subNotes = [41.2, 41.2, 49.0, 36.71, 41.2, 41.2, 55.0, 49.0]; // E1 moody progression

  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const bp = t / BEAT;
    const bi = Math.floor(bp);
    const bt = bp - bi;
    const bts = bt * BEAT;

    const isOutro = bi >= TOTAL_BEATS - 5;
    const isClimax = bi >= 15 && bi < 19;
    let sl = 0;
    let srVal = 0;

    // Deep atmospheric low drone throughout
    const droneFreq = subNotes[Math.floor(bp / 2) % subNotes.length] * 2;
    const droneEnv = isOutro ? Math.max(0, 1 - (bp - (TOTAL_BEATS - 5)) / 5) : 1;
    const drone = (Math.sin(2 * Math.PI * droneFreq * t) * 0.11 + Math.sin(2 * Math.PI * (droneFreq * 1.501) * t) * 0.06) * droneEnv;
    sl += drone; srVal += drone;

    // Booming cinematic 808 hit on every downbeat / climax beat
    if (!isOutro && (bi % 2 === 0 || isClimax)) {
      const f808 = subNotes[Math.floor(bp / 2) % subNotes.length] + 95 * Math.exp(-bts * 22);
      const env808 = Math.exp(-bts * 4.5);
      const hit = Math.tanh(Math.sin(2 * Math.PI * f808 * bts) * 1.8) * env808 * 0.72;
      sl += hit; srVal += hit;
    }

    // Crisp dark ticking trap hi-hats during middle/climax
    if (bi >= 3 && !isOutro) {
      const tickStep = isClimax ? 4 : 2;
      const tb = (bp * tickStep) % 1;
      const ts = tb * (BEAT / tickStep);
      const hat = (Math.random() * 2 - 1) * Math.exp(-ts * 55) * (isClimax ? 0.2 : 0.12);
      sl += hat * 0.9; srVal += hat * 1.1;
    }

    // Subtle crisp snare rim on beats 2 & 4
    if (bi >= 9 && !isOutro && bi % 2 === 1) {
      const rim = ((Math.random() * 2 - 1) * 0.45 + Math.sin(2 * Math.PI * 240 * bts) * 0.35) * Math.exp(-bts * 28) * 0.3;
      sl += rim; srVal += rim;
    }

    // Clean final shimmer chord fade on end slate
    if (isOutro) {
      const ot = (bp - (TOTAL_BEATS - 5)) * BEAT;
      const fade = Math.max(0, 1 - ot / (5 * BEAT));
      const pad = (Math.sin(2 * Math.PI * 164.81 * t) + Math.sin(2 * Math.PI * 246.94 * t) + Math.sin(2 * Math.PI * 329.63 * t)) * 0.09 * fade;
      sl += pad; srVal += pad;
    }

    L[i] = Math.max(-0.95, Math.min(0.95, sl * 0.85));
    R[i] = Math.max(-0.95, Math.min(0.95, srVal * 0.85));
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
      body{width:${W}px;height:${H}px;background:#050507;color:#f5f5f7;font-family:'Segoe UI',Helvetica,Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:80px}
      .wrap{display:flex;flex-direction:column;align-items:center;gap:34px}
      .eyebrow{font-size:28px;font-weight:500;letter-spacing:.34em;text-transform:uppercase;color:rgba(245,245,247,.52)}
      .title{font-size:78px;font-weight:300;letter-spacing:-.02em;line-height:1.1}
      .title strong{font-weight:700;color:#ffffff}
      .line{width:110px;height:2px;background:rgba(255,255,255,.32)}
      .url{font-size:64px;font-weight:600;letter-spacing:-.01em;color:#ffffff;padding:18px 42px;border:2px solid rgba(255,255,255,.28);border-radius:999px}
      .free{font-size:30px;color:rgba(245,245,247,.55);letter-spacing:.08em}
    </style></head><body><div class="wrap">
      <div class="eyebrow">Play free in your tab</div>
      <div class="title">Browser Game <strong>Store</strong></div>
      <div class="line"></div>
      <div class="url">browsergame.store</div>
      <div class="free">No downloads. No installs.</div>
    </div></body></html>`;
  }

  return `<!doctype html><html><head><style>
    *{box-sizing:border-box;margin:0}
    body{width:${W}px;height:${H}px;background:#050507;color:#ffffff;font-family:'Segoe UI',Helvetica,Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:80px}
    .wrap{display:flex;flex-direction:column;align-items:center;gap:24px}
    .big{font-size:96px;font-weight:600;letter-spacing:-.035em;line-height:1.05}
    .sub{font-size:44px;font-weight:400;color:rgba(255,255,255,.6);letter-spacing:-.01em}
  </style></head><body><div class="wrap">
    <div class="big">${s.text}</div>
    <div class="sub">${s.sub}</div>
  </div></body></html>`;
}

(async () => {
  console.log(`Rendering dark cinema 9:16 teaser (${TOTAL_BEATS} beats = ${TOTAL_SEC.toFixed(2)}s)...`);
  const wavPath = path.join(WORK_DIR, 'cinema-126bpm.wav');
  generateCinemaWav(wavPath, TOTAL_SEC);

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
      const fade = s.type === 'end' ? ',fade=t=in:st=0:d=0.35' : '';
      execFileSync(
        'ffmpeg',
        ['-y', '-loop', '1', '-i', png, '-t', dur.toFixed(4), '-r', String(FPS), '-vf', `format=yuv420p${fade}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-an', segMp4],
        { stdio: 'ignore' }
      );
    } else {
      // Edge-to-edge full-bleed 9:16 gameplay with subtle theatrical color grade
      const extras = [
        s.dip ? 'fade=t=in:st=0:d=0.09' : '',
        s.fadeOut ? `fade=t=out:st=${Math.max(0.1, dur - 0.35).toFixed(3)}:d=0.35` : '',
      ].filter(Boolean).join(',');

      const vf = [
        `scale=${W}:${H}:force_original_aspect_ratio=increase`,
        `crop=${W}:${H}`,
        `eq=contrast=1.14:saturation=1.12:brightness=-0.03`,
        `vignette=PI/4.5`,
        extras,
        `format=yuv420p`,
      ].filter(Boolean).join(',');

      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-ss', String(s.ss),
          '-t', dur.toFixed(4),
          '-i', s.src,
          '-vf', vf,
          '-r', String(FPS),
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19',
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
