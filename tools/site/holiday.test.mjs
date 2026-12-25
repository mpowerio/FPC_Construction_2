// Holiday season by date: the boundaries, the Augusta calendar day, and the inline script the
// built pages actually ship, run at fixed instants against the built HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { SEASONS, seasonFor, augustaDate } from './holiday.mjs';

const read = (f) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('each boundary, on both sides', () => {
  const cases = { '2026-11-22': null, '2026-11-23': 'thanks', '2026-11-29': 'thanks', '2026-11-30': 'christmas', '2026-12-24': 'christmas', '2026-12-25': 'christmas', '2026-12-26': 'christmas', '2026-12-27': null, '2026-12-30': null, '2026-12-31': 'newyear', '2027-01-01': 'newyear', '2027-01-02': null, '2027-01-06': null };
  for (const [day, want] of Object.entries(cases)) assert.equal(seasonFor(day, SEASONS), want, day);
});

test('the day is Augusta’s calendar day, not UTC', () => {
  // EST is UTC-5 in winter.
  for (const [iso, day] of [['2026-12-27T04:59:59Z', '2026-12-26'], ['2026-12-27T05:00:00Z', '2026-12-27'], ['2026-12-31T04:59:59Z', '2026-12-30'], ['2026-12-31T05:00:00Z', '2026-12-31'], ['2027-01-02T04:59:59Z', '2027-01-01'], ['2027-01-02T05:00:00Z', '2027-01-02']]) assert.equal(augustaDate(new Date(iso)), day, iso);
});

// A tiny stand-in DOM built from the shipped markup: the scope element and its data-season children.
function fakeDom(html, scopeAttr) {
  const at = html.indexOf(scopeAttr);
  assert.ok(at > -1, `missing ${scopeAttr}`);
  const open = html.lastIndexOf('<', at);
  const tag = html.slice(open, html.indexOf('>', at) + 1);
  const end = html.indexOf('<script>(function(){', at);
  const kids = [...html.slice(at, end).matchAll(/<[a-z]+[^>]*\bdata-season="([a-z ]+)"([^>]*)>/g)].map((m) => ({
    season: m[1], hidden: /\shidden(?=[\s>=])/.test(m[0]), getAttribute() { return this.season; },
  }));
  const root = { hidden: /\shidden(?=[\s>=])/.test(tag), attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, querySelectorAll: () => kids };
  return { root, kids, script: html.slice(end, html.indexOf('</script>', end)).replace('<script>', '') };
}
function runAt(file, scopeAttr, iso, search = '') {
  const dom = fakeDom(read(file), scopeAttr);
  const RealDate = Date;
  class FixedDate extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } }
  vm.runInNewContext(dom.script, { document: { querySelector: () => dom.root }, location: { search }, Date: FixedDate, Intl });
  const shown = dom.kids.filter((k) => !k.hidden).map((k) => k.season);
  return { rootHidden: dom.root.hidden, shown };
}

test('home decal (EN and ES): each date and each Eastern-time edge, with no new release', () => {
  const cases = [
    ['2026-12-25T12:00:00Z', ['christmas']], ['2026-12-25T02:00:00Z', ['christmas']], ['2026-12-27T04:59:59Z', ['christmas']],
    ['2026-12-27T05:00:00Z', []], ['2026-12-28T12:00:00Z', []], ['2026-12-31T04:59:59Z', []],
    ['2026-12-31T05:00:00Z', ['newyear']], ['2027-01-01T12:00:00Z', ['newyear']], ['2027-01-02T04:59:59Z', ['newyear']],
    ['2027-01-02T05:00:00Z', []], ['2027-01-07T12:00:00Z', []],
  ];
  for (const file of ['index.html', 'es/index.html']) for (const [iso, shown] of cases)
    assert.deepEqual(runAt(file, 'data-season-sticker', iso), { rootHidden: !shown.length, shown }, `${file} ${iso}`);
});

test('the holiday page keeps its winter copy for Christmas and New Year, its default otherwise', () => {
  for (const file of ['holidays/index.html', 'es/fiestas/index.html']) {
    const scope = 'data-season-scope';
    const shown = (iso) => runAt(file, scope, iso).shown;
    assert.deepEqual(shown('2026-11-20T12:00:00Z'), ['default', 'default'], `${file} before`);
    assert.deepEqual(shown('2026-11-24T12:00:00Z'), ['thanks', 'thanks'], `${file} Thanksgiving week`);
    for (const iso of ['2026-12-25T12:00:00Z', '2027-01-01T12:00:00Z']) assert.deepEqual(shown(iso), ['christmas newyear', 'christmas newyear'], `${file} ${iso}`);
    for (const iso of ['2026-12-28T12:00:00Z', '2027-01-02T12:00:00Z']) assert.deepEqual(shown(iso), ['default', 'default'], `${file} ${iso}`);
  }
});

test('no-JS markup: no holiday art on the home page, default copy on the holiday page', () => {
  for (const file of ['index.html', 'es/index.html']) {
    const dom = fakeDom(read(file), 'data-season-sticker');
    assert.equal(dom.root.hidden, true, file);
    assert.deepEqual(dom.kids.map((k) => [k.season, k.hidden]), [['christmas', true], ['newyear', true]], file);
  }
  for (const file of ['holidays/index.html', 'es/fiestas/index.html']) assert.deepEqual(fakeDom(read(file), 'data-season-scope').kids.filter((k) => !k.hidden).map((k) => k.season), ['default', 'default'], file);
});

test('?season= previews a season for review and none clears it', () => {
  assert.deepEqual(runAt('index.html', 'data-season-sticker', '2026-11-01T12:00:00Z', '?season=newyear').shown, ['newyear']);
  assert.equal(runAt('index.html', 'data-season-sticker', '2026-12-25T12:00:00Z', '?season=none').rootHidden, true);
});

test('a preview value must be exact, and a season with no art leaves the home wrapper hidden', () => {
  const quiet = '2026-12-28T12:00:00Z';
  for (const search of ['?season=newyear%3Ctest%3E', '?season=newyear.', '?season=newyear-2']) assert.equal(runAt('index.html', 'data-season-sticker', quiet, search).rootHidden, true, search);
  assert.deepEqual(runAt('index.html', 'data-season-sticker', quiet, '?season=newyear&x=1').shown, ['newyear']);
  for (const [iso, search] of [[quiet, '?season=thanks'], ['2026-11-24T12:00:00Z', '']]) assert.deepEqual(runAt('index.html', 'data-season-sticker', iso, search), { rootHidden: true, shown: [] }, iso + search);
});

test('holiday pages carry no spring copy (operator 2026-12-21)', () => {
  for (const file of ['holidays/index.html', 'es/fiestas/index.html']) assert.doesNotMatch(read(file), /\bspring\b|primavera/i, file);
});

test('the page offers no promo, price or sales-tax wording', () => {
  for (const file of ['holidays/index.html', 'es/fiestas/index.html']) {
    const main = read(file).split('<main id="main">')[1].split('</main>')[0].replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(main, /\$\s*\d|\bsale\b|discount|% off|promo|coupon|sales tax|descuento|oferta|impuesto/i, file);
  }
});
