// Finished jobs on the service pages. To publish one (docs/FINISHED-JOBS.md):
//   1. node tools/site/job-photo.mjs <photo file> <short-id>      (resizes and removes GPS and camera data)
//   2. add one entry to JOBS below
//   3. node tools/site/build.mjs, then open a PR
// Never put a customer's name, street, subdivision, phone or price anywhere here or in a photo. With JOBS empty
// the pages show nothing at all: no heading, no placeholder.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeHtml as esc } from './content-utils.mjs';
import { TOWNS } from './towns.mjs';

export const JOBS = [
  // {
  //   service: 'concrete',               // septic | drainage | concrete
  //   town: 'Aiken', state: 'SC',        // a town from towns.mjs
  //   month: '2027-01',
  //   work: { en: 'What was done, one or two sentences.', es: '...' },
  //   photosApproved: true,              // the owner OK'd these photos, and no face, plate or house number shows
  //   photos: [{ id: 'aiken-patio-1', alt: { en: '...', es: '...' } }],
  // },
];

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
};
const SERVICES = ['septic', 'drainage', 'concrete'];
const KEYS = ['month', 'photos', 'photosApproved', 'service', 'state', 'town', 'work'];
// A safety net, not a privacy review: it cannot recognise a person's name. The person adding the job checks that.
const PRIVATE = [
  [/\b[A-Z][\w'-]*\s+(?:Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Circle|Cir|Place|Pl|Trail|Highway|Hwy)\b/, 'a street name'],
  [/\b(?:calle|avenida|camino|carretera)\s+[A-Z]/i, 'a street name'],
  [/\b\d{2,6}\s+[A-Z][a-z]+/, 'a house number'],
  [/\b(?:subdivision|fraccionamiento)\b/i, 'a subdivision'],
  [/\b(?:Mr|Mrs|Ms|Sr|Sra|family|familia)\b\.?/, 'a customer'],
  [/\$\s?\d|\b\d[\d,]*\s?(?:dollars|d[óo]lares)\b/i, 'a price'],
  [/\d{3}[-. )]\s?\d{3}[-. ]\d{4}/, 'a phone number'],
  [/\S+@\S+\.\S+/, 'an email address'],
];

export function photoFiles(id, root = ROOT) {
  return [480, 800].flatMap((w) => ['avif', 'webp'].map((ext) => join(root, 'assets', 'img', `job-${id}-${w}.${ext}`)));
}

export function assertJob(job, { now = new Date(), exists = existsSync } = {}) {
  assert.deepEqual(Object.keys(job).sort(), KEYS, `job fields must be exactly: ${KEYS.join(', ')}`);
  assert.ok(SERVICES.includes(job.service), `job service must be one of ${SERVICES.join(', ')} (porches is on HOLD)`);
  assert.ok((TOWNS[String(job.state).toLowerCase()] || []).includes(job.town), `"${job.town}, ${job.state}" is not a published service-area town`);
  assert.match(job.month, /^\d{4}-(0[1-9]|1[0-2])$/, 'job month must be YYYY-MM');
  assert.ok(job.month <= now.toISOString().slice(0, 7), 'job month is in the future');
  assert.equal(job.photosApproved, true, 'photosApproved must be true: the owner approves every photo');
  assert.ok(Array.isArray(job.photos) && job.photos.length, 'a job needs at least one approved photo');
  for (const p of job.photos) {
    assert.match(p.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'photo id: lower-case words and dashes');
    for (const f of photoFiles(p.id)) assert.ok(exists(f), `missing photo file ${f} (run tools/site/job-photo.mjs)`);
  }
  for (const lang of ['en', 'es']) {
    for (const text of [job.work?.[lang], ...job.photos.map((p) => p.alt?.[lang])]) {
      assert.ok(typeof text === 'string' && text.trim() && text.length <= 240, `job text and photo alt are needed in ${lang}, 240 characters at most`);
      for (const [rx, what] of PRIVATE) assert.ok(!rx.test(text), `job text looks like it has ${what}: remove it`);
    }
  }
}

export function renderJobs(serviceId, lang, heading, jobs = JOBS, options) {
  jobs.forEach((j) => assertJob(j, options));
  const mine = jobs.filter((j) => j.service === serviceId).sort((a, b) => b.month.localeCompare(a.month));
  if (!mine.length) return '';
  const when = (m) => (lang === 'es' ? `${MONTHS.es[+m.slice(5) - 1]} de ${m.slice(0, 4)}` : `${MONTHS.en[+m.slice(5) - 1]} ${m.slice(0, 4)}`);
  const picture = (p) => `<div class="frame"><picture><source type="image/avif" srcset="/assets/img/job-${p.id}-480.avif 480w, /assets/img/job-${p.id}-800.avif 800w" sizes="(min-width: 900px) 30vw, calc(100vw - 40px)">` +
    `<img src="/assets/img/job-${p.id}-800.webp" srcset="/assets/img/job-${p.id}-480.webp 480w, /assets/img/job-${p.id}-800.webp 800w" sizes="(min-width: 900px) 30vw, calc(100vw - 40px)" width="800" height="600" loading="lazy" decoding="async" alt="${esc(p.alt[lang])}"></picture></div>`;
  return `<section class="svc-section svc-jobs"><h2 class="h2">${esc(heading)}</h2>` + mine.map((j) =>
    `<figure>${j.photos.map(picture).join('')}<figcaption><b>${esc(j.town)}, ${j.state} · ${when(j.month)}</b><br>${esc(j.work[lang])}</figcaption></figure>`).join('') + '</section>';
}
