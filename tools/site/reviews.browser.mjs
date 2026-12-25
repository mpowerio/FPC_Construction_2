// The Google review ask, as a visitor meets it: the QR code is read off the painted page and must say exactly
// GOOGLE_REVIEW_URL; the button is the same link, at least 44px tall, and readable. Local fixtures only.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { GOOGLE_REVIEW_URL } from './reviews.mjs';
import { common } from './strings.mjs';

const root = new URL('../../', import.meta.url);
const jsqr = await readFile(createRequire(import.meta.url).resolve('jsqr'), 'utf8');
const out = process.env.FPC_EVIDENCE_DIR; if (out) await mkdir(out, { recursive: true });
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', woff2: 'font/woff2' };
const browser = await chromium.launch();
async function open(path, width, mutate) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url()); if (u.hostname !== 'fpc.test') return route.abort();
    const rel = u.pathname.slice(1) + (u.pathname.endsWith('/') ? 'index.html' : '');
    try { let body = await readFile(new URL(rel, root)); if (mutate && rel.endsWith('.html')) body = mutate(body.toString()); return route.fulfill({ body, contentType: TYPES[rel.split('.').pop()] || 'application/octet-stream' }); }
    catch { return route.fulfill({ status: 404, body: '' }); }
  });
  const page = await context.newPage(); await page.goto('https://fpc.test' + path); await page.evaluate(() => document.fonts.ready);
  return { page, context };
}
async function decode(page) {
  const png = (await page.locator('.review-qr').screenshot()).toString('base64');
  await page.addScriptTag({ content: jsqr });
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    return window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data ?? null;
  }, png);
}
const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
try {
  let n = 0;
  for (const [path, lang] of [['/', 'en'], ['/es/', 'es'], ['/holidays/', 'en'], ['/es/fiestas/', 'es']]) for (const width of [320, 390, 820, 1440]) {
    const { page, context } = await open(path, width);
    const card = page.locator('.review-ask'); await card.scrollIntoViewIfNeeded();
    assert.equal(await card.count(), 1);
    // A phone cannot scan its own screen (operator 2026-12-24): no code under 700px, the button stays.
    if (width < 700) assert.equal(await page.locator('.review-qr').isVisible(), false, `${path} ${width}: QR hidden on phones`);
    else assert.equal(await decode(page), GOOGLE_REVIEW_URL, `${path} ${width}: QR content`);
    assert.equal(await page.locator('.review-qr').getAttribute('aria-label'), common[lang]['reviews.qr.alt']);
    for (const b of await page.locator('.review-action').all()) {
      assert.equal(await b.getAttribute('href'), GOOGLE_REVIEW_URL);
      assert.equal(await b.innerText(), common[lang]['reviews.leave']);
      const box = await b.boundingBox(); assert.ok(box.height >= 44 && box.width >= 44, `${path} ${width}: tap target`);
      const { ink, stops } = await b.evaluate((e) => { const s = getComputedStyle(e), rgb = (t) => t.match(/\d+/g).slice(0, 3).map(Number); return { ink: rgb(s.color), stops: s.backgroundImage.match(/rgba?\([^)]+\)/g).map(rgb) }; });
      assert.deepEqual(ink, [15, 26, 46], 'label is #0f1a2e'); assert.ok(stops.length >= 2);
      for (const stop of stops) assert.ok(ratio(ink, stop) >= 4.5, `${path}: label contrast ${ratio(ink, stop).toFixed(2)}`);
    }
    assert.equal(await page.locator('.review-action').count(), 2, 'one ask card, one footer button');
    // The card is signed with FPC's own approved mark, never a "Google" badge (operator 2026-12-22).
    assert.equal(await card.locator('.label, .sign').count(), 0, 'no badge on the card');
    const logo = card.locator('.review-ask__logo');
    assert.equal(await logo.getAttribute('src'), '/assets/brand/fpc-lockup-enhanced-dark.svg');
    assert.ok(await logo.evaluate(async (i) => { await i.decode(); return i.naturalWidth > 0; }), 'the mark paints');
    const x = card.locator('.review-ask__share'), u = new URL(await x.getAttribute('href'));
    assert.deepEqual([u.origin + u.pathname, u.searchParams.get('url'), [...u.searchParams.keys()].join()], ['https://x.com/intent/tweet', 'https://fpcconstructions.com/', 'text,url']);
    assert.doesNotMatch(u.searchParams.get('text'), /@|#|\b(?:best|great|amazing|recommend|mejor|excelente|recomiendo)\b|★|[!¡]/i, 'the share text is a fact, not an opinion put in someone’s mouth');
    assert.ok((await x.boundingBox()).height >= 44);
    assert.doesNotMatch(await card.innerText(), /\d(?:\.\d)?\s*(?:\/\s*5|★|stars?|estrellas?)|\b\d+\s+(?:Google )?(?:reviews|reseñas)/i, 'no rating or count is claimed');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} ${width}: no sideways scroll`);
    if (out) await card.screenshot({ path: `${out}/review-card-${lang}-${path.length > 4 ? 'holiday' : 'home'}-${width}.png` });
    n++; await context.close();
  }
  // Must-fail control: a code with its middle painted over cannot be read as the right link.
  const { page, context } = await open('/', 1440, (h) => h.replace(/(<svg class="review-qr"[\s\S]*?)<\/svg>/, '$1<path fill="#fff" d="M10 10h17v17H10z"/></svg>'));
  await page.locator('.review-ask').scrollIntoViewIfNeeded();
  assert.notEqual(await decode(page), GOOGLE_REVIEW_URL, 'a damaged code passed'); await context.close();
  console.log(`PASS: review ask on ${n} page/width layouts: QR reads back as the review link, buttons >=44px with AA labels, no rating claimed; damaged-code control caught.`);
} finally { await browser.close(); }
