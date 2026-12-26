/* ==========================================================================
   Browser Game Store — Exact 132 BPM Match-Cut Promo Montage Builder
   Uses Puppeteer + Edge (for crisp Loopsii-styled HTML/CSS motion cards &
   kinetic lower-thirds) + pure JS 132.00 BPM synth soundtrack + FFmpeg!

   Drop any real gameplay videos (.mp4/.webm/.mov) into promo/clips/
   to automatically splice them into the beat-synced montage.
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BPM = 132;
const BEAT = 60 / BPM; // 0.454545... s per beat
const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const PROMO_DIR = __dirname;
const SCREENS_DIR = path.join(PROMO_DIR, '..', 'public', 'screens');
const WORK_DIR = path.join(PROMO_DIR, '_work');
const OUT_MP4 = path.join(PROMO_DIR, 'browsergame-store-132bpm.mp4');

fs.mkdirSync(WORK_DIR, { recursive: true });

// 132 BPM storyboard (total: 44 beats = 20.00 seconds!)
const SHOT_LIST = [
  // Intro (4 beats = 1.82s)
  { type: 'card', beats: 2, bg: '#1c1c1a', fg: '#c4f041', kicker: 'STOP DOWNLOADING', big: 'PLAY IN A TAB.', sub: '17 FREE BROWSER GAMES' },
  { type: 'card', beats: 1, bg: '#c4f041', fg: '#1c1c1a', kicker: 'ZERO INSTALLS', big: '132 BPM', sub: 'INSTANT LAUNCH' },
  { type: 'card', beats: 1, bg: '#5b4bff', fg: '#ffffff', kicker: 'WEBGL · THREE.JS · WEBGPU', big: 'LET’S GO.', sub: 'browsergame.store' },

  // Hero racing opener (8 beats = 3.64s) — matches new games requested!
  { type: 'shot', beats: 2, img: 'mud-wheels.png', title: 'Mud Wheels', tag: '4x4 OFF-ROAD', accent: '#c4f041', zoom: [1.0, 1.09] },
  { type: 'shot', beats: 2, img: 'downhill-mtb.png', title: 'Downhill MTB', tag: 'THREE.JS RACING', accent: '#5b4bff', zoom: [1.02, 1.12] },
  { type: 'shot', beats: 2, img: 'sakura-touge.png', title: 'Sakura Touge', tag: 'ONLINE DRIFT', accent: '#ff5c72', zoom: [1.0, 1.1] },
  { type: 'shot', beats: 2, img: 'open-racer.png', title: 'Open Racer GT3', tag: 'PORTIMÃO SIM', accent: '#c4f041', zoom: [1.03, 1.11] },

  // Rapid 1-beat match cuts (8 beats = 3.64s)
  { type: 'shot', beats: 1, img: '1300rally.png', title: '1300Rally', tag: 'RALLY', accent: '#c4f041', zoom: [1.0, 1.07] },
  { type: 'shot', beats: 1, img: 'yum-cha-rumble.png', title: 'Yum Cha Rumble', tag: 'MULTIPLAYER', accent: '#ff5c72', zoom: [1.04, 1.12] },
  { type: 'shot', beats: 1, img: 'jalur.png', title: 'Jalur', tag: 'BOAT RACE', accent: '#c4f041', zoom: [1.0, 1.08] },
  { type: 'shot', beats: 1, img: 'krillion.png', title: 'Krillion', tag: 'DAILY DIVE', accent: '#5b4bff', zoom: [1.02, 1.1] },
  { type: 'shot', beats: 1, img: 'overtime-brawl.png', title: 'Overtime Brawl', tag: 'ARCADE', accent: '#ff5c72', zoom: [1.0, 1.09] },
  { type: 'shot', beats: 1, img: 'medieval-knight-pov.png', title: 'Through the Slits', tag: 'THREE.JS POV', accent: '#c4f041', zoom: [1.04, 1.13] },
  { type: 'shot', beats: 1, img: 'bodycam.png', title: 'Sanatorium', tag: 'BODYCAM HORROR', accent: '#ff5c72', zoom: [1.0, 1.1] },
  { type: 'shot', beats: 1, img: 'motion-lab-3d.png', title: 'Motion Lab 3D', tag: 'PHYSICS', accent: '#5b4bff', zoom: [1.02, 1.11] },

  // Mid break kinetic card (2 beats)
  { type: 'card', beats: 2, bg: '#f2f2ed', fg: '#1c1c1a', kicker: 'NO ACCOUNTS · NO FEES', big: 'ALL FREE.', sub: 'CLICK. LAUNCH. RACE.' },

  // Drop half-beat smash cuts (6 beats = 12 cuts × 0.227s!)
  { type: 'shot', beats: 0.5, img: 'thinair.png', title: 'Thin Air', tag: 'WEBGPU', accent: '#c4f041', zoom: [1.0, 1.12], flash: true },
  { type: 'shot', beats: 0.5, img: 'mud-wheels.png', title: 'Mud Wheels', tag: '4x4', accent: '#5b4bff', zoom: [1.05, 1.16] },
  { type: 'shot', beats: 0.5, img: 'reef.png', title: 'Reef', tag: '3D WORLD', accent: '#c4f041', zoom: [1.0, 1.1] },
  { type: 'shot', beats: 0.5, img: 'downhill-mtb.png', title: 'Downhill MTB', tag: 'MTB', accent: '#ff5c72', zoom: [1.06, 1.16], flash: true },
  { type: 'shot', beats: 0.5, img: 'wreckchair.png', title: 'Wreckchair', tag: 'CHAOS', accent: '#c4f041', zoom: [1.0, 1.12] },
  { type: 'shot', beats: 0.5, img: 'open-racer.png', title: 'Open Racer', tag: 'GT3', accent: '#5b4bff', zoom: [1.06, 1.16] },
  { type: 'shot', beats: 0.5, img: 'yum-cha-rumble.png', title: 'Yum Cha', tag: 'BRAWL', accent: '#c4f041', zoom: [1.0, 1.12], flash: true },
  { type: 'shot', beats: 0.5, img: '1300rally.png', title: '1300Rally', tag: 'RALLY', accent: '#ff5c72', zoom: [1.05, 1.15] },
  { type: 'shot', beats: 0.5, img: 'jalur.png', title: 'Jalur', tag: 'RHYTHM', accent: '#c4f041', zoom: [1.0, 1.12] },
  { type: 'shot', beats: 0.5, img: 'overtime-brawl.png', title: 'Overtime', tag: 'FIGHT', accent: '#5b4bff', zoom: [1.06, 1.16], flash: true },
  { type: 'shot', beats: 0.5, img: 'krillion.png', title: 'Krillion', tag: 'DAILY', accent: '#c4f041', zoom: [1.0, 1.1] },
  { type: 'shot', beats: 0.5, img: 'motion-lab-3d.png', title: 'Motion Lab', tag: 'ROBOTS', accent: '#ff5c72', zoom: [1.06, 1.16] },

  // Final breather hero showcase (4 beats)
  { type: 'shot', beats: 2, img: 'sakura-touge.png', title: 'Play All 17 Games', tag: 'FREE IN BROWSER', accent: '#c4f041', zoom: [1.0, 1.06] },
  { type: 'shot', beats: 2, img: 'mud-wheels.png', title: 'New Releases Daily', tag: 'NO DOWNLOAD', accent: '#5b4bff', zoom: [1.0, 1.06] },

  // Final CTA end slate (8 beats = 3.64s)
  { type: 'end', beats: 8 },
];

const TOTAL_BEATS = SHOT_LIST.reduce((acc, s) => acc + s.beats, 0);
const TOTAL_SECONDS = TOTAL_BEATS * BEAT;

// 1. Synthesize exact 132.00 BPM electronic house beat WAV (44.1kHz stereo PCM)
function generateBeatWav(outPath, durationSec) {
  const sr = 44100;
  const numSamples = Math.ceil(durationSec * sr);
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  const bassNotes = [55, 55, 65.41, 73.42, 55, 55, 82.41, 73.42]; // A1 groove
  const arpNotes = [440, 523.25, 659.25, 523.25, 440, 659.25, 783.99, 659.25];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sr;
    const beatPos = t / BEAT;
    const beatIndex = Math.floor(beatPos);
    const bt = beatPos - beatIndex; // 0..1 inside beat
    const btSec = bt * BEAT;

    let sampleL = 0;
    let sampleR = 0;

    // Kick drum on every beat (punchy pitch-drop sine)
    const isDrop = beatIndex >= 4 && beatIndex < TOTAL_BEATS - 8;
    const isIntro = beatIndex < 4;
    const isClimax = beatIndex >= 22 && beatIndex < 28;

    if (beatIndex < TOTAL_BEATS - 2) {
      const kickEnv = Math.exp(-btSec * (isIntro ? 18 : 13));
      const kickFreq = 48 + 135 * Math.exp(-btSec * 28);
      const kick = Math.sin(2 * Math.PI * kickFreq * btSec) * kickEnv * (isIntro ? 0.55 : 0.9);
      sampleL += kick;
      sampleR += kick;
    }

    // Crisp offbeat open hi-hat
    if (isDrop && bt > 0.48 && bt < 0.72) {
      const ht = (bt - 0.48) * BEAT;
      const noise = (Math.random() * 2 - 1) * Math.exp(-ht * 30) * 0.24;
      sampleL += noise * 0.95;
      sampleR += noise * 1.05;
    }

    // Snare/clap on beats 2 & 4 (odd indices)
    if (isDrop && beatIndex % 2 === 1) {
      const clapEnv = Math.exp(-btSec * 24);
      const clap = ((Math.random() * 2 - 1) * 0.7 + Math.sin(2 * Math.PI * 185 * btSec) * 0.3) * clapEnv * 0.42;
      sampleL += clap;
      sampleR += clap;
    }

    // Rolling sidechained bassline
    if (isDrop) {
      const bFreq = bassNotes[Math.floor(beatPos / 2) % bassNotes.length];
      const sidechain = Math.min(1, bt * 2.4);
      const bass = Math.tanh(Math.sin(2 * Math.PI * bFreq * t) * 1.9) * sidechain * 0.3;
      sampleL += bass;
      sampleR += bass;
    }

    // Bright arcade synth arp during drop / climax
    if (isDrop || isClimax) {
      const stepIdx = Math.floor(beatPos * 2);
      const st = (beatPos * 2 - stepIdx) * (BEAT / 2);
      const aFreq = arpNotes[stepIdx % arpNotes.length] * (isClimax ? 2 : 1);
      const aEnv = Math.exp(-st * 16) * (isClimax ? 0.22 : 0.14);
      const arp = Math.sin(2 * Math.PI * aFreq * t) * aEnv;
      const pan = stepIdx % 2 === 0 ? 0.75 : 0.25;
      sampleL += arp * (1 - pan * 0.45);
      sampleR += arp * (0.55 + pan * 0.45);
    }

    // Final chord swell on outro
    if (beatIndex >= TOTAL_BEATS - 8) {
      const ot = (beatPos - (TOTAL_BEATS - 8)) * BEAT;
      const fade = Math.max(0, 1 - ot / (8 * BEAT));
      const chord = (Math.sin(2 * Math.PI * 220 * t) + Math.sin(2 * Math.PI * 277.18 * t) + Math.sin(2 * Math.PI * 329.63 * t)) * 0.11 * fade;
      sampleL += chord;
      sampleR += chord;
    }

    // Soft limiter
    left[i] = Math.max(-0.96, Math.min(0.96, sampleL * 0.85));
    right[i] = Math.max(-0.96, Math.min(0.96, sampleR * 0.85));
  }

  // Write 16-bit PCM WAV
  const dataLen = numSamples * 4;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataLen, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataLen, 40);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    buf.writeInt16LE(Math.round(left[i] * 32767), off);
    buf.writeInt16LE(Math.round(right[i] * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(outPath, buf);
}

// 2. Render clean Loopsii-styled HTML frames for title/end/lower-third cards
function cardHtml(s) {
  if (s.type === 'end') {
    return `<!doctype html><html><head><style>
      *{box-sizing:border-box;margin:0}
      body{width:${WIDTH}px;height:${HEIGHT}px;background:#f2f2ed;background-image:radial-gradient(rgba(28,28,26,.12) 2px,transparent 2px);background-size:34px 34px;font-family:'Segoe UI',Arial,sans-serif;display:flex;align-items:center;justify-content:center;color:#1c1c1a;overflow:hidden}
      .wrap{text-align:center;display:flex;flex-direction:column;align-items:center;gap:28px}
      .pill{background:#c4f041;border:4px solid #1c1c1a;box-shadow:6px 6px 0 #1c1c1a;padding:12px 26px;border-radius:999px;font-size:26px;font-weight:800;letter-spacing:.08em}
      .title{font-size:96px;font-weight:900;letter-spacing:-.04em;line-height:1}
      .store{color:#5b4bff;background:#ece9ff;border:5px solid #5b4bff;padding:6px 26px 12px;border-radius:20px;display:inline-block}
      .url{background:#1c1c1a;color:#c4f041;border:4px solid #1c1c1a;box-shadow:10px 10px 0 #5b4bff;padding:24px 52px;border-radius:24px;font-size:66px;font-weight:900;letter-spacing:-.02em}
      .sub{font-size:30px;font-weight:700;color:#4c4c47}
    </style></head><body><div class="wrap">
      <div class="pill">PLAY ALL 17 GAMES FREE · ZERO DOWNLOADS</div>
      <div class="title">Browser Game <span class="store">Store</span></div>
      <div class="url">browsergame.store</div>
      <div class="sub">made by terminaLABS · terminalabs.live</div>
    </div></body></html>`;
  }

  return `<!doctype html><html><head><style>
    *{box-sizing:border-box;margin:0}
    body{width:${WIDTH}px;height:${HEIGHT}px;background:${s.bg};color:${s.fg};font-family:'Segoe UI',Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;overflow:hidden}
    .wrap{display:flex;flex-direction:column;align-items:center;gap:24px;padding:80px}
    .kicker{font-size:32px;font-weight:800;letter-spacing:.14em;opacity:.9;border:3px solid currentColor;padding:10px 26px;border-radius:999px}
    .big{font-size:150px;font-weight:900;letter-spacing:-.045em;line-height:.95}
    .sub{font-size:38px;font-weight:700;opacity:.85}
  </style></head><body><div class="wrap">
    <div class="kicker">${s.kicker}</div>
    <div class="big">${s.big}</div>
    <div class="sub">${s.sub}</div>
  </div></body></html>`;
}

function shotOverlayHtml(s, imgDataUrl) {
  return `<!doctype html><html><head><style>
    *{box-sizing:border-box;margin:0}
    body{width:${WIDTH}px;height:${HEIGHT}px;background:#1c1c1a;font-family:'Segoe UI',Arial,sans-serif;overflow:hidden;position:relative}
    img{width:100%;height:100%;object-fit:cover;display:block}
    .scrim{position:absolute;inset:0;background:linear-gradient(0deg,rgba(18,18,16,.72) 0%,rgba(18,18,16,0) 42%)}
    .hud{position:absolute;left:56px;bottom:52px;right:56px;display:flex;align-items:flex-end;justify-content:space-between}
    .card{display:inline-flex;align-items:center;gap:18px;background:#1c1c1a;border:4px solid #ffffff;box-shadow:8px 8px 0 ${s.accent};padding:16px 28px;border-radius:16px;color:#fff}
    .tag{background:${s.accent};color:#1c1c1a;font-size:20px;font-weight:900;letter-spacing:.08em;padding:6px 14px;border-radius:8px}
    .name{font-size:44px;font-weight:900;letter-spacing:-.02em}
    .url{background:#f2f2ed;color:#1c1c1a;border:4px solid #1c1c1a;padding:12px 24px;border-radius:999px;font-size:24px;font-weight:900}
    .flash{position:absolute;inset:0;background:${s.accent};opacity:${s.flash ? '0.18' : '0'}}
  </style></head><body>
    <img src="${imgDataUrl}" />
    <div class="scrim"></div>
    <div class="hud">
      <div class="card"><span class="tag">${s.tag}</span><span class="name">${s.title}</span></div>
      <div class="url">browsergame.store</div>
    </div>
    <div class="flash"></div>
  </body></html>`;
}

(async () => {
  console.log(`Rendering 132 BPM montage (${TOTAL_BEATS} beats = ${TOTAL_SECONDS.toFixed(2)}s)...`);
  const wavPath = path.join(WORK_DIR, 'beat-132bpm.wav');
  generateBeatWav(wavPath, TOTAL_SECONDS);

  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', `--window-size=${WIDTH},${HEIGHT}`],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });

  const segPaths = [];
  for (let i = 0; i < SHOT_LIST.length; i++) {
    const s = SHOT_LIST[i];
    const dur = s.beats * BEAT;
    const pngPath = path.join(WORK_DIR, `seg_${String(i).padStart(2, '0')}.png`);
    const mp4Path = path.join(WORK_DIR, `seg_${String(i).padStart(2, '0')}.mp4`);

    let html = '';
    if (s.type === 'card' || s.type === 'end') {
      html = cardHtml(s);
    } else {
      const imgFile = path.join(SCREENS_DIR, s.img);
      const b64 = fs.readFileSync(imgFile).toString('base64');
      html = shotOverlayHtml(s, `data:image/png;base64,${b64}`);
    }

    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: pngPath, type: 'png' });

    const frames = Math.max(2, Math.round(dur * FPS));
    const [z0, z1] = s.zoom || [1.0, 1.0];
    const vf =
      s.type === 'shot'
        ? `zoompan=z='${z0}+(${z1 - z0})*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${WIDTH}x${HEIGHT}:fps=${FPS},format=yuv420p`
        : `scale=${WIDTH}:${HEIGHT},format=yuv420p`;

    execFileSync(
      'ffmpeg',
      ['-y', '-loop', '1', '-i', pngPath, '-t', dur.toFixed(4), '-vf', vf, '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-an', mp4Path],
      { stdio: 'ignore' }
    );
    segPaths.push(mp4Path);
    process.stdout.write(`[${i + 1}/${SHOT_LIST.length}] `);
  }
  await browser.close();
  console.log('\nConcatenating segments + 132 BPM soundtrack...');

  const listFile = path.join(WORK_DIR, 'concat.txt');
  fs.writeFileSync(listFile, segPaths.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-f', 'concat', '-safe', '0', '-i', listFile,
      '-i', wavPath,
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k',
      '-shortest', '-movflags', '+faststart',
      OUT_MP4,
    ],
    { stdio: 'ignore' }
  );

  const sizeMb = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`DONE! Saved ${OUT_MP4} (${sizeMb} MB, ${TOTAL_SECONDS.toFixed(2)}s @ ${BPM} BPM)`);
})();
