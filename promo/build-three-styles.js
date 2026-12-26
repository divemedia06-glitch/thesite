/* ==========================================================================
   Browser Game Store — 3 Distinct 9:16 Vertical Promo Styles
   1. Retro Arcade / Neon VHS   -> 140 BPM (12.00s)
   2. Clean Swiss Editorial     -> 118 BPM (12.20s)
   3. Hyper Drum & Bass         -> 174 BPM (12.41s)
   All clean: zero mid-video captions, no BPM text, no credit line.
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const W = 1080;
const H = 1920;
const FPS = 30;
const PROMO_DIR = __dirname;
const VIDEOS_DIR = path.join(PROMO_DIR, '..', 'videos');
const WORK_ROOT = path.join(PROMO_DIR, '_work_multi');
fs.mkdirSync(WORK_ROOT, { recursive: true });

const V = {
  fps: path.join(VIDEOS_DIR, '001-9bd0b3e7e28d330f16c523c6adc34b71.mp4'),
  rally: path.join(VIDEOS_DIR, '002-8d3a593a9f1906d149c54993c9112178.mp4'),
  boss: path.join(VIDEOS_DIR, '003-77985be1a7e9d0d75e27c32750ed4474.mp4'),
  mtb: path.join(VIDEOS_DIR, '004-adfa43c76c64c9d181e0f79ab5f45938.mp4'),
  mud: path.join(VIDEOS_DIR, 'Mindblown____-_Opus_5.6_x_Three.js_just_built_a_full_off-road_game_No_Unreal._No_do_XXPfS4.mp4'),
};

function writeWav(outPath, sr, L, R) {
  const n = L.length;
  const dataLen = n * 4;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataLen, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36);
  buf.writeUInt32LE(dataLen, 40);
  let off = 44;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-0.95, Math.min(0.95, L[i])) * 32767), off);
    buf.writeInt16LE(Math.round(Math.max(-0.95, Math.min(0.95, R[i])) * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(outPath, buf);
}

// Style 1 audio: 140 BPM Retro Synthwave / Arcade
function synthArcade140(outPath, dur) {
  const sr = 44100, n = Math.ceil(dur * sr), beat = 60 / 140;
  const L = new Float32Array(n), R = new Float32Array(n);
  const bass = [65.41, 65.41, 77.78, 87.31, 65.41, 65.41, 98.0, 87.31];
  const lead = [523.25, 622.25, 783.99, 622.25, 587.33, 783.99, 932.33, 783.99];
  for (let i = 0; i < n; i++) {
    const t = i / sr, bp = t / beat, bi = Math.floor(bp), bt = bp - bi, bts = bt * beat;
    const outro = bp >= 22;
    let s = 0;
    if (!outro) {
      s += Math.sin(2 * Math.PI * (50 + 160 * Math.exp(-bts * 32)) * bts) * Math.exp(-bts * 15) * 0.78;
      if (bi % 2 === 1) s += ((Math.random() * 2 - 1) * 0.65) * Math.exp(-bts * 26) * 0.42;
      if (bt > 0.48 && bt < 0.7) s += (Math.random() * 2 - 1) * Math.exp(-((bt - 0.48) * beat) * 35) * 0.2;
      const bf = bass[Math.floor(bp / 2) % bass.length];
      s += Math.tanh(Math.sin(2 * Math.PI * bf * t) * 2.2) * 0.26 * Math.min(1, bt * 3);
      const step = Math.floor(bp * 2);
      const st = ((bp * 2) % 1) * (beat / 2);
      s += Math.sin(2 * Math.PI * lead[step % lead.length] * t) * Math.exp(-st * 18) * 0.16;
    } else {
      const f = Math.max(0, 1 - (bp - 22) / 6);
      s += (Math.sin(2 * Math.PI * 261.63 * t) + Math.sin(2 * Math.PI * 311.13 * t) + Math.sin(2 * Math.PI * 392.0 * t)) * 0.1 * f;
    }
    L[i] = s * 0.85; R[i] = s * 0.85;
  }
  writeWav(outPath, sr, L, R);
}

// Style 2 audio: 118 BPM Warm Swiss / Nu-Disco Groove
function synthEditorial118(outPath, dur) {
  const sr = 44100, n = Math.ceil(dur * sr), beat = 60 / 118;
  const L = new Float32Array(n), R = new Float32Array(n);
  const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]];
  for (let i = 0; i < n; i++) {
    const t = i / sr, bp = t / beat, bi = Math.floor(bp), bt = bp - bi, bts = bt * beat;
    const outro = bp >= 19;
    let s = 0;
    const ch = chords[Math.floor(bp / 4) % chords.length];
    const chEnv = outro ? Math.max(0, 1 - (bp - 19) / 5) : 0.7 + 0.3 * Math.min(1, bt * 2.5);
    s += (Math.sin(2 * Math.PI * ch[0] * t) + Math.sin(2 * Math.PI * ch[1] * t) + Math.sin(2 * Math.PI * ch[2] * t)) * 0.08 * chEnv;
    if (!outro) {
      s += Math.sin(2 * Math.PI * (52 + 95 * Math.exp(-bts * 22)) * bts) * Math.exp(-bts * 12) * 0.62;
      if (bt > 0.49 && bt < 0.65) s += (Math.random() * 2 - 1) * Math.exp(-((bt - 0.49) * beat) * 42) * 0.14;
      const b = Math.sin(2 * Math.PI * (ch[0] / 2) * t) * Math.exp(-bts * 4.5) * 0.28;
      s += b;
    }
    L[i] = s * 0.85; R[i] = s * 0.85;
  }
  writeWav(outPath, sr, L, R);
}

// Style 3 audio: 174 BPM Hyper Drum & Bass
function synthDnb174(outPath, dur) {
  const sr = 44100, n = Math.ceil(dur * sr), beat = 60 / 174;
  const L = new Float32Array(n), R = new Float32Array(n);
  const reese = [46.25, 46.25, 55.0, 41.2];
  for (let i = 0; i < n; i++) {
    const t = i / sr, bp = t / beat, bi = Math.floor(bp), bt = bp - bi, bts = bt * beat;
    const barPos = bp % 4;
    const outro = bp >= 29;
    let s = 0;
    if (!outro) {
      // Classic DnB two-step kick on 0 and 2.5
      if (Math.floor(barPos * 2) === 0 || Math.floor(barPos * 2) === 5) {
        const kt = ((barPos * 2) % 1) * (beat / 2);
        s += Math.sin(2 * Math.PI * (48 + 165 * Math.exp(-kt * 36)) * kt) * Math.exp(-kt * 16) * 0.86;
      }
      // Crisp DnB snare on 1 and 3
      if (Math.floor(barPos) === 1 || Math.floor(barPos) === 3) {
        s += ((Math.random() * 2 - 1) * 0.8 + Math.sin(2 * Math.PI * 210 * bts) * 0.35) * Math.exp(-bts * 26) * 0.56;
      }
      // Fast 16th hi-hats
      const ht = ((bp * 2) % 1) * (beat / 2);
      s += (Math.random() * 2 - 1) * Math.exp(-ht * 42) * 0.16;
      // Heavy detuned reese bass
      const rf = reese[Math.floor(bp / 4) % reese.length];
      s += Math.tanh((Math.sin(2 * Math.PI * rf * t) + Math.sin(2 * Math.PI * (rf * 1.01) * t)) * 1.8) * 0.25;
    } else {
      const f = Math.max(0, 1 - (bp - 29) / 7);
      s += Math.sin(2 * Math.PI * 92.5 * t) * 0.18 * f;
    }
    L[i] = s * 0.85; R[i] = s * 0.85;
  }
  writeWav(outPath, sr, L, R);
}

const STYLES = [
  {
    key: 'retro-arcade',
    bpm: 140,
    outFile: 'browsergame-store-retro-arcade.mp4',
    synth: synthArcade140,
    timeline: [
      { type: 'card', beats: 2, title: 'NO INSTALLS', sub: 'JUST PLAY' },
      { type: 'vid', beats: 2, src: V.fps, ss: 5.0 },
      { type: 'vid', beats: 2, src: V.rally, ss: 4.5 },
      { type: 'vid', beats: 2, src: V.mtb, ss: 5.0 },
      { type: 'vid', beats: 2, src: V.mud, ss: 15.0 },
      { type: 'vid', beats: 1, src: V.boss, ss: 7.5 },
      { type: 'vid', beats: 1, src: V.fps, ss: 13.5 },
      { type: 'vid', beats: 1, src: V.rally, ss: 10.5 },
      { type: 'vid', beats: 1, src: V.mtb, ss: 11.5 },
      { type: 'vid', beats: 1, src: V.mud, ss: 34.0 },
      { type: 'vid', beats: 1, src: V.boss, ss: 19.0 },
      { type: 'vid', beats: 0.5, src: V.rally, ss: 6.0 },
      { type: 'vid', beats: 0.5, src: V.fps, ss: 9.0 },
      { type: 'vid', beats: 0.5, src: V.mtb, ss: 15.5 },
      { type: 'vid', beats: 0.5, src: V.mud, ss: 48.0 },
      { type: 'vid', beats: 0.5, src: V.boss, ss: 13.5 },
      { type: 'vid', beats: 0.5, src: V.rally, ss: 13.2 },
      { type: 'vid', beats: 0.5, src: V.fps, ss: 22.5 },
      { type: 'vid', beats: 0.5, src: V.mud, ss: 60.0 },
      { type: 'vid', beats: 2, src: V.mtb, ss: 7.8 },
      { type: 'end', beats: 6 },
    ],
    cardHtml: (s) => s.type === 'end'
      ? `<html><body style="margin:0;width:${W}px;height:${H}px;background:#0d0221;background-image:repeating-linear-gradient(0deg,rgba(0,255,255,.06) 0,rgba(0,255,255,.06) 2px,transparent 2px,transparent 8px);color:#fff;font-family:'Courier New',monospace;display:flex;align-items:center;justify-content:center;text-align:center"><div><div style="font-size:32px;color:#00f5ff;letter-spacing:.2em;margin-bottom:28px">INSERT COIN: $0.00</div><div style="font-size:84px;font-weight:900;text-shadow:6px 0 #ff2a85,-6px 0 #00f5ff;margin-bottom:44px">Browser Game Store</div><div style="font-size:60px;font-weight:900;color:#0d0221;background:#00f5ff;padding:24px 48px;border:6px solid #fff;box-shadow:10px 10px 0 #ff2a85;display:inline-block">browsergame.store</div></div></body></html>`
      : `<html><body style="margin:0;width:${W}px;height:${H}px;background:#0d0221;background-image:repeating-linear-gradient(0deg,rgba(255,42,133,.08) 0,rgba(255,42,133,.08) 2px,transparent 2px,transparent 8px);color:#fff;font-family:'Courier New',monospace;display:flex;align-items:center;justify-content:center;text-align:center"><div><div style="font-size:112px;font-weight:900;text-shadow:7px 0 #ff2a85,-7px 0 #00f5ff">${s.title}</div><div style="font-size:52px;color:#00f5ff;margin-top:26px;letter-spacing:.2em">${s.sub}</div></div></body></html>`,
    vidFilter: () => `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},eq=contrast=1.18:saturation=1.35,drawgrid=w=iw:h=6:t=1:c=black@0.18,format=yuv420p`,
  },
  {
    key: 'editorial-swiss',
    bpm: 118,
    outFile: 'browsergame-store-editorial-swiss.mp4',
    synth: synthEditorial118,
    timeline: [
      { type: 'card', beats: 2, title: 'Play in the browser.', sub: 'Nothing to install.' },
      { type: 'vid', beats: 3, src: V.mud, ss: 16.0 },
      { type: 'vid', beats: 3, src: V.mtb, ss: 5.5 },
      { type: 'vid', beats: 3, src: V.rally, ss: 4.5 },
      { type: 'vid', beats: 3, src: V.fps, ss: 6.0 },
      { type: 'vid', beats: 2, src: V.boss, ss: 9.0 },
      { type: 'vid', beats: 3, src: V.mud, ss: 42.0 },
      { type: 'end', beats: 5 },
    ],
    cardHtml: (s) => s.type === 'end'
      ? `<html><body style="margin:0;width:${W}px;height:${H}px;background:#faf9f6;color:#111111;font-family:'Segoe UI',Helvetica,Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:80px"><div><div style="font-size:28px;font-weight:600;color:#666;letter-spacing:.18em;text-transform:uppercase;margin-bottom:26px">Free browser games</div><div style="font-size:90px;font-weight:700;letter-spacing:-.04em;margin-bottom:44px">Browser Game Store</div><div style="font-size:58px;font-weight:600;color:#fff;background:#111;padding:24px 52px;border-radius:999px;display:inline-block">browsergame.store</div></div></body></html>`
      : `<html><body style="margin:0;width:${W}px;height:${H}px;background:#faf9f6;color:#111111;font-family:'Segoe UI',Helvetica,Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:80px"><div><div style="font-size:92px;font-weight:700;letter-spacing:-.04em;line-height:1.05">${s.title}</div><div style="font-size:44px;color:#666;margin-top:20px">${s.sub}</div></div></body></html>`,
    // Clean white editorial gallery frame
    complexFilter: () => [
      `color=c=0xfaf9f6:s=${W}x${H}[bg]`,
      `[0:v]scale=940:940:force_original_aspect_ratio=increase,crop=940:940[fg]`,
      `[bg][fg]overlay=70:490,format=yuv420p[out]`,
    ].join(';'),
  },
  {
    key: 'hyper-dnb',
    bpm: 174,
    outFile: 'browsergame-store-hyper-dnb.mp4',
    synth: synthDnb174,
    timeline: [
      { type: 'card', beats: 2, title: 'NO DOWNLOAD.', sub: 'OPEN. PLAY.' },
      { type: 'vid', beats: 2, src: V.fps, ss: 5.5 },
      { type: 'vid', beats: 2, src: V.rally, ss: 4.5 },
      { type: 'vid', beats: 2, src: V.mtb, ss: 5.5 },
      { type: 'vid', beats: 1, src: V.mud, ss: 18.0 },
      { type: 'vid', beats: 1, src: V.boss, ss: 8.5 },
      { type: 'vid', beats: 1, src: V.fps, ss: 12.5 },
      { type: 'vid', beats: 1, src: V.rally, ss: 9.5 },
      { type: 'vid', beats: 1, src: V.mtb, ss: 13.0 },
      { type: 'vid', beats: 1, src: V.mud, ss: 36.0 },
      { type: 'vid', beats: 1, src: V.boss, ss: 16.0 },
      { type: 'vid', beats: 1, src: V.fps, ss: 18.0 },
      { type: 'vid', beats: 1, src: V.rally, ss: 12.5 },
      { type: 'vid', beats: 1, src: V.mtb, ss: 17.0 },
      { type: 'vid', beats: 1, src: V.mud, ss: 54.0 },
      { type: 'vid', beats: 1, src: V.fps, ss: 25.0 },
      { type: 'vid', beats: 1, src: V.boss, ss: 22.0 },
      { type: 'vid', beats: 1, src: V.rally, ss: 6.5 },
      { type: 'vid', beats: 1, src: V.mtb, ss: 9.0 },
      { type: 'vid', beats: 1, src: V.mud, ss: 44.0 },
      { type: 'vid', beats: 2, src: V.fps, ss: 10.0 },
      { type: 'vid', beats: 3, src: V.rally, ss: 7.5 },
      { type: 'end', beats: 7 },
    ],
    cardHtml: (s) => s.type === 'end'
      ? `<html><body style="margin:0;width:${W}px;height:${H}px;background:#0a0a0a;color:#e5ff00;font-family:'Segoe UI',Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:60px"><div><div style="font-size:96px;font-weight:900;letter-spacing:-.04em;color:#fff;margin-bottom:36px">Browser Game<br>Store</div><div style="font-size:66px;font-weight:900;background:#e5ff00;color:#0a0a0a;padding:24px 50px;display:inline-block">browsergame.store</div></div></body></html>`
      : `<html><body style="margin:0;width:${W}px;height:${H}px;background:#e5ff00;color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:60px"><div><div style="font-size:128px;font-weight:900;letter-spacing:-.05em;line-height:.95">${s.title}</div><div style="font-size:52px;font-weight:800;margin-top:26px">${s.sub}</div></div></body></html>`,
    vidFilter: () => `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},eq=contrast=1.24:saturation=1.25:brightness=0.02,unsharp=5:5:0.9,format=yuv420p`,
  },
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', `--window-size=${W},${H}`],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });

  for (const st of STYLES) {
    const dir = path.join(WORK_ROOT, st.key);
    fs.mkdirSync(dir, { recursive: true });
    const beat = 60 / st.bpm;
    const totalBeats = st.timeline.reduce((a, b) => a + b.beats, 0);
    const totalSec = totalBeats * beat;
    const wav = path.join(dir, 'audio.wav');
    st.synth(wav, totalSec);

    console.log(`\n=== Rendering ${st.key} (${st.bpm} BPM, ${totalSec.toFixed(2)}s) ===`);
    const segs = [];
    for (let i = 0; i < st.timeline.length; i++) {
      const s = st.timeline[i];
      const dur = s.beats * beat;
      const segMp4 = path.join(dir, `seg_${String(i).padStart(2, '0')}.mp4`);
      if (s.type === 'card' || s.type === 'end') {
        const png = path.join(dir, `card_${i}.png`);
        await page.setContent(st.cardHtml(s), { waitUntil: 'load' });
        await page.screenshot({ path: png, type: 'png' });
        execFileSync('ffmpeg', ['-y', '-loop', '1', '-i', png, '-t', dur.toFixed(4), '-r', String(FPS), '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-an', segMp4], { stdio: 'ignore' });
      } else if (st.complexFilter) {
        execFileSync('ffmpeg', ['-y', '-ss', String(s.ss), '-t', dur.toFixed(4), '-i', s.src, '-filter_complex', st.complexFilter(), '-map', '[out]', '-t', dur.toFixed(4), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-an', segMp4], { stdio: 'ignore' });
      } else {
        execFileSync('ffmpeg', ['-y', '-ss', String(s.ss), '-t', dur.toFixed(4), '-i', s.src, '-vf', st.vidFilter(), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-an', segMp4], { stdio: 'ignore' });
      }
      segs.push(segMp4);
      process.stdout.write(`[${i + 1}/${st.timeline.length}] `);
    }

    const concat = path.join(dir, 'concat.txt');
    fs.writeFileSync(concat, segs.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
    const outPath = path.join(PROMO_DIR, st.outFile);
    execFileSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', concat, '-i', wav, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outPath], { stdio: 'ignore' });
    const mb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
    console.log(`\nDONE: ${st.outFile} | ${mb} MB | ${totalSec.toFixed(2)}s | ${st.bpm} BPM`);
  }

  await browser.close();
  console.log('\nALL 3 STYLES COMPLETE!');
})();
