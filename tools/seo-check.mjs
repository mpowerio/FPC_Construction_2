// Local SEO checks for the built pages. Run from the repository root: node tools/seo-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { services } from './site/services.mjs';
import { releaseProblems } from './site/release-policy.mjs';
import { claimProblems, publicPages, cssProblems, linkedStylesheets, socialProblems } from './site/claim-guard.mjs';

const root = process.cwd();
const ORIGIN = 'https://fpcconstructions.com';
const PAGES = [
  { file: 'index.html', url: '/', twin: '/es/', lang: 'en', home: true },
  { file: 'es/index.html', url: '/es/', twin: '/', lang: 'es', home: true },
  { file: 'estimate/index.html', url: '/estimate/', twin: '/es/estimado/', lang: 'en' },
  { file: 'es/estimado/index.html', url: '/es/estimado/', twin: '/estimate/', lang: 'es' },
];
// Michael ordered the slogan as the home headline (2026-12-24); these lock that wording.
const SLOGAN = 'No job too small. No dream too big.';
const SLOGAN_ES = 'Ningún trabajo es demasiado chico. Ningún sueño es demasiado grande.';
const failures = [];
const fail = (page, message) => failures.push(`${page.file}: ${message}`);
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

for (const page of PAGES) {
  const html = fs.readFileSync(path.join(root, page.file), 'utf8');
  for (const problem of releaseProblems(html, { allowDraft: process.argv.includes('--allow-draft') })) fail(page, problem);
  const meta = (name) => (html.match(new RegExp(`<meta name="${name}" content="([^"]*)">`)) || [])[1] || '';

  if (!html.startsWith(`<!DOCTYPE html>\n<html lang="${page.lang}">`)) fail(page, `html lang must be ${page.lang}`);
  const canonical = (html.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
  if (canonical !== ORIGIN + page.url) fail(page, `canonical is ${canonical}, expected ${ORIGIN + page.url}`);
  const enUrl = page.lang === 'en' ? page.url : page.twin, esUrl = page.lang === 'es' ? page.url : page.twin;
  for (const [hl, url] of [['en-US', enUrl], ['es-US', esUrl], ['x-default', enUrl]]) {
    if (!html.includes(`<link rel="alternate" hreflang="${hl}" href="${ORIGIN}${url}">`)) fail(page, `missing hreflang ${hl} -> ${url}`);
  }

  const description = meta('description');
  if (!description.includes('North Augusta')) fail(page, 'meta description should name North Augusta');
  if (description.length < 110 || description.length > 200) fail(page, `meta description length ${description.length} (want 110-200)`);


  const graphs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
    try { const j = JSON.parse(m[1]); return j['@graph'] || [j]; } catch (e) { fail(page, `JSON-LD does not parse: ${e.message}`); return []; }
  });
  const types = (n) => [].concat(n['@type']);
  const webpage = graphs.find((n) => types(n).includes('WebPage'));
  if (!webpage || webpage.inLanguage !== (page.lang === 'es' ? 'es-US' : 'en-US')) fail(page, 'WebPage JSON-LD missing or wrong inLanguage');

  // Analytics stays OFF until privacy.html discloses it (the policy currently says there is none).
  if (/cloudflareinsights|data-cf-beacon/.test(html) && !/Cloudflare Web Analytics/i.test(fs.readFileSync(path.join(root, 'privacy.html'), 'utf8'))) {
    fail(page, 'analytics beacon present but privacy.html does not disclose Cloudflare Web Analytics');
  }
  // PayPal renders its Pay Later message in English only, so Spanish pages must not carry it.
  if (page.lang === 'es' && /data-pp-message/.test(html)) fail(page, 'Spanish page carries the English-only PayPal message');
  if (page.home) {
    // Every fragment the old home page published (its nav, footer and section ids) must still
    // resolve, so existing links and bookmarks land on a section instead of the top of the page.
    for (const id of ['main', 'home', 'about', 'services', 'projects', 'testimonials', 'featured', 'faq', 'contact']) {
      const n = (html.match(new RegExp(` id="${id}"`, 'g')) || []).length;
      if (n !== 1) fail(page, `legacy fragment #${id} must exist exactly once (found ${n})`);
    }
    // Preserve the legacy bookmark target in the work gallery.
    const work = (html.match(/<section class="work" id="work"[\s\S]*?<\/section>/) || [''])[0];
    if (!work.includes(' id="testimonials"')) fail(page, '#testimonials must point into the Recent work section');
    const business = graphs.find((n) => types(n).includes('LocalBusiness'));
    if (!business) { fail(page, 'LocalBusiness JSON-LD missing'); continue; }
    if (!types(business).includes('HomeAndConstructionBusiness')) fail(page, 'LocalBusiness should also be HomeAndConstructionBusiness');
    if (business.slogan !== SLOGAN) fail(page, 'JSON-LD slogan must be the locked slogan, verbatim');
    const a = business.address || {};
    if (`${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}` !== '584 Ridge Rd, North Augusta, SC 29860') fail(page, 'address must match the Google Business Profile: 584 Ridge Rd, North Augusta, SC 29860');
    if (business.name !== 'FPC Construction LLC') fail(page, 'business name must be FPC Construction LLC');
    for (const city of ['North Augusta, SC', 'Aiken, SC', 'Augusta, GA']) if (!(business.areaServed || []).some((x) => x.name === city)) fail(page, `areaServed should name ${city}`);
    if (business.aggregateRating || business.review) fail(page, 'no self-published rating or review markup');
    if (business.telephone !== '+1-803-884-9305') fail(page, 'telephone must be +1-803-884-9305');
    const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
    if (headings.length !== 1 || !decode(headings[0]?.[1] || '')) fail(page, 'exactly one non-empty H1 required');
    const want = page.lang === 'es' ? SLOGAN_ES : SLOGAN;
    if (headings.length === 1 && decode(headings[0][1].replace(/<br>/g, ' ')) !== want) fail(page, 'locked slogan headline must be the H1, verbatim');

    const faq = graphs.find((n) => types(n).includes('FAQPage'));
    const visible = [...html.matchAll(/<summary>([\s\S]*?)<span class="faq__nub"/g)].map((m) => decode(m[1]));
    if (!faq) fail(page, 'FAQPage JSON-LD missing');
    else {
      const structured = faq.mainEntity.map((q) => q.name);
      const onlyLd = structured.filter((q) => !visible.includes(q)), onlyPage = visible.filter((q) => !structured.includes(q));
      if (onlyLd.length) fail(page, `FAQ JSON-LD questions not visible: ${onlyLd.join(' | ')}`);
      if (onlyPage.length) fail(page, `visible FAQ questions missing from JSON-LD: ${onlyPage.join(' | ')}`);
    }
  }
}

// Release policy covers every public page (the same inventory as the claim guard), so a new page cannot skip it.
for (const file of publicPages(services)) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  for (const problem of releaseProblems(html, { allowDraft: process.argv.includes('--allow-draft') })) fail({file}, problem);
}

const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
for (const p of PAGES) if (!locs.includes(ORIGIN + p.url)) failures.push(`sitemap.xml: missing ${ORIGIN + p.url}`);
if (locs.some((u) => u.includes('#'))) failures.push('sitemap.xml: lists fragment URLs');

// Claim guard (parse5, positive structure) over every public page. See tools/site/claim-guard.mjs.
// FPC channels (operator 2026-11-20): no Meta anywhere; every business node's sameAs is exactly TikTok + YouTube.
// Parser-based (claim-guard.mjs socialProblems), on EVERY public page (site #54 review).
for (const file of publicPages(services)) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  for (const problem of socialProblems(html)) fail({ file }, problem);
  for (const problem of claimProblems(html, { file })) fail({ file }, problem);
}

// Stylesheets render generated content too (content: "…"). Check EVERY .css file in the tree (outside node_modules
// and .git), and every stylesheet any public page links, wherever it lives. An external stylesheet cannot be checked
// here, so it fails closed.
const scannedCss = new Set();
const scanCss = (abs, rel) => {
  if (scannedCss.has(abs)) return; scannedCss.add(abs);
  for (const problem of cssProblems(fs.readFileSync(abs, 'utf8'))) fail({ file: rel }, problem);
};
{
  const stack = [root];
  while (stack.length) {
    const d = stack.pop();
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const f = path.join(d, e.name);
      if (e.isDirectory()) stack.push(f);
      else if (e.name.toLowerCase().endsWith('.css')) scanCss(f, path.relative(root, f));
    }
  }
}
for (const file of publicPages(services)) {
  for (const href of linkedStylesheets(fs.readFileSync(path.join(root, file), 'utf8'))) {
    if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) { fail({ file }, `external stylesheet cannot be claim-checked: ${href}`); continue; }
    const clean = decodeURIComponent(href.split(/[?#]/)[0]);
    const abs = clean.startsWith('/') ? path.join(root, clean) : path.join(root, path.dirname(file), clean);
    if (!abs.startsWith(root) || !fs.existsSync(abs)) { fail({ file }, `linked stylesheet not found in the repo: ${href}`); continue; }
    scanCss(abs, path.relative(root, abs));
  }
}

if (failures.length) {
  console.error('SEO check failed:');
  failures.forEach((m) => console.error(`- ${m}`));
  process.exit(1);
}
console.log(`SEO check passed (${PAGES.length} pages + sitemap).`);
