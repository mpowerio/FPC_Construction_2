// Layout rules from the operator (2026-12-24): no numbered section labels, one finished job as the home picture,
// and every job photo a page names exists on disk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { publicPages } from './claim-guard.mjs';
import { services } from './services.mjs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const pages = publicPages(services);

test('no page carries a numbered "NN / words" label or a service number marker', () => {
  for (const f of pages) {
    const html = read(f);
    assert.doesNotMatch(html, /class="label">\s*(?:\d{1,2}|[A-Z])\s*\//, f);
    assert.doesNotMatch(html, /class="lane__no"/, f);
  }
});
test('no tag chips under job photos and no sign over the testimonial', () => {
  for (const f of pages) assert.doesNotMatch(read(f), /<figcaption><span class="tag">|class="sign">(?:Customer testimonial|Testimonio)/, f);
});
test('the testimonial shows no score, and the excavator stays parked without script or motion', () => {
  for (const f of ['index.html', 'es/index.html']) assert.doesNotMatch(read(f), /tree-testimonial__rating|>\s*5\/5\s*</, f);
  const css = read('assets/site/site.css');
  // Every rule that moves it needs the class core.js adds, inside the no-reduced-motion query.
  assert.doesNotMatch(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/g, ''), /\.dig[^{]*::(?:before|after)\s*\{[^}]*(?:animation:|translateX)/);
  assert.match(css, /\.dig\.is-armed\.is-digging::after \{ animation: fpc-drive/);
});
test('the home page has no estimate-steps block and still says the estimate is free and in writing', () => {
  for (const [f, free, written] of [['index.html', /There is no charge for the visit/, /gives you a written estimate/], ['es/index.html', /La visita no tiene costo/, /estimado por escrito/]]) {
    const html = read(f);
    assert.doesNotMatch(html, /steps__list|id="steps-h"/, f);
    assert.match(html, free, f); assert.match(html, written, f);
  }
});
test('the excavator stands under the home facts and on the holiday page, not under "Where we work"', () => {
  for (const f of ['index.html', 'es/index.html']) {
    const html = read(f);
    assert.match(html, /<\/dl>\s*<\/div>\s*(?:<!--[^>]*-->\s*)?<div class="yard dig" aria-hidden="true"><\/div>/, f);
    assert.doesNotMatch(html, /class="[^"]*\barea\b[^"]*\bdig\b/, f);
  }
  for (const f of ['holidays/index.html', 'es/fiestas/index.html']) assert.match(read(f), /hol-work dig/, f);
});
test('the slogan is the headline, once, with no town bubble above it', () => {
  for (const [f, headline] of [['index.html', 'No job too\u00a0small.<br><span class="display__accent">No dream too\u00a0big.</span>'], ['es/index.html', 'Ningún trabajo es demasiado chico.<br><span class="display__accent">Ningún sueño es demasiado grande.</span>']]) {
    const html = read(f);
    assert.ok(html.includes(`<h1 id="h1" class="display">${headline}</h1>`), f);
    assert.doesNotMatch(html, /hero__slogan|<p class="label">/, f);
    assert.match(html, /<p class="hero__line">[^<]*North Augusta, Aiken (?:and|y) Augusta\.<\/p>/, f);
  }
});
test('the home picture is one finished job, with no second picture laid over it', () => {
  for (const [f, caption] of [['index.html', 'Timber pavilion on pavers'], ['es/index.html', 'Pabellón de madera sobre adoquines']]) {
    const hero = read(f).match(/<figure class="hero__photo bezel">[\s\S]*?<\/figure>/)[0];
    assert.equal((hero.match(/<img /g) || []).length, 1, f);
    assert.match(hero, /src="\/assets\/img\/job-pavilion-/, f);
    assert.ok(hero.includes(caption), `${f}: caption in the page language`);
    assert.doesNotMatch(hero, /hero__inset|hero__stamp/, f);
  }
});
test('every job photo a page names is on disk', () => {
  const named = new Set(pages.flatMap((f) => [...read(f).matchAll(/\/assets\/img\/(job-[\w-]+\.(?:webp|avif))/g)].map((m) => m[1])));
  assert.ok(named.size >= 12, `only ${named.size} job photo files named`);
  for (const file of named) assert.ok(existsSync(new URL(`assets/img/${file}`, root)), file);
});
