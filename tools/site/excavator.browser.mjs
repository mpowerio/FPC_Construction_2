// The excavator (under the home facts row; under the work list on the holiday page): it never covers words or
// buttons, plays once per visit, starts only after the page has settled, and stands parked with reduced motion or without JavaScript. Local files only.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(new URL('../contact-form/package.json', import.meta.url))('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.avif': 'image/avif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const PAGES = ['/', '/es/', '/holidays/', '/es/fiestas/'];
const browser = await chromium.launch();
let replays = 0;

async function open(width, path, options = {}) {
  const context = await browser.newContext({ viewport: { width, height: width < 900 ? 740 : 900 }, ...options });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== 'fpc.test') return route.abort();
    try {
      const file = join(root, u.pathname, u.pathname.endsWith('/') ? 'index.html' : '');
      await route.fulfill({ body: await readFile(file), contentType: types[extname(file)] || 'application/octet-stream' });
    } catch { await route.fulfill({ status: 404, body: '' }); }
  });
  const page = await context.newPage();
  await page.goto('https://fpc.test' + path);
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}
// No words or controls anywhere in the page may reach into the strip the excavator drives in.
const clearance = (page) => page.evaluate(() => {
  const host = document.querySelector('.dig'), s = getComputedStyle(host, '::after');
  const bottom = host.getBoundingClientRect().bottom, top = bottom - parseFloat(s.height);
  const hits = [];
  const hit = (r, what) => { if (r.width > 1 && r.bottom > top + 0.5 && r.top < bottom - 0.5) hits.push(what.trim().slice(0, 40)); };
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (!n.textContent.trim() || n.parentElement.closest('script, style, noscript, [hidden]')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) hit(r, n.textContent);
  }
  for (const e of document.querySelectorAll('main a, main button, main summary, main select, main input, main li, main img, main video, footer a'))
    if (e.getClientRects().length) hit(e.getBoundingClientRect(), e.tagName);
  return { hits, size: parseFloat(s.width), height: host.getBoundingClientRect().height, sideways: document.documentElement.scrollWidth - innerWidth };
});
const state = (page) => page.evaluate(() => {
  const area = document.querySelector('.dig');
  const moves = area.getAnimations({ subtree: true }).filter((a) => /^fpc-(drive|arm)$/.test(a.animationName));
  const x = new DOMMatrix(getComputedStyle(area, '::after').transform === 'none' ? undefined : getComputedStyle(area, '::after').transform).m41;
  return { x, running: moves.filter((a) => a.playState === 'running').length, moves: moves.length, opacity: getComputedStyle(area, '::after').opacity };
});
const show = (page) => page.evaluate(() => { const a = document.querySelector('.dig'); scrollTo({ top: a.getBoundingClientRect().bottom + scrollY - innerHeight + 90, behavior: 'instant' }); });
const leave = (page) => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));

try {
  for (const width of [320, 390, 820, 1440]) for (const path of PAGES) {
    const where = `${path} at ${width}`;
    const { context, page } = await open(width, path);
    const c = await clearance(page);
    assert.deepEqual(c.hits, [], `${where}: the excavator strip covers something`);
    if (!path.includes('holidays') && !path.includes('fiestas')) assert.ok(c.height <= (width < 900 ? 60 : 90), `${where}: strip too tall (${c.height}px)`);
    assert.ok(c.size >= (width < 900 ? 88 : 132), `${where}: too small (${c.size}px)`);
    assert.ok(c.sideways <= 0, `${where}: sideways scroll`);
    assert.equal((await state(page)).moves, 0, `${where}: moved before the section was seen`);
    await show(page);
    await page.waitForFunction(() => document.querySelector('.dig').classList.contains('is-digging'));
    const start = await state(page);
    assert.equal(start.running, 2, `${where}: body and arm should both run`);
    assert.ok(start.x < -width / 2, `${where}: should start near the left edge (${start.x})`);
    await page.waitForTimeout(width < 900 ? 5200 : 7400);
    const end = await state(page);
    assert.equal(end.running, 0, `${where}: still running, so it loops`);
    assert.equal(end.x, 0, `${where}: should end parked`);
    // Replay needs the section to leave the screen. A short, wide page may never let it: then it just stays parked.
    await leave(page);
    const stillVisible = await page.evaluate(() => { const r = document.querySelector('.dig').getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
    if (stillVisible) assert.equal((await state(page)).running, 0, `${where}: must not loop while in view`);
    else {
      replays++;
      await page.waitForFunction(() => !document.querySelector('.dig').classList.contains('is-digging'));
      await show(page);
      await page.waitForFunction(() => document.querySelector('.dig').getAnimations({ subtree: true }).some((a) => a.animationName === 'fpc-drive' && a.playState === 'running'));
    }
    await context.close();
  }
  assert.ok(replays >= 8, `the replay path was exercised only ${replays} times`);
  // A tall screen shows the strip as the page loads: it waits for the page to settle, then drives.
  {
    const tall = await open(1440, '/', { viewport: { width: 1440, height: 1600 } });
    await tall.page.waitForTimeout(500);
    assert.equal((await state(tall.page)).moves, 0, 'it must not start while the headline is still arriving');
    await tall.page.waitForFunction(() => document.querySelector('.dig').classList.contains('is-digging'), null, { timeout: 5000 });
    assert.equal((await state(tall.page)).running, 2);
    await tall.context.close();
  }
  for (const [name, options] of [['reduced motion', { reducedMotion: 'reduce' }], ['no JavaScript', { javaScriptEnabled: false }]]) {
    for (const width of [390, 1440]) for (const path of PAGES) {
      const { context, page } = await open(width, path, options);
      if (name === 'reduced motion') { await show(page); await page.waitForTimeout(400); }
      const s = await state(page);
      assert.deepEqual([s.moves, s.x, s.opacity], [0, 0, '1'], `${path} at ${width}, ${name}: parked and visible`);
      assert.deepEqual((await clearance(page)).hits, [], `${path} at ${width}, ${name}: clear of words`);
      await context.close();
    }
  }
  console.log('PASS: excavator clear of words and buttons at 320/390/820/1440 (EN, ES, home, holidays); one pass per visit; parked with reduced motion and without JavaScript.');
} finally { await browser.close(); }
