// Finished-job rules, the porches HOLD, and the service-area list. Every job here is a placeholder fixture:
// none of it reaches a page (JOBS stays the only source the build reads).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JOBS, assertJob, renderJobs } from './jobs.mjs';
import { PORCHES, assertPorchesReady } from './porches.mjs';
import { TOWNS } from './towns.mjs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const opts = { now: new Date('2027-02-01T00:00:00Z'), exists: () => true };
const job = () => ({
  service: 'concrete', town: 'Aiken', state: 'SC', month: '2027-01', photosApproved: true,
  work: { en: 'PLACEHOLDER patio pour.', es: 'PLACEHOLDER colado de patio.' },
  photos: [{ id: 'placeholder-1', alt: { en: 'PLACEHOLDER photo', es: 'PLACEHOLDER foto' } }],
});

test('a complete placeholder job renders town, month and alt in both languages', () => {
  const en = renderJobs('concrete', 'en', 'Finished jobs', [job()], opts);
  assert.match(en, /Aiken, SC · January 2027/);
  assert.match(en, /alt="PLACEHOLDER photo"/);
  assert.match(renderJobs('concrete', 'es', 'Trabajos terminados', [job()], opts), /Aiken, SC · enero de 2027/);
  assert.equal(renderJobs('septic', 'en', 'Finished jobs', [job()], opts), '');
  assert.equal(renderJobs('concrete', 'en', 'Finished jobs', [], opts), '');
});
test('names, streets, prices, unapproved photos and unknown fields are refused', () => {
  const bad = (change) => { const j = job(); change(j); assert.throws(() => assertJob(j, opts), undefined, String(change)); };
  bad((j) => { j.customer = 'x'; });
  bad((j) => { j.town = '100 Example Road'; });
  bad((j) => { j.state = 'GA'; });
  bad((j) => { j.month = '2027-05'; });
  bad((j) => { j.photosApproved = false; });
  bad((j) => { j.photos = []; });
  bad((j) => { j.service = 'porches'; });
  for (const text of ['Patio on Example Road.', 'Work at 1234 Sample.', 'Patio for the Sample family.', 'Patio, $900.', 'Call 803-555-0100.', 'In the Sample subdivision.', 'Patio en calle Ejemplo.']) bad((j) => { j.work.en = text; });
  bad((j) => { j.photos[0].alt.es = 'Entrada en Example Drive'; });
  assert.throws(() => assertJob(job(), { ...opts, exists: () => false }));
});
test('no placeholder job is in the live list or on a live page', () => {
  for (const j of JOBS) assertJob(j);
  for (const f of ['services/concrete/index.html', 'services/septic-systems/index.html', 'services/drainage-site-work/index.html']) assert.ok(!/PLACEHOLDER|svc-hold/.test(read(f)), f);
});
test('porches stays unpublished while on HOLD', () => {
  assert.equal(PORCHES.enabled, false);
  assert.throws(() => assertPorchesReady({ ...PORCHES, enabled: true }), /HOLD/);
  for (const lang of ['en', 'es']) {
    assert.ok(!existsSync(new URL(PORCHES.url[lang].slice(1) + 'index.html', root)), 'held page file exists');
    for (const f of ['sitemap.xml', 'index.html', 'es/index.html', 'services/concrete/index.html']) assert.ok(!read(f).includes(PORCHES.url[lang]), `${f} links the held page`);
  }
});
test('service pages list exactly the towns the home page publishes', () => {
  const home = read('tools/site/src/home.html');
  const banks = [...home.matchAll(/<div class="bank">.*?<ul>(.*?)<\/ul>/g)].map((m) => [...m[1].matchAll(/<li[^>]*>(?:<span>)?([^<]+)/g)].map((x) => x[1].trim()));
  assert.deepEqual(banks, [TOWNS.sc, TOWNS.ga]);
});
test('drainage pages say sites under one acre can still need a stormwater permit, and send readers to SCDES', () => {
  const href = 'https://des.sc.gov/programs/bureau-water/stormwater/stormwater-construction-activities/less-1-acre-land-disturbance';
  const pages = [
    ['services/drainage-site-work/index.html', /less than one acre can also need coverage when it is part of a larger common plan of development or sale that disturbs one acre or more in total/, /before work starts, even if it is under one acre/],
    ['es/servicios/drenaje-terreno/index.html', /menos de un acre también puede necesitarlo si es parte de un plan común más grande de urbanización o venta que en total remueve un acre o más/, /Antes de empezar.*aunque sea menos de un acre/],
  ];
  for (const [file, commonPlan, beforeWork] of pages) {
    const permit = [...read(file).matchAll(/<p>((?:(?!<\/p>).)*)<\/p><a class="textlink" href="([^"]*)"/g)].find((m) => m[1].includes('SCDES') && m[1].includes('acre'));
    assert.ok(permit, `${file} has no SCDES paragraph`);
    assert.match(permit[1], commonPlan, file);
    assert.match(permit[1], beforeWork, file);
    assert.equal(permit[2], href, `${file} does not link the SCDES page for sites under one acre`);
  }
});
