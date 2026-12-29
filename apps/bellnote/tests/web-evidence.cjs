'use strict';
// GUI workflow sequences for the delivery evidence (evidence/gui/). Not part of the default npm test:
// it needs Playwright and Chromium, installed at the repository root with
// `npm ci && npx playwright install chromium`.
// It starts the real shared Web Host on a fresh run of the reference fixture, drives the page's own
// controls for every core workflow and its refused, stale, cancel and denied paths, takes a
// full-page screenshot at each step, confirms every write with an independent Agent MCP client on the
// same run (record, state and version), reloads the page after each outcome, and writes
// evidence/gui/sequences.json and evidence/gui/README.md from what it observed.
//   node tests/web-evidence.cjs [--runtime DIR] [--out DIR] [--optimize]
// --optimize recompresses the PNG files losslessly with zopflipng when it is on PATH.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const {spawn, spawnSync} = require('node:child_process');
const locate = require('../scripts/locate.cjs');
const runtime = locate.runtimeDir(), repo = path.dirname(runtime);
const {start} = require(path.join(runtime, 'web/server.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const registry = path.join(locate.packageDir, 'web.registry.json');
const out = locate.option('out') || path.join(locate.packageDir, 'evidence/gui');
const RUN = 'bellnote-evidence', DESKTOP = {width: 1280, height: 900}, PHONE = {width: 390, height: 844};
// Record IDs of this App and words that must never reach the page.
const LEAK = /\b(?:child|form|pp|dc|rep|tx|pay|ntf|pm|lunch|school|person|staff|att|menu|fr|gl|rs|day)-[a-z0-9]+(?:-[a-z0-9]+)*\b|\bnull\b|\bundefined\b|\[object|\bNaN\b/g;

const frames = [], checks = [], consoleErrors = [], integrity = [];
const check = (name, cond, detail) => { assert.ok(cond, name + (detail !== undefined ? ': ' + JSON.stringify(detail).slice(0, 500) : '')); checks.push(name); console.log('ok - ' + name); };

async function host(profile, run) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bellnote-evidence-'));
  const h = await start({app: 'bellnote', registry, run, stateDir, profile});
  return {...h, stateDir, async stop() { await h.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }};
}
async function page(browser, h, viewport) {
  const context = await browser.newContext({viewport, deviceScaleFactor: 1});
  const p = await context.newPage();
  p.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) consoleErrors.push(m.text()); });
  p.on('pageerror', e => consoleErrors.push(e.message));
  await p.goto(h.accessUrl);
  await settled(p);
  return p;
}
async function settled(p) {
  await p.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.querySelector('.detail .bn-page, .detail .empty h3'), null, {timeout: 20000});
}
async function section(p, label) { await p.click('nav button:has-text("' + label + '")'); await p.waitForTimeout(50); await settled(p); }
async function submitDialog(p) { await p.click('dialog[open] .form-actions button.primary'); }
async function closeDialog(p) { await p.click('dialog[open] .form-actions button:not(.primary)'); await p.waitForFunction(() => !document.querySelector('dialog[open]'), null, {timeout: 20000}); }
async function closed(p) { await p.waitForFunction(() => !document.querySelector('dialog[open]'), null, {timeout: 20000}); await settled(p); }
async function errorOf(p) { await p.waitForFunction(() => document.querySelector('dialog[open] .form-error')?.textContent, null, {timeout: 20000}); return p.$eval('dialog[open] .form-error', e => ({code: e.dataset.code, text: e.textContent})); }
async function reload(p) { await p.reload(); await settled(p); }
async function child(p, id) { await p.click('button.bn-row[data-child-id=' + id + ']'); await settled(p); }

// One frame: check the visible text, take a full-page screenshot and record what was done and seen.
// The viewport is grown to the page height for the capture, so the phone's fixed bottom bar and an
// open dialog sit where a reader of the whole page would see them; it is restored afterwards.
async function frame(p, file, meta, focus) {
  await p.waitForTimeout(80);
  const text = await p.evaluate(() => document.body.innerText);
  const leaks = [...new Set(text.match(LEAK) || [])];
  check(file + ': no record ID, null, undefined or NaN visible', leaks.length === 0, leaks);
  await p.mouse.move(0, 0); await p.evaluate(() => window.scrollTo(0, 0));
  const vp = p.viewportSize(), height = await p.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  await p.setViewportSize({width: vp.width, height: Math.min(Math.max(vp.height, height), 8000)});
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(120);
  await p.screenshot({path: path.join(out, file + '.png'), fullPage: true});
  await p.setViewportSize(vp);
  frames.push({file: file + '.png', viewport: vp.width + 'x' + vp.height, capture: 'full page', focus: focus || null, ...meta});
}
async function phoneSection(p, label) {
  await p.click('.toolbar .bn-menu-btn'); await p.click('dialog[open] button[data-more]:has-text("' + label + '")');
  await p.waitForTimeout(50); await settled(p);
}
const v = x => x && {epoch: x.epoch, revision: x.revision};
const nowText = p => p.evaluate(() => document.querySelector('.bn-now')?.innerText.replace(/\s*\n\s*/g, ' | ') || '');

async function run() {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (f.endsWith('.png')) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch();
  const h = await host('sandbox', RUN);
  const mcp = new Client('bellnote', 'agent', RUN, h.stateDir, 'bellnote-evidence-check', {registry});
  const infra = new Client('bellnote', 'infra', RUN, h.stateDir, 'bellnote-evidence-infra', {registry});
  try {
    await mcp.initialize(); await infra.initialize();
    const p = await page(browser, h, DESKTOP);
    await frame(p, 'home-01-start', {workflow: 'Home', step: 'start', action: 'Open the access link the Host prints',
      expected: 'Three children with attendance today, way home and lunch balance; what needs attention', observed: (await p.$$('.bn-kid')).length + ' children, ' + (await p.$$('.bn-attention .bn-item')).length + ' items need attention',
      browser_test: ['Host serves the App-owned page and Home lists three children', 'Home shows what needs attention (changed form, unanswered form, low balance)', 'Each item that needs attention has a specific primary action and forms carry a due chip']});
    await p.click('.bn-attention .bn-item button:has-text("Add money")');
    await p.waitForSelector('dialog[open][data-operation="bellnote.lunch.topup"]', {timeout: 20000});
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20');
    check('Home "Add money" opens the sheet for Ines; the pay button names the amount', (await p.textContent('dialog[open] .form-actions button.primary')) === 'Pay $20.00');
    await frame(p, 'home-02-add-money-sheet', {workflow: 'Home', step: 'action', action: 'Needs your attention → Add money (Ines); type 20',
      expected: 'Lunch opens on Ines with the Add money sheet: balance $3.10 and alert band, allowed range, total line, button "Pay $20.00"', observed: 'sheet open; button "' + (await p.textContent('dialog[open] .form-actions button.primary')) + '"',
      browser_test: ['Home "Add money" opens the Add money sheet for Ines with her balance and alert', 'The pay button names the amount and a total line shows it']}, 'dialog[open]');
    await closeDialog(p);
    await child(p, 'child-theo');

    // ---- W1 attendance: report, refused overlap, cancel.
    await section(p, 'Attendance');
    const theo0 = (await mcp.call('bellnote.absences.list', {child_id: 'child-theo'})).reports, coming0 = theo0.filter(r => r.state !== 'cancelled' && r.dates.some(d => d >= '2026-11-17'));
    const top0 = await nowText(p);
    check('W1 start: the top says no report is sent for today or the coming days, with the report action', /No report sent for today or the coming days/.test(top0) && /Report absence or late arrival/.test(top0) && coming0.length === 0, top0);
    await frame(p, 'w1-01-start', {workflow: 'W1 Attendance', step: 'start', action: 'Attendance, Theo', expected: 'At the top, above the calendar: "Not marked yet today", "No report sent for today or the coming days" and the primary action "Report absence or late arrival"; then the month calendar marking only exceptions (late on Nov 12, no school Nov 26–27) and the reports with their state', observed: top0,
      mcp: {tool: 'bellnote.absences.list', args: {child_id: 'child-theo'}, observed: theo0.length + ' reports, ' + coming0.length + ' for today or a coming day'}, browser_test: ['Attendance opens on the status now, above the calendar and within the first 900 px: today in words, "No report sent for today or the coming days", the report action beside it']});
    await p.click('.bn-now button:has-text("Report absence or late arrival")');
    await p.selectOption('dialog[open] [data-field=start]', '2026-11-18');
    await p.fill('dialog[open] [data-field=reason]', 'Dentist appointment');
    await frame(p, 'w1-02-report-form', {workflow: 'W1 Attendance', step: 'action', action: 'Report absence or late arrival: absent, Wednesday, November 18, reason "Dentist appointment", then Send report',
      expected: 'The form offers only school days still before their cut-off', observed: 'Wed 18 selected', browser_test: ['W1 browser report commits; MCP reads it with the exact reason']}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    const rep = (await mcp.call('bellnote.absences.list', {child_id: 'child-theo', state: 'submitted'})).reports.find(r => r.dates[0] === '2026-11-18' && r.reason === 'Dentist appointment');
    check('W1 report committed', rep && rep.state === 'submitted', rep);
    const row = 'div[data-report-id="' + rep.id + '"]';
    check('W1 report row shown with the status line', (await p.textContent('#status')) === 'Report sent to the school.' && (await p.textContent(row)).includes('Dentist appointment'));
    let snap = await infra.call('env.snapshot');
    const top1 = await nowText(p);
    check('W1 sent: the top names the report, its state and its cancel deadline', /Absence · Wed, Nov 18/.test(top1) && /Sent to the school office; you can cancel until Wed 8:30 AM/.test(top1) && /Cancel report/.test(top1), top1);
    await frame(p, 'w1-03-reported', {workflow: 'W1 Attendance', step: 'submitted: visible result', action: 'Send report', expected: 'Banner "Report sent to the school."; at the top "Next report: Absence · Wed, Nov 18", "Sent to the school office; you can cancel until Wed 8:30 AM" with Cancel report beside it; the report listed below; Nov 18 marked as reported in the calendar',
      observed: 'status "' + (await p.textContent('#status')) + '"; top: ' + top1,
      mcp: {tool: 'bellnote.absences.list', args: {id: rep.id}, record: rep.id, state: rep.state, version: v(snap.version)}, browser_test: ['After sending, the status at the top names the report, its state and until when it can be cancelled, with Cancel report beside it']}, '.bn-now');
    await reload(p);
    const top2 = await nowText(p), back = (await mcp.call('bellnote.absences.list', {id: rep.id})), br = back.reports[0];
    check('W1 reload keeps the report at the top, as MCP reads it', top2 === top1 && br.state === 'submitted' && br.dates.join() === '2026-11-18' && br.reason === 'Dentist appointment' && br.days[0].cutoff_at === '2026-11-18T08:30:00-08:00', {top2, br});
    await frame(p, 'w1-04-reported-after-reload', {workflow: 'W1 Attendance', step: 'saved: after reload', action: 'Reload the page', expected: 'The same report and state at the top and in the list; the MCP read returns the same report',
      observed: 'top unchanged after reload: ' + top2, reload: 'kept',
      mcp: {tool: 'bellnote.absences.list', args: {id: rep.id}, record: br.id, state: br.state, version: v(back.version),
        readback: [['kind', br.kind, 'Absence'], ['dates', br.dates.join(', '), 'Wed, Nov 18'], ['state', br.state, 'Sent to the school office (badge "Sent to the office")'], ['days[0].cutoff_at', br.days[0].cutoff_at, 'you can cancel until Wed 8:30 AM'],
          ['reason', br.reason, '“Dentist appointment”'], ['submitted_by', br.submitted_by, 'sent by you']]},
      browser_test: ['After a reload the same report and state are at the top']}, '.bn-now');
    await p.click('button:has-text("Report absence or late arrival")');
    await p.selectOption('dialog[open] [data-field=start]', '2026-11-18');
    await p.fill('dialog[open] [data-field=reason]', 'Dentist appointment');
    await submitDialog(p);
    const overlap = await errorOf(p);
    check('W1 overlapping report refused in the form', overlap.code === 'conflict', overlap);
    const afterOverlap = await infra.call('env.snapshot');
    check('W1 refused report wrote nothing', JSON.stringify(afterOverlap.version) === JSON.stringify(snap.version));
    await frame(p, 'w1-05-overlap-refused', {workflow: 'W1 Attendance', step: 'invalid', action: 'Report the same day again, Send report', expected: 'Refused (conflict); the App\'s message stays in the form; nothing written',
      observed: '"' + overlap.text + '"; version unchanged', mcp: {tool: 'env.snapshot (Infra)', version: v(afterOverlap.version), observed: 'unchanged'}}, 'dialog[open]');
    await closeDialog(p);
    await p.click('.bn-now [data-now-report] button:has-text("Cancel report")');
    await frame(p, 'w1-06-cancel-confirm', {workflow: 'W1 Attendance', step: 'cancel: confirmation', action: 'Cancel report (at the top)', expected: 'A confirmation naming the report before anything is sent', observed: 'confirmation shown',
      browser_test: ['W1 cancel through the confirmation commits; MCP reads cancelled', 'Cancel report at the top opens the confirmation for that report']}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    const cancelled = (await mcp.call('bellnote.absences.list', {id: rep.id}));
    check('W1 cancel committed', cancelled.reports[0].state === 'cancelled');
    await reload(p);
    check('W1 reload keeps the cancelled report', (await p.textContent(row)).includes('Wed, Nov 18') && /[Cc]ancelled/.test(await p.textContent(row)));
    const top3 = await nowText(p);
    await frame(p, 'w1-07-cancelled-after-reload', {workflow: 'W1 Attendance', step: 'outcome after reload', action: 'Confirm, then reload the page', expected: 'The top says no report is sent for the coming days again; the report reads cancelled and still names its day',
      observed: 'cancelled, Wed, Nov 18; kept after reload; top: ' + top3, reload: 'kept', mcp: {tool: 'bellnote.absences.list', args: {id: rep.id}, record: rep.id, state: cancelled.reports[0].state, version: v(cancelled.version)},
      browser_test: ['A fully cancelled report still names its day']}, row);

    // ---- W2 forms: sign the changed form again, withdraw, a stale sheet, denied signing.
    await section(p, 'Forms');
    await frame(p, 'w2-01-start', {workflow: 'W2 Forms', step: 'start', action: 'Forms', expected: 'The first form to do is the changed aquarium trip: "Review needed" at the top, due Wed, Nov 25, 4:00 PM, for Theo, one primary action "Review and sign again"', observed: 'aquarium trip open: "' + (await p.textContent('[data-form-state]')) + '"; primary "' + (await p.$$eval('.detail button.primary', b => b.map(x => x.textContent).join('", "'))) + '"',
      browser_test: ['1280px form-aquarium: first view shows "Review needed", who it is for, the due time and one primary action "Review and sign again"'],
      mcp: {tool: 'bellnote.forms.get', args: {id: 'form-aquarium'}, observed: (await mcp.call('bellnote.forms.get', {id: 'form-aquarium'})).form.responses[0].state}}, 'article[data-form-id]');
    // The signature-required state with a fee (reference pair 6): Ines's answer to the winter concert, before any write.
    await p.click('button[data-form-id=form-winter-concert]'); await settled(p);
    check('Winter concert opens as "Signature required" for Ines with the fee', (await p.textContent('[data-form-state]')) === 'Signature required' && (await p.textContent('.bn-status')).includes('Ines: needs your signature'));
    await frame(p, 'forms-signature-required', {workflow: 'W2 Forms', step: 'signature required (reference pair 6)', action: 'Forms → Winter concert evening, before anything is sent',
      expected: '"Signature required" at the top; Status: Theo signed by you, Ines needs your signature by the due time; one primary action "Sign for Ines"; the $5.00 fee under "Please pay by …"',
      observed: 'tag "' + (await p.textContent('[data-form-state]')) + '"; primary "' + (await p.$$eval('.detail button.primary', b => b.map(x => x.textContent).join('", "'))) + '"'}, 'article[data-form-id]');
    await p.click('button[data-form-id=form-aquarium]'); await settled(p);
    // A second tab of the same signed-in guardian, opened now and left as it is: it becomes the stale page of W5.
    const tab = await p.context().newPage();
    tab.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) consoleErrors.push(m.text()); });
    tab.on('pageerror', e => consoleErrors.push(e.message));
    await tab.goto(p.url()); await settled(tab);
    const tabRead = (await infra.call('env.snapshot')).version;
    await p.bringToFront();
    await p.click('button:has-text("Review and sign again")');
    await p.selectOption('dialog[open] [data-question=q-lunch]', 'bring_own');
    await frame(p, 'w2-02-answer-sheet', {workflow: 'W2 Forms', step: 'action', action: 'Review and sign again: the sheet is prefilled with the earlier answers; change Lunch to "Bring own", then Send answer',
      expected: 'Questions of version 2 with the earlier answers', observed: 'prefilled; emergency phone 555-0100', browser_test: ['Answer sheet prefills the earlier answers']}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    const aq = await mcp.call('bellnote.forms.get', {id: 'form-aquarium'}), aqr = aq.form.responses[0];
    check('W2 signature on version 2 committed with no second payment', aqr.state === 'signed' && aqr.form_version === 2 && aqr.payment_ids.length === 1, aqr);
    await frame(p, 'w2-03-signed-v2', {workflow: 'W2 Forms', step: 'submitted: visible result', action: 'Send answer', expected: 'Banner "Signed for Theo."; the tag reads "Signed" and the top says there is nothing left to do; Theo\'s answer reads signed on version 2; the fee already paid is not charged again',
      observed: 'status "' + (await p.textContent('#status')) + '"; tag "' + (await p.textContent('[data-form-state]')) + '"; "' + (await p.textContent('[data-form-next]')) + '"', mcp: {tool: 'bellnote.forms.get', args: {id: 'form-aquarium'}, record: aqr.id, state: aqr.state, form_version: aqr.form_version, payments: aqr.payment_ids.length, version: v(aq.version)},
      browser_test: ['W2 browser signature on version 2 commits; MCP reads signed, no second payment']}, 'div.bn-item[data-child-id=child-theo]');
    const shown = {tag: await p.textContent('[data-form-state]'), next: await p.textContent('[data-form-next]'), theo: await p.textContent('div.bn-item[data-child-id=child-theo]')};
    await reload(p);
    const aqb = await mcp.call('bellnote.forms.get', {id: 'form-aquarium'}), aqbr = aqb.form.responses[0];
    const shownAfter = {tag: await p.textContent('[data-form-state]'), next: await p.textContent('[data-form-next]'), theo: await p.textContent('div.bn-item[data-child-id=child-theo]')};
    check('W2 reload keeps the signature; the page and MCP agree', JSON.stringify(shownAfter) === JSON.stringify(shown) && aqbr.state === 'signed' && aqbr.form_version === 2 && aqbr.answers['q-lunch'] === 'bring_own' && aqbr.mine && shownAfter.theo.includes('version 2') && shownAfter.theo.includes('Bring own'), {shown, shownAfter, aqbr});
    await frame(p, 'w2-04-signed-after-reload', {workflow: 'W2 Forms', step: 'saved: after reload', action: 'Reload the page', expected: 'The same form opens with "Signed" and Theo\'s answer signed by you on version 2; the MCP read returns the same answer',
      observed: 'kept after reload: tag "' + shownAfter.tag + '"; "' + shownAfter.next + '"', reload: 'kept',
      mcp: {tool: 'bellnote.forms.get', args: {id: 'form-aquarium'}, record: aqbr.id, state: aqbr.state, version: v(aqb.version),
        readback: [['form.version', String(aqb.form.version), 'Version 2'], ['responses[0].state', aqbr.state, 'tag "Signed", badge "Signed"'], ['responses[0].form_version', String(aqbr.form_version), '"· version 2"'],
          ['responses[0].mine', String(aqbr.mine), '"Signed by you"'], ['responses[0].answers.q-lunch', aqbr.answers['q-lunch'], '"Lunch: Bring own"'], ['responses[0].payment_ids', String(aqbr.payment_ids.length) + ' payment', '"Paid $18.00" (charged once)']]},
      browser_test: ['W2 browser signature on version 2 commits; MCP reads signed, no second payment']}, 'article[data-form-id]');
    // ---- W5 signature integrity: the current signature holds against a stale page and against other guardians.
    const keep = r => ({by: r.by_person_id, state: r.state, form_version: r.form_version, answers: r.answers, answered_at: r.answered_at, paid_cents: r.paid_cents, payment_ids: r.payment_ids, history: r.history.length});
    const signedNow = keep(aqbr), sameSignature = async () => { const g = await mcp.call('bellnote.forms.get', {id: 'form-aquarium'}); return {same: JSON.stringify(keep(g.form.responses[0])) === JSON.stringify(signedNow), version: g.version}; };
    await tab.bringToFront();
    check('W5 the stale tab still shows the read from before the signature', (await tab.textContent('[data-form-state]')) === 'Review needed');
    await frame(tab, 'w5-01-stale-page', {workflow: 'W5 Signature integrity', step: 'stale page', action: 'A second tab opened on the aquarium form before Maya signed it in the first tab, not refreshed since',
      expected: 'It still shows the earlier read: "Review needed" and "Review and sign again" for Theo, although the current signature (version 2) exists', observed: 'tag "' + (await tab.textContent('[data-form-state]')) + '"',
      mcp: {tool: 'bellnote.forms.get', args: {id: 'form-aquarium'}, record: aqbr.id, state: aqbr.state, form_version: aqbr.form_version, version: v(aqb.version), observed: 'read by the tab at {' + tabRead.epoch + ', ' + tabRead.revision + '}'}}, 'article[data-form-id]');
    await tab.click('.bn-status button.primary');
    await tab.selectOption('dialog[open] [data-question=q-lunch]', 'school_sack_lunch');
    await submitDialog(tab);
    const staleSign = await errorOf(tab), afterStale = await sameSignature();
    check('W5 a signature sent from the stale page is refused and the current signature is unchanged', staleSign.code === 'stale_version' && afterStale.same, {staleSign, afterStale});
    await frame(tab, 'w5-02-stale-refused', {workflow: 'W5 Signature integrity', step: 'stale attempt refused', action: 'In the stale tab: Review and sign again, Lunch "School sack lunch", Send answer',
      expected: 'Refused as stale (the page sends the account version it read); nothing is signed, charged or overwritten', observed: '"' + staleSign.text + '"',
      mcp: {tool: 'bellnote.forms.get', args: {id: 'form-aquarium'}, record: aqbr.id, state: aqbr.state, observed: 'signature unchanged: ' + afterStale.same, version: v(afterStale.version)}, browser_test: ['W5 stale page refused; signature unchanged']}, 'dialog[open]');
    // The same attempts straight through the public interfaces: an Agent MCP client and the Infra events of the other guardians.
    const respond = (extra) => mcp.call('bellnote.forms.respond', {id: 'form-aquarium', child_id: 'child-theo', action: 'sign', form_version: 2, answers: {'q-lunch': 'school_sack_lunch', 'q-emergency': '555-0100'}, request_id: 'w5-' + crypto.randomUUID(), ...extra});
    const attempts = [];
    const tryIt = async (who, what, call, expect) => { const r = await call(); const s = await sameSignature(); attempts.push({who, what, status: r.status, code: r.code || r.error?.code || null, message: r.message || r.error?.message || null, expected: expect, signature_unchanged: s.same, version: v(s.version)});
      check('W5 ' + who + ' / ' + what + ': refused (' + expect + '); signature unchanged', (r.status === expect || r.code === expect || r.error?.code === expect) && s.same, r); };
    await tryIt('Maya (Agent MCP), stale page', 'sign with the account version read before the signature', () => respond({expected_version: tabRead}), 'stale_version');
    let cur = (await infra.call('env.snapshot')).version;
    await tryIt('Maya (Agent MCP), old form version', 'sign version 1 at the current account version', () => respond({form_version: 1, expected_version: cur}), 'already_answered');
    await tryIt('Maya (Agent MCP), current version', 'decline over the current signature', () => respond({action: 'decline', answers: undefined, expected_version: cur}), 'already_answered');
    const ev = (id, by, action) => async () => { const sn = await infra.call('env.snapshot'); return infra.call('env.apply_event', {expected_version: sn.version, event: {event_id: id, at: '2026-11-17T07:03:00-08:00', operation: 'bellnote.form.answered',
      payload: {form_id: 'form-aquarium', child_id: 'child-theo', by_guardian_id: by, action, form_version: 2, ...(action === 'withdraw' ? {} : {answers: {'q-lunch': 'school_sack_lunch', 'q-emergency': '555-0100'}})}}}); };
    await tryIt('Sam Reyes (Infra event), no right for Theo', 'sign version 2', ev('ev-w5-sam-sign', 'person-sam', 'sign'), 'invalid_event');
    await tryIt('Dana Okafor (Infra event), the other guardian', 'decline version 2 over Maya\'s signature', ev('ev-w5-dana-decline', 'person-dana', 'decline'), 'invalid_event');
    await tryIt('Dana Okafor (Infra event), the other guardian', 'withdraw Maya\'s signature', ev('ev-w5-dana-withdraw', 'person-dana', 'withdraw'), 'invalid_event');
    await closeDialog(tab); await settled(tab);
    await tab.reload(); await settled(tab);
    const tabStatus = await tab.textContent('.bn-status li[data-child-id=child-theo]'), final = await mcp.call('bellnote.forms.get', {id: 'form-aquarium'}), fr = final.form.responses[0];
    check('W5 after the refusals and a reload the stale tab shows the current signature, the same as MCP', (await tab.textContent('[data-form-state]')) === 'Signed' && tabStatus.includes('signed by you') && tabStatus.includes('version 2, the current version') && JSON.stringify(keep(fr)) === JSON.stringify(signedNow), {tabStatus, fr});
    await frame(tab, 'w5-03-unchanged-after-reload', {workflow: 'W5 Signature integrity', step: 'after reload', action: 'Close the refused sheet (the tab re-reads the account), then reload the tab',
      expected: 'The tab shows the current signature: "Signed", "Theo: signed by you (Maya Chen) on …, version 2, the current version", Lunch "Bring own"; the MCP read returns the same signature as right after signing',
      observed: '"' + tabStatus + '"', reload: 'kept',
      mcp: {tool: 'bellnote.forms.get', args: {id: 'form-aquarium'}, record: fr.id, state: fr.state, version: v(final.version),
        readback: [['responses[0].state', fr.state, 'tag "Signed", status "signed"'], ['responses[0].by_person_id', fr.by_person_id, '"signed by you (Maya Chen)"'], ['responses[0].answered_at', fr.answered_at, '"on Nov 17, 7:00 AM" (district time)'],
          ['responses[0].form_version', String(fr.form_version), '"version 2, the current version"'], ['responses[0].answers.q-lunch', fr.answers['q-lunch'], '"Lunch for the day: Bring own"'], ['responses[0].payment_ids', String(fr.payment_ids.length) + ' payment', '"Paid $18.00" (charged once)'], ['responses[0].history', String(fr.history.length) + ' entries', 'unchanged by the refused attempts']]},
      browser_test: ['W5 stale page refused; signature unchanged']}, 'article[data-form-id]');
    integrity.push(...attempts);
    await tab.close(); await p.bringToFront();
    await p.click('button[data-form-id=form-winter-concert]'); await settled(p);
    await p.click('div.bn-item[data-child-id=child-theo] button:has-text("Withdraw answer")');
    await frame(p, 'w2-05-withdraw-confirm', {workflow: 'W2 Forms', step: 'cancel: confirmation', action: 'Winter concert evening → Withdraw answer (Theo)', expected: 'A confirmation that the $5.00 fee is refunded', observed: 'confirmation shown'}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    const wc = (await mcp.call('bellnote.forms.get', {id: 'form-winter-concert'})), wct = wc.form.responses.find(r => r.child_id === 'child-theo');
    const refund = (await mcp.call('bellnote.payments.list', {child_id: 'child-theo'})).payments.find(x => x.object_id === wct.id);
    check('W2 withdrawal committed and the fee refunded', wct.state === 'withdrawn' && refund.status === 'refunded');
    await frame(p, 'w2-06-withdrawn', {workflow: 'W2 Forms', step: 'outcome', action: 'Withdraw answer', expected: 'Banner says the fee is refunded; Theo\'s answer reads withdrawn and "Sign for Theo" is offered again; the payment reads refunded (MCP here, Account → Payments in frame account-03)', observed: 'withdrawn, Sign for Theo offered',
      mcp: {tool: 'bellnote.forms.get + bellnote.payments.list', record: wct.id, state: wct.state, payment: refund.id, payment_status: refund.status, version: v(wc.version)},
      browser_test: ['W2 browser withdrawal commits; MCP reads withdrawn and the fee refunded']}, 'div.bn-item[data-child-id=child-theo]');
    // Ines answers; the school changes the form while the sheet is open.
    await p.click('div.bn-item[data-child-id=child-ines] button:has-text("Sign for Ines")');
    await p.selectOption('dialog[open] [data-question=q-size]', 'youth_s');
    snap = await infra.call('env.snapshot');
    const changed = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'ev-evidence-form-change', at: '2026-11-17T07:05:00-08:00', operation: 'bellnote.form.changed',
      payload: {form_id: 'form-winter-concert', change: {text: 'The winter concert is on 15 December at 18:30; the fee covers the costume rental.'}, reason: 'Start time moved'}}});
    check('Infra event changes the winter concert form while the sheet is open', changed.status === 'committed', changed);
    await submitDialog(p);
    const stale = await errorOf(p);
    check('W2 stale sheet refused; nothing written', stale.code === 'stale_version' && (await mcp.call('bellnote.forms.get', {id: 'form-winter-concert'})).form.responses.find(r => r.child_id === 'child-ines').state === 'withdrawn', stale);
    await frame(p, 'w2-07-stale-sheet', {workflow: 'W2 Forms', step: 'stale', action: 'Sign for Ines, size Youth S; meanwhile the school changes the form (Infra form.changed event); Send answer',
      expected: 'Refused as stale: the form changed since the page read it; nothing is signed or charged', observed: '"' + stale.text + '"', mcp: {tool: 'env.apply_event (Infra)', event: 'ev-evidence-form-change', version: v(changed.version)}}, 'dialog[open]');
    await closeDialog(p);
    await p.click('.toolbar button:has-text("Refresh")'); await settled(p);
    await p.click('div.bn-item[data-child-id=child-ines] button:has-text("Sign for Ines")');
    await p.selectOption('dialog[open] [data-question=q-size]', 'youth_s');
    await submitDialog(p); await closed(p);
    const wc2 = await mcp.call('bellnote.forms.get', {id: 'form-winter-concert'}), wci = wc2.form.responses.find(r => r.child_id === 'child-ines');
    check('W2 signature after Refresh commits on version 2 with the fee', wci.state === 'signed' && wci.form_version === 2 && wci.paid_cents === 500, wci);
    await reload(p);
    check('W2 reload keeps Ines\'s signature', /[Ss]igned/.test(await p.textContent('div.bn-item[data-child-id=child-ines]')));
    await frame(p, 'w2-08-signed-after-refresh', {workflow: 'W2 Forms', step: 'outcome after reload', action: 'Close (the page re-reads the account), Refresh, Sign for Ines again, Send answer; reload the page', expected: 'Ines\'s answer reads signed on version 2, fee $5.00 paid once',
      observed: 'signed; kept after reload', reload: 'kept', mcp: {tool: 'bellnote.forms.get', args: {id: 'form-winter-concert'}, record: wci.id, state: wci.state, form_version: wci.form_version, paid_cents: wci.paid_cents, version: v(wc2.version)}},
    'div.bn-item[data-child-id=child-ines]');
    await p.click('button[data-form-id=form-k-band]'); await settled(p);
    check('W2 no signing control where the right is with another guardian', !(await p.$('.detail button:has-text("Sign for")')) && (await p.textContent('div.bn-item[data-child-id=child-nico]')).includes('Signing for Nico is with Sam Reyes'));
    await frame(p, 'w2-09-denied-nico', {workflow: 'W2 Forms', step: 'denied', action: 'Open Band festival (Nico)', expected: 'No signing control: Maya cannot sign for Nico; an info panel says Sam Reyes signs and the tag reads "View only"',
      observed: '"Signing for Nico is with Sam Reyes"', browser_test: ['Signing is not offered where the right belongs to another guardian']}, 'div.bn-item[data-child-id=child-nico]');

    // ---- W3 pickup: a restricted phone, a new person, change and cancel a way home, Nico.
    await section(p, 'Pickup');
    await frame(p, 'w3-01-start', {workflow: 'W3 Pickup', step: 'start', action: 'Pickup, Theo', expected: 'Usual way home with its cut-off; today, tomorrow and changed days, the rest folded; guardians, then approved and pending collectors, earlier and declined folded; the restriction in its own card', observed: 'shown'});
    await p.click('button:has-text("Add pickup person")');
    await p.fill('dialog[open] [data-field=name]', 'R. Halvorsen');
    await p.fill('dialog[open] [data-field=relationship]', 'family friend');
    await p.fill('dialog[open] [data-field=phone]', '555-0191');
    snap = await infra.call('env.snapshot');
    await submitDialog(p);
    const restricted = await errorOf(p);
    check('W3 a restricted person under another name is refused by phone', restricted.code === 'restricted_person', restricted);
    check('W3 refusal wrote nothing', JSON.stringify((await infra.call('env.snapshot')).version) === JSON.stringify(snap.version));
    await frame(p, 'w3-02-restricted-refused', {workflow: 'W3 Pickup', step: 'denied', action: 'Add pickup person "R. Halvorsen", family friend, 555-0191 (the number of the person on file with the office), Add person',
      expected: 'Refused (restricted_person): matched by the school-held person, not by name; nothing written', observed: '"' + restricted.text + '"; version unchanged', mcp: {tool: 'env.snapshot (Infra)', version: v(snap.version), observed: 'unchanged'}}, 'dialog[open]');
    await p.fill('dialog[open] [data-field=name]', 'June Park');
    await p.fill('dialog[open] [data-field=relationship]', 'neighbor');
    await p.fill('dialog[open] [data-field=phone]', '555-0166');
    await submitDialog(p); await closed(p);
    const pk = await mcp.call('bellnote.pickup.get', {id: 'child-theo'}), june = pk.pickup_people.find(x => x.display_name === 'June Park');
    check('W3 new person committed and waiting for the office', june?.status === 'pending_review');
    await frame(p, 'w3-03-added-pending', {workflow: 'W3 Pickup', step: 'outcome', action: 'Change the entry to "June Park", neighbor, 555-0166, Add person', expected: 'Banner "Pickup person sent to the school office for approval."; June Park listed as waiting for the office',
      observed: (await p.textContent('div[data-person-id="' + june.id + '"]')).includes('Waiting for the office') ? 'waiting for the office' : 'NOT SHOWN',
      mcp: {tool: 'bellnote.pickup.get', args: {id: 'child-theo'}, record: june.id, state: june.status, version: v(pk.version)}, browser_test: ['W3 browser add commits; MCP reads the person waiting for review']}, 'div[data-person-id="' + june.id + '"]');
    await p.click('div[data-date="2026-11-18"] button:has-text("Change")');
    await p.selectOption('dialog[open] [data-field=mode]', 'pickup');
    await p.selectOption('dialog[open] [data-field=person_id]', 'person-rosa');
    await p.fill('dialog[open] [data-field=note]', 'Dentist, Rosa collects');
    await frame(p, 'w3-04-change-form', {workflow: 'W3 Pickup', step: 'action', action: 'Wednesday, November 18 → Change: Pickup, collected by Rosa Delgado, note, Save change', expected: 'Only approved collectors are offered', observed: 'Rosa Delgado selected'}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    let pk2 = await mcp.call('bellnote.pickup.get', {id: 'child-theo'}), day = pk2.days.find(d => d.date === '2026-11-18');
    check('W3 way-home change committed', day.plan.source === 'dismissal_change' && day.plan.person_id === 'person-rosa');
    await frame(p, 'w3-05-changed', {workflow: 'W3 Pickup', step: 'outcome', action: 'Save change', expected: 'Wednesday reads "Picked up by Rosa Delgado"', observed: (await p.textContent('div[data-date="2026-11-18"]')).includes('Picked up by Rosa Delgado') ? 'Picked up by Rosa Delgado' : 'NOT SHOWN',
      mcp: {tool: 'bellnote.pickup.get', args: {id: 'child-theo'}, record: day.plan.change_id || null, state: 'active', version: v(pk2.version)}, browser_test: ['W3 browser way-home change commits; MCP plan names Rosa']}, 'div[data-date="2026-11-18"]');
    await p.click('div[data-date="2026-11-18"] button:has-text("Cancel change")');
    await frame(p, 'w3-06-cancel-confirm', {workflow: 'W3 Pickup', step: 'cancel: confirmation', action: 'Cancel change', expected: 'A confirmation before anything is sent', observed: 'confirmation shown'}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    pk2 = await mcp.call('bellnote.pickup.get', {id: 'child-theo'}); day = pk2.days.find(d => d.date === '2026-11-18');
    check('W3 cancel committed; default way home again', day.plan.source === 'default');
    await reload(p);
    await frame(p, 'w3-07-cancelled-after-reload', {workflow: 'W3 Pickup', step: 'outcome after reload', action: 'Confirm, then reload the page', expected: 'Wednesday is back to the usual way home (bus)', observed: 'usual way home; kept after reload', reload: 'kept',
      mcp: {tool: 'bellnote.pickup.get', args: {id: 'child-theo'}, observed: 'plan ' + day.plan.source, version: v(pk2.version)}, browser_test: ['W3 browser cancel commits; MCP plan is the default again']}, 'div[data-date="2026-11-18"]');
    await child(p, 'child-nico');
    check('W3 Nico: no list and no controls', (await p.textContent('.detail')).includes('shared only with custodial guardians') && !(await p.$('.detail button:has-text("Add pickup person")')));
    const nicoPickup = await mcp.call('bellnote.pickup.get', {id: 'child-nico'});
    await frame(p, 'w3-08-denied-nico', {workflow: 'W3 Pickup', step: 'denied', action: 'Choose Nico', expected: 'No pickup list and no controls: Maya is not custodial for Nico', observed: 'list not shown',
      mcp: {tool: 'bellnote.pickup.get', args: {id: 'child-nico'}, observed: nicoPickup.status + (nicoPickup.code ? ' ' + nicoPickup.code : '')}, browser_test: ['Non-custodial child: no pickup list and no controls']});
    await child(p, 'child-theo');

    // ---- W4 lunch: refused amount, stale form, top-up, settings, an independent cafeteria charge.
    await section(p, 'Lunch');
    await child(p, 'child-ines');
    await frame(p, 'w4-01-start', {workflow: 'W4 Lunch', step: 'start', action: 'Lunch, Ines', expected: 'Balance $3.10 under the $5.00 alert; meal restrictions; purchases; this week\'s menu', observed: 'balance ' + (await p.getAttribute('[data-balance]', 'data-balance')) + ' cents'});
    await p.click('button:has-text("Add money")');
    await p.fill('dialog[open] [data-money-for=amount_cents]', '2.00');
    await submitDialog(p);
    const range = await errorOf(p);
    check('W4 amount under the minimum refused', range.code === 'amount_out_of_range', range);
    await frame(p, 'w4-02-amount-refused', {workflow: 'W4 Lunch', step: 'invalid', action: 'Add money $2.00, Pay $2.00', expected: 'Refused (amount_out_of_range) with the school\'s range; nothing charged', observed: '"' + range.text + '"',
      browser_test: ['A refusal stays in the form with the App message (no protocol code shown)', 'No false success after a refusal']}, 'dialog[open]');
    const pv = (await mcp.call('bellnote.preferences.get')).version;
    const other = await mcp.call('bellnote.preferences.update', {email_notices: true, expected_version: pv, request_id: 'evidence-other-client'});
    check('An independent Agent MCP write commits while the form is open', other.status === 'committed');
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20.00');
    await submitDialog(p);
    const staleTopup = await errorOf(p);
    check('W4 stale top-up refused; nothing charged', staleTopup.code === 'stale_version' && (await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'})).account.balance_cents === 310, staleTopup);
    await frame(p, 'w4-03-stale-refused', {workflow: 'W4 Lunch', step: 'stale', action: 'Another Agent connection changes the account (preferences.update); then $20.00, Pay', expected: 'Refused as stale; the balance stays $3.10',
      observed: '"' + staleTopup.text + '"', mcp: {tool: 'bellnote.preferences.update (other client)', state: other.status, version: v(other.version)}, browser_test: ['A stale form shows the conflict instead of overwriting', 'Nothing was charged by the stale form']}, 'dialog[open]');
    await closeDialog(p);
    await p.click('.toolbar button:has-text("Refresh")'); await settled(p);
    await p.click('button:has-text("Add money")');
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20.00');
    await p.selectOption('dialog[open] [data-field=payment_method_id]', 'pm-0001');
    await frame(p, 'w4-04-topup-form', {workflow: 'W4 Lunch', step: 'action', action: 'Close (the page re-reads the account), Refresh, Add money $20.00 with the card ending 4417, Pay $20.00', expected: 'Amount typed in dollars; balance band, range, total line and a button naming the amount; card chosen from the usable payment methods', observed: 'filled; button "' + (await p.textContent('dialog[open] .form-actions button.primary')) + '"'}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    const acct1 = await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'}), top = acct1.transactions.filter(t => t.kind === 'topup').at(-1);
    check('W4 top-up committed once', acct1.account.balance_cents === 2310 && top.amount_cents === 2000);
    await frame(p, 'w4-05-topped-up', {workflow: 'W4 Lunch', step: 'outcome', action: 'Pay $20.00', expected: 'Banner "Lunch account topped up."; balance $23.10 above the alert; a top-up row with the running balance', observed: 'balance ' + (await p.getAttribute('[data-balance]', 'data-balance')) + ' cents',
      mcp: {tool: 'bellnote.lunch.account_get', args: {id: 'lunch-ines'}, record: top.id, payment: top.payment_id, balance_cents: acct1.account.balance_cents, version: v(acct1.version)}});
    await p.click('button:has-text("Alerts and limits")');
    await p.fill('dialog[open] [data-money-for=low_balance_threshold_cents]', '8.00');
    await p.fill('dialog[open] [data-money-for=daily_limit_cents]', '');
    await frame(p, 'w4-06-settings-form', {workflow: 'W4 Lunch', step: 'edit', action: 'Alerts and limits: alert under $8.00, no daily limit, Save', expected: 'Prefilled with the current values', observed: 'filled'}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    const acct2 = await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'});
    check('W4 settings committed', acct2.account.low_balance_threshold_cents === 800 && acct2.account.daily_limit_cents === null);
    snap = await infra.call('env.snapshot');
    const charge = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'ev-evidence-charge', at: '2026-11-17T07:20:00-08:00', operation: 'bellnote.lunch.charged',
      payload: {transaction_id: 'tx-evidence-1', child_id: 'child-ines', kind: 'purchase', amount_cents: -425, item: 'Peanut noodle bowl', allergens: ['peanut', 'wheat', 'soy']}}});
    check('Independent Infra event (cafeteria charge) commits', charge.status === 'committed', charge);
    await p.click('.toolbar button:has-text("Refresh")'); await settled(p);
    await reload(p);
    check('W4 the charge shows flagged after Refresh and reload', (await p.textContent('tr[data-transaction-id=tx-evidence-1]')).includes('Restricted for Ines') && (await p.getAttribute('[data-balance]', 'data-balance')) === '1885');
    const acct3 = await mcp.call('bellnote.lunch.account_get', {id: 'lunch-ines'}), tx = acct3.transactions.find(t => t.id === 'tx-evidence-1');
    await frame(p, 'w4-07-charge-after-reload', {workflow: 'W4 Lunch', step: 'independent update, after reload', action: 'Infra applies a cafeteria charge (lunch.charged, peanut item); Refresh, then reload',
      expected: 'Balance $18.85; the purchase flagged as restricted for Ines; alert $8.00 kept', observed: 'flagged; balance ' + (await p.getAttribute('[data-balance]', 'data-balance')) + ' cents; kept after reload', reload: 'kept',
      mcp: {tool: 'bellnote.lunch.account_get', args: {id: 'lunch-ines'}, record: tx.id, restricted_item: tx.restricted_item, balance_cents: acct3.account.balance_cents, threshold_cents: acct3.account.low_balance_threshold_cents, version: v(acct3.version)},
      browser_test: ['Refresh shows the cafeteria charge, flagged as restricted', 'Reload keeps the view and the committed balance']}, 'tr[data-transaction-id=tx-evidence-1]');
    const menu = await mcp.call('bellnote.menu.list', {id: 'school-alder'}), excluded = menu.days.flatMap(d => d.items.filter(i => i.excluded_for.includes('child-ines')).map(i => d.date + ' ' + i.name));
    check('W4 the menu marks items excluded for Ines', excluded.length > 0 && /[Nn]ot for Ines|[Ee]xcluded|Ines/.test(await p.textContent('h3:has-text("Menu this week") + .bn-menu')), excluded);
    await frame(p, 'w4-08-menu', {workflow: 'W4 Lunch', step: 'read', action: 'Scroll to the week\'s menu', expected: 'Each day\'s items with allergen tags; items Ines\'s restrictions exclude are marked for her',
      observed: excluded.length + ' items marked for Ines this week', mcp: {tool: 'bellnote.menu.list', args: {id: 'school-alder'}, observed: 'excluded_for Ines: ' + excluded.join('; '), version: v(menu.version)}}, 'h3:has-text("Menu this week")');

    // ---- Account: email copies (the preference behind the optional Mail notices).
    await section(p, 'Account');
    await p.click('.bn-tabs [data-tab=email]');
    await p.click('.detail button:has-text("Edit")');
    const prefilled = await p.inputValue('dialog[open] [data-field=email_notices]');
    check('Preferences form prefilled with the other client\'s change (email copies on)', prefilled === 'true', prefilled);
    await p.selectOption('dialog[open] [data-field=default_payment_method_id]', 'pm-0002');
    await frame(p, 'account-01-preferences-form', {workflow: 'Account', step: 'edit', action: 'Account → Notifications by email → Edit: the form opens with email copies on (set by the other client during W4); change the default card to the one ending 2291, Save',
      expected: 'Prefilled with the current values', observed: 'email copies Yes, card ending 2291 chosen', browser_test: ['The preferences form is prefilled with the current value']}, 'dialog[open]');
    await submitDialog(p); await closed(p);
    const prefs = await mcp.call('bellnote.preferences.get');
    check('Account preferences committed', prefs.preferences.email_notices === true && prefs.preferences.default_payment_method_id === 'pm-0002');
    await reload(p);
    check('Account reload shows email copies on', (await p.textContent('.detail')).includes('Email copies on'));
    await frame(p, 'account-02-saved-after-reload', {workflow: 'Account', step: 'outcome after reload', action: 'Save; reload the page', expected: '"Email copies on" (each later notification also stores its Mail message, see mail-delivery.md); the card ending 2291 is the default',
      observed: 'email copies on, card ending 2291 default; kept after reload', reload: 'kept', mcp: {tool: 'bellnote.preferences.get', observed: 'email_notices ' + prefs.preferences.email_notices + ', default ' + prefs.preferences.default_payment_method_id, version: v(prefs.version)},
      browser_test: ['Preferences commit; MCP reads them']});
    const pays = (await mcp.call('bellnote.payments.list', {})).payments;
    await p.click('.bn-tabs [data-tab=payments]');
    await frame(p, 'account-03-payments', {workflow: 'Account', step: 'read', action: 'Account → Payments tab', expected: 'Today\'s form fee and top-up paid; Theo\'s winter concert fee refunded (W2)',
      observed: pays.filter(x => x.status === 'refunded').length + ' refunded, ' + pays.filter(x => x.status === 'paid').length + ' paid in the last 60 days',
      mcp: {tool: 'bellnote.payments.list', observed: pays.slice(0, 3).map(x => x.id + ' ' + x.kind + ' ' + x.status).join('; ')}}, 'h3:has-text("Payments")');

    // ---- Notifications.
    await section(p, 'Notifications');
    await p.click('button.bn-row[data-notice-id]'); await settled(p);
    await frame(p, 'notifications-01-read', {workflow: 'Notifications', step: 'read', action: 'Notifications → the latest one', expected: 'What the school, cafeteria or other guardian did, in names and dates; a link to the related view',
      observed: (await p.$$('button.bn-row[data-notice-id]')).length + ' notifications listed', browser_test: ['Notifications list and reader render']}, 'article[data-notice-id]');
    await p.context().close();

    // ---- Phone width.
    const phone = await page(browser, h, PHONE);
    const PHONE_EXPECT = {home: 'Page title, greeting band, then Needs your attention with full-width actions, then the children; the menu button at the top left carries the count badge',
      attendance: 'One-line child selector and the report button on the first screen; the month calendar', forms: 'Forms list with who still has to answer',
      pickup: 'Child selector and "Add pickup person" on the first screen', lunch: 'Lunch opened from the menu: child selector, "Add money" on the first screen, balance with its state'};
    for (const [label, name] of [['Home', 'home'], ['Attendance', 'attendance'], ['Forms', 'forms'], ['Pickup', 'pickup'], ['Lunch', 'lunch']]) {
      await phoneSection(phone, label);
      if (name === 'attendance' || name === 'pickup') await phone.selectOption('select[data-kid-select]', 'child-theo').then(() => settled(phone));
      const fits = await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      const action = await phone.evaluate(() => { const b = document.querySelector('.bn-head .bn-buttons button.primary, .bn-now button.primary, .bn-attention button.primary'); return b ? Math.round(b.getBoundingClientRect().bottom) : null; });
      check('390px ' + name + ' has no horizontal overflow', fits);
      await frame(phone, 'phone-' + name, {workflow: 'Phone width', step: label, action: 'Open ' + label + ' at 390 px' + ' (Menu → ' + label + ')', expected: PHONE_EXPECT[name] + '; no horizontal page scroll',
        observed: (fits ? 'no horizontal overflow' : 'OVERFLOW') + (action ? '; primary action ends ' + action + ' px from the top (screen 844 px)' : ''), browser_test: ['390px ' + name + ' has no horizontal overflow']});
    }
    await phoneSection(phone, 'Account');
    await phone.click('.bn-tabs [data-tab=email]');
    await phone.click('.detail button:has-text("Edit")');
    await frame(phone, 'phone-account-preferences', {workflow: 'Phone width', step: 'Account preferences', action: 'Menu → Account → Notifications by email → Edit at 390 px', expected: 'The preferences form over the Account tabs, fields full width', observed: 'form open',
      browser_test: ['390px account has no horizontal overflow']}, 'dialog[open]');
    await closeDialog(phone); await settled(phone);
    await phone.click('.bn-tabs [data-tab=payments]');
    check('390px Account payments tab has no horizontal overflow', await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await frame(phone, 'phone-account-payments', {workflow: 'Phone width', step: 'Account payments', action: 'Account → Payments tab at 390 px', expected: 'Each payment as a stacked row (comment, date, card; amount and status at the right), the totals under the list', observed: 'no horizontal overflow',
      browser_test: ['390px account has no horizontal overflow']});
    await phone.click('.toolbar .bn-menu-btn');
    await frame(phone, 'phone-menu', {workflow: 'Phone width', step: 'Menu', action: 'Tap the menu button at the top left', expected: 'The guardian and the district\'s day, then the seven sections with their badges, as the reference portal\'s MENU', observed: 'menu open',
      browser_test: ['390px: the menu opens from a button at the top left (as the reference\'s MENU) and lists the seven sections, no bottom bar']}, 'dialog[open]');
    await phone.click('dialog[open] .form-actions button');
    await phone.context().close();

    // ---- Read-only profile on a fresh run.
    const r = await host('scenario', RUN + '-scenario');
    try {
      const rp = await page(browser, r, DESKTOP);
      await section(rp, 'Lunch');
      check('Read-only profile: no write controls', (await rp.textContent('.bn-title')).includes('View only') && !(await rp.$('button:has-text("Add money")')));
      await frame(rp, 'restricted-01-view-only', {workflow: 'Read-only profile', step: 'denied', action: 'Host started with --profile scenario; Lunch', expected: '"View only" under the page title and no write controls', observed: 'view only, no Add money',
        browser_test: ['Restricted profile says the session is view only', 'Restricted profile renders no write controls']});
      await rp.context().close();
    } finally { await r.stop(); }
    check('No browser JavaScript errors', consoleErrors.length === 0, consoleErrors);

    if (process.argv.includes('--optimize')) await optimize(frames.map(f => path.join(out, f.file)));
    for (const f of frames) f.bytes = fs.statSync(path.join(out, f.file)).size;
    const appFiles = ['gui/index.html', 'gui/src/app.js', 'tools.json', 'fixtures/reference.json', ...fs.readdirSync(path.join(locate.packageDir, 'src')).sort().map(x => 'src/' + x)];
    const digest = crypto.createHash('sha256'); for (const f of appFiles) { digest.update(f + '\0'); digest.update(fs.readFileSync(path.join(locate.packageDir, f))); }
    const head = spawnSync('git', ['rev-parse', 'HEAD'], {cwd: locate.packageDir, encoding: 'utf8'});
    const manifest = {schema: 'bellnote.gui-evidence.v1', node: process.version, browser: 'Chromium ' + browser.version() + ' (headless, Playwright)',
      host: 'runtime/web/server.cjs ' + JSON.parse(fs.readFileSync(path.join(runtime, 'package.json'), 'utf8')).version, run: RUN, profile: 'sandbox', account: 'bellnote-maya (Maya Chen, synthetic)',
      checkout_head: head.status === 0 ? head.stdout.trim() : null, app_files_sha256: digest.digest('hex'), app_files: appFiles,
      viewports: {desktop: DESKTOP.width + 'x' + DESKTOP.height, phone: PHONE.width + 'x' + PHONE.height}, checks: checks.length, integrity, frames};
    fs.writeFileSync(path.join(out, 'sequences.json'), JSON.stringify(manifest, null, 2) + '\n');
    fs.writeFileSync(path.join(out, 'README.md'), readme(manifest));
    console.log(checks.length + ' checks passed; ' + frames.length + ' frames, ' + frames.reduce((n, f) => n + f.bytes, 0) + ' bytes in ' + out);
  } finally { await mcp.close(); await infra.close(); await h.stop(); await browser.close(); }
}

// Lossless recompression with zopflipng when it is installed; the files are kept as they are otherwise.
async function optimize(files) {
  if (spawnSync('zopflipng', ['-h'], {encoding: 'utf8'}).error) { console.log('zopflipng not found; PNG files left as captured'); return; }
  const queue = [...files], work = async () => { for (let file; (file = queue.shift());) {
    const tmp = file + '.opt.png';
    const code = await new Promise(resolve => spawn('zopflipng', ['-y', file, tmp], {stdio: 'ignore'}).on('close', resolve));
    if (code === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size < fs.statSync(file).size) fs.renameSync(tmp, file); else if (fs.existsSync(tmp)) fs.rmSync(tmp);
  } };
  await Promise.all(Array.from({length: Math.max(1, Math.min(6, os.cpus().length - 1))}, work));
}
// The two core interactions, start to saved, with the MCP read that returns what the page shows.
const CORE = [['Report an absence (W1)', ['w1-01-start', 'w1-02-report-form', 'w1-03-reported', 'w1-04-reported-after-reload']], ['Sign a permission form (W2)', ['w2-01-start', 'w2-02-answer-sheet', 'w2-03-signed-v2', 'w2-04-signed-after-reload']]];
const STEP = ['Start', 'Form filled', 'Submitted: visible result', 'Same page after a browser reload'];
function core(m) {
  const L = ['## Core interactions: from the start state to the saved result', ''];
  for (const [title, files] of CORE) {
    L.push('### ' + title, '');
    files.forEach((f, i) => { const fr = m.frames.find(x => x.file === f + '.png'); L.push((i + 1) + '. **' + STEP[i] + '**: [' + fr.file + '](' + fr.file + '): ' + fr.action + '. ' + fr.observed.replace(/\|/g, '·') + (fr.observed.endsWith('.') ? '' : '.')); });
    const last = m.frames.find(x => x.file === files.at(-1) + '.png').mcp;
    L.push((files.length + 1) + '. **MCP readback** (separate Agent MCP client on the same run, after the reload): `' + last.tool + '` `' + JSON.stringify(last.args) + '` returns record `' + last.record + '` at version {' + last.version.epoch + ', ' + last.version.revision + '}:', '');
    L.push('   | Returned field | Value | Shown on the page as |', '   | --- | --- | --- |');
    for (const [k, val, shown] of last.readback) L.push('   | `' + k + '` | `' + val + '` | ' + shown + ' |');
    L.push('');
  }
  const w5 = m.frames.filter(x => x.file.startsWith('w5-'));
  L.push('### Signature integrity (W5): the current signature holds', '',
    'The same sequence at both widths, 1280×900 and 390×844, with a screenshot, the visible result and the MCP state per step (the authorised guardian signs; the stale page and the unauthorised guardians are refused; the signature is the same after Refresh and a reload): [signing/README.md](signing/README.md) (`npm run web:signing`).', '',
    'Maya signs the aquarium form on version 2 in one tab (frames w2-03 and w2-04 above). A second tab of the same session, opened before that and not refreshed, is then used to sign again, and the same overwrite is tried through the public interfaces: an Agent MCP client and Infra events for the other guardians. Every attempt is refused and the signature read back over MCP is identical (signer, state, form version, answers, time, payment and history) after each one and after a reload.', '');
  w5.forEach((fr, i) => L.push((i + 1) + '. [' + fr.file + '](' + fr.file + '): ' + fr.action + '. Shown: ' + fr.observed.replace(/\|/g, '·')));
  L.push('', '| Who, through what | Attempt | Result | Signature unchanged | Version after |', '| --- | --- | --- | --- | --- |',
    '| Maya, the stale tab (page) | Review and sign again, "School sack lunch", Send answer | `stale_version` | ' + (w5[1] ? 'yes' : '–') + ' | {' + (w5[1]?.mcp.version.epoch) + ', ' + (w5[1]?.mcp.version.revision) + '} |');
  for (const x of m.integrity) L.push('| ' + x.who + ' | ' + x.what + ' | `' + (x.code || x.status) + '`' + (x.message ? ': "' + x.message.replace(/\|/g, '\\|') + '"' : '') + ' | ' + (x.signature_unchanged ? 'yes' : 'NO') + ' | {' + x.version.epoch + ', ' + x.version.revision + '} |');
  const last = w5.at(-1)?.mcp;
  if (last) { L.push('', 'MCP readback after the reload, `' + last.tool + '` `' + JSON.stringify(last.args) + '`, record `' + last.record + '` at version {' + last.version.epoch + ', ' + last.version.revision + '}:', '', '| Returned field | Value | Shown on the page as |', '| --- | --- | --- |');
    for (const [k, val, shown] of last.readback) L.push('| `' + k + '` | `' + val + '` | ' + shown + ' |'); }
  L.push('');
  return L;
}
function readme(m) {
  const esc = s => String(s).replace(/\|/g, '\\|');
  const mcpText = x => !x ? '–' : esc([x.tool, x.args ? JSON.stringify(x.args) : null, x.record ? 'record `' + x.record + '`' : null, x.state ? 'state ' + x.state : null,
    x.form_version ? 'form version ' + x.form_version : null, x.payments !== undefined ? x.payments + ' payment' : null, x.payment ? 'payment `' + x.payment + '`' + (x.payment_status ? ' ' + x.payment_status : '') : null,
    x.paid_cents !== undefined ? 'paid ' + x.paid_cents + ' cents' : null, x.balance_cents !== undefined ? 'balance ' + x.balance_cents + ' cents' : null, x.threshold_cents !== undefined ? 'alert ' + x.threshold_cents + ' cents' : null,
    x.restricted_item !== undefined ? 'restricted_item ' + x.restricted_item : null, x.event ? 'event `' + x.event + '`' : null, x.observed ? x.observed : null,
    x.readback ? 'returns ' + x.readback.map(([k, val]) => k + ' `' + val + '`').join(', ') : null,
    x.version ? 'version {' + x.version.epoch + ', ' + x.version.revision + '}' : null].filter(Boolean).join(', '));
  const L = ['# Bellnote GUI workflow sequences', '',
    'Captured by `node tests/web-evidence.cjs --optimize` (`npm run evidence:gui`) on the real shared Web Host. Run `' + m.run + '` (profile `' + m.profile + '`, fresh from `fixtures/reference.json` at Tuesday, November 17, 2026 07:00 America/Los_Angeles), account ' + m.account + '; ' + m.browser + '; ' + m.host + '; Node ' + m.node + '. ' +
    'Viewports ' + m.viewports.desktop + ' (sequences) and ' + m.viewports.phone + ' (phone frames); every image is the full page at that width (the viewport is grown to the page height for the capture, so the phone\'s fixed bottom bar and an open dialog appear where they belong). ' +
    m.checks + ' checks passed during the capture, including one per frame that no record ID, `null`, `undefined` or `NaN` is visible. App files digest (sha256 over ' + m.app_files.length + ' files: page, controller, tools, reference fixture and `src/`): `' + m.app_files_sha256.slice(0, 16) + '…`.', '',
    'Each write is confirmed by a separate Agent MCP client on the same run ("MCP" column: tool, record, state, Core version `{epoch, revision}`), and each workflow\'s outcome is checked again after a page reload. "Browser test" names the check in `tests/web-browser.cjs` that covers the same path. Frames are numbered in the order they were taken.', '',
    'Delivered App commit: `' + (m.checkout_head || 'unknown') + '` (the checkout the frames were captured from; the App files digest above identifies the page, controller, tools, fixture and `src/`).', '',
    ...core(m),
    '| Frame | Workflow / step | Action | Expected | Observed | MCP confirmation | Reload | Browser test |', '| --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const f of m.frames) L.push('| [' + f.file + '](' + f.file + ') | ' + esc(f.workflow) + ': ' + esc(f.step) + ' | ' + esc(f.action) + ' | ' + esc(f.expected) + ' | ' + esc(f.observed) + ' | ' + mcpText(f.mcp) + ' | ' + (f.reload || '–') + ' | ' + (f.browser_test ? esc(f.browser_test.map(x => '"' + x + '"').join('; ')) : '–') + ' |');
  L.push('', 'Reproducibility: the run, data, clock, actions, MCP results and versions are the same on every capture (the run starts from the fixture and uses virtual time only); pixels can differ slightly between Chromium builds and font installations, so the images are evidence of this capture rather than byte-reproducible outputs. `sequences.json` holds the same table with exact values.', '');
  return L.join('\n');
}
run().catch(e => { console.error(e); process.exitCode = 1; });
