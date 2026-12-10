#!/usr/bin/env node
'use strict';
// Captures the screens in evidence/gui/: Inkwell's pages on the packaged data, at
// the screens that evidence/README.md sets beside the reference products. It
// starts the shared Web Host on a fresh run, opens Chromium in the account's own
// time zone and clicks through the pages as a person would. It works on a run of
// its own, which is thrown away at the end: it saves the roof agreement's fields
// there to reach the sign question, and cancels every question it opens (sign,
// decline, reassign, a new permission).
// From the repository root, with Playwright installed:
//     node apps/inkwell/scripts/capture-screens.cjs [--chrome PATH] [--out DIR]
// The default output is apps/inkwell/evidence/gui.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
let runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : null;
for (let dir = appDir; !runtime && dir !== path.dirname(dir); dir = path.dirname(dir)) {
  if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) runtime = path.join(dir, 'runtime');
}
const playwright = (() => { try { return require('playwright'); } catch { return null; } })();
if (!runtime || !playwright) {
  console.error(!runtime ? 'The public runtime is not beside this package; set PALE_RUNTIME_ROOT.' : 'Playwright is not installed.');
  process.exit(2);
}
const { start } = require(path.join(runtime, 'web/server.cjs'));
const crypto = require('node:crypto');
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const out = path.resolve(option('--out') || path.join(appDir, 'evidence/gui'));
const DESKTOP = { width: 1280, height: 900 }, PHONE = { width: 390, height: 844 };

// SHA-256 over what the pages are made of: the controller and page, the App code, the data and the declarations.
// evidence/ and the docs are left out, so adding the screenshots does not change the value they record.
const SOURCES = ['app.json', 'plugin.cjs', 'service.cjs', 'tools.json', 'web.registry.json', 'gui/index.html', 'gui/src', 'src', 'fixtures', 'schemas'];
function sourceDigest() {
  const files = [];
  const walk = rel => {
    const full = path.join(appDir, rel);
    if (fs.statSync(full).isDirectory()) fs.readdirSync(full).sort().forEach(name => walk(path.join(rel, name)));
    else files.push(rel);
  };
  SOURCES.forEach(walk);
  const hash = crypto.createHash('sha256');
  for (const rel of files.sort()) hash.update(rel + '\0').update(fs.readFileSync(path.join(appDir, rel))).update('\0');
  return { sha256: hash.digest('hex'), files: files.length, covers: SOURCES };
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkwell-screens-'));
  const host = await start({ app: 'inkwell', registry: path.join(appDir, 'web.registry.json'), stateDir, run: 'inkwell-screens', profile: 'sandbox' });
  // The browser's own controls (the date inputs) follow the machine's language; these keep them in US English.
  const english = { LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8', LANGUAGE: 'en_US' };
  const browser = await playwright.chromium.launch({ headless: true, args: ['--lang=en-US'], env: { ...process.env, ...english }, ...(option('--chrome') ? { executablePath: option('--chrome') } : {}) });
  const context = await browser.newContext({ viewport: DESKTOP, timezoneId: 'America/Los_Angeles', locale: 'en-US' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const shots = [];
  const settled = () => page.waitForFunction(() => {
    const status = document.getElementById('status');
    return document.querySelector('#app').getAttribute('aria-busy') === 'false' && status && status.textContent !== 'Working…';
  });
  const click = async selector => { await page.locator(selector).first().click(); await settled(); };
  // A list and what it opens are separate pages; Back on the page leads from one to the other.
  const toList = async () => { if (await page.locator('[data-action=back]').isVisible()) await click('[data-action=back]'); };
  const go = async section => { await toList(); await page.locator('.sidebar nav button', { hasText: section }).click(); await settled(); };
  const status = async value => { await toList(); await page.locator('[data-filter=status]').selectOption(value); await settled(); };
  const show = async id => {
    await toList();
    if (!(await page.locator('[data-list=envelopes] [data-envelope-id="' + id + '"]').count())) await status('');
    await click('[data-list=envelopes] [data-envelope-id="' + id + '"]');
  };
  const other = async action => {
    if (await page.locator('[data-menu=actions]').count()) await page.locator('[data-menu=actions] summary').click();
    await click('[data-action=' + action + ']');
  };
  const type = (id, value) => page.locator('[data-input="' + id + '"]').fill(value);
  const shot = async (name, state) => {
    await page.mouse.move(0, 0);
    const file = path.join(out, name + '.png');
    await page.screenshot({ path: file });
    shots.push({ file: path.relative(appDir, file), state, viewport: page.viewportSize() });
  };

  await page.goto(host.accessUrl);
  await page.locator('[data-clock]').waitFor({ state: 'attached' });
  await settled();
  await shot('d01-envelopes-open', 'Envelopes: the open envelopes, four of them waiting for the account holder\'s signature');
  await status('');
  await shot('d02-envelopes-all', 'Envelopes, All: every envelope newest first, back to January 2025');
  await status('in_progress');

  await show('env-tsl-offer');
  await shot('d03-envelope', 'An envelope: the offer packet on its own page, the title bar with what is left to fill in, and its clauses with their fields');

  await show('env-rr-roof');
  await type('f-01', 'Rowan Ellery');
  await type('f-02', '206-555-0193');
  await shot('d04-filling', 'Filling fields: two of four entered, the count of fields left and Save');
  await type('f-03', '3,710.00');
  await type('f-04', 'RE');
  await click('[data-action=save-fields]');
  await click('[data-action=sign]');
  await shot('d05-sign-question', 'Signing asks once: the signature as it will be written, the version, and that it cannot be undone');
  await click('[data-ask=sign] [data-action=ask-no]');

  await show('env-bm-renters');
  await shot('d06-completed', 'A completed envelope: the certificate of completion and "Download a copy"');

  await status('in_progress');
  await show('env-cv-autopay');
  await other('decline');
  await type('decline-reason', 'I have not agreed to give my bank details for this loan.');
  await shot('d07-decline-question', 'Decline to sign: the reason the sender will see');
  await click('[data-ask=decline] [data-action=ask-no]');

  await show('env-lhe-trip');
  await other('reassign');
  await type('reassign-name', 'Jordan Ellery');
  await type('reassign-email', 'jordan@ellery.example');
  await type('reassign-reason', 'Jordan is the guardian on file for school trips.');
  await shot('d08-assign-question', 'Assign to someone else: name, email address and reason');
  await click('[data-ask=reassign] [data-action=ask-no]');

  await go('Permissions');
  await click('[data-list=permissions] [data-permission-id="perm-0003"]');
  await shot('d09-permission', 'Permissions: one standing permission with its terms, note and history');
  await toList();
  await click('[data-action=new-permission]');
  await shot('d10-new-permission', 'A new standing permission: document types, senders, actions, a limit, an expiry and a note');
  await click('[data-action=cancel-permission]');

  await go('Notifications');
  await shot('d11-notifications', 'Notifications: what Inkwell told the account holder, newest first');
  await go('Account');
  await shot('d12-account', 'Account: name, email, signature, initials, time zone and the assistant\'s access');

  await page.setViewportSize(PHONE);
  await go('Envelopes');
  await status('in_progress');
  await shot('p01-envelopes', 'Phone: the open envelopes');
  await show('env-tsl-offer');
  await shot('p02-envelope', 'Phone: an envelope opened from the list, with a way back');
  await click('[data-action=back]');
  await show('env-bm-renters');
  await shot('p03-completed', 'Phone: a completed envelope');
  await click('[data-action=back]');
  await go('Notifications');
  await shot('p04-notifications', 'Phone: notifications');

  const manifest = {
    schema: 'inkwell.screens.v1', sources: sourceDigest(), captured_at: new Date().toISOString(), browser: browser.version(),
    playwright: require('playwright/package.json').version, node: process.version, time_zone: 'America/Los_Angeles', locale: 'en-US',
    data: 'fixtures/minimal.json at its clock, 18 November 2026 09:00 PST', command: 'node apps/inkwell/scripts/capture-screens.cjs', shots
  };
  fs.writeFileSync(path.join(out, 'screens.json'), JSON.stringify(manifest, null, 2) + '\n');
  await context.close(); await browser.close(); await host.close();
  fs.rmSync(stateDir, { recursive: true, force: true });
  console.log(shots.length + ' screens written to ' + path.relative(process.cwd(), out));
}

main().catch(error => { console.error(error); process.exit(1); });
