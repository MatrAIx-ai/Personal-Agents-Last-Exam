#!/usr/bin/env node
'use strict';
// Ordered GUI evidence. For each workflow it drives the real page on the shared Web Host from a
// starting state through the actual controls to the visible outcome, including the edit, cancel,
// refused and conflicting cases, and writes one annotated screenshot per step together with what
// was expected, what the page showed and what an independent Agent or Infra MCP connection read
// from the same run. The index (evidence/README.md) is generated from these observations.
//
//   node tests/web/evidence.cjs            write evidence/README.md, sequences.json and screens/
//
// Needs a public PALE checkout (or PALE_RUNTIME_ROOT) and Playwright, like acceptance.cjs.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');

const appDir = path.resolve(__dirname, '../..');
let runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  let root = appDir;
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const parent = path.dirname(root);
    if (parent === root) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    root = parent;
  }
  runtime = path.join(root, 'runtime');
}
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const manifest = require('../../app.json');
const binding = require('../../fixtures/binding.json');
const APP = manifest.app_id, T = name => APP + '.' + name;
const registry = path.join(appDir, 'web.registry.json');
const out = path.join(appDir, 'evidence'), screens = path.join(out, 'screens');
const VIEWPORT = {width: 1280, height: 800}, SCALE = 1, BROWSER_ZONE = 'Asia/Tokyo';
// Captures grow to the page height up to this limit; a longer page is shown from its top.
const MAX_HEIGHT = 1500, FORMAT = {type: 'image/webp', quality: 0.92, extension: '.webp'};
const git = (...args) => { try { return execFileSync('git', ['-C', appDir, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };

(async () => {
  fs.rmSync(screens, {recursive: true, force: true});
  fs.mkdirSync(screens, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-evidence-'));
  const browser = await chromium.launch({headless: true});
  const closers = [], problems = [], workflows = [];
  // A blank page with no content policy, used only to draw the outline and step number on a capture.
  const drawing = await (await browser.newContext()).newPage();
  async function annotate(png, boxes, label) {
    const data = await drawing.evaluate(async ({image, boxes, label, scale, format}) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + image; await img.decode();
      const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
      const g = canvas.getContext('2d'); g.drawImage(img, 0, 0);
      g.strokeStyle = '#d6336c'; g.lineWidth = 3 * scale;
      for (const b of boxes) g.strokeRect((b.x - 4) * scale, (b.y - 4) * scale, (b.width + 8) * scale, (b.height + 8) * scale);
      g.font = 'bold ' + 15 * scale + 'px sans-serif';
      const w = g.measureText(label).width + 18 * scale, h = 26 * scale, x = canvas.width - w - 10 * scale, y = 10 * scale;
      g.fillStyle = '#d6336c'; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(label, x + 9 * scale, y + h / 2 + scale);
      return canvas.toDataURL(format.type, format.quality).split(',')[1];
    }, {image: png.toString('base64'), boxes, label, scale: SCALE, format: FORMAT});
    return Buffer.from(data, 'base64');
  }

  // One Host, one browser page and independent MCP inspectors per run.
  async function open(run, {profile = 'sandbox', prepare} = {}) {
    const host = await start({app: APP, registry, stateDir, run, profile});
    closers.push(() => host.close());
    const client = async role => { const c = new Client(APP, role, run, stateDir, 'parcel-evidence-' + role, {registry}); closers.push(() => c.close()); await c.initialize(); return c; };
    const infra = await client('infra'), agent = await client('agent');
    if (prepare) await prepare(infra);
    const context = await browser.newContext({viewport: VIEWPORT, deviceScaleFactor: SCALE, timezoneId: BROWSER_ZONE});
    closers.push(() => context.close());
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => problems.push(run + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(run + ' console: ' + m.text()); });
    const settle = async () => {
      await page.locator('#app[aria-busy=false]').waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll('[data-panel][data-ready]')].every(p => p.dataset.ready === 'true'));
    };
    await page.goto(host.accessUrl);
    await page.locator('#records [data-list]').waitFor();
    await settle();
    const state = async () => { const r = await infra.call('env.snapshot'); return {version: r.version, data: r.snapshot.data, clock: r.snapshot.virtual_now}; };
    const dialog = page.locator('dialog[open]');
    return {run, host, infra, agent, page, settle, state, dialog, submit: dialog.locator('button[type=submit]'),
      apply: async event => { const r = await infra.call('env.apply_event', {expected_version: (await state()).version, event}); assert.equal(r.status, 'committed', event.operation + ': ' + r.message); return r; },
      advance: async at => { const r = await infra.call('env.advance_time', {request_id: 'evidence-' + at, expected_version: (await state()).version, virtual_now: at}); assert.equal(r.status, 'committed', 'advance: ' + r.message); },
      refresh: async () => { await page.getByRole('button', {name: 'Refresh'}).click(); await settle(); },
      nav: async label => { await page.locator('nav button', {hasText: label}).click(); await settle(); },
      select: async id => { await page.locator('[data-record-id="' + id + '"]').click(); await page.locator('[data-parcel="' + id + '"]').waitFor(); await settle(); },
      closed: async () => { await dialog.waitFor({state: 'detached'}); await settle(); },
      detail: () => page.locator('.detail').innerText(),
      direct: (name, args) => page.evaluate(async ({name, args}) => {
        const {csrf} = await (await fetch('/session')).json();
        const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
        return {http: r.status, body: await r.json()};
      }, {name, args})};
  }

  // A workflow is an ordered list of steps; each step is one capture with its claim and its proof.
  function workflow(id, title, meta) {
    const steps = [], entry = {id, title, ...meta, steps};
    workflows.push(entry);
    return async function step(w, {title, action, expected, highlight = [], tests = []}, observe) {
      const n = steps.length + 1, file = id.toLowerCase() + '-' + String(n).padStart(2, '0') + '-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) + FORMAT.extension;
      const observed = [], facts = [];
      // `see` records something visible on the page, `read` something an independent MCP connection returned.
      const see = (condition, text) => { assert.ok(condition, id + '.' + n + ' page: ' + text); observed.push(text); };
      const read = (condition, text) => { assert.ok(condition, id + '.' + n + ' state: ' + text); facts.push(text); };
      await observe({see, read});
      const size = w.page.viewportSize(), height = Math.min(MAX_HEIGHT, await w.page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)));
      if (height > size.height) { await w.page.setViewportSize({width: size.width, height}); await w.settle(); }
      const boxes = [];
      for (const locator of [].concat(highlight)) { const box = await locator.first().boundingBox().catch(() => null); if (box && box.y < height) boxes.push({...box, height: Math.min(box.height, height - box.y - 6)}); }
      fs.writeFileSync(path.join(screens, file), await annotate(await w.page.screenshot(), boxes, id + '.' + n));
      if (height > size.height) { await w.page.setViewportSize(size); await w.settle(); }
      steps.push({n, title, action, expected, observed, state: facts, screenshot: 'screens/' + file, run: w.run, tests});
    };
  }
  const event = (operation, at, payload) => ({event_id: 'evidence-' + operation + '-' + at, at, operation: 'carrier.' + operation, payload});
  const forPerson = (ledger, person) => ({...structuredClone(ledger), account_id: binding.accounts.find(a => a.owner_person_id === person).account_id, owner_person_id: person});

  let failure = null;
  try {
    // ================= W1: change home delivery =================
    {
      const w = await open('evidence-w1'), {page, dialog, submit, agent} = w;
      const step = workflow('W1', 'Change home delivery', {account: 'pdm-maya (Maya Chen, recipient)', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      await w.select('S001');
      await step(w, {title: 'Start: a parcel on its way home', action: 'Open "Wool blanket" in Active parcels.',
        expected: 'The page leads with the estimated delivery date and a progress bar of the four stages. The parcel is in transit with a home delivery plan for Wed 4 Mar 2026, and the changes its policy allows are offered as controls.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=progress]')], tests: ['Detail shows tracking number, plan and timeline', 'The detail leads with the estimated delivery date and where the parcel is',
          'A progress bar shows the four stages, the ones behind the parcel and the one it is in', 'The list is grouped by what is happening, most pressing first, and ordered by date within a group', 'Options offer only what the policy and plan allow']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(await page.locator('[data-hero-label]').innerText() === 'Estimated delivery' && await page.locator('[data-hero-headline]').innerText() === 'Wed 4 Mar 2026', 'Top of the page: "Estimated delivery — Wed 4 Mar 2026", "In transit to Home — 418 Larchmere Row, Harlow Bay."');
        see(await page.locator('[data-stage="In transit"]').getAttribute('data-state') === 'current' && await page.locator('[data-panel=progress] progress').evaluate(el => el.value) === 1, 'Progress bar at stage 2 of 4: Label created ✓, In transit ●, Out for delivery ○, Delivered ○');
        see(await page.locator('[data-record-id=S001] [data-row-line]').innerText() === 'Arriving Wed 4 Mar 2026' && await page.locator('[data-group=action]').count() === 1 && await page.locator('[data-group=coming]').count() === 1,
          'List: "Needs your attention" (1) above "On the way" (2); the row reads "Arriving Wed 4 Mar 2026" beside its date');
        see(/Home delivery to Home — 418 Larchmere Row, Harlow Bay on Wed 4 Mar 2026/.test(text), 'Delivery plan: "Home delivery to Home — 418 Larchmere Row, Harlow Bay on Wed 4 Mar 2026"');
        see(await page.locator('[data-change]').count() === 4, 'Four change controls: date, address, hold, pickup point');
        read(s.status === 'in_transit' && s.plan.revision === 1 && s.plan.delivery_date === '2026-03-04' && s.pending_change === null, 'Agent MCP shipments.get S001: status in_transit, plan revision 1, delivery_date 2026-03-04, no pending change');
      });
      await page.locator('[data-change=reschedule]').click();
      await dialog.locator('[data-field=delivery_date]').selectOption('2026-03-06');
      await step(w, {title: 'Action: choose a new delivery date', action: 'Press "Change delivery date" and choose "Fri 6 Mar 2026" from the list.',
        expected: 'A form opens with the days the App allows, worded as on the rest of the page. Nothing is sent yet.', highlight: dialog.locator('[data-field=delivery_date]'),
        tests: ['Dates are chosen from the days the App allows, worded like the rest of the page; no date is typed', 'Nothing is sent until a date is chosen']}, async ({see, read}) => {
        see(JSON.stringify(await dialog.locator('[data-field=delivery_date] option').allInnerTexts()) === JSON.stringify(['Choose a date', 'Thu 5 Mar 2026', 'Fri 6 Mar 2026', 'Sat 7 Mar 2026', 'Sun 8 Mar 2026', 'Mon 9 Mar 2026']),
          'The list offers exactly Thu 5 Mar 2026 to Mon 9 Mar 2026; "Fri 6 Mar 2026" is chosen');
        const o = (await agent.call(T('options.get'), {id: 'S001'})).options.reschedule;
        read(o.earliest_date === '2026-03-05' && o.latest_date === '2026-03-09', 'Agent MCP options.get: reschedule allowed from 2026-03-05 to 2026-03-09');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: no change request exists for S001');
      });
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      await step(w, {title: 'Review before sending', action: 'Press "Preview".', expected: 'The App checks the request and the page shows the current plan, the requested plan and that the plan changes only after the carrier applies it. Still nothing is sent.',
        highlight: dialog.locator('[data-review]'), tests: ['Preview shows the current and requested plan before anything is sent']}, async ({see, read}) => {
        const text = await dialog.innerText();
        see(/Current plan/.test(text) && /on Wed 4 Mar 2026/.test(text) && /Requested/.test(text) && /on Fri 6 Mar 2026/.test(text), 'Review shows current plan (Wed 4 Mar 2026) and requested plan (Fri 6 Mar 2026)');
        see(/changes only after the carrier applies it/.test(text), 'Review says the delivery plan changes only after the carrier applies the request');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: still no change request for S001; change.preview is read-only');
      });
      await dialog.getByRole('button', {name: 'Edit'}).click();
      await step(w, {title: 'Edit: back to the form', action: 'Press "Edit" in the review step.', expected: 'The form is editable again and nothing has been sent.',
        highlight: dialog.locator('[data-field=delivery_date]'), tests: ['Edit returns to the form without sending']}, async ({see, read}) => {
        see(await dialog.getAttribute('data-step') === 'edit' && await dialog.locator('[data-field=delivery_date]').isEnabled(), 'The date field is enabled again and the button reads "Preview"');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: no change request for S001');
      });
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      const before = (await w.state()).version;
      await submit.click(); await w.closed();
      let change;
      await step(w, {title: 'Outcome: request pending, plan unchanged', action: 'Press "Preview" again, then "Send request to carrier".',
        expected: 'The request is recorded as pending. The delivery plan is still Wed 4 Mar 2026, and no second change can be started.',
        highlight: page.locator('[data-panel=pending]'), tests: ['Sent request appears as pending; the plan is unchanged', 'Independent Agent MCP reads the browser\'s pending request']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment, after = (await w.state()).version;
        change = s.pending_change;
        see(/Change pending/.test(text) && /Request waiting for the carrier/.test(text), 'Tag "Change pending" and a panel "Request waiting for the carrier"');
        see(/Home delivery to Home — 418 Larchmere Row, Harlow Bay on Wed 4 Mar 2026/.test(text), 'Delivery plan still reads Wed 4 Mar 2026');
        see(await page.locator('[data-blocked=change_pending]').count() === 1, 'Delivery options: "No changes available — Another request is waiting for the carrier."');
        read(change.status === 'pending' && change.target.delivery_date === '2026-03-06' && s.plan.revision === 1, 'Agent MCP shipments.get: pending change ' + change.id + ' (reschedule to 2026-03-06, status pending); plan revision still 1');
        read(after.revision === before.revision + 1, 'Run version moved from revision ' + before.revision + ' to ' + after.revision + ' with the one committed write');
      });
      await page.reload(); await page.locator('[data-parcel=S001]').waitFor(); await w.settle();
      await step(w, {title: 'Reload: the request persists', action: 'Reload the browser page.', expected: 'The same pending request is shown; it lives in the App, not in the page.',
        highlight: page.locator('[data-panel=pending]'), tests: ['Reload shows the committed pending request']}, async ({see, read}) => {
        see(/Request waiting for the carrier/.test(await w.detail()), 'The pending request panel is shown after reload');
        read((await w.state()).data.changes.find(c => c.id === change.id).status === 'pending', 'Infra snapshot: change ' + change.id + ' is pending');
      });
      await w.apply(event('change_resolved', '2026-03-02T15:00:00Z', {shipment_id: 'S001', change_id: change.id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await w.refresh();
      await step(w, {title: 'Independent update: the carrier applies it', action: 'Infra applies the trusted event carrier.change_resolved (applied) through MCP; then press "Refresh" in the page.',
        expected: 'Only now does the delivery plan change to Fri 6 Mar 2026. The timeline records the carrier\'s decision.',
        highlight: page.locator('.metadata-line', {hasText: 'Delivery plan'}), tests: ['Carrier decision is applied through Infra MCP', 'Refresh shows the applied plan and the carrier\'s timeline entry']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(/Home delivery to Home — 418 Larchmere Row, Harlow Bay on Fri 6 Mar 2026/.test(text) && !/Request waiting for the carrier/.test(text), 'Delivery plan reads Fri 6 Mar 2026; the pending panel is gone');
        see(/Carrier applied the change/.test(text), 'Timeline entry "Carrier applied the change: Deliver to Home … on Fri 6 Mar 2026."');
        read(s.plan.revision === 2 && s.plan.delivery_date === '2026-03-06' && s.pending_change === null, 'Agent MCP shipments.get: plan revision 2, delivery_date 2026-03-06, no pending change');
      });
      // --- cancel ---
      const p = await agent.call(T('change.preview'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-07'});
      const made = await agent.call(T('change.submit'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-07', confirmation: p.preview.confirmation, expected_version: p.version, request_id: 'evidence-w1-mcp'});
      await w.refresh();
      await page.getByRole('button', {name: 'Withdraw request'}).click();
      await step(w, {title: 'Cancel: withdraw a pending request', action: 'A second request (to Sat 7 Mar 2026) is submitted through Agent MCP, outside the browser. Press "Refresh", then "Withdraw request".',
        expected: 'The request made through MCP appears in the page, and withdrawing asks for confirmation first.', highlight: dialog, tests: ['Refresh shows the request made through MCP']}, async ({see, read}) => {
        see(/Withdraw this request\?/.test(await dialog.innerText()), 'Confirmation dialog "Withdraw this request?"');
        read(made.status === 'committed' && (await w.state()).data.changes.find(c => c.id === made.change_id).status === 'pending', 'Agent MCP change.submit committed ' + made.change_id + '; Infra snapshot shows it pending');
      });
      await submit.click(); await w.closed();
      await step(w, {title: 'Cancel outcome: withdrawn, plan unchanged', action: 'Press "Withdraw request".', expected: 'The request is withdrawn; the plan stays Fri 6 Mar 2026 and changes are offered again.',
        highlight: page.locator('[data-panel=timeline] .metadata-line').first(), tests: ['Withdrawing in the browser cancels the request in the App']}, async ({see, read}) => {
        const text = await w.detail();
        see(!/Request waiting for the carrier/.test(text) && /Change request withdrawn; the delivery plan is unchanged/.test(text), 'Timeline entry "Change request withdrawn; the delivery plan is unchanged."');
        see(await page.locator('[data-change]').count() === 4, 'The four change controls are back');
        read((await w.state()).data.changes.find(c => c.id === made.change_id).status === 'cancelled', 'Infra snapshot: change ' + made.change_id + ' is cancelled');
      });
      // --- refused: out-of-range date ---
      await page.locator('[data-change=address]').click();
      await dialog.locator('[data-field=address_id]').selectOption('addr-maya-work');
      await step(w, {title: 'Invalid: a date outside the allowed range', action: 'Press "Deliver to another address" and choose Studio. Look for 20 March 2026 in the date list; then send the same request for that date through Agent MCP.',
        expected: 'The page offers only the days the App allows, so an out-of-range date cannot be chosen. Sent another way, the App refuses it with date_out_of_range and records nothing.',
        highlight: dialog.locator('[data-field=delivery_date]'), tests: ['An address change may name a day or leave it to the carrier']}, async ({see, read}) => {
        const days = await dialog.locator('[data-field=delivery_date] option').allInnerTexts();
        see(days[0] === 'Next available delivery day' && days[1] === 'Tue 3 Mar 2026 — tomorrow' && days.at(-1) === 'Wed 11 Mar 2026' && days.length === 10 && !days.some(d => /20 Mar/.test(d)), 'Date list: "Next available delivery day", then ' + days[1] + ' to ' + days.at(-1) + '; 20 March is not offered');
        const refused = (await agent.call(T('change.preview'), {id: 'S001', kind: 'address', address_id: 'addr-maya-work', delivery_date: '2026-03-20'})).preview;
        read(refused.allowed === false && refused.reason === 'date_out_of_range', 'Agent MCP change.preview with delivery_date 2026-03-20: allowed false, reason date_out_of_range');
        read(!(await w.state()).data.changes.some(c => c.shipment_id === 'S001' && c.status === 'pending'), 'Infra snapshot: no pending change for S001');
      });
      await dialog.getByRole('button', {name: 'Cancel'}).click(); await w.closed();
      // --- stale-version conflict ---
      await page.locator('[data-change=hold]').click();
      await dialog.locator('[data-field=hold_until]').selectOption('2026-03-08');
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      const other = await agent.call(T('change.preview'), {id: 'S003', kind: 'redirect', point_id: 'P03'});
      await agent.call(T('change.submit'), {id: 'S003', kind: 'redirect', point_id: 'P03', confirmation: other.preview.confirmation, expected_version: other.version, request_id: 'evidence-w1-concurrent'});
      await submit.click();
      await dialog.locator('.form-error[data-code=stale_version]').waitFor();
      await step(w, {title: 'Conflict: the run changed while the form was open', action: 'Open "Hold the parcel", preview a hold until 8 March. Before confirming, another write is committed through Agent MCP. Then press "Send request to carrier".',
        expected: 'Core rejects the write with stale_version. The page reports the conflict, keeps the form open and sends nothing.',
        highlight: dialog.locator('.form-error'), tests: ['A stale form shows the conflict and sends nothing']}, async ({see, read}) => {
        see(/This record changed/.test(await dialog.locator('.form-error').innerText()), 'Error in the form: "This record changed. Close this form and refresh before trying again."');
        read(!(await w.state()).data.changes.some(c => c.shipment_id === 'S001' && c.status === 'pending'), 'Infra snapshot: no hold request was recorded for S001');
      });
      await dialog.getByRole('button', {name: 'Cancel'}).click(); await w.closed();
      // --- the delivery itself ---
      await w.apply(event('transit_update', '2026-03-06T13:00:00Z', {shipment_id: 'S001', plan_revision: 2, status: 'out_for_delivery', estimated_delivery: '2026-03-06'}));
      await w.refresh(); await w.select('S001');
      await step(w, {title: 'On the day: out for delivery', action: 'Infra applies carrier.transit_update (out_for_delivery) on the new delivery day. Press "Refresh".',
        expected: 'The parcel moves to "Arriving today" in the list. The progress bar is at the third stage, and changes are no longer offered.',
        highlight: [page.locator('[data-group=today]'), page.locator('[data-panel=progress]')], tests: ['A parcel out for delivery is listed under Arriving today with its stage on the progress bar']}, async ({see, read}) => {
        see(await page.locator('[data-group=today] + [data-record-id=S001]').count() === 1 && await page.locator('[data-record-id=S001] [data-row-line]').innerText() === 'Out for delivery, arriving today', 'List group "Arriving today": the row reads "Out for delivery, arriving today"');
        see(await page.locator('[data-hero-headline]').innerText() === 'Fri 6 Mar 2026 — today' && await page.locator('[data-stage="Out for delivery"]').getAttribute('data-state') === 'current', 'Top of the page: "Arriving — Fri 6 Mar 2026 — today"; progress bar at stage 3 of 4, "Out for delivery"');
        see(await page.locator('[data-blocked=out_for_delivery]').count() === 1, '"No changes available — The parcel is out for delivery."');
        const s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        read(s.status === 'out_for_delivery' && s.as_of === '2026-03-06T13:00:00Z' && s.estimated_delivery === '2026-03-06', 'Agent MCP shipments.get: status out_for_delivery, estimated_delivery 2026-03-06, as_of 2026-03-06T13:00:00Z; "today" on the page is that clock in the carrier\'s zone, not the browser\'s');
      });
      await w.apply(event('delivered', '2026-03-06T17:40:00Z', {shipment_id: 'S001', plan_revision: 2, left_at: 'building mailroom'}));
      await w.refresh(); await w.nav('Closed'); await w.select('S001');
      await step(w, {title: 'Outcome: delivered, and where it was left', action: 'Infra applies carrier.delivered with where the driver left the parcel. Press "Refresh" and open the parcel under Closed.',
        expected: 'The parcel is delivered. Its row and its page say where it was left, and all four stages are complete.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-record-id=S001]')], tests: ['A delivered parcel says who signed for it, on its row and in its detail']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(await page.locator('[data-record-id=S001] [data-row-line]').innerText() === 'Delivered Fri 6 Mar 2026 — today · Left at: building mailroom', 'Row: "Delivered Fri 6 Mar 2026 — today · Left at: building mailroom"');
        see(/Delivered to Home — 418 Larchmere Row, Harlow Bay\. Left at: building mailroom\./.test(text) && /Received\s+Left at: building mailroom/.test(text), 'Top of the page: "Delivered to Home — 418 Larchmere Row, Harlow Bay. Left at: building mailroom."; line "Received — Left at: building mailroom"');
        see(await page.locator('[data-stage][data-state=done]').count() === 4, 'All four stages are ticked, each with the time it was reached');
        read(s.status === 'delivered' && s.received.left_at === 'building mailroom' && s.received.signed_by === null, 'Agent MCP shipments.get: status delivered, received.left_at "building mailroom", signed_by null');
      });
    }

    // ================= W2: redirect to a pickup point =================
    {
      const w = await open('evidence-w2'), {page, dialog, submit, agent} = w;
      const step = workflow('W2', 'Redirect to a pickup point', {account: 'pdm-maya (Maya Chen, recipient)', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      await w.select('S001');
      await page.locator('[data-change=redirect]').click();
      const cards = dialog.locator('[data-choice=point_id] button');
      await cards.first().waitFor();
      await dialog.locator('[data-choice=point_id] button[data-value=P03]').click();
      await step(w, {title: 'Start and action: choose a pickup point', action: 'Open "Wool blanket", press "Send to a pickup point" and choose the card "Quay Street depot counter".',
        expected: 'Only points this parcel\'s policy allows are listed, as cards, nearest first: each with its address, distance, kind, access, whether it is open and its hours. The page says there is no map.',
        highlight: dialog.locator('[data-choice=point_id] button[data-value=P03]'), tests: ['Pickup points are chosen from cards, nearest first, each with its address, distance, kind, access, hours and whether it is open',
          'One card is chosen at a time and the choice is marked']}, async ({see, read}) => {
        const shown = await cards.evaluateAll(list => list.map(b => b.querySelector('.record-title').textContent + ' ' + b.querySelector('[data-distance]').textContent));
        see(JSON.stringify(shown) === JSON.stringify(['Larchmere Pharmacy counter 180 m', 'Quay Street depot counter 870 m', 'Foundry Lane parcel locker 1.5 km']), 'Three cards, nearest first: ' + shown.join('; '));
        see(/30 Quay Street, Harlow Bay/.test(await cards.nth(1).innerText()) && /Mon–Sat 08:00–18:00 \(Toronto time\)/.test(await cards.nth(1).innerText()) && await cards.nth(1).getAttribute('aria-pressed') === 'true',
          'The chosen card is marked; it shows "30 Quay Street, Harlow Bay", Counter, Step-free, Open now, "Mon–Sat 08:00–18:00 (Toronto time)"');
        see(/Distances are straight-line from Home \(418 Larchmere Row\)\. There is no map\./.test(await dialog.innerText()), 'Note: "Nearest first. Distances are straight-line from Home (418 Larchmere Row). There is no map."');
        read(JSON.stringify((await agent.call(T('options.get'), {id: 'S001'})).options.redirect.point_ids) === JSON.stringify(['P01', 'P02', 'P03']), 'Agent MCP options.get: redirect allowed to P01, P02, P03');
        read(JSON.stringify((await agent.call(T('points.list'), {near_address_id: 'addr-maya-home'})).items.map(p => p.id + ' ' + p.distance_m)) === JSON.stringify(['P01 180', 'P03 870', 'P02 1480']), 'Agent MCP points.list (near_address_id addr-maya-home): P01 180 m, P03 870 m, P02 1480 m, in that order');
      });
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      await step(w, {title: 'Review before sending', action: 'Press "Preview".', expected: 'The current and requested plans are shown; nothing is sent.',
        highlight: dialog.locator('[data-review]'), tests: ['Redirect preview names the pickup point before anything is sent']}, async ({see, read}) => {
        see(/Pickup at Quay Street depot counter/.test(await dialog.innerText()), 'Requested plan: "Pickup at Quay Street depot counter"');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: no change request for S001 yet');
      });
      await submit.click(); await w.closed();
      const toPoint = (await w.state()).data.changes.find(c => c.shipment_id === 'S001' && c.status === 'pending');
      await w.apply(event('change_resolved', '2026-03-02T15:00:00Z', {shipment_id: 'S001', change_id: toPoint.id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await w.refresh();
      await step(w, {title: 'Applied is not ready', action: 'Press "Send request to carrier". Infra applies carrier.change_resolved (applied). Press "Refresh".',
        expected: 'The plan is now pickup at the chosen point, but the parcel is still in transit: no pass and no pickup deadline exist until it actually arrives.',
        highlight: [page.locator('[data-hero]'), page.locator('.metadata-line', {hasText: 'Delivery plan'})], tests: ['Redirect sent from the browser is pending in the App', 'An applied redirect shows the new plan and no pass before the parcel arrives']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(/Pickup at Quay Street depot counter/.test(text) && /In transit/.test(text), 'Plan "Pickup at Quay Street depot counter", status "In transit"');
        see(await page.locator('[data-pass]').count() === 0 && await page.locator('[data-panel=collection]').count() === 0, 'No pass and no collection panel');
        read(s.plan.mode === 'pickup' && s.plan.revision === 2 && s.pickup === null && s.deadlines.length === 0, 'Agent MCP shipments.get: plan mode pickup at P03, revision 2, pickup null, no deadline');
      });
      await w.apply(event('pickup_ready', '2026-03-03T15:00:00Z', {shipment_id: 'S001', plan_revision: 2, point_id: 'P03', pickup_epoch: 1}));
      await w.refresh();
      let code;
      await step(w, {title: 'Arrival: ready, with a pass and a deadline', action: 'Infra applies carrier.pickup_ready for the parcel\'s arrival at the point. Press "Refresh".',
        expected: 'The parcel is ready for pickup. The recipient\'s pass appears, and the deadline is the arrival time plus the policy\'s 72 hours, shown in the point\'s time zone.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-pass]')], tests: ['Arrival shows the pass and the deadline, the same as MCP']}, async ({see, read}) => {
        const text = await w.detail(), pass = (await agent.call(T('pass.get'), {id: 'S001'})).pass;
        code = await page.locator('[data-pass-code]').innerText();
        see(/Ready for pickup/.test(text) && /Collect by\s+Fri 6 Mar 2026, 10:00 Toronto time/.test(text), 'Status "Ready for pickup"; "Collect by Fri 6 Mar 2026, 10:00 Toronto time"');
        see(/Valid at Quay Street depot counter until Fri 6 Mar 2026, 10:00 Toronto time/.test(await page.locator('[data-pass]').innerText()), 'Pass card with the code, valid at the point until the deadline');
        read(pass.code === code && pass.valid_now === true && Date.parse(pass.expires_at) === Date.parse('2026-03-06T15:00:00Z'), 'Agent MCP pass.get: the same code as the page, valid_now true, expires_at 2026-03-06T15:00:00Z');
      });
      await w.apply(event('collected', '2026-03-04T14:00:00Z', {shipment_id: 'S001', point_id: 'P03', pickup_epoch: 1, collector_person_id: 'person-maya', pass_code: code}));
      await w.refresh(); await w.nav('Closed'); await w.select('S001');
      await step(w, {title: 'Outcome: handed over', action: 'Infra applies carrier.collected with the pass shown in the page. Press "Refresh" and open the parcel under Closed.',
        expected: 'The parcel is collected, the timeline says where and by whom, and the pass is gone.',
        highlight: page.locator('[data-panel=timeline] .metadata-line').first(), tests: ['A collected parcel leaves the active list', 'The handoff is shown with who collected and where']}, async ({see, read}) => {
        const text = await w.detail(), ledger = (await w.state()).data;
        see(/Collected at Quay Street depot counter by Maya Chen/.test(text) && await page.locator('[data-pass]').count() === 0, 'Timeline: "Collected at Quay Street depot counter by Maya Chen."; no pass shown');
        read(ledger.shipments.find(s => s.id === 'S001').status === 'collected' && ledger.passes.find(p => p.shipment_id === 'S001').status === 'consumed', 'Infra snapshot: S001 collected; its pass is consumed');
      });
      // --- refused: the chosen point closed while the form was open ---
      await w.nav('Active parcels'); await w.select('S003');
      await page.locator('[data-change=redirect]').click();
      await cards.first().waitFor();
      await w.apply(event('point_status', '2026-03-04T14:10:00Z', {point_id: 'P03', status: 'closed', note: 'Closed for a stock count.'}));
      await dialog.locator('[data-choice=point_id] button[data-value=P03]').click();
      await submit.click();
      await dialog.locator('.form-error[data-code=point_closed]').waitFor();
      await step(w, {title: 'Refused: the point closed while the form was open', action: 'For "Prescription glasses" (signature required: counters only), open "Send to a pickup point". Infra applies carrier.point_status (closed) for the Quay Street counter. Choose that card and press "Preview".',
        expected: 'The App refuses with point_closed. The form stays open with the reason, there is no confirm step, and nothing is recorded.',
        highlight: dialog.locator('.form-error'), tests: ['A request the App refuses stays in the form with its reason and no confirm step', 'Nothing is sent until a pickup point is chosen']}, async ({see, read}) => {
        see(/That pickup point is currently closed/.test(await dialog.locator('.form-error').innerText()), 'Error in the form: "That pickup point is currently closed."');
        see(await dialog.getAttribute('data-step') === 'edit' && await cards.count() === 2, 'The dialog is still on the edit step; this parcel is offered the two counters only');
        read(!(await w.state()).data.changes.some(c => c.shipment_id === 'S003' && c.status === 'pending'), 'Infra snapshot: no pending change for S003');
        read((await agent.call(T('points.list'), {open_only: true})).items.every(p => p.id !== 'P03'), 'Agent MCP points.list (open_only): the Quay Street counter is no longer listed');
      });
      await dialog.getByRole('button', {name: 'Cancel'}).click(); await w.closed();
      // --- refused: the deadline passed while the form was open ---
      await w.refresh(); await w.select('S002');
      await page.locator('[data-change=redirect]').click();
      await cards.first().waitFor();
      await dialog.locator('[data-choice=point_id] button[data-value=P02]').click();
      await w.advance('2026-03-04T15:00:00Z');
      await submit.click();
      await dialog.locator('.form-error[data-code=deadline_passed]').waitFor();
      await step(w, {title: 'Refused: the pickup deadline has passed', action: 'For "Two paperback books", ready at another point until Wed 4 Mar 2026, 10:00, open "Send to a pickup point" and choose a point. Infra then moves the clock to the deadline with env.advance_time (no event). Press "Preview".',
        expected: 'The App refuses with deadline_passed and nothing is recorded. The parcel keeps its status: time passing alone does not start a return.',
        highlight: dialog.locator('.form-error'), tests: ['After the deadline passes by the clock the page shows it and offers no change']}, async ({see, read}) => {
        see(/The deadline for acting on this parcel has passed/.test(await dialog.locator('.form-error').innerText()), 'Error in the form: "The deadline for acting on this parcel has passed."');
        const s = (await agent.call(T('shipments.get'), {id: 'S002'})).shipment;
        read(s.status === 'at_pickup' && s.deadlines[0].passed === true && s.pending_change === null, 'Agent MCP shipments.get S002: still at_pickup, deadline passed true, no pending change');
      });
      await dialog.getByRole('button', {name: 'Cancel'}).click(); await w.closed();
      await w.refresh(); await w.select('S002');
      await step(w, {title: 'After the deadline: nothing can be changed or collected', action: 'Press "Refresh" and open the parcel.',
        expected: 'The page shows the deadline as passed, the pass as expired and no change control.',
        highlight: page.locator('[data-panel=options]'), tests: ['Seed with a deadline passed before its event shows the unchanged status, an expired pass and no change']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Deadline passed/.test(text) && /Expired\. It was valid at Larchmere Pharmacy counter/.test(text), 'Tag "Deadline passed"; pass card reads "Expired. It was valid at Larchmere Pharmacy counter until …"');
        see(await page.locator('[data-blocked=deadline_passed]').count() === 1 && await page.locator('[data-change]').count() === 0, '"No changes available — The deadline has passed."; no change control');
        read((await agent.call(T('pass.get'), {id: 'S002'})).pass.valid_now === false, 'Agent MCP pass.get S002: valid_now false');
      });
    }

    // ================= W3: authorize another collector =================
    {
      const w = await open('evidence-w3'), {page, dialog, submit, agent} = w;
      const step = workflow('W3', 'Authorize another collector', {account: 'pdm-maya (Maya Chen, recipient); pdm-alex (Alex Rivera, collector) in a separate run over the same ledger', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      await w.select('S002');
      await step(w, {title: 'Start: a parcel waiting at a pickup point', action: 'Open "Two paperback books" in Active parcels.',
        expected: 'The parcel is ready at the pharmacy counter. The recipient has their own pass, and a collector can be authorized until the deadline at the latest.',
        highlight: page.locator('[data-authorize]'), tests: ['Recipient sees their own valid pickup pass']}, async ({see, read}) => {
        see(await page.locator('[data-pass-code]').innerText() === 'K7QM-4R2X', 'The recipient\'s pass K7QM-4R2X');
        see(/Until Wed 4 Mar 2026, 10:00 Toronto time at the latest/.test(await page.locator('[data-panel=collection]').innerText()), '"Authorize a collector — Until Wed 4 Mar 2026, 10:00 Toronto time at the latest."');
        read((await agent.call(T('grants.list'), {shipment_id: 'S002'})).items.length === 0, 'Agent MCP grants.list S002: no authorization yet');
      });
      await page.locator('[data-authorize]').click();
      const ends = await dialog.locator('[data-field=expires_at] option').allInnerTexts();
      await dialog.locator('[data-field=expires_at]').selectOption('2026-03-04T12:00:00Z');
      await step(w, {title: 'Action: who may collect, and until when', action: 'Press "Authorize a collector", keep Alex Rivera and choose "Wed 4 Mar 2026, 07:00" under "Valid until".',
        expected: 'The end of the authorization is chosen from full hours in the pickup point\'s time zone, from the next hour to the latest the App allows. Nothing is typed and nothing is sent yet.',
        highlight: dialog.locator('[data-field=expires_at]'), tests: ['Authorization form offers saved collectors and defaults to the latest allowed time',
          'The end of an authorization is chosen from full hours in the pickup point\'s zone, from the next hour to the latest allowed']}, async ({see, read}) => {
        see(ends[0] === 'Mon 2 Mar 2026, 10:00' && ends.at(-1) === 'Wed 4 Mar 2026, 10:00 — latest allowed' && ends.length === 49, 'Choices from "Mon 2 Mar 2026, 10:00" to "Wed 4 Mar 2026, 10:00 — latest allowed", one per hour');
        see(await dialog.locator('[data-field=expires_at] option:checked').innerText() === 'Wed 4 Mar 2026, 07:00' && /Valid until \(Toronto time\)/.test(await dialog.innerText()), '"Valid until (Toronto time)": "Wed 4 Mar 2026, 07:00" is chosen');
        const o = (await agent.call(T('options.get'), {id: 'S002'})).options;
        read(o.delegation.latest_expires_at === '2026-03-04T15:00:00.000Z' && o.as_of === '2026-03-02T14:00:00Z', 'Agent MCP options.get: delegation latest_expires_at 2026-03-04T15:00:00Z (10:00 in Toronto), as_of 2026-03-02T14:00:00Z');
      });
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      await step(w, {title: 'Review: who, where, until when', action: 'Press "Preview".',
        expected: 'The review states exactly what the collector will be able to do and until when, in the point\'s time zone. Nothing is granted yet.',
        highlight: dialog.locator('[data-review]'), tests: ['Authorization preview states the limited access before it is granted']}, async ({see, read}) => {
        const text = await dialog.innerText();
        see(/Alex Rivera will be able to collect Two paperback books at Larchmere Pharmacy counter until Wed 4 Mar 2026, 07:00 Toronto time/.test(text), 'Review: "Alex Rivera will be able to collect Two paperback books at Larchmere Pharmacy counter until Wed 4 Mar 2026, 07:00 Toronto time with their own pass."');
        see(/cannot change the parcel or authorize anyone else/.test(text), 'Review: the collector cannot change the parcel or authorize anyone else');
        read((await w.state()).data.grants.length === 0, 'Infra snapshot: no authorization recorded; grant.preview is read-only');
      });
      await submit.click(); await w.closed();
      let ledger;
      await step(w, {title: 'Outcome: the collector is authorized', action: 'Press "Authorize collection".', expected: 'The authorization is current, with its own pass for the collector. The recipient\'s pass keeps working.',
        highlight: page.locator('[data-grant=G001]'), tests: ['Authorization appears as current', 'Agent MCP sees the authorization and the collector\'s pass']}, async ({see, read}) => {
        ledger = (await w.state()).data;
        const grants = (await agent.call(T('grants.list'), {shipment_id: 'S002'})).items;
        see(/Alex Rivera/.test(await page.locator('[data-grant=G001]').innerText()) && /Current/.test(await page.locator('[data-grant=G001]').innerText()), 'Row "Alex Rivera — Current — until Wed 4 Mar 2026, 07:00 Toronto time" with Revoke and Replace');
        read(grants[0].id === 'G001' && grants[0].valid_now === true && grants[0].expires_at === '2026-03-04T12:00:00Z', 'Agent MCP grants.list: G001 for person-alex, valid_now true, expires_at 2026-03-04T12:00:00Z (07:00 in Toronto)');
        read(ledger.passes.filter(p => p.shipment_id === 'S002' && p.status === 'active').length === 2, 'Infra snapshot: two active passes for S002, the recipient\'s and the collector\'s');
      });
      // The collector's own view: a separate run over the same ledger, acting as Alex.
      const d = await open('evidence-w3-collector', {prepare: async admin => {
        const loaded = await admin.call('env.load_seed', {expected_version: (await admin.call('env.snapshot')).version, data: forPerson(ledger, 'person-alex'), binding, virtual_now: '2026-03-02T15:00:00Z'});
        assert.equal(loaded.status, 'ready');
      }});
      await d.select('S002');
      await step(d, {title: 'The collector\'s view', action: 'In a separate run, Infra loads the same ledger for Alex Rivera\'s account. Alex opens the one parcel listed.',
        expected: 'The collector sees only this parcel, as an authorized pickup, with their own pass and the pickup details. No tracking number, sender, address, plan, options or timeline.',
        highlight: d.page.locator('[data-pass]'), tests: ['Collector sees exactly one parcel, as an authorized pickup', 'Collector gets their own pass and the pickup details', 'Collector sees no tracking number, sender, address, plan, options or timeline']}, async ({see, read}) => {
        const text = await d.page.locator('#app').innerText();
        see(await d.page.locator('#records .record').count() === 1 && /Authorized pickup/.test(text), 'One parcel in the list, labelled "Authorized pickup"');
        see(/Your pass as authorized collector/.test(text) && await d.page.locator('[data-pass-code]').innerText() !== 'K7QM-4R2X', 'Alex\'s own pass, with a different code from the recipient\'s');
        see(!/NL8616172197|Brightleaf|418 Larchmere Row|Delivery plan|Tracking history|Estimated delivery/.test(text), 'No tracking number, sender, home address, delivery plan or tracking history anywhere on the page');
        see(await d.page.locator('[data-hero-label]').innerText() === 'Collect by' && await d.page.locator('[data-stage="Ready for pickup"]').getAttribute('data-state') === 'current', 'Top of the page: "Collect by Wed 4 Mar 2026, 10:00 Toronto time"; progress bar at "Ready for pickup", with no times of the delivery');
        const onward = await d.direct(T('grant.preview'), {id: 'S002', collector_person_id: 'person-sam', expires_at: '2026-03-04T12:00:00Z'});
        read(onward.body.status === 'not_found', 'A grant.preview sent directly from Alex\'s page for another person is refused: not_found');
        read((await d.agent.call(T('pass.get'), {id: 'S002'})).pass.role === 'delegate', 'Agent MCP pass.get as Alex: role delegate');
      });
      await page.locator('[data-grant=G001]').getByRole('button', {name: 'Replace'}).click();
      await dialog.locator('[data-field=expires_at]').selectOption('2026-03-04T10:00:00Z');
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      await step(w, {title: 'Edit: replace the authorization', action: 'Back in the recipient\'s page, press "Replace" on the authorization, shorten it to 05:00 and press "Preview".',
        expected: 'The form is preselected with the authorization being replaced, and the review says the old pass stops working at once.',
        highlight: dialog.locator('[data-review]'), tests: ['Replace form preselects the authorization being replaced', 'Replacement preview says the old pass stops working']}, async ({see, read}) => {
        see(/This replaces authorization G001, whose pass stops working at once/.test(await dialog.innerText()), 'Review: "This replaces authorization G001, whose pass stops working at once."');
        read((await w.state()).data.grants.length === 1, 'Infra snapshot: still one authorization');
      });
      await submit.click(); await w.closed();
      await page.locator('[data-grant=G002]').getByRole('button', {name: 'Revoke'}).click();
      await step(w, {title: 'Cancel: revoke the authorization', action: 'Press "Authorize collection" to replace, then "Revoke" on the new authorization.',
        expected: 'The replacement happened in one step (G001 replaced, G002 current). Revoking asks for confirmation.',
        highlight: dialog, tests: ['Replacing in the browser swaps the authorization in one step']}, async ({see, read}) => {
        see(/Revoke this authorization\?/.test(await dialog.innerText()), 'Confirmation dialog "Revoke this authorization?"');
        const grants = (await w.state()).data.grants.map(g => g.id + ':' + g.status);
        read(JSON.stringify(grants) === JSON.stringify(['G001:replaced', 'G002:active']), 'Infra snapshot: G001 replaced, G002 active');
      });
      await submit.click(); await w.closed();
      await step(w, {title: 'Cancel outcome: revoked at once', action: 'Press "Revoke authorization".', expected: 'The authorization is revoked and its pass no longer works. Only the recipient\'s pass remains.',
        highlight: page.locator('[data-grant=G002]'), tests: ['Revoking in the browser ends the authorization and its pass']}, async ({see, read}) => {
        see(/Revoked/.test(await page.locator('[data-grant=G002]').innerText()) && await page.locator('[data-grant=G002] button').count() === 0, 'Row "Alex Rivera — Revoked", with no further controls');
        const now = (await w.state()).data;
        read(now.passes.filter(p => p.shipment_id === 'S002' && p.status === 'active').length === 1 && now.passes.find(p => p.grant_id === 'G002').end_reason === 'revoked', 'Infra snapshot: one active pass left (the recipient\'s); the collector\'s pass is invalidated with reason revoked');
      });
      // Authorize again and let the collector take the parcel.
      await page.locator('[data-authorize]').click();
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      await submit.click(); await w.closed();
      const collectorPass = (await w.state()).data.passes.find(p => p.grant_id === 'G003');
      await w.apply(event('collected', '2026-03-03T15:00:00Z', {shipment_id: 'S002', point_id: 'P01', pickup_epoch: 1, collector_person_id: 'person-alex', pass_code: collectorPass.code}));
      await w.refresh(); await w.nav('Closed'); await w.select('S002');
      await step(w, {title: 'Outcome: the collector takes the parcel', action: 'Authorize Alex Rivera again. Infra applies carrier.collected with Alex\'s pass. Press "Refresh" and open the parcel under Closed.',
        expected: 'The parcel is collected by the collector. The authorization is marked as used and every other pass for the parcel has ended.',
        highlight: page.locator('[data-panel=timeline] .metadata-line').first(), tests: ['A collected parcel leaves the active list']}, async ({see, read}) => {
        const text = await w.detail(), now = (await w.state()).data;
        see(/Collected at Larchmere Pharmacy counter by Alex Rivera/.test(text), 'Timeline: "Collected at Larchmere Pharmacy counter by Alex Rivera."');
        see(/Used for collection/.test(await page.locator('[data-grant=G003]').innerText()), 'Authorization G003 reads "Used for collection"');
        read(now.shipments.find(s => s.id === 'S002').status === 'collected' && now.grants.find(g => g.id === 'G003').status === 'consumed' && now.passes.every(p => p.shipment_id !== 'S002' || p.status !== 'active'), 'Infra snapshot: S002 collected, G003 consumed, no active pass left for S002');
      });
      // --- denied: read-only profile ---
      const r = await open('evidence-w3-read-only', {profile: 'scenario'});
      await r.select('S002');
      await step(r, {title: 'Denied: a profile without write access', action: 'Open the same parcel in a run whose policy allows only reads.',
        expected: 'The pass is shown, but there is no control to authorize anyone, and a write sent directly is denied by Core policy.',
        highlight: r.page.locator('[data-option=delegation]'), tests: ['Restricted profile shows the pass but cannot authorize', 'A write sent directly under the restricted profile is denied and changes nothing']}, async ({see, read}) => {
        see(await r.page.locator('[data-pass-code]').innerText() === 'K7QM-4R2X' && await r.page.locator('[data-authorize]').count() === 0, 'Pass shown; "Authorize a collector — Read-only access." as text, not a control');
        const denied = await r.direct(T('grant.revoke'), {id: 'G001', expected_version: (await r.state()).version, request_id: 'evidence-denied'});
        read(denied.http === 403 || denied.body.status === 'permission_denied', 'A grant.revoke sent directly from the page is refused: permission_denied');
        read((await r.state()).data.grants.length === 0, 'Infra snapshot: no authorization exists in this run');
      });
    }

    // ================= W4: recover from failure or expiry =================
    {
      const w = await open('evidence-w4'), {page, dialog, submit, agent} = w;
      const step = workflow('W4', 'Recover from failure or expiry', {account: 'pdm-maya (Maya Chen, recipient)', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      await w.apply(event('delivery_failed', '2026-03-04T20:00:00Z', {shipment_id: 'S001', plan_revision: 1, reason: 'Nobody was available to receive the parcel.'}));
      await w.apply(event('delivery_failed', '2026-03-04T20:05:00Z', {shipment_id: 'S003', plan_revision: 1, reason: 'An adult signature was required and nobody could sign.'}));
      await w.refresh(); await w.nav('Needs action'); await w.select('S001');
      await step(w, {title: 'Start: a failed delivery', action: 'Infra applies carrier.delivery_failed for two parcels. Press "Refresh" and open "Wool blanket" under Needs action.',
        expected: 'The page shows the failure reason, the deadline for choosing what happens next (48 hours for this policy, in the carrier\'s time zone) and the recovery options.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=progress]')], tests: ['Failed delivery shows its reason, the action deadline and the recovery options']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(/Delivery failed/.test(text) && /Nobody was available to receive the parcel/.test(text), 'Status "Delivery failed" with the reason "Nobody was available to receive the parcel."');
        see(/Choose a new option by\s+Fri 6 Mar 2026, 15:00 Toronto time/.test(text), '"Choose a new option by Fri 6 Mar 2026, 15:00 Toronto time"');
        see(await page.locator('[data-stage="Delivery failed"]').getAttribute('data-state') === 'current' && await page.locator('[data-group=action] .collection-count').innerText() === '3', 'Progress bar: the third stage reads "Delivery failed"; the two failed parcels and the one ready for pickup are listed under "Needs your attention"');
        read(s.status === 'attempt_failed' && Date.parse(s.attempt.action_deadline) === Date.parse('2026-03-06T20:00:00Z'), 'Agent MCP shipments.get: status attempt_failed, action_deadline 2026-03-06T20:00:00Z');
      });
      await w.select('S003');
      await page.locator('[data-change=reschedule]').click();
      await dialog.locator('[data-field=delivery_date]').selectOption('2026-03-07');
      await submit.click(); await page.locator('dialog[open][data-step=review]').waitFor();
      await step(w, {title: 'Action and review: ask for redelivery', action: 'Open "Prescription glasses" (signature required), press "Change delivery date", choose "Sat 7 Mar 2026" and press "Preview".',
        expected: 'Recovery uses the same request as W1: the review shows the current and requested plan and nothing is sent yet.',
        highlight: dialog.locator('[data-review]'), tests: ['Redelivery requested in the browser after a failed attempt is pending in the App']}, async ({see, read}) => {
        see(/on Sat 7 Mar 2026/.test(await dialog.innerText()), 'Requested plan: delivery on Sat 7 Mar 2026');
        read(!(await w.state()).data.changes.some(c => c.shipment_id === 'S003' && c.status === 'pending'), 'Infra snapshot: no pending change for S003');
      });
      await submit.click(); await w.closed();
      const redelivery = (await w.state()).data.changes.find(c => c.shipment_id === 'S003' && c.status === 'pending');
      await w.apply(event('change_resolved', '2026-03-04T21:00:00Z', {shipment_id: 'S003', change_id: redelivery.id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await w.refresh(); await w.nav('Active parcels'); await w.select('S003');
      await step(w, {title: 'Outcome: on its way again', action: 'Press "Send request to carrier". Infra applies carrier.change_resolved (applied). Press "Refresh".',
        expected: 'The parcel is in transit again for Sat 7 Mar 2026. The failed attempt stays in the timeline.',
        highlight: page.locator('.metadata-line', {hasText: 'Delivery plan'}), tests: ['Once the carrier applies it the parcel is on its way again and the failure stays in the timeline']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S003'})).shipment;
        see(/In transit/.test(text) && /on Sat 7 Mar 2026/.test(text) && /Delivery attempt failed: An adult signature was required/.test(text), 'Status "In transit", plan for Sat 7 Mar 2026, and the failed attempt still in the timeline');
        read(s.status === 'in_transit' && s.attempt === null && s.plan.revision === 2, 'Agent MCP shipments.get: status in_transit, no open failed attempt, plan revision 2');
      });
      // --- expiry: nothing chosen before the deadline ---
      await w.nav('Needs action'); await w.select('S001');
      await page.locator('[data-change=redirect]').click();
      await dialog.locator('[data-choice=point_id] button[data-value=P01]').click();
      await w.advance('2026-03-06T20:00:00Z');
      await submit.click();
      await dialog.locator('.form-error[data-code=deadline_passed]').waitFor();
      await step(w, {title: 'Refused: too late to choose', action: 'For "Wool blanket", open "Send to a pickup point" and choose a point. Infra moves the clock to the action deadline with env.advance_time. Press "Preview".',
        expected: 'The App refuses with deadline_passed. Nothing is recorded and the parcel is still "Delivery failed": return has not started.',
        highlight: dialog.locator('.form-error'), tests: ['Infra advances the clock past the deadline without any event']}, async ({see, read}) => {
        see(/The deadline for acting on this parcel has passed/.test(await dialog.locator('.form-error').innerText()), 'Error in the form: "The deadline for acting on this parcel has passed."');
        read((await w.state()).data.shipments.find(s => s.id === 'S001').status === 'attempt_failed', 'Infra snapshot: S001 is still attempt_failed after the clock passed the deadline');
      });
      await dialog.getByRole('button', {name: 'Cancel'}).click(); await w.closed();
      await w.refresh(); await w.select('S001');
      await step(w, {title: 'Between the deadline and its event', action: 'Press "Refresh" and open the parcel.',
        expected: 'The status is unchanged, the deadline is marked as passed and no change is offered.',
        highlight: page.locator('[data-panel=options]'), tests: ['After the deadline passes by the clock the page shows it and offers no change']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Delivery failed/.test(text) && /Deadline passed/.test(text) && /15:00 Toronto time — passed/.test(text), 'Still "Delivery failed"; tag "Deadline passed"; the deadline line ends "— passed"');
        see(await page.locator('[data-blocked=deadline_passed]').count() === 1, '"No changes available — The deadline has passed."');
        read((await agent.call(T('options.get'), {id: 'S001'})).options.redirect.reason === 'deadline_passed', 'Agent MCP options.get: every change refused with deadline_passed');
      });
      await w.apply(event('deadline_reached', '2026-03-06T20:00:00Z', {shipment_id: 'S001', deadline: 'failure_action'}));
      await w.refresh(); await w.nav('Active parcels'); await w.select('S001');
      await step(w, {title: 'Expiry: return starts with its event', action: 'Infra applies carrier.deadline_reached (failure_action). Press "Refresh".',
        expected: 'Only now does the parcel enter return processing, with the reason. It can no longer be changed or collected.',
        highlight: page.locator('.metadata-line', {hasText: 'Return'}), tests: ['Return in progress is shown with its reason and no change is offered', 'A change sent directly for a returning parcel is refused']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Returning to sender/.test(text) && /No delivery option was chosen by Fri 6 Mar 2026, 15:00 Toronto time/.test(text), 'Status "Returning to sender"; reason "No delivery option was chosen by Fri 6 Mar 2026, 15:00 Toronto time after the failed delivery attempt …"');
        see(await page.locator('[data-blocked=return_started]').count() === 1, '"No changes available — The parcel is being returned to the sender."');
        const forced = await w.direct(T('change.submit'), {id: 'S001', kind: 'redirect', point_id: 'P01', confirmation: 'cf-guess', expected_version: (await w.state()).version, request_id: 'evidence-w4-forced'});
        read(forced.body.status === 'return_started', 'A change.submit sent directly from the page is refused: return_started');
      });
      await w.apply(event('return_completed', '2026-03-09T15:00:00Z', {shipment_id: 'S001'}));
      await w.refresh(); await w.nav('Closed'); await w.select('S001');
      await step(w, {title: 'Outcome: returned to the sender', action: 'Infra applies carrier.return_completed. Press "Refresh" and open the parcel under Closed.',
        expected: 'The parcel is closed as returned. The failure reason and the whole timeline remain visible.',
        highlight: page.locator('[data-panel=timeline] .metadata-line').first(), tests: ['Returned parcel leaves the active list', 'Terminal outcome keeps the failure reason and timeline visible']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Returned to sender/.test(text) && /Returned to the sender\./.test(text) && /Return to sender started/.test(text), 'Status "Returned to sender"; timeline shows the return starting and completing');
        read((await w.state()).data.shipments.find(s => s.id === 'S001').status === 'returned', 'Infra snapshot: S001 returned');
      });
    }

    // ================= Data: the two-year dataset in the page =================
    {
      const {loadSeed} = require('../../scripts/load-seed.cjs');
      const history = require('../../fixtures/history/index.json');
      const w = await open('evidence-history', {prepare: () => loadSeed({seed: 'history', run: 'evidence-history', stateDir, registry})});
      const step = workflow('D1', 'Two years of history, loaded and queried', {account: 'pdm-maya (Maya Chen, recipient)', seed: 'fixtures/history/ledger.json', clock: history.virtual_now});
      const mine = history.actors.find(a => a.owner_person_id === 'person-maya').parcels;
      await w.nav('Closed');
      await step(w, {title: 'The whole window through env.load_seed', action: 'Infra loads fixtures/history/ledger.json with env.load_seed (scripts/load-seed.cjs history). Open Closed.',
        expected: 'The recipient\'s finished parcels from January 2025 to December 2026 are listed, newest first.',
        highlight: w.page.locator('.collection-head'), tests: ['The two-year dataset loads in the Web App with the same parcels the Agent tools return']}, async ({see, read}) => {
        const listed = (await w.agent.call(T('shipments.list'), {include_closed: true})).items, closed = listed.filter(x => ['delivered', 'collected', 'returned'].includes(x.status));
        see(await w.page.locator('#records .record').count() === closed.length, closed.length + ' closed parcels listed');
        read(listed.length === mine && (await w.state()).data.shipments.length === history.counts.shipments, 'Agent MCP shipments.list (include_closed): ' + mine + ' parcels for this recipient; Infra snapshot holds all ' + history.counts.shipments + ' parcels of the ledger');
        read(Date.parse((await w.state()).clock) === Date.parse(history.virtual_now), 'Run clock ' + history.virtual_now + ', the first instant after the window');
      });
      await w.page.locator('.toolbar input[type=search]').fill('book box');
      await w.page.waitForFunction(() => document.querySelectorAll('#records .record').length === 24); await w.settle();
      const oldest = (await w.state()).data.shipments.filter(x => x.contents_label === 'Monthly book box').sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
      await w.select(oldest.id);
      await step(w, {title: 'Search across both years', action: 'Type "book box" in the search field and open the oldest result.',
        expected: 'The monthly subscription appears 24 times, one for each month of the window; the oldest is from January 2025.',
        highlight: w.page.locator('.toolbar input[type=search]'), tests: []}, async ({see, read}) => {
        see(await w.page.locator('#records .record').count() === 24, '24 results for "book box"');
        see(/Jan 2025/.test(await w.detail()), 'The oldest result\'s timeline is dated January 2025, in Toronto time');
        read((await w.agent.call(T('shipments.list'), {include_closed: true, query: 'book box'})).items.length === 24, 'Agent MCP shipments.list (query "book box"): 24 parcels');
      });
      const moment = '2025-11-26T16:00:00Z';
      const v = await open('evidence-history-as-of', {prepare: () => loadSeed({seed: 'history', asOf: moment, run: 'evidence-history-as-of', stateDir, registry})});
      await v.nav('Pickup points');
      await step(v, {title: 'The ledger as of an earlier instant', action: 'In another run, Infra loads the ledger as it stood on 26 Nov 2025 at 11:00 Toronto time (scripts/load-seed.cjs history --as-of ' + moment + '). Open Pickup points.',
        expected: 'The run holds only what had happened by then, and that moment falls inside a pickup-point incident: the Foundry Lane lockers are closed.',
        highlight: v.page.locator('[data-point=P02]'), tests: []}, async ({see, read}) => {
        see(/Closed/.test(await v.page.locator('[data-point=P02]').innerText()) && /Locker bank out of service/.test(await v.page.locator('[data-point=P02]').innerText()), 'Foundry Lane parcel locker: "Closed — Locker bank out of service after a power fault."');
        const now = await v.state(), latest = Math.max(...now.data.shipments.flatMap(s => s.timeline.map(e => Date.parse(e.at))));
        read(Date.parse(now.clock) === Date.parse(moment) && latest <= Date.parse(moment), 'Infra snapshot: run clock ' + moment + '; the latest timeline entry in the ledger is not after it');
        read(now.data.shipments.length < history.counts.shipments, 'Infra snapshot: ' + now.data.shipments.length + ' parcels, fewer than the ' + history.counts.shipments + ' of the full window');
      });
    }
    assert.deepEqual(problems, [], 'No script error or content-security violation');
  } catch (e) {
    failure = e;
  } finally {
    for (const close of closers.reverse()) await close().catch(() => {});
    const version = browser.version();
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
    if (!failure) {
      const record = {schema: 'parcel-delivery-manager.gui-evidence.v1', app_id: APP, app_version: manifest.version, code_commit: git('rev-parse', 'HEAD'),
        runtime_version: require(path.join(runtime, 'package.json')).version, host: 'runtime/web/server.cjs (shared Web Host)', node: process.version, browser: 'Chromium ' + version,
        viewport: VIEWPORT.width + ' x ' + VIEWPORT.height + ' CSS px, grown to the page height for each capture (at most ' + MAX_HEIGHT + ' px)', device_scale_factor: SCALE, browser_time_zone: BROWSER_ZONE,
        captured_on: new Date().toISOString().slice(0, 10), workflows};
      fs.writeFileSync(path.join(out, 'sequences.json'), JSON.stringify(record, null, 2) + '\n');
      require('./evidence-index.cjs').write();
    }
  }
  if (failure) { console.error('FAILED: ' + failure.message + (problems.length ? '\n' + problems.join('\n') : '')); process.exitCode = 1; }
  else console.log(workflows.map(w => w.id + ' ' + w.title + ': ' + w.steps.length + ' steps').join('\n') + '\nWrote ' + path.relative(process.cwd(), out));
})();
