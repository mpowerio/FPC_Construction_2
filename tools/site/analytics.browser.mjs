// What Google Analytics would receive, checked before it leaves the browser. Every request is intercepted; nothing
// reaches Google or the CRM. The page is served as https://fpcconstructions.com from this checkout.
//   node tools/site/analytics.browser.mjs                       CI: a small stand-in for Google's tag
//   FPC_GTAG_FILE=/path/gtag.js node tools/site/analytics.browser.mjs   the real tag, from a trusted local copy
// The stand-in copies the two habits of the real tag that leaked in testing (2026-12-22): it freezes the page address
// when gtag('js') runs, and its "enhanced measurement" reads search words and the form address from the page itself.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { publicPages } from './claim-guard.mjs';
import { services } from './services.mjs';

const root = new URL('../../', import.meta.url);
const HOST = 'fpcconstructions.com';
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', woff2: 'font/woff2' };
const REAL = process.env.FPC_GTAG_FILE;
const standIn = `(function(){var set={},frozen=null,cfg={};
  function send(en,extra){var p=Object.assign({},frozen,cfg),q=new URLSearchParams({en:en,dl:p.page_location||location.href,dr:p.page_referrer===undefined?document.referrer:p.page_referrer,dt:document.title,signals:String(p.allow_google_signals),ads:String(p.allow_ad_personalization_signals)});
    for(var k in extra)q.set(k,extra[k]);fetch('https://www.google-analytics.com/g/collect?'+q,{method:'POST',mode:'no-cors'});}
  (window.dataLayer||[]).forEach(function(a){if(a[0]==='set')Object.assign(set,a[1]);
    if(a[0]==='js')frozen=Object.assign({page_location:location.href,page_referrer:document.referrer},set);
    if(a[0]==='config'){cfg=a[2]||{};document.cookie='_ga=x;path=/;Secure'+(cfg.cookie_domain==='none'?'':';domain=fpcconstructions.com');send('page_view',{});
      var u=new URLSearchParams(location.search);['q','s','search','query','keyword'].forEach(function(k){if(u.get(k))send('view_search_results',{'ep.search_term':u.get(k)});});}});
  document.addEventListener('focusin',function f(e){if(e.target.form){document.removeEventListener('focusin',f);send('form_start',{'ep.form_destination':e.target.form.action,'ep.first_field_name':e.target.name});}});
})();`;
const DIRTY = '?utm_source=google&utm_medium=8035550177&utm_campaign=MARKcampaign&q=MARKsearch&email=mark@example.com&gclid=MARKclick&type=concrete#MARKhash';
const FORM = { first_name: 'MARKfirst', last_name: 'MARKlast', phone: '(803) 555-0177', email: 'mark@example.com', address: '1 MARKstreet', details: 'MARKdetails' };
// Exactly the invented values above and in the referrer, each as typed, plus the hashed forms Google's tag uses for an
// email or phone. Matched whole and case-sensitively: Google's own words (conversionmarking) are not a leak.
const RAW = ['MARKcampaign', 'MARKsearch', 'MARKclick', 'MARKhash', 'MARKinbox', 'MARKmessage', 'MARKfirst', 'MARKlast', 'MARKstreet', 'MARKdetails', 'mark@example.com', '8035550177', '(803) 555-0177'];
const HASHED = ['mark@example.com', '+18035550177', '8035550177'].flatMap((v) => ['hex', 'base64', 'base64url'].map((enc) => createHash('sha256').update(v).digest(enc)));
const leaks = (text) => [...RAW, ...HASHED].filter((v) => text.includes(v) || text.includes(encodeURIComponent(v)));
{ // Known answers first: the matcher finds each marker and stays quiet on a real Google diagnostic.
  for (const v of [...RAW, ...HASHED]) assert.ok(leaks(`https://www.google-analytics.com/g/collect?x=${v}&y=1`).includes(v), v);
  assert.deepEqual(leaks('https://www.googletagmanager.com/a?id=G-GSLXK472N9&tr=1conversionmarking.1gclid_link&cid=5550177.1797956141'), []);
  const typed = decodeURIComponent(DIRTY.replaceAll('+', ' ')) + Object.values(FORM).join(' ') + 'MARKinbox?id=MARKmessage';
  for (const m of typed.match(/MARK[a-z]+/g)) assert.ok(RAW.includes(m), `every planted marker is listed: ${m}`);
}
const browser = await chromium.launch();

async function visit(path, { host = HOST, scheme = 'https', query = DIRTY, mutate, wait = REAL ? 6500 : 300 } = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const hits = []; let loads = 0;
  await context.route('**/*', async (route) => {
    const q = route.request(), u = new URL(q.url());
    if (u.hostname === host) {
      let rel = u.pathname.slice(1); if (!rel || rel.endsWith('/')) rel += 'index.html'; if (!/\.\w+$/.test(rel)) rel += '.html';
      try {
        let body = await readFile(new URL(rel, root));
        if (mutate && mutate.file === rel) { const out = body.toString().replace(mutate.from, mutate.to); assert.notEqual(out, body.toString(), 'control applied'); body = Buffer.from(out); }
        return route.fulfill({ body, contentType: TYPES[rel.split('.').pop()] || 'application/octet-stream' });
      } catch (e) { if (e.code !== 'ENOENT') throw e; return route.fulfill({ status: 404, body: '' }); }
    }
    if (u.hostname === 'www.googletagmanager.com' && u.pathname === '/gtag/js') { loads++; return route.fulfill({ contentType: 'text/javascript', body: REAL ? await readFile(REAL) : standIn }); }
    if (u.pathname.endsWith('/lead-intake')) return route.fulfill({ status: 201, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"success":true,"booking_id":"synthetic-0001"}' });
    if (/google|doubleclick/.test(u.hostname)) { hits.push(decodeURIComponent(u.href + '\n' + (q.postData() || '') + '\n' + (q.headers().referer || ''))); return route.fulfill({ status: 204, body: '' }); }
    return route.abort();
  });
  const page = await context.newPage();
  await page.goto(`${scheme}://${host}${path}${query}`, { waitUntil: 'load', referer: 'https://mail.example.com/MARKinbox?id=MARKmessage' });
  await page.waitForTimeout(REAL ? 1200 : 200);
  if (await page.locator('#first_name').count()) {
    for (const [id, v] of Object.entries(FORM)) await page.locator('#' + id).fill(v);
    await page.locator('#submit').click(); await page.locator('.success').waitFor();
  }
  await page.waitForTimeout(wait);
  const out = { hits, loads, url: page.url(), cookies: (await context.cookies()).filter((c) => c.name.startsWith('_ga')) };
  await context.close();
  return out;
}
const events = (r) => r.hits.flatMap((h) => [...h.matchAll(/(?:^|[?&\n])en=([^&\n]+)/g)].map((m) => m[1]));
function clean(r, path) {
  assert.equal(r.loads, 1, `${path}: the tag loads once`);
  assert.equal(events(r).filter((e) => e === 'page_view').length, 1, `${path}: exactly one page view (silence is a failure)`);
  const view = r.hits.find((h) => h.includes('en=page_view'));
  assert.match(view, new RegExp(`dl=https://fpcconstructions\\.com${path.replaceAll('/', '\\/')}\\?utm_source=google(?:&|\\n|$)`), `${path}: canonical address, approved label kept`);
  assert.match(view, /dr=https:\/\/mail\.example\.com\/(?:&|\n|$)/, `${path}: referrer is an origin`);
  for (const h of r.hits) assert.deepEqual(leaks(h), [], `${path}: private marker reached Google`);
  assert.ok(r.cookies.length && r.cookies.every((c) => c.domain === HOST && c.secure), `${path}: cookies stay on ${HOST}, never .${HOST} (the CRM is a subdomain)`);
}

try {
  const paths = publicPages(services).map((f) => '/' + f.replace(/index\.html$/, '').replace(/\.html$/, ''));
  assert.ok(paths.length >= 16);
  const results = await Promise.all(paths.map((p) => visit(p)));
  results.forEach((r, i) => clean(r, paths[i]));
  const est = results[paths.indexOf('/estimate/')];
  assert.ok(events(est).includes('form_start'), 'form_start fires, so its fields were really inspected');
  assert.equal(new URL(est.url).searchParams.get('type'), 'concrete', 'the page keeps its own ?type= key');

  // Every place that is not the public site stays silent.
  for (const o of [{ host: 'crm.fpcconstructions.com' }, { host: 'www.fpcconstructions.com' }, { host: 'preview.example.com' }, { host: 'localhost' }, { scheme: 'http' }]) {
    const r = await visit('/', { ...o, wait: 100 });
    assert.deepEqual([r.loads, r.hits.length, r.cookies.length], [0, 0, 0], `${o.scheme || 'https'}://${o.host || HOST}: no analytics`);
  }
  // Must-fail controls: undo each protection and the same check has to catch it.
  const file = 'assets/site/analytics.js';
  const controls = [
    ['values set after gtag(js)', { file, from: /  gtag\('set', clean\);\n  gtag\('js', new Date\(\)\);\n  gtag\('config', ID, clean\);/, to: "  gtag('js', new Date());\n  gtag('config', ID);\n  gtag('set', clean);" }, '/'],
    ['campaign keys without a value list', { file, from: 'if (value && CAMPAIGN[key].indexOf(value) > -1)', to: 'if (value)' }, '/'],
    ['address bar left as typed', { file, from: '    tidyAddress();\n', to: '' }, '/'],
    ['full referrer', { file, from: "from = r.origin + '/'", to: 'from = r.href' }, '/'],
    ['cookies shared with the CRM', { file, from: "cookie_domain: 'none',", to: '' }, '/'],
    ['estimate form without its own action', { file: 'estimate/index.html', from: 'action="/estimate/" method="post"', to: 'method="post"' }, '/estimate/'],
  ];
  await Promise.all(controls.map(async ([name, mutate, path]) => {
    const r = await visit(path, { mutate });
    assert.throws(() => clean(r, path), assert.AssertionError, `control "${name}" was not caught`);
  }));
  console.log(`PASS (${REAL ? 'real Google tag, local copy' : 'stand-in tag'}): ${paths.length} public pages send one clean page view each; form answers, queries, fragments, unknown campaign values and referrer paths never leave; 5 other hosts silent; ${controls.length} must-fail controls caught.`);
} finally { await browser.close(); }
