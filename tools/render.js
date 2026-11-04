// Genera iconos e imagen para compartir. Uso: node tools/render.js (con un servidor en :8765 sirviendo public/ y tools/render en /_render/)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const shot = async (url, w, h, out, cls) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.goto(url); await p.evaluate(c => { if (c) document.body.className = c; }, cls || "");
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: out }); await p.close();
  };
  await shot('http://localhost:8765/_render/icon.html', 512, 512, '/tmp/mr-icon-512.png');
  await shot('http://localhost:8765/_render/icon.html', 512, 512, '/tmp/mr-icon-mask.png', 'mask');
  await shot('http://localhost:8765/_render/og.html', 1200, 630, '/tmp/mr-og.png');
  await b.close();
})();
