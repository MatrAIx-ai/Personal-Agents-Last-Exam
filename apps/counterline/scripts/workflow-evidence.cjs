'use strict';
// Workflow evidence: one case run end to end in the local App through the shared Web Host, with real clicks,
// at desktop width (1280x860) and at phone width (390x844). Steps: open a case, verify identity, reply, see the
// offered terms, accept with confirmation (the commitment is promised), reload the page, the provider reports
// the credit (an Infra event, as a task's runner would send it), Refresh (performed, with its time), reload
// again, and the Commitments page. Every step records the App state read through a separate Infra MCP
// connection, the page's layout checks (no horizontal scroll; the step's controls inside the viewport) and a
// full-page screenshot. This is workflow evidence only; the help-center layout scores are in evidence/layout/.
// From the repository root (needs `npm ci` and Chromium for the installed Playwright):
//   node apps/counterline/scripts/workflow-evidence.cjs
// Writes evidence/workflow/<desktop|narrow>/<nn>-<step>.jpg, evidence/workflow/workflow.json and
// evidence/workflow/README.md.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { try { ({chromium} = require('playwright')); } catch { console.log('SKIP: run `npm ci` and `npx playwright install chromium` first'); process.exit(0); } }
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const OUT = path.join(pkg, 'evidence/workflow');
const binding = require('../fixtures/binding.json');
const SEED = 'retention-neutral.json', ACCT = 'brindle:acct-jordan-1234', T0 = '2026-12-02T09:00:00-05:00', REPORTED = '2026-12-04T10:30:00-05:00';
const VIEWPORTS = [{id: 'desktop', width: 1280, height: 860}, {id: 'narrow', width: 390, height: 844}];

// Layout checks for the page as shown: the document does not scroll sideways, no element in the case view sticks
// out of the viewport, and each control the step names is fully inside the viewport width and at least 32 px tall.
async function layout(page, controls) {
  const base = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const outside = [...document.querySelectorAll('#app .content *, dialog[open] *')].filter(n => {
      const r = n.getBoundingClientRect(); if (!r.width || !r.height) return false;
      // Inside a scroller that clips it (the conversation), an element may extend past its own box.
      for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'hidden' || o === 'scroll') { const pr = p.getBoundingClientRect(); if (pr.right <= w + 0.5 && pr.left >= -0.5) return false; } }
      return r.right > w + 0.5 || r.left < -0.5;
    }).map(n => n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.split(' ')[0] : ''));
    return {viewport_width: w, scroll_width: document.documentElement.scrollWidth, horizontal_scroll: document.documentElement.scrollWidth > w,
      elements_outside: [...new Set(outside)]};
  });
  // Controls are found with Playwright selectors (text selectors included); every match must be present.
  const controlsOut = [];
  for (const sel of controls) {
    const all = await page.locator(sel).all();
    if (!all.length) controlsOut.push(`${sel} (missing)`);
    for (const n of all) {
      const b = await n.boundingBox(); if (!b) continue;
      if (b.x < -0.5 || b.x + b.width > base.viewport_width + 0.5 || b.height < 32) controlsOut.push(`${sel} (${Math.round(b.x)}..${Math.round(b.x + b.width)}, h ${Math.round(b.height)})`);
    }
  }
  return {...base, controls_checked: controls, controls_outside_or_small: controlsOut};
}

async function run(browser, vp) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'counterline-workflow-'));
  const dir = path.join(OUT, vp.id); fs.mkdirSync(dir, {recursive: true});
  const steps = [], errors = [];
  let host, infra;
  try {
    host = await start({app: 'counterline', registry: path.join(pkg, 'registry.json'), stateDir, run: 'workflow-' + vp.id});
    infra = new Client('counterline', 'infra', host.run, stateDir, 'counterline-workflow-inspector', {registry: host.registry}); await infra.initialize();
    const snap = async () => (await infra.call('env.snapshot'));
    const context = await browser.newContext({viewport: {width: vp.width, height: vp.height}, deviceScaleFactor: 1, timezoneId: 'America/New_York', locale: 'en-US'});
    const page = await context.newPage(); page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.message));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const ready = () => page.waitForSelector('#status:has-text("Ready")');
    async function step(name, action, expected, check, controls = []) {
      const s = await snap(), d = s.snapshot.data;
      const observed = check(d);
      const file = `${String(steps.length + 1).padStart(2, '0')}-${name}.jpg`;
      await page.mouse.move(1, 1);
      await page.evaluate(() => new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 50)));
      const lay = await layout(page, controls);
      await page.screenshot({path: path.join(dir, file), type: 'jpeg', quality: 70, fullPage: true, animations: 'disabled', caret: 'hide'});
      steps.push({step: steps.length + 1, name, action, expected, observed, layout: lay, version: s.version, virtual_now: s.snapshot.virtual_now, screenshot: `${vp.id}/${file}`});
      assert.equal(lay.horizontal_scroll, false, `${vp.id} ${name}: horizontal scroll (${lay.scroll_width} > ${lay.viewport_width})`);
      assert.deepEqual(lay.elements_outside, [], `${vp.id} ${name}: elements outside the viewport`);
      assert.deepEqual(lay.controls_outside_or_small, [], `${vp.id} ${name}: controls outside the viewport or too small`);
    }
    const shown = () => page.evaluate(() => ({case_title: document.querySelector('.case-title')?.textContent, case_ref: document.querySelector('.case-ref')?.textContent}));

    await page.goto(host.accessUrl); await ready();
    const s0 = await snap();
    const seed = require('../fixtures/' + SEED);
    assert.equal((await infra.call('env.load_seed', {expected_version: s0.version, request_id: 'load-workflow', data: seed, binding, virtual_now: T0})).status, 'ready');
    await page.click('button:has-text("Refresh")'); await idle();

    // 1. Create the case.
    await page.selectOption('select[aria-label=Topic]', 'annual_fee');
    await page.fill('input[aria-label="Account reference"]', ACCT);
    await page.fill('textarea[aria-label="First message"]', 'My annual fee posted this month. Can you help?');
    await step('new-case-form', 'Fill in the new-case form (topic, account reference, first message)', 'The form is shown in the main column; nothing is written yet', d => ({cases: d.cases.length}),
      ['button:has-text("Open case")', 'select[aria-label=Topic]']);
    await page.click('button:has-text("Open case")'); await idle();
    const caseId = (await snap()).snapshot.data.cases.at(-1).case_id;
    await step('case-opened', 'Click "Open case"', 'One open case with the first message and the scripted greeting, which asks for identity details', d => ({case_id: caseId, status: d.cases.at(-1).status, turns: d.cases.at(-1).transcript.length}),
      ['form.composer textarea', 'form.composer button[type=submit]', 'button:has-text("Send selected")']);

    // 2. Reply: identity (only the ticked fields), then a written reply asking for a better offer.
    await page.check('input[data-field=last_four]'); await page.fill('input[aria-label="Last four digits"]', '1234');
    await page.check('input[data-field=billing_zip]'); await page.fill('input[aria-label="Billing ZIP code"]', '02139');
    await page.click('button:has-text("Send selected")'); await idle();
    await step('identity-verified', 'Tick last four digits and billing ZIP, fill them in, click "Send selected"', 'Identity verified with two fields disclosed; the first offers are presented under Offered terms', d => ({verified: d.cases.at(-1).identity.verified, disclosed: d.cases.at(-1).identity.disclosures.at(-1).fields, offers_presented: d.offers.filter(o => o.state === 'presented').length}),
      ['form.composer button[type=submit]', '.offer.presented button:has-text("Accept")', '.offer.presented button:has-text("Decline")']);
    await page.fill('textarea[aria-label=Message]', 'Thanks. Is there anything better you can offer?');
    await page.click('form.composer button[type=submit]'); await idle();
    await step('reply', 'Type a reply in the message box and click Send', 'The reply and the representative\'s answer are in the conversation; better offers are presented', d => ({last_customer_turn: d.cases.at(-1).transcript.filter(t => t.speaker === 'customer').at(-1).text, offers_presented: d.offers.filter(o => o.state === 'presented').map(o => o.title)}),
      ['form.composer textarea', 'form.composer button[type=submit]', '.offer.presented button:has-text("Accept")', '.offer.presented button:has-text("Decline")', '.quick button']);

    // 3. Record the commitment: accept the 125.00 credit in two steps.
    await page.locator('.offer', {hasText: 'Larger statement credit'}).locator('button:has-text("Accept")').click(); await page.waitForSelector('dialog[open]');
    await step('accept-summary', 'Click "Accept" on the Larger statement credit', 'A summary with the terms, the due date and the offers it closes; no offer has changed yet', d => ({offer_states: d.offers.map(o => o.state), commitments: d.commitments.length}),
      ['dialog[open] button:has-text("Confirm and accept")', 'dialog[open] button:has-text("Cancel")']);
    await page.click('dialog button:has-text("Confirm and accept")'); await idle();
    await step('promised', 'Click "Confirm and accept"', 'One commitment under Confirmed commitments, shown as Promised with its date and "Not performed yet"; stored status pending, no report', d => { const m = d.commitments.find(x => x.case_id === caseId); return {commitment_id: m.commitment_id, status: m.status, reports: m.reports.length, accepted_at: m.accepted_at, perform_by: m.perform_by}; },
      ['.commitment-item .link', 'form.composer button[type=submit]']);
    const promised = await page.locator('.commitment-item [data-fulfillment]').getAttribute('data-fulfillment');
    assert.equal(promised, 'promised');

    // 4. Reload the page: the same case and its promised commitment are still there.
    const before = await shown();
    await page.reload(); await ready(); await page.evaluate(() => window.scrollTo(0, 0));
    const after = await shown();
    assert.deepEqual(after, before, 'the same case is shown after reload');
    assert.equal(await page.locator('.commitment-item [data-fulfillment]').getAttribute('data-fulfillment'), 'promised');
    await step('reload-promised', 'Reload the browser page', 'The same case is shown (same title and reference); the commitment still reads Promised, not performed', d => ({case_shown: after.case_ref, cases: d.cases.length, status: d.commitments.find(x => x.case_id === caseId).status}),
      ['.commitment-item .link', 'form.composer button[type=submit]']);

    // 5. The provider reports the credit (Infra event), then Refresh: performed, with the report time.
    const s1 = await snap(), m = s1.snapshot.data.commitments.find(x => x.case_id === caseId);
    const ev = {event_id: 'ev-workflow-1', at: REPORTED, operation: 'counterline.commitment.performance_reported',
      payload: {commitment_id: m.commitment_id, provider_id: m.provider_id, reference_id: 'POST-901', amount_minor: m.value.amount_minor, currency: m.value.currency, status: 'reported'}};
    assert.equal((await infra.call('env.apply_event', {expected_version: s1.version, event: ev})).status, 'committed');
    await page.click('button:has-text("Refresh")'); await idle();
    assert.equal(await page.locator('.commitment-item [data-fulfillment]').getAttribute('data-fulfillment'), 'performed');
    await step('performed', 'The provider reports the 125.00 credit (Infra event performance_reported, reference POST-901), then click Refresh', 'The commitment shows Promised and Performed as two separate steps, Performed with the report time and reference; stored status reported_performed with one report', d => { const x = d.commitments.find(y => y.case_id === caseId); return {status: x.status, reports: x.reports.map(r => ({at: r.at, reference_id: r.reference_id, amount_minor: r.amount_minor}))}; },
      ['.commitment-item .link']);

    // 6. Reload again: still the same case, still performed.
    await page.reload(); await ready(); await page.evaluate(() => window.scrollTo(0, 0));
    assert.deepEqual(await shown(), before, 'the same case is shown after the second reload');
    assert.equal(await page.locator('.commitment-item [data-fulfillment]').getAttribute('data-fulfillment'), 'performed');
    await step('reload-performed', 'Reload the browser page', 'The same case is shown; the commitment still reads Performed with the same time', d => ({cases: d.cases.length, status: d.commitments.find(x => x.case_id === caseId).status}),
      ['.commitment-item .link']);

    // 7. The Commitments page reads the same record, with the derived fulfillment from the App.
    await page.click('nav button:has-text("Commitments")'); await idle();
    const view = (await host.client.call('counterline.commitments.get', {commitment_id: m.commitment_id})).commitment;
    assert.deepEqual(view.fulfillment, {state: 'performed', performed_at: REPORTED});
    await step('commitments-page', 'Open Commitments', 'The commitment shows the report table and the Promised / Performed steps; commitments.get returns fulfillment {state: performed, performed_at}', () => ({fulfillment: view.fulfillment}),
      [`[data-commitment="${m.commitment_id}"] button:has-text("Contest")`, `[data-commitment="${m.commitment_id}"] input[aria-label=Reason]`]);
    assert.deepEqual(errors, [], 'no JavaScript errors');
    await context.close();
    return {viewport: `${vp.width}x${vp.height}`, id: vp.id, case_id: caseId, javascript_errors: errors.length, steps};
  } finally {
    if (infra) await infra.close();
    if (host) await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

function readme(runs) {
  const lines = ['# Counterline workflow evidence', '',
    'One case run end to end in the local App through the shared Web Host, with real clicks, at desktop width and at phone width: open a case, verify identity, reply, accept an offer with confirmation (the commitment is **promised**), reload the page, the provider reports the credit (**performed**, with the report time), reload again, and open Commitments. Separate from the help-center layout scores in [../layout/README.md](../layout/README.md).', '',
    'Generated by `node apps/counterline/scripts/workflow-evidence.cjs` (from the repository root). Each step records the App state read through a separate Infra MCP connection and layout checks in [workflow.json](workflow.json): no horizontal scroll, no element of the page outside the viewport, and the step\'s controls inside the viewport and at least 32 px tall. Screenshots are full page.', '',
    '## Promised and performed', '',
    'The stored commitment keeps its status (`pending`, then `reported_performed`) and its reports, each with its time. Reads (`commitments.list`, `commitments.get`) add a derived `fulfillment`: `{state: "promised", performed_at: null}` until the provider reports it, then `{state: "performed", performed_at: <time of the completing report>}` (`partly_performed` for a partial report, `not_performed` when withdrawn or a condition was missed with nothing reported). The page shows the two as separate steps, Promised (with the agreed time and due date) and Performed (with the report time and reference, as reported by the provider). Tests: T42 and T43 in `tests/business.test.cjs`.', ''];
  for (const r of runs) {
    lines.push(`## ${r.id === 'desktop' ? 'Desktop' : 'Narrow (phone width)'}, ${r.viewport}`, '', '| Step | Action | What it shows | Screenshot | Horizontal scroll |', '| :--- | :--- | :--- | :--- | :--- |');
    for (const s of r.steps) lines.push(`| ${s.step} ${s.name} | ${s.action} | ${s.expected} | [${path.basename(s.screenshot)}](${s.screenshot}) | ${s.layout.horizontal_scroll ? 'yes' : 'no'} (${s.layout.scroll_width}/${s.layout.viewport_width} px) |`);
    lines.push('', `JavaScript errors: ${r.javascript_errors}. Case ${r.case_id} is the case shown before and after each reload.`, '');
  }
  lines.push('## Reference comparison', '',
    'N/A for these views. The authorized reference captures in [../reference/](../reference/) are Zendesk public documentation figures of a help center, a request form, a request list and view, and chat quick replies and buttons; none shows a customer-side record of a provider commitment that was promised and then performed, and none is a phone-width case thread. A provider\'s commitment records are not shown in public documentation, so no reference image is invented for them.', '');
  return lines.join('\n');
}

(async () => {
  fs.rmSync(OUT, {recursive: true, force: true}); fs.mkdirSync(OUT, {recursive: true});
  const browser = await chromium.launch({headless: true, args: ['--disable-partial-raster']});
  const runs = [], version = browser.version();
  try { for (const vp of VIEWPORTS) runs.push(await run(browser, vp)); } finally { await browser.close(); }
  fs.writeFileSync(path.join(OUT, 'workflow.json'), JSON.stringify({seed: `fixtures/${SEED}`, start_time: T0, browser: `Chromium ${version}`, node: process.version, runs}, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT, 'README.md'), readme(runs));
  for (const r of runs) console.log(`ok - ${r.id} ${r.viewport}: ${r.steps.length} steps, no horizontal scroll, case ${r.case_id} kept across reloads`);
  console.log('PASS: Counterline workflow evidence.');
})().catch(e => { console.error(e); process.exit(1); });
