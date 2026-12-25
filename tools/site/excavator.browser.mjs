// The excavator under "Where we work" (home and holiday pages): it never covers words or buttons, plays once per
// visit to the section, and stands parked with reduced motion or without JavaScript. Local files only.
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
// Words and controls in the section must end above the strip the excavator drives in.
const clearance = (page) => page.evaluate(() => {
  const area = document.querySelector('.area'), s = getComputedStyle(area, '::after');
  const strip = area.getBoundingClientRect().bottom - parseFloat(s.height);
  let lowest = 0;
  const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    if (!walker.currentNode.textContent.trim()) continue;
    const range = document.createRange(); range.selectNodeContents(walker.currentNode);
    for (const r of range.getClientRects()) if (r.width > 1) lowest = Math.max(lowest, r.bottom);
  }
  for (const e of area.querySelectorAll('a, button, summary, li')) if (e.getClientRects().length) lowest = Math.max(lowest, e.getBoundingClientRect().bottom);
  return { gap: strip - lowest, size: parseFloat(s.width), sideways: document.documentElement.scrollWidth - innerWidth };
});
const state = (page) => page.evaluate(() => {
  const area = document.querySelector('.area');
  const moves = area.getAnimations({ subtree: true }).filter((a) => /^fpc-(drive|arm)$/.test(a.animationName));
  const x = new DOMMatrix(getComputedStyle(area, '::after').transform === 'none' ? undefined : getComputedStyle(area, '::after').transform).m41;
  return { x, running: moves.filter((a) => a.playState === 'running').length, moves: moves.length, opacity: getComputedStyle(area, '::after').opacity };
});
const show = (page) => page.evaluate(() => { const a = document.querySelector('.area'); scrollTo({ top: a.getBoundingClientRect().bottom + scrollY - innerHeight + 90, behavior: 'instant' }); });
const leave = (page) => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

try {
  for (const width of [320, 390, 820, 1440]) for (const path of PAGES) {
    const where = `${path} at ${width}`;
    const { context, page } = await open(width, path);
    const c = await clearance(page);
    assert.ok(c.gap >= 4, `${where}: excavator strip reaches words or buttons (gap ${c.gap})`);
    assert.ok(c.size >= (width < 900 ? 88 : 132), `${where}: too small (${c.size}px)`);
    assert.ok(c.sideways <= 0, `${where}: sideways scroll`);
    assert.equal((await state(page)).moves, 0, `${where}: moved before the section was seen`);
    await show(page);
    await page.waitForFunction(() => document.querySelector('.area').classList.contains('is-digging'));
    const start = await state(page);
    assert.equal(start.running, 2, `${where}: body and arm should both run`);
    assert.ok(start.x < -width / 2, `${where}: should start near the left edge (${start.x})`);
    await page.waitForTimeout(width < 900 ? 5200 : 7400);
    const end = await state(page);
    assert.equal(end.running, 0, `${where}: still running, so it loops`);
    assert.equal(end.x, 0, `${where}: should end parked`);
    // Replay needs the section to leave the screen. A short, wide page may never let it: then it just stays parked.
    await leave(page);
    const stillVisible = await page.evaluate(() => document.querySelector('.area').getBoundingClientRect().top < innerHeight);
    if (stillVisible) assert.equal((await state(page)).running, 0, `${where}: must not loop while in view`);
    else {
      replays++;
      await page.waitForFunction(() => !document.querySelector('.area').classList.contains('is-digging'));
      await show(page);
      await page.waitForFunction(() => document.querySelector('.area').getAnimations({ subtree: true }).some((a) => a.animationName === 'fpc-drive' && a.playState === 'running'));
    }
    await context.close();
  }
  assert.ok(replays >= 8, `the replay path was exercised only ${replays} times`);
  for (const [name, options] of [['reduced motion', { reducedMotion: 'reduce' }], ['no JavaScript', { javaScriptEnabled: false }]]) {
    for (const width of [390, 1440]) for (const path of PAGES) {
      const { context, page } = await open(width, path, options);
      if (name === 'reduced motion') { await show(page); await page.waitForTimeout(400); }
      const s = await state(page);
      assert.deepEqual([s.moves, s.x, s.opacity], [0, 0, '1'], `${path} at ${width}, ${name}: parked and visible`);
      assert.ok((await clearance(page)).gap >= 4, `${path} at ${width}, ${name}: clear of words`);
      await context.close();
    }
  }
  console.log('PASS: excavator clear of words and buttons at 320/390/820/1440 (EN, ES, home, holidays); one pass per visit; parked with reduced motion and without JavaScript.');
} finally { await browser.close(); }
