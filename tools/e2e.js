const { chromium, devices } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errors = [], toasts = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const B = 'http://127.0.0.1:8787';
  const shot = n => page.screenshot({ path: `/home/claude/movieretos-web/tools/shots/${n}.png` });
  await page.goto(B + '/');
  await page.waitForTimeout(1500);
  await shot('01-home');
  // partida rápida
  await page.click('[data-act="bt-quick"]');
  await page.waitForTimeout(300);
  await page.click('.overlay [data-act="round-go"]');
  for (let i = 0; i < 40; i++) {
    if (await page.$('.champ')) break;
    if (await page.$('.overlay [data-act="round-go"]')) { await page.click('.overlay [data-act="round-go"]'); await page.waitForTimeout(150); }
    if (await page.$('[data-act="pick"]')) {
      await page.click('[data-act="pick"][data-side="' + (i % 3 === 0 ? 1 : 0) + '"]');
      await page.waitForTimeout(500);
      const t = await page.$eval('.toast', el => el.textContent).catch(() => null);
      if (t) toasts.push(t);
      await page.waitForTimeout(450);
    }
    if (i === 3) await shot('02-duel');
  }
  await page.waitForTimeout(2500);
  await shot('03-champ');
  console.log('saved line:', await page.textContent('#saved-line'));
  await page.click('[data-act="go"][data-to="ranking"]');
  await page.waitForTimeout(1800);
  await shot('04-ranking');
  await page.click('.row');
  await page.waitForTimeout(800);
  await shot('05-film');
  console.log('rivals:', (await page.textContent('#rivals')).trim().slice(0, 120));
  await page.click('[data-act="sheet-bg"]', { position: { x: 10, y: 10 } });
  await page.click('[data-act="rk-scope"][data-v="local"]');
  await shot('06-ranking-local');
  // preparar batalla con series
  await page.click('[data-act="home"]');
  await page.click('[data-to="btsetup"]');
  await shot('07-setup');
  // neón rápido
  await page.click('[data-act="home"]');
  await page.click('[data-to="nesetup"]');
  await page.click('[data-act="ne-start"]');
  await page.click('[data-act="ne-go"]');
  await page.waitForTimeout(2500);
  await shot('08-neon');
  const api = await page.evaluate(async () => (await fetch('/api/ranking')).json());
  console.log('api totals', JSON.stringify(api.totals), 'champs', api.champs.length);
  const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; });
  const mani = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).status);
  console.log('sw registered', sw, 'manifest', mani);
  console.log('pending', await page.evaluate(() => localStorage.getItem('mr.pending')));
  console.log('toasts', JSON.stringify(toasts));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  console.log('h-overflow', overflow);
  console.log(errors.join('\n') || 'no errors');
  await browser.close();
})();
