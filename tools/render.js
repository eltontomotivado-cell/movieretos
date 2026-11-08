// Genera los iconos de la app, el favicon y la imagen para compartir a partir de los logos de Diego (public/logo/*.svg).
// Uso: node tools/render.js  (necesita Playwright con Chromium; arranca su propio servidor)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = u.startsWith('/_render/') ? path.join(ROOT, 'tools/render', u.slice(9)) : path.join(ROOT, 'public', u);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
}).listen(0, async () => {
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  const shot = async (url, w, h, out, cls, omit) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: 'dark' });
    await p.goto(base + url); await p.evaluate(c => { if (c) document.body.className = c; }, cls || '');
    if (cls === 'fav') await p.evaluate(() => { document.documentElement.style.background = 'transparent'; const t = document.querySelector('.t'); t.style.display = 'grid'; document.getElementById('i').src = '/icons/favicon.svg'; });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(ROOT, out), omitBackground: !!omit }); await p.close();
    console.log('✓', out);
  };
  await shot('/_render/icon.html', 512, 512, 'public/icons/icon-512.png');
  await shot('/_render/icon.html', 192, 192, 'public/icons/icon-192.png');
  await shot('/_render/icon.html', 180, 180, 'public/icons/apple-touch-icon.png');
  await shot('/_render/icon.html', 512, 512, 'public/icons/icon-maskable-512.png', 'mask');
  await shot('/_render/icon.html', 32, 32, 'public/icons/favicon-32.png', 'fav', true);
  await shot('/_render/og.html', 1200, 630, 'public/og.png');
  await b.close(); srv.close();
});
