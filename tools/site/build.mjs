// Builds the "Bench Cut" pages as plain committed HTML (GitHub Pages serves them as-is).
//
//   node tools/site/build.mjs           write index.html, es/index.html, estimate/index.html,
//                                       es/estimado/index.html and sitemap.xml
//   node tools/site/build.mjs --check   fail if any committed output differs from a fresh build
//
// No dependencies. Fails loudly on: an unknown {{token}}, a string key present in one
// language but not the other, a missing image file, or a leftover {{...}} in the output.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from './strings.mjs';
import { details } from './service-details.mjs';
import { TOWNS } from './towns.mjs';
import { renderJobs } from './jobs.mjs';
import { PORCHES, assertPorchesReady } from './porches.mjs';
import { renderReviews } from './reviews.mjs';
import { renderTreeWork, treeMediaFiles } from './media.mjs';
import { services, serviceLabels } from './services.mjs';
import { whatsappUrl, tiktokProfile, youtubeChannel, TIKTOK_IN_FIELD_NOTES } from './social.mjs';
import { licenseLine, licenseCredential } from './license.mjs';
import { GC, GC_PAGES, GC_STRINGS, renderGcPage, assertReadyToPublish } from './gc.mjs';
import { seasonScript, HOLIDAY_URL } from './holiday.mjs';
import { assertAnalyticsDisclosed } from './analytics.mjs';
const TIKTOK = tiktokProfile();
const YOUTUBE = youtubeChannel();
const WHATSAPP = whatsappUrl();

// ---------- Configuration ----------
const ORIGIN = 'https://fpcconstructions.com';
// CRM public lead route. CORS on the CRM allows only fpcconstructions.com and www.
const LEAD_ENDPOINT = 'https://crm.fpcconstructions.com/api/public/webhook/lead-intake';
// Cloudflare Web Analytics token. EMPTY = PLACEHOLDER: no token exists yet, so the beacon
// is emitted commented out. Paste the site token from the Cloudflare dashboard and rebuild.
const CF_WEB_ANALYTICS_TOKEN = '';
// Sitemap lastmod for the pages built here (kept fixed so --check is deterministic).
const LASTMOD = '2026-12-24';
// The service pages changed on their own date; change this one only when their text changes.
const SERVICE_LASTMOD = '2026-12-24';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
for (const asset of treeMediaFiles()) assert.ok(typeof asset === 'string' && existsSync(join(root, asset)), `Missing approved tree-work asset: ${asset}`);
const src = (f) => readFileSync(join(here, 'src', f), 'utf8');
const CHECK = process.argv.includes('--check');
// --gc-preview <dir>: build every page, GC pages included, into <dir> for review renders.
// Never writes into the repo; the public build is unchanged while GC.enabled is false.
const previewAt = process.argv.indexOf('--gc-preview');
const GC_PREVIEW = previewAt > -1 ? process.argv[previewAt + 1] : '';
if (previewAt > -1 && !GC_PREVIEW) throw new Error('--gc-preview needs an output directory');
assertReadyToPublish(GC);
const GC_ON = GC.enabled || !!GC_PREVIEW;
// --porches-preview <dir>: the held porches/decks/framing draft, for review only. Never writes into the repo.
const porchesAt = process.argv.indexOf('--porches-preview');
const PORCHES_PREVIEW = porchesAt > -1 ? process.argv[porchesAt + 1] : '';
if (porchesAt > -1 && !PORCHES_PREVIEW) throw new Error('--porches-preview needs an output directory');
assertPorchesReady(PORCHES);
const PREVIEW = GC_PREVIEW || PORCHES_PREVIEW;

// ---------- Strings: both languages must carry the same keys ----------
for (const [name, dict] of Object.entries({ common: S.common, home: S.home, estimate: S.estimate, holiday: S.holiday })) {
  const en = Object.keys(dict.en).sort(), es = Object.keys(dict.es).sort();
  assert.deepEqual(es, en, `strings.${name}: EN and ES keys differ`);
}

for (const service of [...services, PORCHES]) assert.deepEqual(Object.keys(service.en).sort(), Object.keys(service.es).sort(), `service ${service.id}: EN and ES keys differ`);
for (const [id, d] of Object.entries(details)) {
  assert.deepEqual(Object.keys(d.es).sort(), Object.keys(d.en).sort(), `service details ${id}: EN and ES keys differ`);
  for (const k of Object.keys(d.en)) assert.equal(d.es[k].length > 0, d.en[k].length > 0, `service details ${id}.${k} is empty in one language`);
  for (const k of ['visit', 'cost', 'permits', 'faqs']) assert.equal(d.es[k].length, d.en[k].length, `service details ${id}.${k}: EN and ES lengths differ`);
  assert.deepEqual(d.es.permits.map((p) => p.href), d.en.permits.map((p) => p.href), `service details ${id}: permit sources differ`);
}

// ---------- Partials ----------
const partialsSrc = src('partials.html');
const partial = (name) => {
  const m = partialsSrc.match(new RegExp(`<!--@${name}-->([\\s\\S]*?)<!--@end-->`));
  if (!m) throw new Error(`missing partial ${name}`);
  return m[1].trim();
};

// ---------- Images ----------
const PIC = {
  hero: { id: 'job-pavilion', alt: 'hero.alt', sizes: '(min-width: 1360px) 1000px, (min-width: 900px) 54vw, calc(100vw - 40px)', eager: true },
  deck: { id: 'job-deck', alt: 'g.deck.alt', sizes: '(min-width: 900px) 31vw, calc(100vw - 40px)' },
  pavilion: { id: 'job-pavilion-side', alt: 'g.pav.alt', sizes: '(min-width: 900px) 31vw, calc(50vw - 28px)' },
  roof: { id: 'job-roof', alt: 'g.roof.alt', sizes: '(min-width: 900px) 31vw, calc(50vw - 28px)' },
  headwall: { id: 'job-headwall', alt: 'core.d.alt', sizes: '(min-width: 900px) 48vw, calc(100vw - 40px)' },
  slab: { id: 'job-slab', alt: 'g.slab.alt', sizes: '(min-width: 900px) 48vw, calc(100vw - 40px)' },
  // defer: these sit inside Chrome's native lazy-load distance on phones, so `loading=lazy`
  // still fetched ~210 KB during the hero load. core.js loads them 600px before they scroll in.
  septic: { id: 'gallery-12', alt: 'core.s.alt', sizes: '(min-width: 1280px) 672px, (min-width: 900px) 52vw, calc(100vw - 40px)', defer: true },
  concrete: { id: 'project-1', alt: 'w3.alt', sizes: '(min-width: 900px) 31vw, calc(100vw - 40px)', defer: true },
  slabcard: { id: 'job-slab', alt: 'g.slab.alt', sizes: '(min-width: 900px) 31vw, calc(50vw - 28px)' },
  drainage: { id: 'gallery-9', alt: 'g.pipe.alt', sizes: '(min-width: 900px) 31vw, calc(100vw - 40px)' },
  w1: { id: 'gallery-3', alt: 'w1.alt', sizes: '(min-width: 1280px) 784px, (min-width: 900px) 62vw, 82vw' },
  w2: { id: 'gallery-8', alt: 'w2.alt', sizes: '(min-width: 1280px) 384px, (min-width: 900px) 31vw, 82vw' },
  w3: { id: 'project-1', alt: 'w3.alt', sizes: '(min-width: 1280px) 384px, (min-width: 900px) 31vw, 82vw' },
  w4: { id: 'gallery-7', alt: 'w4.alt', sizes: '(min-width: 1280px) 384px, (min-width: 900px) 31vw, 82vw' },
  w5: { id: 'project-5', alt: 'w5.alt', sizes: '(min-width: 1280px) 384px, (min-width: 900px) 31vw, 82vw' },
  w6: { id: 'gallery-15', alt: 'w6.alt', sizes: '(min-width: 1280px) 384px, (min-width: 900px) 31vw, 82vw' },
  public: { id: 'job-headwall', alt: 'core.d.alt', sizes: '(min-width: 900px) 31vw, calc(100vw - 40px)', defer: true },
  estimate: { id: 'gallery-14', alt: 'e.photo.alt', sizes: '(min-width: 1280px) 440px, 34vw' },
};
const widthsFor = (id) => {
  const w = [480, 800, 1200, 1600, 2000].filter((x) => existsSync(join(root, 'assets', 'img', `${id}-${x}.webp`)) && existsSync(join(root, 'assets', 'img', `${id}-${x}.avif`)));
  if (!w.length) throw new Error(`no images for ${id}; run node tools/site/images.mjs`);
  return w;
};
const srcset = (id, ext) => widthsFor(id).map((w) => `/assets/img/${id}-${w}.${ext} ${w}w`).join(', ');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function picture(p, t, deferred = p.defer) {
  const ws = widthsFor(p.id), max = ws[ws.length - 1], fallback = ws.includes(800) ? 800 : max;
  const load = p.eager ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  if (deferred) {
    // No src/srcset until core.js sets them; <noscript> carries the normal markup.
    return `<picture data-defer><source type="image/avif" data-srcset="${srcset(p.id, 'avif')}" sizes="${p.sizes}">` +
      `<img data-src="/assets/img/${p.id}-${fallback}.webp" data-srcset="${srcset(p.id, 'webp')}" sizes="${p.sizes}" width="${max}" height="${max * 3 / 4}" decoding="async" alt="${esc(t(p.alt))}"></picture>` +
      `<noscript>${picture(p, t, false)}</noscript>`;
  }
  return `<picture><source type="image/avif" srcset="${srcset(p.id, 'avif')}" sizes="${p.sizes}">` +
    `<img src="/assets/img/${p.id}-${fallback}.webp" srcset="${srcset(p.id, 'webp')}" sizes="${p.sizes}" width="${max}" height="${max * 3 / 4}" ${load} alt="${esc(t(p.alt))}"></picture>`;
}
const nub = (id) => `<span class="btn__nub" aria-hidden="true"><svg><use href="#i-${id}"/></svg></span>`;
const tnub = '<span class="textlink__nub" aria-hidden="true"><svg><use href="#i-chev"/></svg></span>';
const logo = (sizes, alt, lazy) => `<img src="/assets/brand/fpc-lockup-enhanced-light.svg" width="3543" height="2239" alt="${alt}"${lazy ? ' loading="lazy" decoding="async"' : ''}>`;

// ---------- Structured data ----------
const SERVICES = {
  en: ['Septic system installation and repair', 'Drainage and water control', 'Excavation', 'Land grading', 'Land clearing', 'Demolition', 'Concrete', 'Asphalt paving', 'Roofing', 'Decks', 'Carpentry', 'Outdoor living', 'Fencing', 'Brick and tile flooring', 'Electrical'],
  es: ['Instalación y reparación de sistemas sépticos', 'Drenaje y control de agua', 'Excavación', 'Nivelación de terrenos', 'Limpieza de terrenos', 'Demolición', 'Concreto', 'Pavimento de asfalto', 'Techos', 'Decks', 'Carpintería', 'Espacios al aire libre', 'Cercas', 'Pisos de ladrillo y azulejo', 'Trabajos eléctricos'],
};
const DESC = {
  en: 'Septic systems, drainage and site work for homes and land across the CSRA, from North Augusta, SC. Concrete, asphalt, roofing, decks, carpentry, outdoor living, fencing, flooring, demolition and electrical work too.',
  es: 'Sistemas sépticos, drenaje y trabajos de terreno para casas y terrenos en toda la zona del CSRA, desde North Augusta, SC. También concreto, asfalto, techos, decks, carpintería, espacios al aire libre, cercas, pisos, demolición y trabajos eléctricos.',
};
const CITIES = ['North Augusta, SC', 'Aiken, SC', 'Edgefield, SC', 'Augusta, GA', 'Martinez, GA', 'Evans, GA', 'Grovetown, GA', 'Thomson, GA', 'Waynesboro, GA'];
function business(lang) {
  const geo = { '@type': 'GeoCoordinates', latitude: 33.5018, longitude: -81.9651 };
  return {
    // Not "GeneralContractor" (fence): FPC is a septic/drainage/site-work business.
    '@type': ['LocalBusiness', 'HomeAndConstructionBusiness'],
    '@id': `${ORIGIN}/#business`,
    name: 'FPC Construction LLC',
    alternateName: 'FPC Construction',
    slogan: S.SLOGAN,
    description: DESC[lang],
    url: `${ORIGIN}/`,
    telephone: '+1-803-884-9305',
    email: 'info@fpcconstructions.com',
    logo: `${ORIGIN}/assets/brand/fpc-lockup-enhanced-light.svg`,
    image: [`${ORIGIN}/assets/img/og-1200x630.jpg`],
    knowsLanguage: ['en-US', 'es-US'],
    founder: { '@type': 'Person', name: 'Filemon Pineda', jobTitle: 'Owner' },
    // Same address as the Google Business Profile and privacy.html. The coordinates are the middle of North
    // Augusta, not the shop, so they describe the service circle only and are not claimed as the business location.
    address: { '@type': 'PostalAddress', streetAddress: '584 Ridge Rd', addressLocality: 'North Augusta', addressRegion: 'SC', postalCode: '29860', addressCountry: 'US' },
    // 50 mi x 1,609.34 m/mi = 80,467 m
    areaServed: [{ '@type': 'GeoCircle', geoMidpoint: geo, geoRadius: '80467' },
      ...CITIES.map((name) => ({ '@type': 'City', name })),
      { '@type': 'Place', name: 'Central Savannah River Area (CSRA)' }],
    // Mon–Sat 7–7 confirmed by operator after Filemon phone check, 2026-11-13.
    openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '07:00', closes: '19:00' }],
    hasOfferCatalog: { '@type': 'OfferCatalog', name: lang === 'es' ? 'Servicios' : 'Services', itemListElement: SERVICES[lang].map((name) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name } })) },
    // FPC channels (operator ruling 2026-11-20): TikTok and YouTube. No Meta/Facebook. Instagram is a visible link only,
    // so it is not a structured identity here. seo-check enforces this exact list on every business node.
    sameAs: [...(TIKTOK ? [TIKTOK] : []), ...(YOUTUBE ? [YOUTUBE] : [])],
    ...(licenseCredential(lang) ? { hasCredential: licenseCredential(lang) } : {}),
  };
}
const ldScript = (obj) => `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2).replace(/</g, '\\u003c')}\n</script>`;
const strip = (html) => html.replace(/<[^>]+>/g, '');
function jsonld(page, lang, t, url) {
  const graph = [];
  const webpage = { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: t('meta.title'), inLanguage: lang === 'es' ? 'es-US' : 'en-US', about: { '@id': `${ORIGIN}/#business` } };
  if (page === 'home') {
    graph.push(business(lang), webpage);
    graph.push({ '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: webpage.inLanguage,
      mainEntity: [1, 2, 3, 4].map((n) => ({ '@type': 'Question', name: t(`faq.${n}q`), acceptedAnswer: { '@type': 'Answer', text: strip(t(`faq.${n}a`)) } })) });
  } else {
    graph.push(webpage);
    if (page === 'service') graph.push(business(lang), { '@type': 'Service', '@id': `${url}#service`, name: t('service.label'), serviceType: t('service.label'), description: t('service.intro'), url, provider: { '@id': `${ORIGIN}/#business` }, areaServed: CITIES.map(name => ({ '@type': 'City', name })) },
      { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumbs`, itemListElement: [['FPC Construction', `${ORIGIN}${lang === 'es' ? '/es/' : '/'}`], [t('crumb.services'), `${ORIGIN}${lang === 'es' ? '/es/' : '/'}#services`], [t('service.label'), url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
  }
  return ldScript({ '@context': 'https://schema.org', '@graph': graph });
}

// ---------- Analytics ----------
// Google Analytics 4 (operator 2026-12-21): assets/site/analytics.js, public host only. The build refuses to
// ship it unless privacy.html names Google Analytics and this measurement ID in English AND in Spanish.
const GA4_ID = readFileSync(join(root, 'assets', 'site', 'analytics.js'), 'utf8').match(/var ID = '([^']*)';/)[1];
assertAnalyticsDisclosed(GA4_ID, readFileSync(join(root, 'privacy.html'), 'utf8'));
const ga4 = GA4_ID ? '<script src="/assets/site/analytics.js" defer></script>' : '';
// Cloudflare Web Analytics stays OFF until a token exists AND privacy.html discloses it. The A2P texting
// campaign relies on that page, so the build refuses to emit the beacon while the policy does not name
// Cloudflare Web Analytics.
if (CF_WEB_ANALYTICS_TOKEN && !/Cloudflare Web Analytics/i.test(readFileSync(join(root, 'privacy.html'), 'utf8'))) {
  throw new Error('CF_WEB_ANALYTICS_TOKEN is set but privacy.html does not disclose Cloudflare Web Analytics. Update privacy.html first.');
}
const analytics = CF_WEB_ANALYTICS_TOKEN
  ? `${ga4}<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: CF_WEB_ANALYTICS_TOKEN })}'></script>`
  : ga4;

// ---------- PayPal Pay Later message ----------
// Languages whose pages carry the message. PayPal renders this US Pay Later message in English
// even with locale=es_US on the SDK and data-pp-locale/data-pp-language on the message
// (measured 2026-10-18, phase1-r1/vendors-live-r1.json), so Spanish pages leave it out and
// rely on the Spanish FAQ answer, which already explains paying over time through PayPal.
// Add 'es' here once PayPal renders it in Spanish; core.js already passes es_US.
const PAYPAL_MESSAGE_LANGS = ['en'];
// The SDK loads only when the answer is opened (assets/site/core.js), never on page load.
// No data-pp-amount on purpose: the page quotes no prices. Black text: light concrete background.
const ppSlot = (lang) => PAYPAL_MESSAGE_LANGS.includes(lang)
  ? '<div class="pp-slot" data-pp-message data-pp-style-layout="text" data-pp-style-logo-type="inline" data-pp-style-text-color="black"></div>'
  : '<!-- PayPal Pay Later message: English pages only until PayPal renders it in Spanish (tools/site/build.mjs). -->';

// ---------- Pages ----------
const PAGES = [
  { key: 'home', tpl: 'home.html', url: { en: '/', es: '/es/' } },
  { key: 'estimate', tpl: 'estimate.html', url: { en: '/estimate/', es: '/es/estimado/' } },
  // Holiday thank-you (2026-11-21). The season copy and the home strip switch by date in the browser.
  { key: 'holiday', tpl: 'holidays.html', url: HOLIDAY_URL },
  ...services.map(service => ({ key: 'service', tpl: 'service.html', url: service.url, service, lastmod: SERVICE_LASTMOD })),
  ...(PORCHES.enabled || PORCHES_PREVIEW ? [{ key: 'service', tpl: 'service.html', url: PORCHES.url, service: PORCHES, lastmod: SERVICE_LASTMOD }] : []),
  // General-contractor pages: emitted only on license day (GC.enabled) or into a --gc-preview folder.
  ...(GC_ON ? Object.entries(GC_PAGES).map(([gc, url]) => ({ key: 'gc', gc, tpl: 'gc.html', url })) : []),
];
const urlOf = (key, lang) => PAGES.find((p) => p.key === key).url[lang];
const fileFor = (url) => join(root, url.replace(/^\//, ''), 'index.html');
// One cached stylesheet for every built page (tools/site/src/site.css -> assets/site/site.css).
const siteCss = src('site.css');
const cssHash = createHash('sha256').update(siteCss).digest('hex').slice(0, 10);
const estimateCss = src('estimate.css');
// ---------- Service page sections (text from service-details.mjs, our own copy) ----------
const townList = (t) => `<p class="muted">${t('area.p')}</p>` +
  `<h3 class="svc-sub">${t('area.sc')}</h3><p class="muted">${TOWNS.sc.join(' · ')}</p><h3 class="svc-sub">${t('area.ga')}</h3><p class="muted">${TOWNS.ga.join(' · ')}</p><p class="muted">${t('area.note')}</p>`;
function serviceSections(service, lang, t) {
  const d = details[service.id]?.[lang];
  if (!d) return { before: '', after: '' };
  const section = (h, body) => `<section class="svc-section" data-reveal><h2 class="h2">${h}</h2>${body}</section>`;
  const list = (tag, items) => `<${tag} class="svc-list">${items.map((x) => `<li>${x}</li>`).join('')}</${tag}>`;
  const link = (href, label) => `<a class="textlink" href="${href}" rel="noopener"><span class="textlink__label">${label}</span>${tnub}</a>`;
  return {
    before: section(d['visit.h'], list('ol', d.visit)) + section(d['cost.h'], list('ul', d.cost)),
    after: section(d['permits.h'], d.permits.map((p) => `<p>${p.text}</p>${link(p.href, p.label)}`).join('')) +
      section(t('service.faq.h'), d.faqs.map(([q, a]) => `<h3 class="svc-sub">${q}</h3><p>${a}</p>`).join('')),
  };
}
// Three equal job photos under each service page, picked to fit the service.
const SHOTS = {
  septic: [['w2', 'w2'], ['w4', 'w4'], ['w5', 'w5']],
  concrete: [['w6', 'w6'], ['w3', 'w3'], ['headwall', 'core.d.cap']],
  drainage: [['drainage', 'g.pipe'], ['w4', 'w4'], ['w5', 'w5']],
};
const shots = (service, t) => (SHOTS[service.id] || SHOTS.septic).map(([img, cap]) =>
  `<figure class="shot" data-reveal><div class="frame">${picture(PIC[img], t)}</div><figcaption><span>${t(cap)}</span></figcaption></figure>`).join('\n        ');

// The headline's last phrase carries the gold accent line.
// A short last pair ("too big.") stays together with a no-break space, so no line is a lone word. Long pairs may wrap.
const headingHtml = (h) => { const parts = h.split(/(?<=\.)\s+/).map((p) => p.replace(/ (?=[^ ]+$)/, (space, at) => (p.length - p.lastIndexOf(' ', at - 1) <= 11 ? '\u00a0' : space))); return parts.slice(0, -1).join('<br>') + '<br><span class="display__accent">' + parts[parts.length - 1] + '</span>'; };

function render(page, lang) {
  const dict = { ...S.common[lang], ...(page.key === 'holiday' ? { ...S.home[lang], ...serviceLabels[lang], ...S.holiday[lang] } : page.key === 'service' || page.key === 'gc' ? { ...S.home[lang], ...serviceLabels[lang], ...(page.service ? page.service[lang] : {}), ...(page.key === 'gc' ? { 'meta.title': GC_STRINGS[lang][`gc.${page.gc === 'commercial' ? 'c' : page.gc === 'capabilities' ? 'cap' : 'sub'}.meta.title`], 'meta.desc': GC_STRINGS[lang][`gc.${page.gc === 'commercial' ? 'c' : page.gc === 'capabilities' ? 'cap' : 'sub'}.meta.desc`] } : {}) } : S[page.key][lang]) };
  const t = (k) => { if (!(k in dict)) throw new Error(`missing string ${k} (${page.key}/${lang})`); return dict[k]; };
  const reviews = renderReviews(t);
  const sections = page.service ? serviceSections(page.service, lang, t) : { before: '', after: '' };
  const other = lang === 'en' ? 'es' : 'en';
  const cur = ' aria-current="true"';
  const hero = PIC.hero;
  const v = {
    lang,
    home: urlOf('home', lang),
    estimate: urlOf('estimate', lang),
    holidays: urlOf('holiday', lang),
    seasonScript: page.key === 'holiday' ? seasonScript('[data-season-scope]') : '',
    stripScript: page.key === 'home' ? seasonScript('[data-season-sticker]') : '',
    holidayRows: page.key !== 'holiday' ? '' : services.map(s => `<a class="row" href="${s.url[lang]}"><span class="row__name">${s[lang]['service.label']}</span><span class="row__desc">${s[lang]['service.h']}</span>${tnub}</a>`).join(''),
    smsUrl: lang === 'es' ? '/es/sms-opt-in/' : '/sms-opt-in',
    enUrl: page.url.en, esUrl: page.url.es,
    enAbs: ORIGIN + page.url.en, esAbs: ORIGIN + page.url.es,
    canonical: ORIGIN + page.url[lang],
    enCurrent: lang === 'en' ? cur : '', esCurrent: lang === 'es' ? cur : '',
    estCurrent: page.key === 'estimate' ? ' aria-current="page"' : '',
    ogLocale: lang === 'es' ? 'es_US' : 'en_US', ogLocaleAlt: other === 'es' ? 'es_US' : 'en_US',
    preload: page.key === 'home'
      ? `<link rel="preload" as="image" type="image/avif" imagesrcset="${srcset(hero.id, 'avif')}" imagesizes="${hero.sizes}" fetchpriority="high">`
      : '',
    commercialUrl: GC_ON ? GC_PAGES.commercial[lang] : `${urlOf('home', lang)}#commercial`,
    commercialLane: GC_ON ? GC_PAGES.commercial[lang] : `${urlOf('estimate', lang)}?type=commercial-and-public-works`,
    commercialCurrent: page.gc === 'commercial' ? ' aria-current="page"' : '',
    gcFooter: GC_ON ? `<li><a href="${GC_PAGES.capabilities[lang]}">${GC_STRINGS[lang]['gc.nav.cap']}</a></li><li><a href="${GC_PAGES.subcontractors[lang]}">${GC_STRINGS[lang]['gc.nav.subs']}</a></li>` : '',
    gcBody: page.key === 'gc' ? renderGcPage(page.gc, lang, {
      t, nub: (id = 'chev') => nub(id), tnub: () => tnub,
      label: (no, text) => (no === 'mark' ? `<p class="label"><span class="label__mark" aria-hidden="true"></span>${text}</p>` : ''),
      pic: (id, alt) => picture({ id, alt: '__raw', sizes: '(min-width: 900px) 52vw, calc(100vw - 52px)', eager: true }, (k) => (k === '__raw' ? alt : t(k)), false),
      estimateUrl: urlOf('estimate', lang), url: (k) => GC_PAGES[k][lang],
    }, { preview: !GC.enabled }) : '',
    inlineCss: page.key === 'estimate' ? `<style>\n${estimateCss.trim()}\n</style>` : '',
    cssHash,
    heading: page.key === 'home' ? headingHtml(t('hero.heading')) : '',
    footFil: page.key === 'home' ? '' : `<p class="small muted">${t('foot.fil')}</p>`,
    licenseFooter: licenseLine(lang) ? `<p class="small footer-license">${esc(licenseLine(lang))}</p>` : '',
    septicCurrent: page.service?.id === 'septic' ? ' aria-current="page"' : '',
    concreteCurrent: page.service?.id === 'concrete' ? ' aria-current="page"' : '',
    relatedRows: page.key !== 'service' ? '' : services.filter(s => s.id !== page.service?.id).map(s => `<a class="row" href="${s.url[lang]}"><span class="row__name">${s[lang]['service.label']}</span><span class="row__desc">${s[lang]['service.h']}</span>${tnub}</a>`).join('') + `<a class="row" href="${urlOf('home', lang)}#commercial"><span class="row__name">${t('core.public.h')}</span><span class="row__desc">${t('core.public.cta')}</span>${tnub}</a>`,
    jsonld: jsonld(page.key, lang, t, ORIGIN + page.url[lang]),
    analytics,
    reviewSummary: reviews.summary, reviewSection: reviews.section, reviewFooter: reviews.footer, reviewAsk: reviews.ask,
    treeWork: page.key === 'home' ? renderTreeWork(lang, t) : '',
    whatsappHero: WHATSAPP ? `<a class="hero__wa" href="${esc(WHATSAPP)}" rel="noopener">WhatsApp <span aria-hidden="true">↗</span></a>` : '',
    whatsappFooter: WHATSAPP ? `<a class="social__text" href="${esc(WHATSAPP)}" rel="noopener">WhatsApp<span class="vh"> FPC Construction</span></a>` : '',
    tiktok: TIKTOK ? `<a href="${esc(TIKTOK)}" aria-label="${esc(t('foot.tt'))}" rel="noopener"><svg aria-hidden="true"><use href="#i-tt"/></svg></a>` : '',
    youtube: YOUTUBE ? `<a class="social__text" href="${esc(YOUTUBE)}" rel="noopener">YouTube<span class="vh"> FPC Construction</span></a>` : '',
    youtubeStory: YOUTUBE && page.key !== 'estimate' ? `<a class="social-story panel" href="${esc(YOUTUBE)}" rel="noopener"><span>YouTube</span><span>${t('field.watch')} <span aria-hidden="true">↗</span></span></a>` : '',
    tiktokStory: TIKTOK && TIKTOK_IN_FIELD_NOTES && page.key !== 'estimate' ? `<a class="social-story panel" href="${esc(TIKTOK)}" rel="noopener"><span>TikTok</span><span>${t('field.watch')} <span aria-hidden="true">↗</span></span></a>` : '',
    concreteUrl: services.find(s => s.id === 'concrete').url[lang],
    septicUrl: services.find(s => s.id === 'septic').url[lang],
    drainageUrl: services.find(s => s.id === 'drainage').url[lang],
    serviceType: page.service?.type || '',
    serviceMedia: page.service?.photo ? `<div class="svc-hero__media">\n          <figure class="bezel"><div class="frame">${picture({ ...PIC[page.service.photo], eager: true, defer: false, sizes: '(min-width: 900px) 44vw, calc(100vw - 40px)' }, t, false)}</div></figure>\n        </div>` : '',
    serviceBefore: sections.before,
    serviceAfter: sections.after,
    townList: page.key === 'service' ? townList(t) : '',
    shots: page.service ? shots(page.service, t) : '',
    jobs: page.service ? renderJobs(page.service.id, lang, t('service.jobs.h')) : '',
    holdBanner: page.service === PORCHES && !PORCHES.enabled ? `<p class="wrap svc-hold" role="note"><b>${PORCHES.hold}</b></p>` : '',
    relatedServices: services.filter(s => s.id !== page.service?.id).map(s => `<a href="${s.url[lang]}">${s[lang]['service.label']}</a>`).join(''),
    ppSlot: ppSlot(lang),
    endpoint: LEAD_ENDPOINT,
    langEnChecked: lang === 'en' ? ' checked' : '', langEsChecked: lang === 'es' ? ' checked' : '',
    formMsgs: page.key === 'estimate' ? JSON.stringify(Object.fromEntries(S.FORM_RUNTIME_KEYS.map((k) => [k, t(k)]))).replace(/</g, '\\u003c') : '',
    logoHeader: logo('(min-width: 900px) 88px, 72px', esc(t('logo.alt'))),
    logoIsland: logo('56px', ''),
    logoFooter: logo('(min-width: 900px) 88px, 72px', esc(t('logo.alt')), true),
  };
  const expand = (html, depth = 0) => {
    if (depth > 4) throw new Error('partial nesting too deep');
    return html
      .replace(/\{\{nub(?::([a-z]+))?\}\}/g, (_, id) => nub(id || 'chev'))
      .replace(/\{\{tnub\}\}/g, tnub)
      .replace(/\{\{> ([a-z]+)\}\}/g, (_, n) => expand(partial(n), depth + 1))
      .replace(/\{\{row ([a-z-]+) ([a-z]+)\}\}/g, (_, slug, k) =>
        `<li><a class="row" href="${slug === 'concrete' ? services.find(s => s.id === 'concrete').url[lang] : `${v.estimate}?type=${slug}`}"><span class="row__name">${t(`svc.${k}`)}</span><span class="row__desc">${t(`svc.${k}.d`)}</span>${tnub}</a></li>`)
      .replace(/\{\{chip ([a-z-]+) ([a-z]+)\}\}/g, (_, slug, k) =>
        `<label class="chip"><input type="radio" name="project_type" value="${slug}"><span>${t(`t.${k}`)}</span></label>`)
      .replace(/\{\{img\.([a-z0-9]+)\}\}/g, (_, n) => { if (!PIC[n]) throw new Error(`unknown image ${n}`); return picture(PIC[n], t); })
      .replace(/\{\{v\.([a-zA-Z]+)\}\}/g, (_, k) => { if (!(k in v)) throw new Error(`unknown var ${k}`); return v[k]; })
      .replace(/\{\{t\.([a-z0-9.]+)\}\}/g, (_, k) => t(k));
  };
  // v.css and v.jsonld can contain "{" sequences, so substitute them last via placeholders.
  const raw = src(page.tpl).replace('{{v.inlineCss}}', '\u0000CSS\u0000').replace('{{v.jsonld}}', '\u0000LD\u0000');
  let html = expand(raw);
  if (/\{\{[^}]*\}\}/.test(html)) throw new Error(`unresolved token in ${page.key}/${lang}: ${html.match(/\{\{[^}]*\}\}/)[0]}`);
  html = html.replace('\u0000CSS\u0000', v.inlineCss).replace('\u0000LD\u0000', v.jsonld).replace(/[ \t]+$/gm, '');
  if (page.service === PORCHES && !PORCHES.enabled) html = html.replace('content="index, follow, max-image-preview:large"', 'content="noindex, nofollow"');
  return html;
}

function sitemap() {
  const rows = [];
  for (const p of PAGES) for (const lang of ['en', 'es']) {
    rows.push(`  <url>
    <loc>${ORIGIN}${p.url[lang]}</loc>
    <lastmod>${p.lastmod || LASTMOD}</lastmod>
    <xhtml:link rel="alternate" hreflang="en-US" href="${ORIGIN}${p.url.en}"/>
    <xhtml:link rel="alternate" hreflang="es-US" href="${ORIGIN}${p.url.es}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}${p.url.en}"/>
    <changefreq>monthly</changefreq>
    <priority>${p.key === 'home' ? '1.0' : p.key === 'holiday' ? '0.5' : '0.8'}</priority>
  </url>`);
  }
  for (const legal of ['privacy', 'terms', 'sms-opt-in', 'es/sms-opt-in/']) rows.push(`  <url>
    <loc>${ORIGIN}/${legal}</loc>
    <lastmod>${legal === 'privacy' ? '2026-12-22' : '2026-11-12'}</lastmod>${legal.includes('sms-opt-in') ? `
    <xhtml:link rel="alternate" hreflang="en-US" href="${ORIGIN}/sms-opt-in"/>
    <xhtml:link rel="alternate" hreflang="es-US" href="${ORIGIN}/es/sms-opt-in/"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/sms-opt-in"/>` : ''}
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${rows.join('\n')}
</urlset>
`;
}

const outputs = [];
for (const p of PAGES) for (const lang of ['en', 'es']) outputs.push([fileFor(p.url[lang]), render(p, lang)]);
outputs.push([join(root, 'sitemap.xml'), sitemap()]);
outputs.push([join(root, 'assets', 'site', 'site.css'), siteCss]);

let stale = 0;
for (const [file, content] of outputs) {
  const rel = file.slice(root.length + 1);
  if (PREVIEW) { const out = join(PREVIEW, rel); mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, content); continue; }
  if (CHECK) {
    const now = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (now !== content) { stale++; console.error(`stale: ${rel} (run node tools/site/build.mjs)`); }
  } else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    console.log(`wrote ${rel} ${Buffer.byteLength(content)} bytes`);
  }
}
if (PREVIEW) console.log(`Preview written to ${PREVIEW} (not the repo)`);
if (CHECK) { if (stale) process.exit(1); console.log(`all ${outputs.length} built files match their sources`); }
