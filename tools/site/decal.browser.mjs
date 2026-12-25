// Holiday decals in the home hero: never over the headline, the line under it, the estimate box, a phone number or
// the chat button; no layout shift; nothing without JavaScript; the New Year burst is still with reduced motion.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(new URL('../contact-form/package.json', import.meta.url))('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.avif': 'image/avif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const browser = await chromium.launch();

async function open(width, path, options = {}) {
  const context = await browser.newContext({ viewport: { width, height: width < 900 ? 800 : 900 }, ...options });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== 'fpc.test') return route.abort();
    try {
      const file = join(root, u.pathname, u.pathname.endsWith('/') ? 'index.html' : '');
      await route.fulfill({ body: await readFile(file), contentType: types[extname(file)] || 'application/octet-stream' });
    } catch { await route.fulfill({ status: 404, body: '' }); }
  });
  await context.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) {} });
  const page = await context.newPage();
  await page.goto('https://fpc.test' + path);
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}
const look = (page) => page.evaluate(() => {
  const shown = [...document.querySelectorAll('.sticker')].filter((e) => e.getClientRects().length);
  const hits = [];
  if (shown.length) {
    const a = shown[0].getBoundingClientRect();
    for (const s of ['h1', '.hero__line', '.lead', '.starter', '.hero__call', '.header-phone', '.util a', '.call-icon', '.hero__fil', '.site-header'])
      for (const e of document.querySelectorAll(s)) for (const b of e.getClientRects())
        if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) hits.push(`${s} decal ${Math.round(a.top)}-${Math.round(a.bottom)} x${Math.round(a.left)}-${Math.round(a.right)} vs ${Math.round(b.top)}-${Math.round(b.bottom)} x${Math.round(b.left)}-${Math.round(b.right)}`);
  }
  const box = shown[0]?.getBoundingClientRect();
  return { shown: shown.map((e) => e.dataset.season), hits, href: shown[0]?.getAttribute('href'), height: box?.height, left: box?.left, right: box?.right, width: innerWidth,
    top: box?.top, sideways: document.documentElement.scrollWidth - innerWidth, moving: document.querySelector('.decal').getAnimations({ subtree: true }).length, cls: window.__cls };
});

try {
  for (const width of [320, 390, 820, 900, 1440, 1920]) for (const [path, link] of [['/', '/holidays/'], ['/es/', '/es/fiestas/']]) for (const season of ['christmas', 'newyear']) {
    const where = `${path} ${season} at ${width}`;
    const { context, page } = await open(width, `${path}?season=${season}`);
    await page.waitForTimeout(600);
    const s = await look(page);
    assert.deepEqual(s.shown, [season], where);
    assert.deepEqual(s.hits, [], `${where}: the decal covers something`);
    assert.equal(s.href, link, where);
    assert.ok(s.height >= 44 && s.left >= -2 && s.right <= s.width + 2 && s.top >= 0 && s.top < 260, `${where}: not fully on the first screen ${JSON.stringify(s)}`);
    assert.ok(s.sideways <= 0, `${where}: sideways scroll`);
    assert.ok(s.cls < 0.02, `${where}: layout shift ${s.cls}`);
    await context.close();
  }
  // Keyboard focus must show: the sticker's own trim is an outline, so it needs its own focus ring.
  const ring = (page) => page.evaluate(() => { const e = [...document.querySelectorAll('.sticker')].find((x) => x.getClientRects().length); const s = getComputedStyle(e);
    return { focused: document.activeElement === e && e.matches(':focus-visible'), style: s.outlineStyle, width: parseFloat(s.outlineWidth), offset: parseFloat(s.outlineOffset), color: s.outlineColor, shadow: s.boxShadow }; });
  for (const width of [390, 1440]) for (const path of ['/', '/es/']) for (const season of ['christmas', 'newyear']) {
    const where = `${path} ${season} at ${width}`;
    const { context, page } = await open(width, `${path}?season=${season}`, { reducedMotion: 'reduce' });
    const idle = await ring(page);
    let on;
    for (let i = 0; i < 40 && !(on = await ring(page)).focused; i++) await page.keyboard.press('Tab');
    on = await ring(page);
    assert.ok(on.focused, `${where}: the decal is not reachable by keyboard`);
    assert.ok(on.style !== 'none' && on.width >= 3 && on.offset >= 2, `${where}: no visible focus outline ${JSON.stringify(on)}`);
    assert.notEqual(on.shadow, idle.shadow, `${where}: focus ring same as idle`);
    assert.ok(on.color !== idle.color || on.offset !== idle.offset, `${where}: focus outline same as idle`);
    await context.close();
  }
  { const { context, page } = await open(390, '/?season=newyear'); assert.ok((await look(page)).moving >= 12, 'the burst runs'); await page.waitForTimeout(2800);
    assert.equal(await page.evaluate(() => document.querySelector('.decal').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length), 0, 'it plays once'); await context.close(); }
  { const { context, page } = await open(1440, '/?season=newyear', { reducedMotion: 'reduce' }); assert.equal((await look(page)).moving, 0, 'still with reduced motion'); await context.close(); }
  for (const path of ['/?season=christmas', '/es/', '/']) {
    const { context, page } = await open(390, path, { javaScriptEnabled: false });
    assert.equal(await page.locator('.sticker:visible').count(), 0, `${path}: no holiday art without JavaScript`);
    await context.close();
  }
  console.log('PASS: holiday decals clear of headline, estimate box and phones at 320-1920 in EN and ES; no layout shift; visible keyboard focus; one burst, still with reduced motion; nothing without JavaScript.');
} finally { await browser.close(); }
