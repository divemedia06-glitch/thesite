const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT_DIR = path.join(__dirname, '..', 'assets', 'screens');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SITES = [
  { id: 'sandwake', url: 'https://sandwake.apps.grok.bot/' },
  { id: 'krillion', url: 'https://krillion.io/' },
  { id: 'overtime-brawl', url: 'https://overtime-brawl.vercel.app/' },
  { id: '1300rally', url: 'https://1300rally.xyz/' },
  { id: 'yum-cha-rumble', url: 'https://arcade.goldy.xyz/games/yum-cha-rumble/' },
  { id: 'reef', url: 'https://reef.onyro.com/' },
  { id: 'medieval-knight-pov', url: 'https://skillbay.dev/demos/medieval-knight-pov-battle/' },
  { id: 'jalur', url: 'https://jalur.sonnylab.com/' },
  { id: 'bodycam', url: 'https://bodycam.chirostudio.xyz/' },
  { id: 'sakura-touge', url: 'https://sakura-touge.pages.dev/?v=2' },
  { id: 'open-racer', url: 'https://open-racer.com/sim' },
  { id: 'motion-lab-3d', url: 'https://motion-lab-3d.netlify.app/' },
  { id: 'thinair', url: 'https://thinair.hridya.tech/' },
  { id: 'dirty-horse', url: 'https://dirty-horse.apps.grok.bot/' },
  { id: 'wreckchair', url: 'https://wreckchair.vercel.app/' },
];

async function fetchMeta(site) {
  try {
    const res = await fetch(site.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    });
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i)
      || html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i)
      || html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']*)["']/i);
    return {
      id: site.id,
      url: site.url,
      status: res.status,
      title: titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '',
      description: descMatch ? descMatch[1].replace(/\s+/g, ' ').trim() : '',
    };
  } catch (err) {
    return { id: site.id, url: site.url, status: 0, title: '', description: '', error: err.message };
  }
}

function captureScreenshot(site) {
  return new Promise((resolve) => {
    const outPath = path.join(OUT_DIR, `${site.id}.png`);
    const userData = path.join(__dirname, '..', '.tmp_edge', site.id);
    fs.mkdirSync(userData, { recursive: true });
    const args = [
      '--headless=new',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--hide-scrollbars',
      '--window-size=1280,720',
      '--virtual-time-budget=9000',
      `--user-data-dir=${userData}`,
      `--screenshot=${outPath}`,
      site.url,
    ];
    execFile(EDGE, args, { timeout: 35000 }, (err) => {
      const ok = fs.existsSync(outPath) && fs.statSync(outPath).size > 2000;
      const size = fs.existsSync(outPath) ? fs.statSync(outPath).size : 0;
      resolve({ id: site.id, ok, size, err: err ? err.code || err.message : null });
    });
  });
}

async function runPool(items, limit, fn) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i]);
      console.log(`[${i + 1}/${items.length}]`, JSON.stringify(results[i]));
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

(async () => {
  console.log('--- Fetching metadata ---');
  const metas = await runPool(SITES, 5, fetchMeta);
  fs.writeFileSync(path.join(__dirname, 'meta.json'), JSON.stringify(metas, null, 2));

  console.log('--- Capturing screenshots (headless Edge) ---');
  const shots = await runPool(SITES, 3, captureScreenshot);
  fs.writeFileSync(path.join(__dirname, 'shots.json'), JSON.stringify(shots, null, 2));

  // Cleanup temp Edge profiles
  fs.rmSync(path.join(__dirname, '..', '.tmp_edge'), { recursive: true, force: true });
  console.log('--- Done! ---');
})();
