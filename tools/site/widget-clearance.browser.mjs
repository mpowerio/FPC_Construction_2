// Local-only JJ interaction/layout contract. The inert shadow fixture mimics the CDN
// launcher and hidden panel geometry. Actual CDN screenshots/matrix are separate proof.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fixture,SETTINGS_URL,settingsReply,LIVE,stubMicrophone,CASES,runCase} from './jj-consent.mjs';
const {chromium}=createRequire(new URL('../contact-form/package.json',import.meta.url))('playwright');
const root=new URL('../../',import.meta.url),out=process.env.FPC_EVIDENCE_DIR||'/tmp/fpc-jj-compact';
await mkdir(out,{recursive:true});
const control=process.env.FPC_WIDGET_CONTROL||'';
const browser=await chromium.launch();const rows=[];let posts=0;
async function setup(width,path,motion='reduce',height=844){
 const c=await browser.newContext({viewport:{width,height},reducedMotion:motion});
 await c.route('**/*',async route=>{
  const u=new URL(route.request().url());if(route.request().method()!=='GET'){posts++;return route.abort();}
  if(u.href==='https://elevenlabs.io/convai-widget/index.js')return route.fulfill({contentType:'text/javascript',body:fixture});
  if(u.href===SETTINGS_URL)return route.fulfill(settingsReply(LIVE));
  if(u.hostname!=='fpc.test')return route.abort();
  let name=u.pathname.replace(/^\//,'');if(!name||name.endsWith('/'))name+='index.html';
  try {let body=await readFile(new URL(name,root));
   if(control==='heading'&&name.endsWith('.html'))body=Buffer.from(body.toString().replace('.estimate-start__heading, .estimate-start__row, .estimate-start__note { padding-right: 60px; }','.estimate-start__row, .estimate-start__note { padding-right: 60px; }').replace('.estimate-start__heading { flex-wrap: wrap; }',''));
   const swap=(on,file,from,to)=>{if(control===on&&name===file){const out=body.toString().replace(from,to);assert.notEqual(out,body.toString(),'control applied');body=Buffer.from(out);}};
   swap('low','assets/site/site.css','jj-adapted { bottom: calc(32px','jj-adapted { bottom: calc(12px');
   swap('rows','assets/site/core.js',/var PRESS = '[^;]+;/,"var PRESS = '.btn, .hero__call, input, select, textarea';");
   swap('desktop','assets/site/core.js','|| protectedIntersection(resting));','|| (mobile && protectedIntersection(resting)));');
   if(control==='focus'&&name==='assets/site/core.js')body=Buffer.from(body.toString().replace('focused || submitVisible','false || submitVisible'));
   if(control==='fallback'&&name==='assets/site/core.js')body=Buffer.from(body.toString().replace("if (!launcher) { clearSuppression(); return; }","if (!launcher) { el.style.opacity = '0'; return; }"));
   return route.fulfill({body,contentType:{html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp',avif:'image/avif'}[name.split('.').pop()]||'application/octet-stream'});
  }catch{return route.fulfill({status:404,body:''});}
 });
 const p=await c.newPage();await p.addInitScript(stubMicrophone,false);
 await p.goto('https://fpc.test'+path);await p.evaluate(()=>document.fonts.ready);
 if(width>=900)await p.keyboard.press('Shift');
 await p.waitForFunction(()=>document.querySelector('elevenlabs-convai')?.classList.contains('jj-adapted'));
 await p.waitForTimeout(40);return {p,c};
}
async function state(p){return p.evaluate(()=>{const e=document.querySelector('elevenlabs-convai'),b=e.shadowRoot.querySelector('button'),r=b.getBoundingClientRect();return {opacity:+getComputedStyle(e).opacity,inert:e.inert,adapted:e.classList.contains('jj-adapted'),position:getComputedStyle(e).position,label:b.getAttribute('aria-label'),title:b.title,width:r.width,height:r.height,overflow:document.documentElement.scrollWidth>innerWidth,transition:getComputedStyle(e).transitionDuration};});}
// Independent layouts, a few at a time.
async function pool(jobs,size=6){const q=[...jobs];await Promise.all(Array.from({length:size},async()=>{while(q.length)await q.shift()();}));}
async function blur(p){await p.evaluate(()=>document.activeElement.blur());await p.waitForTimeout(200);}
try{
 await pool([360,375,390,412,820,1440].flatMap(width=>['/','/es/','/estimate/','/es/estimado/'].map(path=>async()=>{
  const {p,c}=await setup(width,path);const initial=await state(p);
  const label=path.startsWith('/es/')?'Hablar con JJ':'Chat with JJ';
  assert.equal(initial.overflow,false);
  const rest=await p.evaluate(()=>innerHeight-document.querySelector('elevenlabs-convai').shadowRoot.querySelector('button').getBoundingClientRect().bottom);
  if(initial.opacity===1)assert.ok(rest>=(width<900?32:96),`JJ rests well above the bottom edge: ${width} ${path} ${rest}px`);
  if(width<900){assert.ok(initial.width>=44&&initial.height>=44);assert.equal(initial.title,label);assert.equal(initial.label,label,'phone icon is named in the page language');}
  if(width<900&&(path==='/'||path==='/es/'))assert.equal(initial.opacity,1,'JJ visible on initial home load without any interaction');
  if(width>=900){assert.equal(initial.position,'fixed');assert.equal(initial.height,36,'desktop visual height unchanged');}
  if(width<900){
   // Native focus scrolls a control into view; JJ hides, then returns after blur away from conflict.
   const field=p.locator(path.includes('estimate')||path.includes('estimado')?'#first_name':'.estimate-start select');
   await field.focus();await p.waitForTimeout(200);assert.equal((await state(p)).opacity,0,'focus hides JJ');assert.equal((await state(p)).inert,true);
   await blur(p);await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(200);
   const positions=await p.evaluate(()=>{const f=document.querySelector('.estimate-start,#estimate-form');return [0,f.offsetTop,f.offsetTop+f.offsetHeight/2,f.offsetTop+f.offsetHeight,document.documentElement.scrollHeight];});
   for(const y of positions){await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(200);
    const hit=await p.evaluate(()=>{const e=document.querySelector('elevenlabs-convai');if(+getComputedStyle(e).opacity<.01)return false;const a=e.shadowRoot.querySelector('button').getBoundingClientRect();const intersects=b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;for(const f of document.querySelectorAll('main form')){for(const control of f.querySelectorAll('input:not([type="hidden"]),select,textarea,button'))if(intersects(control.getBoundingClientRect()))return true;const walker=document.createTreeWalker(f,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode;if(!n.textContent.trim()||n.parentElement.closest('script,style,[hidden],[aria-hidden="true"]'))continue;const r=document.createRange();r.selectNodeContents(n);for(const b of r.getClientRects())if(intersects(b))return true;}}return false;});
    assert.equal(hit,false,`${width} ${path} visible JJ intersects form text/control at scroll ${y}`);
   }
   if(path.includes('estimate')||path.includes('estimado')){
    await p.locator('#submit').scrollIntoViewIfNeeded();await p.waitForTimeout(200);assert.equal((await state(p)).opacity,0,'submit observer hides JJ');
   }
   await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await p.waitForTimeout(200);
   assert.equal((await state(p)).opacity,1,'JJ restores away from forms');
   if(width<900){const margin=await p.evaluate(()=>{const b=document.querySelector('elevenlabs-convai').shadowRoot.querySelector('button').getBoundingClientRect(),bar=document.querySelector('.action-bar');return (bar?.getBoundingClientRect().top??innerHeight)-b.bottom;});assert.ok(margin>=20,`bar/bottom clears launcher: ${width} ${path} gap ${margin}`);}
   assert.equal((await state(p)).transition,'0s','reduced motion removes fade');
   // Markup replacement must fail open to CDN default and recover if the label returns.
   await p.evaluate(()=>{const e=document.querySelector('elevenlabs-convai'),b=e.shadowRoot.querySelector('button');b.className='';b.title='Changed CDN markup';});await p.waitForTimeout(200);
   let fallback=await state(p);assert.equal(fallback.adapted,false);assert.equal(fallback.opacity,1,'selector miss leaves CDN visible');assert.equal(fallback.inert,false);
   await p.evaluate(()=>{const e=document.querySelector('elevenlabs-convai');e.shadowRoot.querySelector('button').title=e.getAttribute('expand-text');});await p.waitForTimeout(200);assert.equal((await state(p)).adapted,true,'matching markup re-adapts');
  }
  rows.push({width,path,initial});await c.close();
 })));
 const shortHomes=[];
 for(const width of [320,360,375,390])for(const height of [620,640,664,690,740,844])for(const path of ['/','/es/']){
  const {p,c}=await setup(width,path,'reduce',height);const initial=await state(p);
  assert.equal(initial.opacity,1,`home JJ visible on load ${width}x${height} ${path}`);
  assert.equal(initial.inert,false);assert.equal(initial.overflow,false);assert.ok(initial.width>=44&&initial.height>=44);
  shortHomes.push({width,height,path,initial});await c.close();
 }
 const {p,c}=await setup(390,'/','no-preference');await p.locator('.estimate-start select').focus();await p.waitForTimeout(240);assert.equal((await state(p)).opacity,0);await blur(p);await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await p.waitForTimeout(240);assert.equal((await state(p)).opacity,1,'motion-enabled restore');await c.close();
 // Pointer hit tests over whole pages, phone to desktop: wherever JJ is showing, a tap there would have reached nothing
 // else pressable. elementsFromPoint also sees cards whose link is stretched over them.
 const routes=['/','/es/','/estimate/','/es/estimado/','/holidays/','/es/fiestas/','/services/septic-systems/','/es/servicios/drenaje-terreno/'];
 let sampled=0,shown=0;
 await pool([[390,620],[360,740],[820,1180],[900,740],[1440,900]].flatMap(([w,h])=>routes.map(path=>async()=>{
  const {p,c}=await setup(w,path,'reduce',h);
  const res=await p.evaluate(async()=>{const e=document.querySelector('elevenlabs-convai'),PRESS='a[href],button,input:not([type=hidden]),select,textarea,summary,label,video',bad=[];let n=0,seen=0;
   for(let y=0;y<document.documentElement.scrollHeight-innerHeight+60;y+=60){scrollTo({top:y,behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,8))));n++;
    if(+getComputedStyle(e).opacity<.01)continue;seen++;const b=e.shadowRoot.querySelector('button').getBoundingClientRect();
    for(let i=0;i<=6;i++)for(let k=0;k<=3;k++){const x=b.left+1+(b.width-2)*i/6,Y=b.top+1+(b.height-2)*k/3;const top=document.elementFromPoint(x,Y);if(top!==e)continue;
     const under=document.elementsFromPoint(x,Y).find(t=>t!==e&&t.closest(PRESS)&&!t.closest('[inert]'));if(under){bad.push(Math.round(y)+': '+under.closest(PRESS).textContent.trim().slice(0,40));i=9;break;}}}
   return {bad,n,seen};});
  assert.deepEqual(res.bad,[],`${w}x${h} ${path}: JJ intercepts taps`);assert.ok(res.seen>0,`${w}x${h} ${path}: JJ is never offered`);sampled+=res.n;shown+=res.seen;await c.close();
 })));
 // The reviewed failures, tapped for real: a service row under JJ's spot opens the service, not JJ; the send button and the
 // footer buttons are what the pointer meets.
 for(const [w,h,path,target] of [[390,620,'/holidays/','.hol-rows .row'],[390,620,'/es/fiestas/','.hol-rows .row'],[900,740,'/estimate/','#submit'],[900,740,'/','.site-footer .btn'],[1440,900,'/holidays/','.site-footer .review-action']]){
  const {p,c}=await setup(w,path,'reduce',h);
  const at=await p.evaluate(async sel=>{const e=document.querySelector('elevenlabs-convai'),b=e.shadowRoot.querySelector('button').getBoundingClientRect(),t=document.querySelector(sel),r=t.getBoundingClientRect();
   scrollBy({top:r.top+r.height/2-(b.top+b.height/2),behavior:'instant'});await new Promise(r=>setTimeout(r,120));
   const l=e.shadowRoot.querySelector('button').getBoundingClientRect(),q=t.getBoundingClientRect(),x=Math.min(l.right,q.right)-6,y=q.top+q.height/2;const hit=document.elementFromPoint(x,y);return {x,y,ok:hit?.closest(sel)===t||t.contains(hit),overlapX:l.left<q.right};},target);
  assert.ok(at.ok,`${w}x${h} ${path}: pointer over ${target} meets JJ`);
  if(target==='.hol-rows .row'){assert.ok(at.overlapX,'the row really passes under JJ');await Promise.all([p.waitForURL(u=>/services|servicios/.test(u.pathname)),p.mouse.click(at.x,at.y)]);}
  await c.close();
 }
 // One tap on JJ opens the recording notice; the microphone is never asked for until the visitor agrees.
 for(const name of Object.keys(CASES))await runCase(browser,name);
 assert.equal(posts,0);assert.ok(sampled>1000&&shown>200,`hit tests really ran: ${sampled}/${shown}`);await writeFile(out+'/clearance.json',JSON.stringify({fixture:'inert CDN geometry, not real call proof',posts,rows,shortHomes},null,2));console.log('PASS: '+rows.length+' interaction layouts plus '+shortHomes.length+' home width/height/language layouts; mobile on-load visibility,raised rest position,48px icon named in the page language,one tap to the recording notice and never to the microphone (live settings, two-tab race, any stored value, no notice, unread settings, second opening; EN+ES, phone+desktop),focus/blur,scroll clearance,submit observer,selector fallback/recovery,reduced-motion and desktop preservation. '+sampled+' scroll positions hit-tested on 8 routes at 5 sizes ('+shown+' with JJ showing), nothing intercepted. Zero POSTs.');
}finally{await browser.close();}
