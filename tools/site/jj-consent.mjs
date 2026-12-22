// JJ and the microphone: opening JJ must never ask for it. One definition, run by jj-consent.test.mjs and by
// widget-clearance.browser.mjs. The stand-in widget copies how the vendor's script behaves (checked 2026-12-22):
// it fetches its settings, THEN reads its stored "agreed" once and keeps it in memory, counts any non-empty stored
// value as a yes, counts the notice as accepted for its first two frames, removes the launcher between event phases, and
// its start button calls at once when there is no notice or a yes. Local fixtures only; the microphone is a counter.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', webp: 'image/webp', avif: 'image/avif' };
const KEY = 'agent-consent-key', NOTICE = '<p>Terms</p>';
export const SETTINGS_URL = 'https://api.us.elevenlabs.io/v1/convai/agents/fixture/widget';
export const LIVE = { terms_key: null, terms_html: NOTICE }; // FPC's agent today

export const fixture = `customElements.define('elevenlabs-convai',class extends HTMLElement{async connectedCallback(){
const s=this.shadowRoot||this.attachShadow({mode:'open'});let cfg;if(window.__viaXhr)cfg=await new Promise(ok=>{const x=new XMLHttpRequest();x.open('GET','${SETTINGS_URL}');x.onload=()=>ok(JSON.parse(x.responseText).widget_config);x.send()});
else cfg=(await(await fetch('${SETTINGS_URL}')).json()).widget_config;
const key=cfg.terms_key,name=this.getAttribute('expand-text'),go=this.getAttribute('start-call-text');
const box=document.createElement('template');box.innerHTML='<style>:host{position:fixed;right:32px;bottom:32px;z-index:1000;pointer-events:none}.wrapper{display:flex;flex-direction:column-reverse;align-items:flex-end;gap:16px}.panel{height:151px;width:308px;max-width:calc(100vw - 64px);opacity:0;pointer-events:none}.panel.open{opacity:1;pointer-events:auto}button{font:14px Arial;min-height:36px;padding:0 16px;background:#262626;color:white;border:0;border-radius:32px;pointer-events:auto}.panel:not(.open) button{pointer-events:none}button slot{margin-right:4px}</style><div class="wrapper"><button type="button" title="'+name+'"><slot>☎</slot><div>'+name+'</div></button><div class="panel"><button type="button" class="start" title="'+go+'">'+go+'</button>'+(cfg.terms_html?'<form hidden>'+cfg.terms_html+'</form><button type="button" class="cancel" hidden>Cancel</button><button type="button" class="agree" hidden>Agree</button>':'')+'</div></div>';s.append(box.content);
const [launch,start,cancel,agree]=s.querySelectorAll('button'),form=s.querySelector('form'),panel=s.querySelector('.panel');let yes=!form||!!(key&&localStorage.getItem(key)),starting=true;const next=f=>requestAnimationFrame(()=>setTimeout(f,0));next(()=>next(()=>{starting=false}));
const call=()=>{window.__calls++;this.dispatchEvent(new CustomEvent('elevenlabs-convai:call',{bubbles:true,composed:true}));navigator.mediaDevices.getUserMedia({audio:true}).catch(()=>{})};
launch.onclick=()=>queueMicrotask(()=>{launch.remove();panel.classList.add('open')});
start.onclick=e=>{if(cfg.calls_late&&!e.isTrusted)new Promise(ok=>{window.__finishSetup=ok}).then(call);if(yes||starting||cfg.calls_anyway)return call();start.hidden=true;form.hidden=cancel.hidden=agree.hidden=false};
if(cancel)cancel.onclick=()=>{form.hidden=cancel.hidden=agree.hidden=true;start.hidden=false};
if(agree)agree.onclick=()=>{yes=true;if(key)localStorage.setItem(key,'true');form.hidden=cancel.hidden=agree.hidden=true;start.hidden=false;call()};
this.reopenable=()=>{panel.classList.remove('open');s.querySelector('.wrapper').prepend(launch)};}});`;
export const settingsReply = (settings) => ({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ widget_config: settings }) });
export function stubMicrophone(viaXhr) {
  window.__viaXhr = viaXhr; window.__mic = 0; window.__calls = 0;
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia() { window.__mic++; return Promise.reject(new Error('stub')); } } });
}

async function open(browser, { width, path, settings = LIVE, stored, held, viaXhr = false, instant = false, mutate }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
  let asked; const requested = new Promise((ok) => { asked = ok; });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.href === 'https://elevenlabs.io/convai-widget/index.js') return route.fulfill({ contentType: 'text/javascript', body: fixture });
    if (u.href === SETTINGS_URL) { asked(); await held; return route.fulfill(settingsReply(settings)); }
    if (u.hostname !== 'fpc.test') return route.abort();
    const name = u.pathname.slice(1) + (u.pathname.endsWith('/') ? 'index.html' : '');
    try {
      let body = await readFile(new URL(name, root));
      if (mutate && name === 'assets/site/core.js') { const out = body.toString().replace(mutate[0], mutate[1]); assert.notEqual(out, body.toString(), 'control applied'); body = out; }
      return route.fulfill({ body, contentType: TYPES[name.split('.').pop()] || 'application/octet-stream' });
    } catch (e) { if (e.code !== 'ENOENT') throw e; return route.fulfill({ status: 404, body: '' }); }
  });
  await context.addInitScript(stubMicrophone, viaXhr);
  if (stored !== undefined) await context.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, stored]);
  if (instant) await context.addInitScript(() => addEventListener('DOMContentLoaded', () => { const t = setInterval(() => {
    const l = document.querySelector('elevenlabs-convai')?.shadowRoot?.querySelector('.fpc-jj-launcher'); if (l) { clearInterval(t); l.click(); window.__tapped = true; } }, 0); }));
  const page = await context.newPage(); page.setDefaultTimeout(8000);
  await page.goto('https://fpc.test' + path);
  if (width >= 900) await page.keyboard.press('Shift');
  return { context, page, requested };
}
const ready = async (page) => { await page.waitForFunction(() => document.querySelector('elevenlabs-convai')?.classList.contains('jj-adapted')); await page.waitForTimeout(400); };
const tap = async (page) => { await page.locator('elevenlabs-convai .fpc-jj-launcher').click(); await page.waitForTimeout(120); };
const look = (page) => page.evaluate(() => { const r = document.querySelector('elevenlabs-convai').shadowRoot, f = r.querySelector('form'); return { notice: !!f && !f.hidden, hello: f?.querySelector('.fpc-jj-hello')?.textContent || '', focus: r.activeElement?.tagName || null, mic: window.__mic, calls: window.__calls }; });
// JJ opened, no microphone; then the visitor's own press of Start is what calls (or shows the notice).
async function leftToVisitor(page, then = 1, rogue = false) {
  await tap(page); const s = await look(page);
  assert.equal(s.mic, 0, 'opening JJ asked for the microphone');
  if (!rogue) assert.equal(s.calls, 0, 'opening JJ started a call'); // the microphone gate alone is not enough
  await page.locator('elevenlabs-convai .start').click(); assert.equal((await look(page)).mic, then, 'the visitor’s own Start works');
}

export const CASES = {
  'live settings: one tap shows JJ’s intro and the notice, and only Agree asks for the microphone': async (o) => {
    const { context, page } = await open(...o); await ready(page); await tap(page);
    const s = await look(page);
    assert.deepEqual([s.notice, s.focus, s.mic], [true, 'FORM', 0], 'one tap shows the notice');
    assert.match(s.hello, o[1].path === '/' ? /allow your microphone.*recorded/ : /permita el micrófono.*se graba/, 'the intro is in the page language');
    await page.locator('elevenlabs-convai .agree').click(); assert.equal((await look(page)).mic, 1, 'Agree is what calls');
    await page.evaluate(() => document.querySelector('elevenlabs-convai').reopenable()); await page.waitForTimeout(60);
    await tap(page); const again = await look(page);
    assert.deepEqual([again.mic, again.calls], [1, 1], 'opening JJ again after a call started another');
    await context.close();
  },
  'two tabs: a yes stored while settings load and cleared before the tap never reaches the microphone': async ([browser, opts]) => {
    let release; const held = new Promise((ok) => { release = ok; });
    const { context, page, requested } = await open(browser, { ...opts, settings: { terms_key: KEY, terms_html: NOTICE }, held });
    await requested; // the widget is waiting for its settings
    const other = await context.newPage(); await other.goto('https://fpc.test/privacy.html');
    await other.evaluate((k) => localStorage.setItem(k, 'true'), KEY);
    release(); await ready(page); // the widget has now read the yes into memory
    await other.evaluate((k) => localStorage.removeItem(k), KEY);
    assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), null, 'nothing is stored any more');
    await leftToVisitor(page); await context.close();
  },
  'a stored value that is not "true" ("false") never reaches the microphone': async ([browser, opts]) => {
    const { context, page } = await open(browser, { ...opts, settings: { terms_key: KEY, terms_html: NOTICE }, stored: 'false' });
    await ready(page); await leftToVisitor(page); await context.close();
  },
  'a remembered yes never reaches the microphone': async ([browser, opts]) => {
    const { context, page } = await open(browser, { ...opts, settings: { terms_key: KEY, terms_html: NOTICE }, stored: 'true' });
    await ready(page); await leftToVisitor(page); await context.close();
  },
  'an agent without a notice never reaches the microphone': async ([browser, opts]) => {
    const { context, page } = await open(browser, { ...opts, settings: { terms_key: null, terms_html: null } });
    await ready(page); await leftToVisitor(page); await context.close();
  },
  'a tap the instant JJ appears shows the notice, not the microphone': async ([browser, opts]) => {
    const { context, page } = await open(browser, { ...opts, instant: true });
    await page.waitForFunction(() => window.__tapped); await page.waitForTimeout(500);
    const s = await look(page); assert.deepEqual([s.mic, s.calls, s.notice], [0, 0, true], 'opening JJ asked for the microphone');
    await page.locator('elevenlabs-convai .agree').click(); assert.equal((await look(page)).mic, 1, 'Agree still calls'); await context.close();
  },
  'a widget that calls in spite of its settings is refused until the visitor presses': async ([browser, opts]) => {
    const { context, page } = await open(browser, { ...opts, settings: { ...LIVE, calls_anyway: true } });
    await ready(page); await leftToVisitor(page, 1, true); await context.close();
  },
  'a late request is refused after Cancel or a stray press, and Agree or Start still works': async ([browser, opts]) => {
    const jj = (page, name) => page.locator(`elevenlabs-convai ${name}`);
    const cancels = { 'Cancel, pointer': (p) => jj(p, '.cancel').click(), 'Cancel, Enter': (p) => jj(p, '.cancel').press('Enter'), 'Cancel, Space': (p) => jj(p, '.cancel').press('Space') };
    const back = { 'Start bringing the notice back': async (p) => { await jj(p, '.cancel').click(); await jj(p, '.start').click(); } };
    const strays = { 'the notice text': (p) => jj(p, 'form').click(), 'the panel': (p) => jj(p, '.panel').click({ position: { x: 300, y: 140 } }) };
    for (const [what, press] of Object.entries({ ...cancels, ...back, ...strays })) {
      const { context, page } = await open(browser, { ...opts, settings: { ...LIVE, calls_late: true } });
      await ready(page); await tap(page);
      assert.deepEqual([(await look(page)).notice, (await look(page)).mic], [true, 0], 'the notice is up and the widget is still setting up');
      await press(page);
      await page.evaluate(() => window.__finishSetup()); await page.waitForTimeout(60);
      assert.equal((await look(page)).mic, 0, `${what} let a late request reach the microphone`);
      if (what in cancels) { // Start is the visitor's own press; it brings the notice back, and Agree calls
        assert.equal((await look(page)).notice, false); await jj(page, '.start').click(); assert.equal((await look(page)).notice, true);
      }
      await (what.endsWith('Enter') ? jj(page, '.agree').press('Enter') : what.endsWith('Space') ? jj(page, '.agree').press('Space') : jj(page, '.agree').click());
      assert.equal((await look(page)).mic, 1, `Agree after ${what} calls`);
      await context.close();
    }
  },
  'settings the page could not read leave Start to the visitor': async ([browser, opts]) => {
    const { context, page } = await open(browser, { ...opts, viaXhr: true });
    await ready(page); await leftToVisitor(page, 0); assert.equal((await look(page)).notice, true, 'and Start shows the notice'); await context.close();
  },
};
export const LAYOUTS = [390, 1440].flatMap((width) => ['/', '/es/'].map((path) => ({ width, path })));
export const runCase = (browser, name, mutate) => Promise.all(LAYOUTS.map((l) => CASES[name]([browser, { ...l, mutate }])));
