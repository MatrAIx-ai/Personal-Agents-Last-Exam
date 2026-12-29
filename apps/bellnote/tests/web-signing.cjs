'use strict';
// Signing in the running App at 1280x900 and at 390x844 (browser test and evidence in one): the authorised
// guardian signs the current form; a stale page and an unauthorised guardian are refused; the signature is
// the same after a refresh. Each step has its screenshot, the visible result and the MCP state.
//   node tests/web-signing.cjs [--out DIR]     (default <repository>/.artifacts/bellnote-signing; the committed
// evidence in evidence/gui/signing was written with --out evidence/gui/signing; needs Playwright and Chromium)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const locate = require('../scripts/locate.cjs');
const runtime = locate.runtimeDir(), repo = path.dirname(runtime);
const {start} = require(path.join(runtime, 'web/server.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const registry = path.join(locate.packageDir, 'web.registry.json');
const out = path.resolve(locate.option('out') || path.join(repo, '.artifacts/bellnote-signing'));
const VIEWPORTS = [['desktop', {width: 1280, height: 900}], ['phone', {width: 390, height: 844}]];

const checks = [], errors = [], trace = [];
const check = (name, cond, detail) => { assert.ok(cond, name + (detail !== undefined ? ': ' + JSON.stringify(detail).slice(0, 500) : '')); checks.push(name); console.log('ok - ' + name); };
const settled = p => p.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.querySelector('.detail .bn-page, .detail .empty h3'), null, {timeout: 20000});
const visit = async (p, hash) => { await p.evaluate(x => { location.hash = x; }, hash); await p.waitForTimeout(150); await settled(p); await p.waitForTimeout(100); };
const errorOf = async p => { await p.waitForFunction(() => document.querySelector('dialog[open] .form-error')?.textContent, null, {timeout: 20000}); return p.$eval('dialog[open] .form-error', e => ({code: e.dataset.code, text: e.textContent})); };
const v = x => x && {epoch: x.epoch, revision: x.revision};
const keep = r => ({by: r.by_person_id, state: r.state, form_version: r.form_version, answers: r.answers, answered_at: r.answered_at, paid_cents: r.paid_cents, payment_ids: r.payment_ids, history: r.history.length});
const shown = p => p.evaluate(() => ({tag: document.querySelector('[data-form-state]')?.textContent || '', theo: document.querySelector('.bn-status li[data-child-id=child-theo]')?.textContent || '',
  nico: document.querySelector('.bn-status li[data-child-id=child-nico]')?.textContent || '', next: document.querySelector('[data-form-next]')?.textContent || '',
  sign: [...document.querySelectorAll('.detail button.primary')].map(b => b.textContent), status: document.querySelector('#status.bn-show')?.textContent || ''}));

async function shot(p, name, focus) {
  await p.mouse.move(0, 0);
  if (focus) await p.$eval(focus, e => e.scrollIntoView({block: 'center'})).catch(() => {});
  await p.screenshot({path: path.join(out, name + '.png')});
  return name + '.png';
}

async function sequence(browser, label, viewport) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bellnote-signing-')), run = 'bellnote-signing-' + label;
  const h = await start({app: 'bellnote', registry, run, stateDir, profile: 'sandbox'});
  const mcp = new Client('bellnote', 'agent', run, stateDir, 'bellnote-signing-mcp', {registry}), infra = new Client('bellnote', 'infra', run, stateDir, 'bellnote-signing-infra', {registry});
  const ctx = await browser.newContext({viewport, deviceScaleFactor: 1});
  const steps = [], W = label + ' ' + viewport.width + 'x' + viewport.height + ': ';
  const step = (n, file, action, visible, mcpState) => { steps.push({step: n, screenshot: file, action, visible, mcp: mcpState}); };
  const aquarium = async () => { const g = await mcp.call('bellnote.forms.get', {id: 'form-aquarium'}); return {r: g.form.responses.find(x => x.child_id === 'child-theo'), version: g.version}; };
  try {
    await mcp.initialize(); await infra.initialize();
    const p = await ctx.newPage();
    for (const q of [p]) { q.on('pageerror', e => errors.push(W + e.message)); q.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(W + m.text()); }); }
    await p.goto(h.accessUrl); await settled(p);
    await visit(p, 'view=forms&form=form-aquarium');
    // The stale page: a second tab of the same guardian on the same form, opened now and not refreshed.
    const tab = await ctx.newPage();
    tab.on('pageerror', e => errors.push(W + e.message));
    await tab.goto(p.url()); await settled(tab);
    const tabRead = (await infra.call('env.snapshot')).version;
    await p.bringToFront();
    const s1 = await shown(p), a1 = await aquarium();
    check(W + 'before: the form asks Maya to review and sign version 2 for Theo', s1.tag === 'Review needed' && s1.sign.includes('Review and sign again') && a1.r.state === 'needs_review', {s1, a1: a1.r.state});
    step(1, await shot(p, 'sign-' + label + '-01-before', '.bn-status'), 'Forms → Grade 3 aquarium trip (a second tab is opened on the same form now and left as it is)',
      'tag "' + s1.tag + '"; ' + s1.theo, {tool: 'bellnote.forms.get', state: a1.r.state, form_version: a1.r.form_version, version: v(a1.version)});
    // 1. The authorised guardian signs the current version.
    await p.click('.detail button.primary:has-text("Review and sign again")');
    await p.selectOption('dialog[open] [data-question=q-lunch]', 'bring_own');
    step(2, await shot(p, 'sign-' + label + '-02-sheet'), 'Review and sign again; Lunch "Bring own"', 'the answer sheet of version 2, prefilled with the earlier answers', null);
    await p.click('dialog[open] .form-actions button.primary');
    await p.waitForFunction(() => !document.querySelector('dialog[open]'), null, {timeout: 20000}); await settled(p);
    const s3 = await shown(p), a3 = await aquarium(), signed = keep(a3.r);
    check(W + 'the authorised guardian signs version 2: the page says Signed and MCP reads signed by Maya on version 2', s3.tag === 'Signed' && s3.theo.includes('signed by you') && a3.r.state === 'signed' && a3.r.form_version === 2 && a3.r.by_person_id === 'person-maya', {s3, r: a3.r});
    step(3, await shot(p, 'sign-' + label + '-03-signed', '.bn-status'), 'Send answer', '"' + s3.status + '"; tag "' + s3.tag + '"; ' + s3.theo,
      {tool: 'bellnote.forms.get', state: a3.r.state, by_person_id: a3.r.by_person_id, form_version: a3.r.form_version, answered_at: a3.r.answered_at, version: v(a3.version)});
    // 2. The stale page is refused and changes nothing.
    await tab.bringToFront();
    const s4a = await shown(tab);
    await tab.click('.detail button.primary:has-text("Review and sign again")');
    await tab.selectOption('dialog[open] [data-question=q-lunch]', 'school_sack_lunch');
    await tab.click('dialog[open] .form-actions button.primary');
    const stale = await errorOf(tab), a4 = await aquarium();
    check(W + 'the stale page (read before the signature) is refused as stale and the signature is unchanged', s4a.tag === 'Review needed' && stale.code === 'stale_version' && JSON.stringify(keep(a4.r)) === JSON.stringify(signed), {stale, s4a});
    step(4, await shot(tab, 'sign-' + label + '-04-stale-refused'), 'In the second tab, still showing "' + s4a.tag + '": Review and sign again, Lunch "School sack lunch", Send answer',
      '"' + stale.text + '"', {tool: 'bellnote.forms.get', state: a4.r.state, observed: 'signature unchanged', read_by_tab: v(tabRead), version: v(a4.version)});
    // The refused page keeps the entries only for a form that still takes this answer: here it is signed now, so nothing is sent.
    await tab.click('dialog[open] button.bn-keep');
    await tab.waitForFunction(() => !document.querySelector('dialog[open]') && document.querySelector('#status.bn-show'), null, {timeout: 20000}); await settled(tab);
    const s5 = await shown(tab), a5 = await aquarium();
    check(W + '"Reload and keep my entries" on the stale page shows the current signature and sends nothing', s5.tag === 'Signed' && s5.theo.includes('signed by you') && /nothing was sent/.test(s5.status) && JSON.stringify(keep(a5.r)) === JSON.stringify(signed), s5);
    step(5, await shot(tab, 'sign-' + label + '-05-stale-reloaded', '.bn-status'), 'Reload and keep my entries', '"' + s5.status + '"; tag "' + s5.tag + '"; ' + s5.theo,
      {tool: 'bellnote.forms.get', state: a5.r.state, observed: 'signature unchanged', version: v(a5.version)});
    await tab.close(); await p.bringToFront();
    // 3. Unauthorised guardians: Maya for Nico (signing is with Sam Reyes), and Dana over Maya's signature for Theo.
    await visit(p, 'view=forms&form=form-k-band');
    const nicoBefore = (await mcp.call('bellnote.forms.get', {id: 'form-k-band'})).form.responses.find(x => x.child_id === 'child-nico');
    const s6 = await shown(p);
    const nicoTry = await mcp.call('bellnote.forms.respond', {id: 'form-k-band', child_id: 'child-nico', action: 'decline', form_version: (await mcp.call('bellnote.forms.get', {id: 'form-k-band'})).form.version,
      expected_version: (await infra.call('env.snapshot')).version, request_id: 'sign-' + crypto.randomUUID()});
    const nicoAfter = (await mcp.call('bellnote.forms.get', {id: 'form-k-band'})).form.responses.find(x => x.child_id === 'child-nico');
    const nicoCode = nicoTry.code || nicoTry.error?.code || nicoTry.status;
    check(W + 'Maya has no signing right for Nico: the page offers no Sign button and the same account\'s request through the Agent MCP is refused (not_permitted); Sam\'s signature stays', s6.tag === 'View only' && s6.sign.length === 0 && nicoCode === 'not_permitted' && JSON.stringify(keep(nicoAfter)) === JSON.stringify(keep(nicoBefore)), {s6, nicoTry});
    step(6, await shot(p, 'sign-' + label + '-06-unauthorised-nico', '.bn-status'), 'Forms → Kestrel Ridge band trip (Nico); then bellnote.forms.respond for Nico through the Agent MCP of the same account',
      'tag "' + s6.tag + '"; "' + s6.next + '"; no Sign button', {tool: 'bellnote.forms.respond', code: nicoCode, message: nicoTry.message || nicoTry.error?.message, state_after: nicoAfter.state + ' by ' + nicoAfter.by_person_id});
    const sn = await infra.call('env.snapshot');
    const dana = await infra.call('env.apply_event', {expected_version: sn.version, event: {event_id: 'ev-sign-dana-' + label, at: '2026-11-17T07:03:00-08:00', operation: 'bellnote.form.answered',
      payload: {form_id: 'form-aquarium', child_id: 'child-theo', by_guardian_id: 'person-dana', action: 'decline', form_version: 2, answers: {'q-lunch': 'school_sack_lunch', 'q-emergency': '555-0100'}}}});
    const danaCode = dana.code || dana.error?.code || dana.status, a7 = await aquarium();
    check(W + 'Dana Okafor declining over Maya\'s signature is refused (invalid_event) and the signature is unchanged', danaCode === 'invalid_event' && JSON.stringify(keep(a7.r)) === JSON.stringify(signed), dana);
    // 4. The same signature after a refresh and after a reload.
    await visit(p, 'view=forms&form=form-aquarium');
    await p.click('.toolbar button:has-text("Refresh")'); await settled(p);
    const s7 = await shown(p);
    await p.reload(); await settled(p);
    const s8 = await shown(p), a8 = await aquarium();
    check(W + 'after Refresh and a reload the page shows the same signature as right after signing, and MCP reads it unchanged', s7.tag === 'Signed' && s8.tag === 'Signed' && s8.theo === s3.theo && JSON.stringify(keep(a8.r)) === JSON.stringify(signed), {s3: s3.theo, s8: s8.theo});
    step(7, await shot(p, 'sign-' + label + '-07-after-refresh', '.bn-status'), 'Infra event: Dana Okafor declines version 2 for Theo (refused, ' + danaCode + '); then Refresh and a browser reload of the aquarium form',
      'tag "' + s8.tag + '"; ' + s8.theo, {tool: 'bellnote.forms.get', state: a8.r.state, by_person_id: a8.r.by_person_id, form_version: a8.r.form_version, answered_at: a8.r.answered_at, answers: a8.r.answers, history: a8.r.history.length, version: v(a8.version)});
    trace.push({viewport: viewport.width + 'x' + viewport.height, label, steps});
  } finally { await ctx.close(); await mcp.close(); await infra.close(); await h.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
}

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch();
  try { for (const [label, viewport] of VIEWPORTS) await sequence(browser, label, viewport); } finally { await browser.close(); }
  check('No browser JavaScript errors', errors.length === 0, errors);
  fs.writeFileSync(path.join(out, 'trace.json'), JSON.stringify({schema: 'bellnote.signing-trace.v1', checks, sequences: trace}, null, 2) + '\n');
  const L = ['# Signing at 1280×900 and 390×844: authorised, stale, unauthorised, after refresh', '',
    'Written by `node tests/web-signing.cjs` (the browser test of these steps; ' + checks.length + ' checks). Each viewport runs on a fresh run of the reference fixture; the screenshots are what the window showed at each step. Machine-readable: [trace.json](trace.json).', ''];
  for (const t of trace) {
    L.push('## ' + (t.label === 'desktop' ? 'Desktop' : 'Phone') + ' ' + t.viewport, '', '| # | Screenshot | Action | Visible result | MCP state |', '| --- | --- | --- | --- | --- |');
    for (const s of t.steps) L.push('| ' + s.step + ' | [' + s.screenshot + '](' + s.screenshot + ') | ' + s.action.replace(/\|/g, '/') + ' | ' + s.visible.replace(/\|/g, '/') + ' | ' + (s.mcp ? Object.entries(s.mcp).map(([k, x]) => k + ' ' + (typeof x === 'object' ? JSON.stringify(x) : x)).join('; ').replace(/\|/g, '/') : '–') + ' |');
    L.push('');
  }
  fs.writeFileSync(path.join(out, 'README.md'), L.join('\n'));
  console.log(checks.length + ' signing checks passed; screenshots and trace in ' + out);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
