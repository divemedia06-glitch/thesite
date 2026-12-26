const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT = path.join(__dirname, '..', 'brand');
fs.mkdirSync(OUT, { recursive: true });

const PAD_SVG = `<svg width="100%" height="100%" viewBox="0 0 16 16" fill="#1c1c1a" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">
  <rect x="2" y="4" width="12" height="2" />
  <rect x="1" y="6" width="14" height="5" />
  <rect x="2" y="11" width="3" height="2" />
  <rect x="11" y="11" width="3" height="2" />
  <rect x="4" y="7" width="1" height="3" fill="#c4f041" />
  <rect x="3" y="8" width="3" height="1" fill="#c4f041" />
  <rect x="10" y="7" width="2" height="2" fill="#5b4bff" />
  <rect x="12" y="8" width="1" height="2" fill="#ff5c72" />
</svg>`;

const ICON_HTML = `<!doctype html><html><body style="margin:0;width:1024px;height:1024px;display:flex;align-items:center;justify-content:center;background:transparent">
  <div style="width:860px;height:860px;border-radius:190px;background:#c4f041;border:46px solid #1c1c1a;box-shadow:52px 52px 0 #1c1c1a;display:flex;align-items:center;justify-content:center;padding:110px;box-sizing:border-box">${PAD_SVG}</div>
</body></html>`;

const lockupHtml = (dark) => `<!doctype html><html>
<head>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@800&display=swap" rel="stylesheet">
</head>
<body style="margin:0;width:1600px;height:380px;display:flex;align-items:center;justify-content:center;background:transparent;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif">
  <div style="display:inline-flex;align-items:center;gap:42px">
    <div style="width:196px;height:196px;border-radius:46px;background:#c4f041;border:12px solid #1c1c1a;box-shadow:14px 14px 0 #1c1c1a;display:flex;align-items:center;justify-content:center;padding:26px;box-sizing:border-box">${PAD_SVG}</div>
    <div style="font-size:108px;font-weight:800;letter-spacing:-0.03em;line-height:1;color:${dark ? '#f2f2ed' : '#1c1c1a'};white-space:nowrap">
      Browser Game <span style="color:#5b4bff;background:#ece9ff;padding:8px 34px 16px;border-radius:26px;border:9px solid #5b4bff;display:inline-block;margin-left:8px">Store</span>
    </div>
  </div>
</body></html>`;

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage();

  // 1. Square transparent icon (1024x1024)
  await page.setViewport({ width: 1024, height: 1024 });
  await page.setContent(ICON_HTML, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(OUT, 'browser-game-store-icon.png'), omitBackground: true });

  // 2. Full horizontal lockup — light background version (1600x380)
  await page.setViewport({ width: 1600, height: 380 });
  await page.setContent(lockupHtml(false), { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, 'browser-game-store-logo.png'), omitBackground: true });

  // 3. Full horizontal lockup — dark background version (1600x380)
  await page.setContent(lockupHtml(true), { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, 'browser-game-store-logo-dark.png'), omitBackground: true });

  await browser.close();

  const files = fs.readdirSync(OUT);
  for (const f of files) {
    console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + ' KB');
  }
})();
