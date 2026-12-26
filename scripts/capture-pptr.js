const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT_DIR = path.join(__dirname, '..', 'public', 'screens');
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

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--window-size=1280,720',
    ],
  });

  const results = [];
  for (let i = 0; i < SITES.length; i++) {
    const site = SITES[i];
    const outPath = path.join(OUT_DIR, `${site.id}.png`);
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    try {
      await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await new Promise((r) => setTimeout(r, 4200));
      await page.screenshot({ path: outPath, type: 'png', timeout: 15000 });
      const size = fs.existsSync(outPath) ? fs.statSync(outPath).size : 0;
      results.push({ id: site.id, ok: size > 1500, size });
      console.log(`[${i + 1}/${SITES.length}] OK ${site.id} (${Math.round(size / 1024)} KB)`);
    } catch (err) {
      results.push({ id: site.id, ok: false, error: err.message });
      console.log(`[${i + 1}/${SITES.length}] FAIL ${site.id}: ${err.message}`);
    } finally {
      await page.close().catch(() => {});
    }
  }

  await browser.close();
  fs.writeFileSync(path.join(__dirname, 'pptr-shots.json'), JSON.stringify(results, null, 2));
  console.log('Done! Saved', results.filter((r) => r.ok).length, '/', results.length, 'screenshots.');
})();
