# FPC Construction LLC website

fpcconstructions.com: static HTML on GitHub Pages, deployed from `main` (no deploy-time build).
v3 "Concrete" design (November 2026): mid-tone concrete, textured asphalt, FPC gold, orange and red, built on the October Bench Cut generator. Every page has an English URL and a Spanish twin. Operator approval is required before release.

| Page | English | Spanish | Source |
|---|---|---|---|
| Home | `/` (`index.html`) | `/es/` | built by `tools/site` |
| Free estimate | `/estimate/` | `/es/estimado/` | built by `tools/site` |
| Septic | `/services/septic-systems/` | `/es/servicios/sistemas-septicos/` | built by `tools/site` |
| Drainage | `/services/drainage-site-work/` | `/es/servicios/drenaje-terreno/` | built by `tools/site` |
| Concrete | `/services/concrete/` | `/es/servicios/concreto/` | built by `tools/site` |
| Privacy, Terms, SMS terms | `/privacy`, `/terms`, `/sms-opt-in` | bilingual pages | hand-written; edit only with A2P review |

## Editing the built pages

Never edit `index.html`, `es/`, `estimate/` or `sitemap.xml` by hand. They are generated.

```sh
node tools/site/build.mjs          # regenerate pages + sitemap.xml
node tools/site/build.mjs --check  # fails if committed output is stale
node tools/site/serve.mjs 8080     # preview with GitHub Pages-style routing + gzip
```

- `tools/site/services.mjs`: original EN/ES service-page copy and routes; Fil reviews scope before release.
- `tools/site/social.mjs`: one `TIKTOK_PROFILE_URL` setting, empty until verified. Empty hides every TikTok link and schema entry. The WhatsApp URL setting also stays empty until the operator confirms the number; unconfirmed links are omitted. No social embeds load.
- `tools/site/strings.mjs`: every visible string, English and Spanish (build fails if a key is missing in either).
- `tools/site/src/`: `site.css` (the Concrete design system: tokens, one type scale, components; built to `assets/site/site.css`), `estimate.css` (estimate form, inlined), page templates, shared partials.
- `tools/site/gc.mjs`: the general-contractor pages, built but off until license day. See `docs/GC-FLIP.md`.
- `assets/site/core.js`: language toggle (remembers the choice), call bar, reveal, lazy JJ widget, PayPal message loader.
- `assets/site/estimate.js`: the estimate form. Posts to the CRM lead route; only `success: true` plus a `booking_id` counts as received.
- `tools/site/images.mjs`: regenerates `assets/img/` (graded AVIF + WebP photos, logo, favicons, OG image) with ImageMagick.
- `assets/site/analytics.js`: Google Analytics 4, public host only. Campaign links work only with the labels listed in that file; anything else is dropped. The build stops unless `privacy.html` names it in both languages.
- `tools/site/reviews.mjs` + `review-qr.mjs`: the Google review link, the ask card and its QR code. No rating or count is shown until a verified snapshot exists.
- Cloudflare Web Analytics: set `CF_WEB_ANALYTICS_TOKEN` in `tools/site/build.mjs` and rebuild (off until a token exists).

## Form checks

See `tools/contact-form/README.md`. The browser suite runs against the built estimate pages with every request
intercepted; it never sends a lead to the CRM.

The home page's short project picker uses GET only and sends no personal information. It opens the existing receipt-checked estimate form with a project type selected. The full form and its CRM endpoint are preserved. Approved public images are reused; private Drive candidates are not published. Separate city pages and review ratings and counts wait for grounded local proof.

```sh
node tools/site/redesign.browser.mjs
node tools/site/widget-clearance.browser.mjs   # JJ position, clearance and microphone consent
node --test tools/site/jj-consent.test.mjs     # microphone consent alone, with must-fail controls
node tools/site/reviews.browser.mjs            # QR code and review buttons
node tools/site/analytics.browser.mjs          # what Google would receive (FPC_GTAG_FILE=<local copy> runs the real tag)
# Optional: FPC_EVIDENCE_DIR=/absolute/output/path (default /tmp/fpc-redesign-evidence)
```

This check uses only local fixtures and blocks external requests. It checks the ten generated pages at 1440/820/390, touch targets, no overflow, language twins, schema, local links, starter handoff, no-JS access, reduced motion and confirmed-only TikTok and review links. The estimate suite supplies receipt, failure, timeout, retry, language-draft and negative-control checks. Screenshots are local evidence; independent review and live field performance remain separate.

---

Built by mpowerio.ai
