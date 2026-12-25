/* FPC Construction "Bench Cut": shared page behaviour.
   No dependencies, no scroll listeners (IntersectionObserver only). Loaded with defer.
   Source file is served as-is (no build step). */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STORE = 'fpc-lang';
  var lang = root.lang === 'es' ? 'es' : 'en';
  function store(v) { try { localStorage.setItem(STORE, v); } catch (e) {} }
  function stored() { try { return localStorage.getItem(STORE); } catch (e) { return null; } }

  // ---------- Language switch: a link to the twin page; the choice is remembered ----------
  // Every a[data-lang] goes through here (header toggle and the "¿Prefiere español?" hint), so
  // no language link can leave the page without asking the page scripts first.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-lang]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var to = a.getAttribute('data-lang');
    store(to);
    if (to === lang) { e.preventDefault(); return; }
    e.preventDefault();
    var href = a.pathname + location.search + location.hash;
    // Page scripts get a say before the page is left: the estimate form saves its draft here,
    // and holds the switch (preventDefault) while a request is sending, then navigates itself.
    var leave = new CustomEvent('fpc:lang-leave', { cancelable: true, detail: { href: href, to: to } });
    if (!document.dispatchEvent(leave)) return;
    if (reduce) { location.href = href; return; }
    document.querySelectorAll('.lang a[data-lang="' + to + '"]').forEach(function (x) { x.classList.add('is-target'); });
    root.classList.add('lang-going');
    setTimeout(function () { location.href = href; }, 180);
  });
  // Coming back via the back/forward cache: undo the in-flight toggle state.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    root.classList.remove('lang-going');
    document.querySelectorAll('.lang a.is-target').forEach(function (x) { x.classList.remove('is-target'); });
  });

  // ---------- "¿Prefiere español?" hint: browser prefers Spanish, nothing chosen yet ----------
  var langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']);
  var twinEs = document.querySelector('link[hreflang="es-US"]');
  if (lang === 'en' && !stored() && /^es\b/i.test(langs[0] || '') && twinEs) {
    var hint = document.createElement('div');
    hint.className = 'lang-hint';
    hint.setAttribute('role', 'region');
    hint.setAttribute('aria-label', 'Idioma');
    hint.lang = 'es';
    var link = document.createElement('a');
    link.href = new URL(twinEs.href).pathname + location.search + location.hash;
    link.textContent = '¿Prefiere español? Ver esta página en español';
    // data-lang: handled by the language switch above (remembers Spanish, waits for a send).
    link.setAttribute('data-lang', 'es');
    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Cerrar / Close');
    close.innerHTML = '<svg aria-hidden="true"><use href="#i-x"/></svg>';
    close.addEventListener('click', function () { store('en'); hint.classList.remove('is-shown'); setTimeout(function () { hint.remove(); }, 450); });
    hint.appendChild(link); hint.appendChild(close);
    document.body.appendChild(hint);
    requestAnimationFrame(function () { requestAnimationFrame(function () { hint.classList.add('is-shown'); }); });
  }

  // ---------- Deferred photos: load 600px before they scroll into view ----------
  var deferred = document.querySelectorAll('picture[data-defer]');
  function loadPicture(pic) {
    pic.querySelectorAll('[data-srcset]').forEach(function (el) { el.setAttribute('srcset', el.getAttribute('data-srcset')); el.removeAttribute('data-srcset'); });
    var img = pic.querySelector('img[data-src]');
    if (img) { img.setAttribute('src', img.getAttribute('data-src')); img.removeAttribute('data-src'); }
  }
  if ('IntersectionObserver' in window) {
    var dio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { loadPicture(en.target.__pic); dio.unobserve(en.target); } });
    }, { rootMargin: '600px 0px' });
    // A <picture> with display:contents has no box; observe its frame instead.
    deferred.forEach(function (pic) { var box = pic.parentElement; box.__pic = pic; dio.observe(box); });
  } else {
    deferred.forEach(loadPicture);
  }

  // ---------- Quiet reveal (photo groups only) ----------
  var reveal = document.querySelectorAll('[data-reveal]');
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveal.forEach(function (el) { io.observe(el); });
  } else {
    reveal.forEach(function (el) { el.classList.add('is-in'); });
  }

  // Keep a newly focused control above fixed conversion bars, including its focus outline.
  document.addEventListener('focusin', function (event) {
    var target = event.target;
    if (!target.getBoundingClientRect || target.closest('.action-bar, .island, .lang-hint')) return;
    requestAnimationFrame(function () {
      var rect = target.getBoundingClientRect();
      var obscured = Array.prototype.some.call(document.querySelectorAll('.action-bar, .island, .lang-hint'), function (bar) {
        var b = bar.getBoundingClientRect(), style = getComputedStyle(bar);
        return style.visibility !== 'hidden' && Number(style.opacity) > 0.01 && b.width && b.height && rect.bottom + 6 > b.top && rect.top - 6 < b.bottom && rect.right + 6 > b.left && rect.left - 6 < b.right;
      });
      if (obscured) window.scrollBy({ top: rect.top + rect.height / 2 - innerHeight / 2, behavior: 'instant' });
    });
  });

  // ---------- Call bar (mobile) + island (desktop) once the hero actions leave view ----------
  var sentinel = document.querySelector('[data-bar-sentinel]');
  var bars = document.querySelectorAll('.action-bar, .island');
  if (bars.length) bars.forEach(function (b) { b.setAttribute('inert', ''); });
  if (sentinel && bars.length && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      var past = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
      bars.forEach(function (b) { b.classList.toggle('is-shown', past); b.toggleAttribute('inert', !past); });
      document.documentElement.classList.toggle('jj-bar-shown', past);
      refreshJJ();
    }).observe(sentinel);
  }

  // ---------- PayPal Pay Later message: load the SDK only when the payment answer opens ----------
  // Only pages that carry the message slot load the SDK (English pages today; see build.mjs).
  var pp = document.querySelector('details[data-paypal]');
  if (pp && pp.querySelector('[data-pp-message]')) {
    pp.addEventListener('toggle', function once() {
      if (!pp.open) return;
      pp.removeEventListener('toggle', once);
      // FPC CONSTRUCTION account, "FPC CRM" app. The client id is public by design.
      // components=messages only; if a checkout button is ever added, extend this one tag.
      // Locale follows the page, not the browser: es_US on /es/, en_US elsewhere. It goes on
      // the SDK URL and on the message itself (data-pp-locale), which PayPal reads separately.
      var ppLocale = lang === 'es' ? 'es_US' : 'en_US';
      pp.querySelectorAll('[data-pp-message]').forEach(function (m) { m.setAttribute('data-pp-locale', ppLocale); });
      var s = document.createElement('script');
      s.src = 'https://www.paypal.com/sdk/js?client-id=BAAR3Vl31fha6z66-3iPRDebA0XeLs0NZ5mWddS4yqkaHwtCmwyi3bCPIy306QQIcDbHzyYe89p0KN8F2c&components=messages&locale=' + ppLocale;
      s.setAttribute('data-namespace', 'PayPalSDK');
      s.async = true;
      document.head.appendChild(s);
    });
  }

  // ---------- JJ voice agent (ElevenLabs, ~600 KB): injected after the first interaction ----------
  var mobileJJ = window.matchMedia('(max-width: 899px)');
  var refreshJJ = function () {};

  // Adapt only the known, accessible launcher in the CDN's open shadow root.
  // A selector miss restores the vendor default, never an invisible front door.
  // The widget's own settings, read from the very reply the widget gets (no second request, nothing changed).
  // noticeEveryTime is true only when the agent has a recording notice and does NOT remember a yes. With a
  // terms_key the widget keeps a yes in memory that the page cannot see, and its start button then calls at
  // once. Anything unknown, late or failed counts as false.
  function watchWidgetSettings() {
    var settings = { noticeEveryTime: false }, latest = 0, realFetch = window.fetch;
    if (typeof realFetch !== 'function') return settings;
    window.fetch = function (input) {
      var reply = realFetch.apply(window, arguments);
      if (/\/v1\/convai\/agents\/[^\/]+\/widget(?:\?|$)/.test(String((input && input.url) || input))) {
        var turn = ++latest;
        settings.noticeEveryTime = false;
        reply.then(function (r) { return r.clone().json(); }).then(function (body) {
          var c = body.widget_config;
          if (turn === latest) settings.noticeEveryTime = !c.terms_key && !!c.terms_html;
        }).catch(function () {});
      }
      return reply;
    };
    return settings;
  }
  // The last word on the microphone, whatever the widget's script does or becomes: from the moment this page
  // presses a widget button itself until the visitor presses Agree or Start, microphone requests are refused
  // without asking. Cancel, or any other press, is not a yes. hold() says whether that is in force; if it cannot be, the page presses nothing.
  function microphoneGate() {
    var devices = navigator.mediaDevices, held = false, gate = null;
    if (devices && typeof devices.getUserMedia === 'function') {
      var real = devices.getUserMedia;
      gate = function () {
        return held ? Promise.reject(new DOMException('JJ waits for the visitor', 'NotAllowedError')) : real.apply(devices, arguments);
      };
      try { devices.getUserMedia = gate; } catch (e) {}
    }
    return {
      hold: function () { held = !!gate && devices.getUserMedia === gate; return held; },
      release: function () { held = false; }
    };
  }
  function adaptJJ(el, label, startLabel, hello, settings) {
    var root = el.shadowRoot;
    if (!root) return;
    var launcher = null, queued = false, submitVisible = false;
    var style = document.createElement('style');
    style.textContent = '@media(max-width:899px){.fpc-jj-launcher{width:48px!important;height:48px!important;min-height:48px!important;max-width:48px!important;border-radius:50%!important;padding:0!important;position:relative}.fpc-jj-launcher>slot{margin:0!important;font-size:20px}.fpc-jj-launcher>div{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%);white-space:nowrap}}@media(prefers-reduced-motion:reduce){.fpc-jj-launcher{transition:none!important}}';
    root.appendChild(style);
    function clearSuppression() {
      el.classList.remove('jj-suppressed');
      el.removeAttribute('inert');
      el.removeAttribute('aria-hidden');
    }
    function intersects(a, b) {
      return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }
    // Anything a visitor can press wins over the floating launcher, at every width: links, whole
    // service rows and cards (their link covers more than its text), buttons, fields, video controls.
    var PRESS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, label, video';
    function pressable(node) {
      var hit = node && node.closest && node.closest(PRESS);
      return !!hit && !el.contains(hit) && !hit.closest('[inert], .action-bar, .island, .lang-hint');
    }
    function protectedIntersection(box) {
      var items = document.querySelectorAll(PRESS);
      for (var a = 0; a < items.length; a++) {
        if (items[a].getClientRects().length && pressable(items[a]) && intersects(box, items[a].getBoundingClientRect())) return true;
      }
      // Stretched links have no box of their own, so also ask what lies under the launcher.
      var cols = Math.ceil((box.right - box.left) / 24), rows = Math.ceil((box.bottom - box.top) / 24);
      for (var c = 0; c <= cols; c++) for (var q = 0; q <= rows; q++) {
        var px = box.left + 1 + (box.right - box.left - 2) * c / cols, py = box.top + 1 + (box.bottom - box.top - 2) * q / rows;
        if (document.elementsFromPoint(px, py).some(pressable)) return true;
      }
      var forms = document.querySelectorAll('main form');
      for (var f = 0; f < forms.length; f++) {
        if (!intersects(box, forms[f].getBoundingClientRect())) continue;
        // Text ranges exclude the empty right-hand lane reserved in the starter.
        var walker = document.createTreeWalker(forms[f], NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          var text = walker.currentNode;
          if (!text.textContent.trim() || text.parentElement.closest('script, style, [hidden], [aria-hidden="true"]')) continue;
          var range = document.createRange(); range.selectNodeContents(text);
          var rects = range.getClientRects();
          for (var r = 0; r < rects.length; r++) if (intersects(box, rects[r])) return true;
        }
      }
      return false;
    }
    function sync() {
      queued = false;
      if (!launcher || !root.contains(launcher)) { clearSuppression(); return; }
      var mobile = mobileJJ.matches;
      // The phone launcher is an icon, so it carries its name, in the page language.
      if (mobile) launcher.setAttribute('aria-label', label); else launcher.removeAttribute('aria-label');
      // Leave an intentionally opened panel and its call controls available.
      var panel = launcher.nextElementSibling;
      var expanded = panel && parseFloat(getComputedStyle(panel).opacity) > 0;
      var focused = document.activeElement && document.activeElement.matches('input, select, textarea');
      var box = launcher.getBoundingClientRect();
      // Predict the resting position while the host is fading, avoiding edge oscillation.
      var transform = getComputedStyle(el).transform;
      var dy = transform === 'none' ? 0 : new DOMMatrix(transform).m42;
      var resting = {left:box.left, right:box.right, top:box.top - dy, bottom:box.bottom - dy};
      var hide = !expanded && ((mobile && (focused || submitVisible)) || protectedIntersection(resting));
      el.classList.toggle('jj-suppressed', !!hide);
      el.toggleAttribute('inert', !!hide);
      if (hide) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden');
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(sync); } }
    function bind() {
      var buttons = root.querySelectorAll('button'); launcher = null;
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i].getAttribute('title') === label || buttons[i].classList.contains('fpc-jj-launcher')) { launcher = buttons[i]; break; }
      }
      el.classList.toggle('jj-adapted', !!launcher);
      if (!launcher) { clearSuppression(); return; }
      if (!launcher.classList.contains('fpc-jj-launcher')) launcher.classList.add('fpc-jj-launcher');
      settle(); // the clock starts when the widget is on the page
      queue();
    }
    // One tap instead of two: opening JJ also presses the widget's own "start a call" button, but
    // ONLY to bring up the recording notice. That button calls at once, microphone included, when
    // there is no notice or the widget holds a yes. So: the agent must show the notice every time
    // (see watchWidgetSettings), the notice must be on the page, and no call may have been made yet.
    // Otherwise JJ just opens, and the visitor presses "start" themselves.
    var called = false, mic = microphoneGate(), settled = null;
    // While it starts up, the widget briefly counts the notice as accepted (seen on the real script,
    // 2026-12-22). It corrects itself within two of its frame-then-timeout rounds, so wait for six.
    function settle() {
      settled = settled || new Promise(function (done) {
        (function round(left) { if (!left) return done(); requestAnimationFrame(function () { setTimeout(function () { round(left - 1); }, 0); }); })(6);
      });
      return settled;
    }
    el.addEventListener('elevenlabs-convai:call', function () { called = true; if (starting) mic.release(); });
    var mine = false, starting = false;
    root.addEventListener('click', function (e) {
      var path = e.composedPath();
      if (!launcher || path.indexOf(launcher) < 0) {
        starting = false;
        if (!e.isTrusted) return;
        mine = false;
        // A keyboard press arrives here as a trusted click too. A button we do not recognize keeps the hold.
        var button = path.filter(function (n) { return n.tagName === 'BUTTON'; })[0];
        if (!button) return;
        if (/^(?:agree|accept|aceptar)$/i.test(button.textContent.trim())) mic.release();
        // Start is a yes only if this very press begins a call. When it just brings the notice back, Agree is.
        starting = button.getAttribute('title') === startLabel;
        return;
      }
      mine = true;
      settle().then(function () {
        if (!mine) return; // the visitor has already pressed something in JJ themselves
        var notice = root.querySelector('form');
        var start = Array.prototype.find.call(root.querySelectorAll('button'), function (x) { return x.getAttribute('title') === startLabel; });
        if (called || !settings.noticeEveryTime || !start || !notice || !notice.textContent.trim()) return;
        if (!mic.hold()) return;
        if (!notice.querySelector('.fpc-jj-hello')) {
          var p = document.createElement('p');
          p.className = 'fpc-jj-hello'; p.textContent = hello; p.style.cssText = 'margin:0 0 12px;font-weight:600;line-height:1.45';
          notice.insertBefore(p, notice.firstChild);
        }
        start.click();
        requestAnimationFrame(function () { // the launcher is gone: hand keyboard and screen readers the notice
          notice.setAttribute('tabindex', '-1'); notice.style.outline = 'none'; notice.focus({ preventScroll: true });
        });
      });
    }, true); // capture: the widget removes the launcher as soon as its own handler has run
    root.addEventListener('click', function () { starting = false; }); // the same press, after the widget's handler
    new MutationObserver(bind).observe(root, {childList:true, subtree:true, attributes:true, attributeFilter:['title', 'class']});
    var submit = document.querySelector('#estimate-form #submit');
    if (submit && 'IntersectionObserver' in window) new IntersectionObserver(function (entries) {
      submitVisible = entries[0].isIntersecting; queue();
    }).observe(submit);
    document.addEventListener('focusin', queue, true);
    document.addEventListener('focusout', queue, true);
    window.addEventListener('scroll', queue, {passive:true});
    window.addEventListener('resize', queue, {passive:true});
    if (window.visualViewport) window.visualViewport.addEventListener('resize', queue, {passive:true});
    if ('ResizeObserver' in window) new ResizeObserver(queue).observe(document.querySelector('main') || document.body);
    if (document.fonts) document.fonts.ready.then(queue);
    refreshJJ = queue; bind();
  }
  var filLoaded = false;
  function loadFil() {
    if (filLoaded) return;
    filLoaded = true;
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { window.removeEventListener(ev, loadFil, true); });
    var el = document.createElement('elevenlabs-convai');
    el.setAttribute('agent-id', 'agent_5901m5pm1yqefbmafzk9qhw20hrc');
    // Language follows the page. The widget always sends agent.language at call start
    // (default "en"); the agent's published config lists "en" and "es" as supported language
    // overrides with an "es" preset, so "es" is an allowed value. override-language (rather
    // than language) also hides the vendor's language picker, whose labels are English-only
    // ("Spanish"); visitors switch language with the page toggle instead.
    el.setAttribute('override-language', lang);
    var settings = watchWidgetSettings(); // before the widget exists, so its first request is seen
    // Every visible control string, in the page language (the widget's documented *-text attributes).
    var FIL_TEXT = {
      en: { 'expand-text': 'Chat with JJ', 'action-text': 'Questions? Ask JJ', 'start-call-text': 'Start a call', 'end-call-text': 'End call', 'listening-text': 'Listening', 'speaking-text': 'Talk to interrupt' },
      es: { 'expand-text': 'Hablar con JJ', 'action-text': '¿Preguntas? Pregúntele a JJ', 'start-call-text': 'Iniciar llamada', 'end-call-text': 'Colgar', 'listening-text': 'Escuchando', 'speaking-text': 'Hable para interrumpir' }
    }[lang];
    Object.keys(FIL_TEXT).forEach(function (k) { el.setAttribute(k, FIL_TEXT[k]); });
    // Said before the notice, so the browser's microphone question is no surprise. The notice itself
    // comes from the agent, in English only today.
    var HELLO = {
      en: 'Hi, I’m JJ, FPC’s AI assistant. Tap Agree, then allow your microphone so I can hear you. I’ll say hello first. The call is recorded.',
      es: 'Hola, soy JJ, el asistente de inteligencia artificial de FPC. Toque “Agree” (aceptar) y permita el micrófono para que pueda escucharle. Yo saludo primero. La llamada se graba.'
    }[lang];
    // Orb in FPC red and yellow instead of the vendor blue/green. Button and panel colors are
    // set in base.css through the widget's --el-* variables (white on ink, 15:1).
    el.setAttribute('avatar-orb-color-1', '#ED000C');
    el.setAttribute('avatar-orb-color-2', '#F4B80C');
    document.body.appendChild(el);
    var s = document.createElement('script');
    s.src = 'https://elevenlabs.io/convai-widget/index.js';
    s.async = true;
    s.addEventListener('load', function () {
      if (window.customElements) customElements.whenDefined('elevenlabs-convai').then(function () { adaptJJ(el, FIL_TEXT['expand-text'], FIL_TEXT['start-call-text'], HELLO, settings); });
    });
    document.body.appendChild(s);
  }
  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { window.addEventListener(ev, loadFil, { capture: true, passive: true }); });
  // Phone visitors see JJ without needing a scroll or tap. Desktop keeps lazy loading.
  if (mobileJJ.matches) loadFil();

  var y = document.querySelector('[data-year]');
  if (y) y.textContent = String(new Date().getFullYear());
  // ---------- The excavator: one drive and dig each time its strip is visited ----------
  // Without this script, or with reduced motion, it simply stands parked (CSS).
  var yard = document.querySelector('.dig');
  if (yard && !reduce && 'IntersectionObserver' in window) {
    var floor = document.createElement('i');
    floor.setAttribute('aria-hidden', 'true');
    floor.style.cssText = 'position:absolute;left:0;right:0;bottom:24px;height:1px;pointer-events:none';
    yard.appendChild(floor);
    yard.classList.add('is-armed');
    var near = false, settled = false;
    var go = function () { if (near && settled) yard.classList.add('is-digging'); };
    // Not before the page has loaded and the headline has finished arriving: it must not compete with them.
    var settle = function () { setTimeout(function () { settled = true; go(); }, 1400); };
    if (document.readyState === 'complete') settle(); else window.addEventListener('load', settle);
    // Start when the strip, where it drives, is on screen (and clear of the phone's call bar).
    new IntersectionObserver(function (entries) {
      near = entries[0].isIntersecting; go();
    }, { rootMargin: '0px 0px -72px 0px' }).observe(floor);
    // Ready for the next visit only once the whole strip has left the screen.
    new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) yard.classList.remove('is-digging');
    }).observe(yard);
  }
})();
