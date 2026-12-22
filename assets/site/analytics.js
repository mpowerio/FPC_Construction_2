/* Google Analytics 4 for the public website only (stream G-GSLXK472N9). Loaded with defer.
   Rules (tools/site/analytics.browser.mjs proves them; privacy.html describes them):
   - Runs on https://fpcconstructions.com and nowhere else: never the CRM, previews or localhost.
   - Google receives the page's canonical address, never the typed one. Query strings, fragments
     and unknown campaign values are dropped before the tag starts.
   - The referring site is cut to its origin. No advertising features. No form answers.
   - The clean values are set BEFORE gtag('js'), or the first page view would carry the raw ones.
   - Google's own "enhanced measurement" reads the address bar itself (site-search words), so unknown
     query keys are removed from the address bar before the tag loads. It also reports a form's
     action, so the estimate form names a clean one.
   To turn analytics off, set ID to '' (and update privacy.html). */
(function () {
  'use strict';
  var ID = 'G-GSLXK472N9';
  var HOST = 'fpcconstructions.com';
  if (!ID || location.protocol !== 'https:' || location.hostname !== HOST || window.fpcAnalytics) return;
  window.fpcAnalytics = true;

  // Campaign labels we use ourselves. An exact list of values, not just of keys: anything else in a
  // link (a name, a phone number, an invite code) is dropped. Add a label here before using it.
  var CAMPAIGN = {
    utm_source: ['google', 'bing', 'instagram', 'tiktok', 'youtube', 'nextdoor', 'qr', 'email', 'text', 'print'],
    utm_medium: ['organic', 'social', 'referral', 'email', 'sms', 'print', 'qr', 'cpc'],
    utm_campaign: ['business-profile', 'holidays', 'reviews', 'estimate', 'website']
  };
  var canonical = document.querySelector('link[rel="canonical"]');
  var page = 'https://' + HOST + (canonical ? new URL(canonical.href).pathname : '/');
  var asked = new URLSearchParams(location.search), kept = new URLSearchParams();
  Object.keys(CAMPAIGN).forEach(function (key) {
    var value = asked.get(key);
    if (value && CAMPAIGN[key].indexOf(value) > -1) kept.set(key, value);
  });
  if (kept.toString()) page += '?' + kept;
  var from = '';
  try { var r = new URL(document.referrer); if (/^https?:$/.test(r.protocol)) from = r.origin + '/'; } catch (e) {}

  var clean = {
    page_location: page,
    page_referrer: from,
    page_title: document.title,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // This host only, so the CRM on crm.fpcconstructions.com never receives these cookies.
    cookie_domain: 'none',
    cookie_flags: 'SameSite=Lax;Secure'
  };
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  gtag('set', clean);
  gtag('js', new Date());
  gtag('config', ID, clean);

  // Query keys the pages use. Everything else leaves the address bar before Google's tag can read it.
  function tidyAddress() {
    var here = new URL(location.href), known = Object.keys(CAMPAIGN).concat('type', 'season');
    Array.from(new Set(here.searchParams.keys())).forEach(function (key) {
      if (known.indexOf(key) < 0) here.searchParams.delete(key);
    });
    if (here.href !== location.href) history.replaceState(history.state, '', here.href);
  }

  // After the page has finished loading, so the tag never competes with the first paint.
  function load() {
    tidyAddress();
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  if (document.readyState === 'complete') load(); else window.addEventListener('load', load);
})();
