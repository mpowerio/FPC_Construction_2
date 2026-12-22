// node --test tools/site/jj-consent.test.mjs   (cases and stand-in widget: jj-consent.mjs)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { CASES, runCase } from './jj-consent.mjs';

let browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser?.close());
for (const name of Object.keys(CASES)) test(name, () => runCase(browser, name));

// Must-fail controls: take each protection out of the shipped script and its case has to fail.
const [live, race, stored, kept, bare, instant, rogue, late] = Object.keys(CASES);
for (const [what, from, to, name] of [
  ['the consent key is ignored', '!c.terms_key && ', '', race],
  ['the consent key is ignored', '!c.terms_key && ', '', stored],
  ['the consent key is ignored', '!c.terms_key && ', '', kept],
  ['the visitor’s press is not waited for', 'return held ? Promise.reject(', 'return false ? Promise.reject(', rogue],
  ['any press in JJ counts as a yes', 'if (!button) return;', 'mic.release();', late],
  ['Start counts as a yes even when it only shows the notice', 'starting = button.getAttribute(', 'mic.release(); starting = button.getAttribute(', late],
  ['a Start that begins a call is not a yes', 'if (starting) mic.release();', '', rogue],
  ['the widget is not given time to start', '})(6);', '})(0);', instant],
  ['a call already made is ignored', 'if (called || ', 'if (', live],
]) test(`control: when ${what}, "${name}" fails`, () => assert.rejects(runCase(browser, name, [from, to]), assert.AssertionError));
