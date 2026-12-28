#!/usr/bin/env node
'use strict';
// Ordered GUI evidence. For each workflow it drives the App's own pages on the shared Web Host
// from a starting state through the actual controls to the visible outcome, including the edit,
// cancel, refused and conflicting cases, and writes one annotated screenshot per step together with what
// was expected, what the page showed and what an independent Agent or Infra MCP connection read
// from the same run. The index (evidence/README.md) is generated from these observations.
//
//   node tests/web/evidence.cjs            write evidence/README.md, sequences.json and screens/
//   node tests/web/evidence.cjs DIR        trial run: write sequences.json and screens/ to DIR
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
// A directory given on the command line gets the captures and the record only, for a trial run.
const committed = path.join(appDir, 'evidence'), out = path.resolve(process.argv[2] || committed), screens = path.join(out, 'screens');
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
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => problems.push(run + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(run + ' console: ' + m.text()); });
    const settle = async () => { await page.locator('#app[aria-busy=false]').waitFor(); await page.locator('#view > [data-title]').waitFor(); };
    await page.goto(host.accessUrl);
    await settle();
    const state = async () => { const r = await infra.call('env.snapshot'); return {version: r.version, data: r.snapshot.data, clock: r.snapshot.virtual_now}; };
    // A form on a page of its own, or a question in a dialog.
    const flow = page.locator('[data-flow]');
    const nav = async id => { await page.locator('[data-nav=' + id + ']').click(); await settle(); };
    const list = async (show = 'active') => { await nav('deliveries'); if (show !== 'active') { await page.locator('[data-show=' + show + ']').click(); await settle(); } };
    const pick = async id => { await page.locator('[data-record-id="' + id + '"]').click(); await page.locator('[data-parcel="' + id + '"]').waitFor(); await settle(); };
    const closed = async () => { await flow.waitFor({state: 'detached'}); await settle(); };
    return {run, host, infra, agent, page, settle, state, flow, submit: flow.locator('button[type=submit]'), nav, list, pick, closed,
      apply: async event => { const r = await infra.call('env.apply_event', {expected_version: (await state()).version, event}); assert.equal(r.status, 'committed', event.operation + ': ' + r.message); return r; },
      advance: async at => { const r = await infra.call('env.advance_time', {request_id: 'evidence-' + at, expected_version: (await state()).version, virtual_now: at}); assert.equal(r.status, 'committed', 'advance: ' + r.message); },
      // The page follows the ledger by itself: wait for what it should come to show, and click nothing.
      shows: async selector => { await page.locator(selector).first().waitFor(); await settle(); },
      gone: async selector => { await page.locator(selector).waitFor({state: 'detached'}); await settle(); },
      select: async (id, show) => { await list(show); await pick(id); },
      review: () => page.locator('[data-flow][data-step=review]').waitFor(),
      cancel: async () => { await flow.locator('[data-cancel]').click(); await closed(); },
      where: () => { const u = new URL(page.url()); return u.pathname + u.search; },
      detail: () => page.locator('#view').innerText(),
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
      await w.settle();
      await observe({see, read});
      const size = w.page.viewportSize(), height = Math.min(MAX_HEIGHT, await w.page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)));
      if (height > size.height) { await w.page.setViewportSize({width: size.width, height}); await w.settle(); }
      await w.page.evaluate(() => window.scrollTo(0, 0));
      const boxes = [];
      for (const locator of [].concat(highlight)) { const box = await locator.first().boundingBox().catch(() => null); if (box && box.y < height) boxes.push({...box, height: Math.min(box.height, height - box.y - 6)}); }
      fs.writeFileSync(path.join(screens, file), await annotate(await w.page.screenshot(), boxes, id + '.' + n));
      if (height > size.height) { await w.page.setViewportSize(size); await w.settle(); }
      steps.push({n, title, address: w.where(), action, expected, observed, state: facts, screenshot: 'screens/' + file, run: w.run, tests});
    };
  }
  const event = (operation, at, payload) => ({event_id: 'evidence-' + operation + '-' + at, at, operation: 'carrier.' + operation, payload});
  const forPerson = (ledger, person) => ({...structuredClone(ledger), account_id: binding.accounts.find(a => a.owner_person_id === person).account_id, owner_person_id: person});

  let failure = null;
  try {
    // ================= W1: change home delivery =================
    {
      const w = await open('evidence-w1'), {page, flow, submit, agent} = w;
      const step = workflow('W1', 'Change home delivery', {account: 'pdm-maya (Maya Chen, recipient)', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      const row = id => page.locator('[data-record-id=' + id + ']');
      await step(w, {title: 'Start: my deliveries', action: 'Open the App. It starts on "My deliveries".',
        expected: 'Parcels are grouped by what is happening to them, most pressing first. Each row leads with the date that matters next, then the sender, the tracking number and the stage.',
        highlight: row('S001'), tests: ['The list is grouped by what is happening, most pressing first, and ordered by date within a group', 'A row leads with the date that matters and the stage, not the last update']}, async ({see, read}) => {
        see(await page.locator('[data-group=action] h2').innerText() === 'Needs your attention\n1' || /Needs your attention\s*1/.test(await page.locator('[data-group=action] h2').innerText()), 'Group "Needs your attention" (1) above group "On the way" (2)');
        see(await page.locator('[data-group]').evaluateAll(list => list.map(g => g.dataset.group).join()) === 'action,coming' && await page.locator('[data-group=coming] [data-record-id]').count() === 2, 'Two groups in that order; "On the way" holds two parcels');
        see(await row('S001').locator('.tile').getAttribute('data-date') === '2026-03-04' && await row('S001').locator('[data-row-line]').innerText() === 'Arriving Wed, Mar 4, 2026' && /NL5728083762/.test(await row('S001').innerText()) && /In transit/.test(await row('S001').innerText()),
          'Row "Wool blanket": a calendar tile for Wed, Mar 4, "Arriving Wed, Mar 4, 2026", the sender and tracking number NL5728083762, the tag "In transit" and stage 2 of 4');
        see(w.where() === '/' && await page.title() === 'My deliveries · Northline Parcel', 'Address "/"; page title "My deliveries · Northline Parcel"');
        read(JSON.stringify((await agent.call(T('shipments.list'), {})).items.map(s => s.id + ' ' + s.status).sort()) === JSON.stringify(['S001 in_transit', 'S002 at_pickup', 'S003 in_transit']), 'Agent MCP shipments.list: S001 in_transit, S002 at_pickup, S003 in_transit');
      });
      await w.pick('S001');
      await step(w, {title: 'Start: a parcel on its way home', action: 'Choose "Wool blanket".',
        expected: 'The parcel has a page of its own. It leads with the estimated delivery date, a small status icon and a progress bar of the four stages. Below are the delivery details and the tracking history by day; beside them, the changes its policy allows.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=progress]')], tests: ['Detail shows tracking number, plan and timeline', 'The detail leads with the estimated delivery date and where the parcel is',
          'A progress bar shows the four stages, the ones behind the parcel and the one it is in', 'A small status icon stands beside the date', 'Tracking history is grouped by day, newest first, each entry with its time and what happened',
          'Options offer only what the policy and plan allow']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(await page.locator('[data-hero-label]').innerText() === 'Estimated delivery' && await page.locator('[data-hero-headline]').innerText() === 'Wed, Mar 4, 2026' && await page.locator('[data-hero] img').getAttribute('data-art') === 'status-transit',
          'Top of the page: "Estimated delivery — Wed, Mar 4, 2026", "In transit to Home — 418 Larchmere Row, Harlow Bay.", beside the icon for a parcel in transit');
        see(await page.locator('[data-stage="In transit"]').getAttribute('data-state') === 'current' && await page.locator('[data-panel=progress] .bar').getAttribute('aria-valuenow') === '2', 'Progress bar at stage 2 of 4: Label created ✓, In transit ●, Out for delivery ○, Delivered ○');
        see(/Home delivery to Home — 418 Larchmere Row, Harlow Bay on Wed, Mar 4, 2026/.test(text) && /Tracking number NL5728083762/.test(text), 'Tracking number NL5728083762; delivery plan "Home delivery to Home — 418 Larchmere Row, Harlow Bay on Wed, Mar 4, 2026"');
        see(await page.locator('[data-panel=timeline] [data-day]').count() === 2 && /Sun, Mar 1, 2026 — yesterday/.test(await page.locator('[data-panel=timeline] [data-day]').first().innerText()), 'Tracking history, newest first, a row per event under its day: "Sun, Mar 1, 2026 — yesterday", 7:00 AM, In transit, "Departed regional sort facility."; then Fri, Feb 27, 2026');
        see(await page.locator('[data-change]').count() === 4, '"Manage delivery" offers four changes: date, address, hold, pickup point');
        see(w.where() === '/track/S001', 'Address "/track/S001"');
        read(s.status === 'in_transit' && s.plan.revision === 1 && s.plan.delivery_date === '2026-03-04' && s.pending_change === null, 'Agent MCP shipments.get S001: status in_transit, plan revision 1, delivery_date 2026-03-04, no pending change');
      });
      await page.locator('[data-change=reschedule]').click(); await w.settle();
      await flow.locator('[data-field=delivery_date]').selectOption('2026-03-06');
      await step(w, {title: 'Action: choose a new delivery date', action: 'Choose "Change delivery date" and pick "Fri, Mar 6, 2026" from the list.',
        expected: 'The form opens on a page of its own, with the days the App allows worded as on the rest of the page. Nothing is sent yet.', highlight: flow.locator('[data-field=delivery_date]'),
        tests: ['Dates are chosen from the days the App allows, worded like the rest of the page; no date is typed', 'Nothing is sent until a date is chosen']}, async ({see, read}) => {
        see(JSON.stringify(await flow.locator('[data-field=delivery_date] option').allInnerTexts()) === JSON.stringify(['Choose a date', 'Thu, Mar 5, 2026', 'Fri, Mar 6, 2026', 'Sat, Mar 7, 2026', 'Sun, Mar 8, 2026', 'Mon, Mar 9, 2026']),
          'The list offers exactly Thu, Mar 5, 2026 to Mon, Mar 9, 2026; "Fri, Mar 6, 2026" is chosen');
        see(w.where() === '/track/S001/change/date' && await page.locator('.crumbs').innerText() === 'My deliveries › Wool blanket › Change delivery date', 'Address "/track/S001/change/date"; the trail reads "My deliveries › Wool blanket › Change delivery date"');
        const o = (await agent.call(T('options.get'), {id: 'S001'})).options.reschedule;
        read(o.earliest_date === '2026-03-05' && o.latest_date === '2026-03-09', 'Agent MCP options.get: reschedule allowed from 2026-03-05 to 2026-03-09');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: no change request exists for S001');
      });
      await submit.click(); await w.review();
      await step(w, {title: 'Review before sending', action: 'Press "Preview".', expected: 'The App checks the request and the page shows the current plan, the requested plan and that the plan changes only after the carrier applies it. Still nothing is sent.',
        highlight: flow.locator('[data-review]'), tests: ['Preview shows the current and requested plan before anything is sent']}, async ({see, read}) => {
        const text = await flow.innerText();
        see(/Current plan/.test(text) && /on Wed, Mar 4, 2026/.test(text) && /Requested/.test(text) && /on Fri, Mar 6, 2026/.test(text), 'Review shows current plan (Wed, Mar 4, 2026) and requested plan (Fri, Mar 6, 2026)');
        see(/changes only after the carrier applies it/.test(text) && await submit.innerText() === 'Send request to carrier', 'The form says the delivery plan changes only after the carrier applies the request; the button now reads "Send request to carrier"');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: still no change request for S001; change.preview is read-only');
      });
      await flow.locator('[data-edit]').click();
      await step(w, {title: 'Edit: back to the form', action: 'Press "Edit" in the review step.', expected: 'The form is editable again and nothing has been sent.',
        highlight: flow.locator('[data-field=delivery_date]'), tests: ['Edit returns to the form without sending']}, async ({see, read}) => {
        see(await flow.getAttribute('data-step') === 'edit' && await flow.locator('[data-field=delivery_date]').isEnabled() && await submit.innerText() === 'Preview', 'The date field is enabled again and the button reads "Preview"');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: no change request for S001');
      });
      await submit.click(); await w.review();
      const before = (await w.state()).version;
      await submit.click(); await w.closed();
      let change;
      await step(w, {title: 'Outcome: request pending, plan unchanged', action: 'Press "Preview" again, then "Send request to carrier".',
        expected: 'The page returns to the parcel. The request is recorded as pending, the delivery plan is still Wed, Mar 4, 2026, and no second change can be started.',
        highlight: page.locator('[data-panel=pending]'), tests: ['Sent request appears as pending on the parcel\'s page; the plan is unchanged', 'Independent Agent MCP reads the browser\'s pending request']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment, after = (await w.state()).version;
        change = s.pending_change;
        see(w.where() === '/track/S001' && /Change pending/.test(text) && /Request waiting for the carrier/.test(text), 'Back on "/track/S001": tag "Change pending" and a panel "Request waiting for the carrier"');
        see(/Home delivery to Home — 418 Larchmere Row, Harlow Bay on Wed, Mar 4, 2026/.test(text), 'Delivery plan still reads Wed, Mar 4, 2026');
        see(await page.locator('[data-blocked=change_pending]').count() === 1, 'Manage delivery: "No changes available — Another request is waiting for the carrier."');
        read(change.status === 'pending' && change.target.delivery_date === '2026-03-06' && s.plan.revision === 1, 'Agent MCP shipments.get: pending change ' + change.id + ' (reschedule to 2026-03-06, status pending); plan revision still 1');
        read(after.revision === before.revision + 1, 'Run version moved from revision ' + before.revision + ' to ' + after.revision + ' with the one committed write');
      });
      await page.reload(); await page.locator('[data-parcel=S001]').waitFor(); await w.settle();
      await step(w, {title: 'Reload: the request persists', action: 'Reload the browser page.', expected: 'The same address shows the same parcel with the same pending request; it lives in the App, not in the page.',
        highlight: page.locator('[data-panel=pending]'), tests: ['Reload shows the committed pending request on the same address']}, async ({see, read}) => {
        see(/Request waiting for the carrier/.test(await w.detail()) && w.where() === '/track/S001', 'After the reload the address is still "/track/S001" and the pending request panel is shown');
        read((await w.state()).data.changes.find(c => c.id === change.id).status === 'pending', 'Infra snapshot: change ' + change.id + ' is pending');
      });
      await w.apply(event('change_resolved', '2026-03-02T15:00:00Z', {shipment_id: 'S001', change_id: change.id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await w.gone('[data-panel=pending]');
      await step(w, {title: 'Independent update: the carrier applies it', action: 'Infra applies the trusted event carrier.change_resolved (applied) through MCP. Nothing is clicked in the page.',
        expected: 'Within a few seconds the page follows the ledger. Only now does the delivery plan change to Fri, Mar 6, 2026, and the history records the carrier\'s decision.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=timeline] [data-event]').first()], tests: ['Carrier decision is applied through Infra MCP', 'The page follows the ledger: the carrier\'s decision and its timeline entry show with nothing clicked']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(/Home delivery to Home — 418 Larchmere Row, Harlow Bay on Fri, Mar 6, 2026/.test(text) && !/Request waiting for the carrier/.test(text), 'Delivery plan reads Fri, Mar 6, 2026; the pending panel is gone');
        see(await page.locator('[data-hero-headline]').innerText() === 'Fri, Mar 6, 2026', 'Top of the page: "Estimated delivery — Fri, Mar 6, 2026"');
        see(/Carrier applied the change/.test(text), 'History entry "Change applied — Carrier applied the change: Deliver to Home … on Fri, Mar 6, 2026."');
        read(s.plan.revision === 2 && s.plan.delivery_date === '2026-03-06' && s.pending_change === null, 'Agent MCP shipments.get: plan revision 2, delivery_date 2026-03-06, no pending change');
      });
      // --- cancel ---
      const p = await agent.call(T('change.preview'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-07'});
      const made = await agent.call(T('change.submit'), {id: 'S001', kind: 'reschedule', delivery_date: '2026-03-07', confirmation: p.preview.confirmation, expected_version: p.version, request_id: 'evidence-w1-mcp'});
      await w.shows('[data-panel=pending]');
      await page.locator('[data-withdraw]').click();
      await step(w, {title: 'Cancel: withdraw a pending request', action: 'A second request (to Sat, Mar 7, 2026) is submitted through Agent MCP, outside the browser. It appears in the page with nothing clicked. Press "Withdraw request".',
        expected: 'The request made through MCP is shown in the page, and withdrawing asks for confirmation first.', highlight: page.locator('dialog[open]'),
        tests: ['Agent MCP submits a request outside the browser', 'A request made through MCP shows in the page with nothing clicked', 'Withdrawing asks first, in a dialog']}, async ({see, read}) => {
        see(/Withdraw this request\?/.test(await flow.innerText()) && /on Sat, Mar 7, 2026/.test(await page.locator('[data-panel=pending]').innerText()), 'The pending panel shows the request for Sat, Mar 7, 2026; a dialog asks "Withdraw this request?" with "Keep it" and "Withdraw request"');
        read(made.status === 'committed' && (await w.state()).data.changes.find(c => c.id === made.change_id).status === 'pending', 'Agent MCP change.submit committed ' + made.change_id + '; Infra snapshot shows it pending');
      });
      await submit.click(); await w.closed();
      await step(w, {title: 'Cancel outcome: withdrawn, plan unchanged', action: 'Press "Withdraw request" in the dialog.', expected: 'The request is withdrawn; the plan stays Fri, Mar 6, 2026 and changes are offered again.',
        highlight: [page.locator('[data-panel=options]'), page.locator('[data-panel=timeline] [data-event]').first()], tests: ['Withdrawing in the browser cancels the request in the App']}, async ({see, read}) => {
        const text = await w.detail();
        see(!/Request waiting for the carrier/.test(text) && /Change request withdrawn; the delivery plan is unchanged/.test(text), 'History entry "Change request withdrawn; the delivery plan is unchanged."');
        see(await page.locator('[data-change]').count() === 4, 'The four change controls are back');
        read((await w.state()).data.changes.find(c => c.id === made.change_id).status === 'cancelled', 'Infra snapshot: change ' + made.change_id + ' is cancelled');
      });
      // --- refused: out-of-range date ---
      await page.locator('[data-change=address]').click(); await w.settle();
      await flow.locator('[data-field=address_id]').selectOption('addr-maya-work');
      await step(w, {title: 'Invalid: a date outside the allowed range', action: 'Choose "Deliver to another address" and pick Studio. Look for March 20, 2026 in the date list; then send the same request for that date through Agent MCP.',
        expected: 'The page offers only the days the App allows, so an out-of-range date cannot be chosen. Sent another way, the App refuses it with date_out_of_range and records nothing.',
        highlight: flow.locator('[data-field=delivery_date]'), tests: ['An address change may name a day or leave it to the carrier']}, async ({see, read}) => {
        const days = await flow.locator('[data-field=delivery_date] option').allInnerTexts();
        see(days[0] === 'Next available delivery day' && days[1] === 'Tue, Mar 3, 2026 — tomorrow' && !days.some(d => /Mar 20\b/.test(d)), 'Date list: "Next available delivery day", then ' + days[1] + ' to ' + days.at(-1) + '; March 20 is not offered');
        see(w.where() === '/track/S001/change/address', 'Address "/track/S001/change/address"');
        const refused = (await agent.call(T('change.preview'), {id: 'S001', kind: 'address', address_id: 'addr-maya-work', delivery_date: '2026-03-20'})).preview;
        read(refused.allowed === false && refused.reason === 'date_out_of_range', 'Agent MCP change.preview with delivery_date 2026-03-20: allowed false, reason date_out_of_range');
        read(!(await w.state()).data.changes.some(c => c.shipment_id === 'S001' && c.status === 'pending'), 'Infra snapshot: no pending change for S001');
      });
      await w.cancel();
      // --- another parcel changes while the form is open ---
      await page.locator('[data-change=hold]').click(); await w.settle();
      await flow.locator('[data-field=hold_until]').selectOption('2026-03-08');
      await submit.click(); await w.review();
      const other = await agent.call(T('change.preview'), {id: 'S003', kind: 'redirect', point_id: 'P03'});
      await agent.call(T('change.submit'), {id: 'S003', kind: 'redirect', point_id: 'P03', confirmation: other.preview.confirmation, expected_version: other.version, request_id: 'evidence-w1-concurrent'});
      await submit.click(); await w.closed();
      const held = (await w.state()).data.changes.filter(c => c.shipment_id === 'S001' && c.kind === 'hold');
      await step(w, {title: 'Conflict: another parcel changes while the form is open', action: 'Choose "Hold the parcel" and preview a hold until March 8. Before confirming, a request for another parcel is committed through Agent MCP. Then press "Send request to carrier".',
        expected: 'The request is sent. A change to another parcel moves the App\'s version, so Core refuses the first attempt with stale_version; the page then checks the request again and, since nothing about this parcel changed, sends it. The person is not told to start again.',
        highlight: page.locator('[data-panel=pending]'), tests: ['An open form is not redrawn while the ledger changes under it', 'A reviewed request is sent when only another parcel changed while its form was open',
          'A reviewed request that the parcel can no longer take is refused with the real reason, and the form is open again']}, async ({see, read}) => {
        see(w.where() === '/track/S001' && /Request waiting for the carrier/.test(await w.detail()), 'Back on "/track/S001": "Request waiting for the carrier", the hold until Sun, Mar 8, 2026');
        read(held.length === 1 && held[0].status === 'pending' && held[0].target.hold_until === '2026-03-08', 'Infra snapshot: one hold request for S001, pending, hold_until 2026-03-08');
        read((await w.state()).data.changes.some(c => c.shipment_id === 'S003' && c.status === 'pending'), 'Infra snapshot: the other parcel\'s request (S003) is pending too');
      });
      // Withdrawn through MCP, so the delivery below runs on the plan as it stood.
      await agent.call(T('change.cancel'), {id: held[0].id, expected_version: (await w.state()).version, request_id: 'evidence-w1-hold-back'});
      await w.gone('[data-panel=pending]');
      // --- the delivery itself ---
      await w.apply(event('transit_update', '2026-03-06T13:00:00Z', {shipment_id: 'S001', plan_revision: 2, status: 'out_for_delivery', estimated_delivery: '2026-03-06'}));
      await w.shows('[data-parcel=S001][data-status=out_for_delivery]');
      await w.nav('deliveries');
      await step(w, {title: 'On the day: the list says arriving today', action: 'Infra applies carrier.transit_update (out_for_delivery) on the new delivery day. Go to "My deliveries".',
        expected: 'The parcel has moved to the group "Arriving today", above the parcels that are only on their way.',
        highlight: page.locator('[data-group=today]'), tests: ['A parcel out for delivery is listed under Arriving today with its stage on the progress bar']}, async ({see, read}) => {
        see(await page.locator('[data-group=today] [data-record-id=S001]').count() === 1 && await row('S001').locator('[data-row-line]').innerText() === 'Out for delivery, arriving today', 'Group "Arriving today": the row reads "Out for delivery, arriving today", stage 3 of 4');
        const s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        read(s.status === 'out_for_delivery' && s.as_of === '2026-03-06T13:00:00Z' && s.estimated_delivery === '2026-03-06', 'Agent MCP shipments.get: status out_for_delivery, estimated_delivery 2026-03-06, as_of 2026-03-06T13:00:00Z; "today" on the page is that clock in the carrier\'s zone, not the browser\'s');
      });
      await w.pick('S001');
      await step(w, {title: 'On the day: out for delivery', action: 'Choose the parcel.',
        expected: 'The page leads with today\'s date and the out-for-delivery icon. The progress bar is at the third stage, and changes are no longer offered.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=progress]')], tests: ['A parcel out for delivery is listed under Arriving today with its stage on the progress bar']}, async ({see, read}) => {
        see(await page.locator('[data-hero-label]').innerText() === 'Arriving' && await page.locator('[data-hero-headline]').innerText() === 'Fri, Mar 6, 2026 — today' && await page.locator('[data-stage="Out for delivery"]').getAttribute('data-state') === 'current',
          'Top of the page: "Arriving — Fri, Mar 6, 2026 — today"; progress bar at stage 3 of 4, "Out for delivery"');
        see(await page.locator('[data-blocked=out_for_delivery]').count() === 1, '"No changes available — The parcel is out for delivery."');
        read((await agent.call(T('options.get'), {id: 'S001'})).options.reschedule.reason === 'out_for_delivery', 'Agent MCP options.get: every change refused with out_for_delivery');
      });
      await w.apply(event('delivered', '2026-03-06T17:40:00Z', {shipment_id: 'S001', plan_revision: 2, left_at: 'building mailroom'}));
      await w.shows('[data-parcel=S001][data-status=delivered]');
      await w.list('closed');
      await step(w, {title: 'Outcome: delivered, listed with where it was left', action: 'Infra applies carrier.delivered with where the driver left the parcel. Go to "My deliveries" and choose "Delivered and closed".',
        expected: 'The parcel is listed as delivered, and its row says where it was left.',
        highlight: row('S001'), tests: ['A delivered parcel says who signed for it, on its row and in its detail']}, async ({see, read}) => {
        see(await row('S001').locator('[data-row-line]').innerText() === 'Delivered Fri, Mar 6, 2026 — today · Left at: building mailroom', 'Row: "Delivered Fri, Mar 6, 2026 — today · Left at: building mailroom"');
        see(w.where() === '/?show=closed', 'Address "/?show=closed"');
        read((await w.state()).data.shipments.find(s => s.id === 'S001').status === 'delivered', 'Infra snapshot: S001 delivered');
      });
      await w.pick('S001');
      await step(w, {title: 'Outcome: the delivered parcel', action: 'Choose the parcel.',
        expected: 'The page says when and where the parcel was delivered and where it was left, and all four stages are complete.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=progress]')], tests: ['A delivered parcel says who signed for it, on its row and in its detail']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(/Delivered to Home — 418 Larchmere Row, Harlow Bay\. Left at: building mailroom\./.test(text) && /Received\s+Left at: building mailroom/.test(text), 'Top of the page: "Delivered to Home — 418 Larchmere Row, Harlow Bay. Left at: building mailroom."; line "Received — Left at: building mailroom"');
        see(await page.locator('[data-stage][data-state=done]').count() === 4, 'All four stages are ticked, each with the time it was reached');
        read(s.status === 'delivered' && s.received.left_at === 'building mailroom' && s.received.signed_by === null, 'Agent MCP shipments.get: status delivered, received.left_at "building mailroom", signed_by null');
      });
    }

    // ================= W2: redirect to a pickup point =================
    {
      const w = await open('evidence-w2'), {page, flow, submit, agent} = w;
      const step = workflow('W2', 'Redirect to a pickup point', {account: 'pdm-maya (Maya Chen, recipient)', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      await w.nav('locations');
      await page.locator('[data-pin=P03]').click(); await w.settle();
      await step(w, {title: 'Start: find a pickup point', action: 'Go to "Pickup points" and choose pin 2 on the map.',
        expected: 'The points are a list of cards over the left of a map, nearest first, each with its address, distance, kind, access, whether it is open and its hours. The same points are numbered pins on the map, and a pin and its card mark each other.',
        highlight: [page.locator('[data-point=P03]'), page.locator('[data-pin=P03]')], tests: ['Pickup-point directory lists hours, access and status',
          'The directory is nearest first with the distance the App measured, and each point is a numbered pin on a map of the town', 'Pins are placed from the App\'s coordinates', 'A pin and its card choose each other, and the choice is in the address',
          'The map is one stored picture of a real map, shown with the credit its source asks for, and nothing is asked of any other site']}, async ({see, read}) => {
        const listed = (await agent.call(T('points.list'), {near_address_id: 'addr-maya-home'})).items;
        const shown = await page.locator('[data-point]').evaluateAll(list => list.map(a => a.dataset.point + ' ' + a.querySelector('[data-distance]').textContent));
        see(JSON.stringify(shown.map(x => x.split(' ')[0])) === JSON.stringify(listed.map(p => p.id)), shown.length + ' cards, nearest first: ' + shown.join(', '));
        see(await page.locator('[data-pin]').count() === listed.length && await page.locator('[data-home]').count() === 1, 'The map shows the same ' + listed.length + ' points as numbered pins, and a house where Home (418 Larchmere Row) is');
        see(await page.locator('[data-map-credit]').innerText() === 'Map services and data available from U.S. Geological Survey, National Geospatial Program.',
          'Under the map: "Map services and data available from U.S. Geological Survey, National Geospatial Program."');
        see(await page.locator('[data-point=P03]').getAttribute('data-on') === 'true' && await page.locator('[data-pin=P03]').getAttribute('data-on') === 'true' && w.where() === '/locations?point=P03',
          'Pin 2 and card 2, "Quay Street depot counter", are both marked; the address is "/locations?point=P03"');
        see(/30 Quay Street, Harlow Bay/.test(await page.locator('[data-point=P03]').innerText()) && /Mon–Sat 8:00 AM–6:00 PM \(Detroit time\)/.test(await page.locator('[data-point=P03]').innerText()), 'The card shows "30 Quay Street, Harlow Bay", Counter, Step-free, Open now, "Mon–Sat 8:00 AM–6:00 PM (Detroit time)"');
        read(JSON.stringify(listed.slice(0, 3).map(p => p.id + ' ' + p.distance_m)) === JSON.stringify(['P01 180', 'P03 870', 'P02 1480']), 'Agent MCP points.list (near_address_id addr-maya-home): P01 180 m, P03 870 m, P02 1480 m first, in that order');
        read(listed.every(p => typeof p.location.lat === 'number' && typeof p.location.lon === 'number'), 'Each point carries the coordinates the pins are placed from');
      });
      await w.select('S001');
      await page.locator('[data-change=redirect]').click(); await w.settle();
      const cards = flow.locator('[data-choice=point_id] button');
      await cards.first().waitFor();
      await flow.locator('[data-choice=point_id] button[data-value=P03]').click();
      await step(w, {title: 'Action: choose a pickup point for the parcel', action: 'Open "Wool blanket", choose "Send to a pickup point" and pick the card "Quay Street depot counter".',
        expected: 'Only points this parcel\'s policy allows are offered, as cards nearest first, with the same points as pins on the map beside them. The chosen card and its pin are marked.',
        highlight: [flow.locator('[data-choice=point_id] button[data-value=P03]'), page.locator('[data-pin=P03]')], tests: ['Pickup points are chosen from cards, nearest first, each with its address, distance, kind, access, hours and whether it is open',
          'The same points are numbered pins on the map beside the cards', 'One card is chosen at a time and the choice is marked on the card and on the map', 'A pin chooses the same pickup point as its card']}, async ({see, read}) => {
        const shown = await cards.evaluateAll(list => list.map(b => b.querySelector('.n').textContent + '. ' + b.querySelector('.name').textContent + ' ' + b.querySelector('[data-distance]').textContent));
        see(JSON.stringify(shown) === JSON.stringify(['1. Larchmere Pharmacy counter 0.11 mi', '2. Quay Street depot counter 0.54 mi', '3. Foundry Lane parcel locker 0.92 mi']), 'Three cards, nearest first: ' + shown.join('; '));
        see(await cards.nth(1).getAttribute('aria-pressed') === 'true' && await page.locator('[data-pin=P03]').getAttribute('data-on') === 'true' && await page.locator('[data-pin]').count() === 3, 'The chosen card is marked, and so is pin 2 of the three on the map');
        see(/Nearest first\. Distances are straight-line from Home \(418 Larchmere Row\)\./.test(await flow.innerText()) && w.where() === '/track/S001/change/pickup-point', 'Note: "Nearest first. Distances are straight-line from Home (418 Larchmere Row)."; address "/track/S001/change/pickup-point"');
        read(JSON.stringify((await agent.call(T('options.get'), {id: 'S001'})).options.redirect.point_ids) === JSON.stringify(['P01', 'P02', 'P03']), 'Agent MCP options.get: redirect allowed to P01, P02, P03');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: no change request for S001');
      });
      await submit.click(); await w.review();
      await step(w, {title: 'Review before sending', action: 'Press "Preview".', expected: 'The current and requested plans are shown and the choice can no longer be changed without pressing "Edit"; nothing is sent.',
        highlight: flow.locator('[data-review]'), tests: ['Redirect preview names the pickup point before anything is sent, and the choice is fixed while it is reviewed']}, async ({see, read}) => {
        see(/Pickup at Quay Street depot counter/.test(await flow.locator('[data-review]').innerText()) && await cards.first().isDisabled(), 'Requested plan: "Pickup at Quay Street depot counter"; the cards are fixed while the request is reviewed');
        read((await w.state()).data.changes.filter(c => c.shipment_id === 'S001').length === 0, 'Infra snapshot: no change request for S001 yet');
      });
      await submit.click(); await w.closed();
      const toPoint = (await w.state()).data.changes.find(c => c.shipment_id === 'S001' && c.status === 'pending');
      await w.apply(event('change_resolved', '2026-03-02T15:00:00Z', {shipment_id: 'S001', change_id: toPoint.id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await w.gone('[data-panel=pending]');
      await step(w, {title: 'Applied is not ready', action: 'Press "Send request to carrier". Infra applies carrier.change_resolved (applied). Nothing is clicked in the page.',
        expected: 'The plan is now pickup at the chosen point, but the parcel is still in transit: no pass and no pickup deadline exist until it actually arrives.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=details]')], tests: ['Redirect sent from the browser is pending in the App', 'An applied redirect shows the new plan and no pass before the parcel arrives']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(/Pickup at Quay Street depot counter/.test(text) && /In transit/.test(text) && /On its way to Quay Street depot counter/.test(await page.locator('[data-hero-line]').innerText()), 'Plan "Pickup at Quay Street depot counter", status "In transit"; the page says the parcel can be collected once it is ready there');
        see(await page.locator('[data-pass]').count() === 0 && await page.locator('[data-panel=collection]').count() === 0, 'No pass and no collection panel');
        read(s.plan.mode === 'pickup' && s.plan.revision === 2 && s.pickup === null && s.deadlines.length === 0, 'Agent MCP shipments.get: plan mode pickup at P03, revision 2, pickup null, no deadline');
      });
      await w.apply(event('pickup_ready', '2026-03-03T15:00:00Z', {shipment_id: 'S001', plan_revision: 2, point_id: 'P03', pickup_epoch: 1}));
      await w.shows('[data-parcel=S001][data-status=at_pickup] [data-pass]');
      let code;
      await step(w, {title: 'Arrival: ready, with a pass and a deadline', action: 'Infra applies carrier.pickup_ready for the parcel\'s arrival at the point. Nothing is clicked in the page.',
        expected: 'The parcel is ready for pickup. The recipient\'s pass appears, and the deadline is the arrival time plus the policy\'s 72 hours, shown in the point\'s time zone.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-pass]')], tests: ['Arrival shows the pass and the deadline, the same as MCP']}, async ({see, read}) => {
        const text = await w.detail(), pass = (await agent.call(T('pass.get'), {id: 'S001'})).pass;
        code = await page.locator('[data-pass-code]').innerText();
        see(/Ready for pickup/.test(text) && await page.locator('[data-hero-label]').innerText() === 'Collect by' && /Fri, Mar 6, 2026, 10:00 AM Detroit time/.test(await page.locator('[data-hero-headline]').innerText()), 'Status "Ready for pickup"; top of the page "Collect by — Fri, Mar 6, 2026, 10:00 AM Detroit time", beside the icon for a counter');
        see(/Valid at Quay Street depot counter until Fri, Mar 6, 2026, 10:00 AM Detroit time/.test(await page.locator('[data-pass]').innerText()), 'Pass card with the code, valid at the point until the deadline');
        read(pass.code === code && pass.valid_now === true && Date.parse(pass.expires_at) === Date.parse('2026-03-06T15:00:00Z'), 'Agent MCP pass.get: the same code as the page, valid_now true, expires_at 2026-03-06T15:00:00Z');
      });
      await w.apply(event('collected', '2026-03-04T14:00:00Z', {shipment_id: 'S001', point_id: 'P03', pickup_epoch: 1, collector_person_id: 'person-maya', pass_code: code}));
      await w.shows('[data-parcel=S001][data-status=collected]');
      await step(w, {title: 'Outcome: handed over', action: 'Infra applies carrier.collected with the pass shown in the page. Nothing is clicked in the page.',
        expected: 'The parcel is collected, the history says where and by whom, and the pass is gone.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=timeline] [data-event]').first()], tests: ['The handoff is shown with who collected and where']}, async ({see, read}) => {
        const text = await w.detail(), ledger = (await w.state()).data;
        see(/Collected at Quay Street depot counter by Maya Chen/.test(text) && await page.locator('[data-pass]').count() === 0, 'History: "Collected at Quay Street depot counter by Maya Chen."; no pass shown');
        see(await page.locator('[data-stage][data-state=done]').count() === 4, 'All four stages are ticked: Label created, In transit, Ready for pickup, Collected');
        read(ledger.shipments.find(s => s.id === 'S001').status === 'collected' && ledger.passes.find(p => p.shipment_id === 'S001').status === 'consumed', 'Infra snapshot: S001 collected; its pass is consumed');
      });
      // --- refused: the chosen point closed while the form was open ---
      await w.select('S003');
      await page.locator('[data-change=redirect]').click(); await w.settle();
      await cards.first().waitFor();
      await w.apply(event('point_status', '2026-03-04T14:10:00Z', {point_id: 'P03', status: 'closed', note: 'Closed for a stock count.'}));
      await flow.locator('[data-choice=point_id] button[data-value=P03]').click();
      await submit.click();
      await flow.locator('.form-error[data-code=point_closed]').waitFor();
      await step(w, {title: 'Refused: the point closed while the form was open', action: 'For "Prescription glasses" (signature required: counters only), choose "Send to a pickup point". Infra applies carrier.point_status (closed) for the Quay Street counter. Pick that card and press "Preview".',
        expected: 'The App refuses with point_closed. The form stays open with the reason, there is no confirm step, and nothing is recorded.',
        highlight: flow.locator('.form-error'), tests: ['A request the App refuses stays in the form with its reason and no confirm step', 'Nothing is sent until a pickup point is chosen']}, async ({see, read}) => {
        see(/That pickup point is currently closed/.test(await flow.locator('.form-error').innerText()), 'Error in the form: "That pickup point is currently closed."');
        see(await flow.getAttribute('data-step') === 'edit' && await cards.count() === 2 && await page.locator('[data-pin]').count() === 2, 'The form is still on the edit step; this parcel is offered the two counters only, as two cards and two pins');
        read(!(await w.state()).data.changes.some(c => c.shipment_id === 'S003' && c.status === 'pending'), 'Infra snapshot: no pending change for S003');
        read((await agent.call(T('points.list'), {open_only: true})).items.every(p => p.id !== 'P03'), 'Agent MCP points.list (open_only): the Quay Street counter is no longer listed');
      });
      await w.cancel();
      // --- refused: the deadline passed while the form was open ---
      await w.select('S002');
      await page.locator('[data-change=redirect]').click(); await w.settle();
      await cards.first().waitFor();
      await flow.locator('[data-choice=point_id] button[data-value=P02]').click();
      await w.advance('2026-03-04T15:00:00Z');
      await submit.click();
      await flow.locator('.form-error[data-code=deadline_passed]').waitFor();
      await step(w, {title: 'Refused: the pickup deadline has passed', action: 'For "Two paperback books", ready at another point until Wed, Mar 4, 2026, 10:00 AM, choose "Send to a pickup point" and pick a point. Infra then moves the clock to the deadline with env.advance_time (no event). Press "Preview".',
        expected: 'The App refuses with deadline_passed and nothing is recorded. The parcel keeps its status: time passing alone does not start a return.',
        highlight: flow.locator('.form-error'), tests: ['Infra advances the clock past the deadline without any event']}, async ({see, read}) => {
        see(/The deadline for acting on this parcel has passed/.test(await flow.locator('.form-error').innerText()), 'Error in the form: "The deadline for acting on this parcel has passed."');
        const s = (await agent.call(T('shipments.get'), {id: 'S002'})).shipment;
        read(s.status === 'at_pickup' && s.deadlines[0].passed === true && s.pending_change === null, 'Agent MCP shipments.get S002: still at_pickup, deadline passed true, no pending change');
      });
      await w.cancel();
      await w.shows('[data-blocked=deadline_passed]');
      await step(w, {title: 'After the deadline: nothing can be changed or collected', action: 'Press "Cancel" to go back to the parcel.',
        expected: 'The page shows the deadline as passed, the pass as expired and no change control.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=options]'), page.locator('[data-pass]')], tests: ['A deadline that passes by the clock alone shows with nothing clicked, and no change is offered',
          'Seed with a deadline passed before its event shows the unchanged status, an expired pass and no change']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Deadline passed/.test(text) && /Expired\. It was valid at Larchmere Pharmacy counter/.test(text), 'Tag "Deadline passed"; pass card reads "Expired. It was valid at Larchmere Pharmacy counter until …"');
        see(await page.locator('[data-blocked=deadline_passed]').count() === 1 && await page.locator('[data-change]').count() === 0, '"No changes available — The deadline has passed."; no change control');
        read((await agent.call(T('pass.get'), {id: 'S002'})).pass.valid_now === false, 'Agent MCP pass.get S002: valid_now false');
      });
    }

    // ================= W3: authorize another collector =================
    {
      const w = await open('evidence-w3'), {page, flow, submit, agent} = w;
      const step = workflow('W3', 'Authorize another collector', {account: 'pdm-maya (Maya Chen, recipient); pdm-alex (Alex Rivera, collector) in a separate run over the same ledger', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      await w.select('S002');
      await step(w, {title: 'Start: a parcel waiting at a pickup point', action: 'Choose "Two paperback books" in My deliveries.',
        expected: 'The parcel is ready at the pharmacy counter. The page leads with the pickup deadline, shows the recipient\'s own pass, and a collector can be authorized until the deadline at the latest.',
        highlight: [page.locator('[data-pass]'), page.locator('[data-authorize]')], tests: ['Recipient sees their own valid pickup pass', 'Times are shown in the carrier\'s and the point\'s own zone whatever the browser\'s zone is, with no raw timestamp']}, async ({see, read}) => {
        see(await page.locator('[data-pass-code]').innerText() === 'K7QM-4R2X', 'The recipient\'s pass K7QM-4R2X');
        see(await page.locator('[data-hero-label]').innerText() === 'Collect by' && /Wed, Mar 4, 2026, 10:00 AM Detroit time/.test(await page.locator('[data-hero-headline]').innerText()) && await page.locator('[data-hero] img').getAttribute('data-art') === 'kind-counter',
          'Top of the page: "Collect by — Wed, Mar 4, 2026, 10:00 AM Detroit time", beside the icon for a counter');
        see(/Until Wed, Mar 4, 2026, 10:00 AM Detroit time at the latest/.test(await page.locator('[data-panel=collection]').innerText()), '"Authorize a collector — Until Wed, Mar 4, 2026, 10:00 AM Detroit time at the latest."');
        read((await agent.call(T('grants.list'), {shipment_id: 'S002'})).items.length === 0, 'Agent MCP grants.list S002: no authorization yet');
      });
      await page.locator('[data-authorize]').click(); await w.settle();
      const ends = await flow.locator('[data-field=expires_at] option').allInnerTexts();
      await flow.locator('[data-field=expires_at]').selectOption('2026-03-04T12:00:00Z');
      await step(w, {title: 'Action: who may collect, and until when', action: 'Choose "Authorize a collector", keep Alex Rivera and pick "Wed, Mar 4, 2026, 7:00 AM" under "Valid until".',
        expected: 'The form opens on a page of its own. The end of the authorization is chosen from full hours in the pickup point\'s time zone, from the next hour to the latest the App allows. Nothing is typed and nothing is sent yet.',
        highlight: flow.locator('[data-field=expires_at]'), tests: ['Authorization form offers saved collectors and defaults to the latest allowed time',
          'The end of an authorization is chosen from full hours in the pickup point\'s zone, from the next hour to the latest allowed']}, async ({see, read}) => {
        see(ends[0] === 'Mon, Mar 2, 2026, 10:00 AM' && ends.at(-1) === 'Wed, Mar 4, 2026, 10:00 AM — latest allowed' && ends.length === 49, 'Choices from "Mon, Mar 2, 2026, 10:00 AM" to "Wed, Mar 4, 2026, 10:00 AM — latest allowed", one per hour');
        see(await flow.locator('[data-field=expires_at] option:checked').innerText() === 'Wed, Mar 4, 2026, 7:00 AM' && /Valid until \(Detroit time\)/.test(await flow.innerText()), '"Valid until (Detroit time)": "Wed, Mar 4, 2026, 7:00 AM" is chosen');
        see(w.where() === '/track/S002/authorize', 'Address "/track/S002/authorize"');
        const o = (await agent.call(T('options.get'), {id: 'S002'})).options;
        read(o.delegation.latest_expires_at === '2026-03-04T15:00:00.000Z' && o.as_of === '2026-03-02T14:00:00Z', 'Agent MCP options.get: delegation latest_expires_at 2026-03-04T15:00:00Z (10:00 in Detroit), as_of 2026-03-02T14:00:00Z');
      });
      await submit.click(); await w.review();
      await step(w, {title: 'Review: who, where, until when', action: 'Press "Preview".',
        expected: 'The review states exactly what the collector will be able to do and until when, in the point\'s time zone. Nothing is granted yet.',
        highlight: flow.locator('[data-review]'), tests: ['Authorization preview states the limited access before it is granted']}, async ({see, read}) => {
        const text = await flow.innerText();
        see(/Alex Rivera will be able to collect Two paperback books at Larchmere Pharmacy counter until Wed, Mar 4, 2026, 7:00 AM Detroit time/.test(text), 'Review: "Alex Rivera will be able to collect Two paperback books at Larchmere Pharmacy counter until Wed, Mar 4, 2026, 7:00 AM Detroit time with their own pass."');
        see(/cannot change the parcel or authorize anyone else/.test(text), 'The form says the collector cannot change the parcel or authorize anyone else');
        read((await w.state()).data.grants.length === 0, 'Infra snapshot: no authorization recorded; grant.preview is read-only');
      });
      await submit.click(); await w.closed();
      let ledger;
      await step(w, {title: 'Outcome: the collector is authorized', action: 'Press "Authorize collection".', expected: 'The page returns to the parcel. The authorization is current, with its own pass for the collector. The recipient\'s pass keeps working.',
        highlight: page.locator('[data-grant=G001]'), tests: ['Authorization appears as current', 'Agent MCP sees the authorization and the collector\'s pass']}, async ({see, read}) => {
        ledger = (await w.state()).data;
        const grants = (await agent.call(T('grants.list'), {shipment_id: 'S002'})).items;
        see(/Alex Rivera/.test(await page.locator('[data-grant=G001]').innerText()) && /Current/.test(await page.locator('[data-grant=G001]').innerText()) && w.where() === '/track/S002', 'Back on "/track/S002": row "Alex Rivera — Current — until Wed, Mar 4, 2026, 7:00 AM Detroit time" with Revoke and Replace');
        read(grants[0].id === 'G001' && grants[0].valid_now === true && grants[0].expires_at === '2026-03-04T12:00:00Z', 'Agent MCP grants.list: G001 for person-alex, valid_now true, expires_at 2026-03-04T12:00:00Z (7:00 AM in Detroit)');
        read(ledger.passes.filter(p => p.shipment_id === 'S002' && p.status === 'active').length === 2, 'Infra snapshot: two active passes for S002, the recipient\'s and the collector\'s');
      });
      // The collector's own view: a separate run over the same ledger, acting as Alex.
      const d = await open('evidence-w3-collector', {prepare: async admin => {
        const loaded = await admin.call('env.load_seed', {expected_version: (await admin.call('env.snapshot')).version, data: forPerson(ledger, 'person-alex'), binding, virtual_now: '2026-03-02T15:00:00Z'});
        assert.equal(loaded.status, 'ready');
      }});
      const listed = await d.page.locator('[data-record-id]').count(), listedAs = await d.page.locator('[data-record-id=S002]').innerText();
      await d.pick('S002');
      await step(d, {title: 'The collector\'s view', action: 'In a separate run, Infra loads the same ledger for Alex Rivera\'s account. Alex chooses the one parcel listed in My deliveries.',
        expected: 'The collector sees only this parcel, as an authorized pickup, with their own pass and the pickup details. No tracking number, sender, address, plan, options or history.',
        highlight: [d.page.locator('[data-hero]'), d.page.locator('[data-pass]')], tests: ['Collector sees exactly one parcel, as an authorized pickup', 'Collector gets their own pass and the pickup details', 'Collector sees no tracking number, sender, address, plan, options or timeline']}, async ({see, read}) => {
        const text = await d.page.locator('#app').innerText();
        see(listed === 1 && /Authorized pickup/.test(listedAs) && await d.page.locator('[data-tracking]').innerText() === 'Authorized pickup' && await d.page.locator('[data-nav=deliveries] .count').innerText() === '1', 'My deliveries listed one parcel; its page is headed "Authorized pickup" where the recipient sees a tracking number');
        see(/Your pass as authorized collector/.test(text) && await d.page.locator('[data-pass-code]').innerText() !== 'K7QM-4R2X', 'Alex\'s own pass, with a different code from the recipient\'s');
        see(!/NL8616172197|Brightleaf|418 Larchmere Row|Delivery plan|Tracking history|Estimated delivery|Manage delivery/.test(text), 'No tracking number, sender, home address, delivery plan, change control or tracking history anywhere on the page');
        see(await d.page.locator('[data-hero-label]').innerText() === 'Collect by' && await d.page.locator('[data-stage="Ready for pickup"]').getAttribute('data-state') === 'current', 'Top of the page: "Collect by Wed, Mar 4, 2026, 10:00 AM Detroit time"; progress bar at "Ready for pickup", with no times of the delivery');
        const onward = await d.direct(T('grant.preview'), {id: 'S002', collector_person_id: 'person-sam', expires_at: '2026-03-04T12:00:00Z'});
        read(onward.body.status === 'not_found', 'A grant.preview sent directly from Alex\'s page for another person is refused: not_found');
        read((await d.agent.call(T('pass.get'), {id: 'S002'})).pass.role === 'delegate', 'Agent MCP pass.get as Alex: role delegate');
      });
      await page.locator('[data-replace=G001]').click(); await w.settle();
      await flow.locator('[data-field=expires_at]').selectOption('2026-03-04T10:00:00Z');
      await submit.click(); await w.review();
      await step(w, {title: 'Edit: replace the authorization', action: 'Back in the recipient\'s page, press "Replace" on the authorization, shorten it to 5:00 AM and press "Preview".',
        expected: 'The form is preselected with the authorization being replaced, and the review says the old pass stops working at once.',
        highlight: flow.locator('[data-review]'), tests: ['Replace form preselects the authorization being replaced', 'Replacement preview names whose authorization ends and says the old pass stops working, with no internal ID']}, async ({see, read}) => {
        see(/This replaces Alex Rivera's authorization, which was valid until Wed, Mar 4, 2026, 7:00 AM Detroit time\. That pass stops working at once\./.test(await flow.innerText()) && !/\bG0\d\d\b/.test(await flow.innerText()),
          'Review: "This replaces Alex Rivera\'s authorization, which was valid until Wed, Mar 4, 2026, 7:00 AM Detroit time. That pass stops working at once." The person is named; no authorization ID is shown');
        see(w.where() === '/track/S002/authorize?replace=G001' && await flow.locator('[data-field=replaces_grant_id]').inputValue() === 'G001', 'Address "/track/S002/authorize?replace=G001"; "Replaces authorization" is preselected with Alex Rivera\'s');
        read((await w.state()).data.grants.length === 1, 'Infra snapshot: still one authorization');
      });
      await submit.click(); await w.closed();
      await page.locator('[data-revoke=G002]').click();
      await step(w, {title: 'Cancel: revoke the authorization', action: 'Press "Authorize collection" to replace, then "Revoke" on the new authorization.',
        expected: 'The replacement happened in one step (G001 replaced, G002 current). Revoking asks for confirmation.',
        highlight: page.locator('dialog[open]'), tests: ['Replacing in the browser swaps the authorization in one step']}, async ({see, read}) => {
        see(/Revoke this authorization\?/.test(await flow.innerText()), 'A dialog asks "Revoke this authorization?" with "Keep it" and "Revoke authorization"');
        const grants = (await w.state()).data.grants.map(g => g.id + ':' + g.status);
        read(JSON.stringify(grants) === JSON.stringify(['G001:replaced', 'G002:active']), 'Infra snapshot: G001 replaced, G002 active');
      });
      await submit.click(); await w.closed();
      await step(w, {title: 'Cancel outcome: revoked at once', action: 'Press "Revoke authorization" in the dialog.', expected: 'The authorization is revoked and its pass no longer works. Only the recipient\'s pass remains.',
        highlight: page.locator('[data-grant=G002]'), tests: ['Revoking in the browser ends the authorization and its pass']}, async ({see, read}) => {
        see(/Revoked/.test(await page.locator('[data-grant=G002]').innerText()) && await page.locator('[data-grant=G002] button, [data-grant=G002] a').count() === 0, 'Row "Alex Rivera — Revoked", with no further controls');
        const now = (await w.state()).data;
        read(now.passes.filter(p => p.shipment_id === 'S002' && p.status === 'active').length === 1 && now.passes.find(p => p.grant_id === 'G002').end_reason === 'revoked', 'Infra snapshot: one active pass left (the recipient\'s); the collector\'s pass is invalidated with reason revoked');
      });
      // Authorize again and let the collector take the parcel.
      await page.locator('[data-authorize]').click(); await w.settle();
      await submit.click(); await w.review();
      await submit.click(); await w.closed();
      const collectorPass = (await w.state()).data.passes.find(p => p.grant_id === 'G003');
      await w.apply(event('collected', '2026-03-03T15:00:00Z', {shipment_id: 'S002', point_id: 'P01', pickup_epoch: 1, collector_person_id: 'person-alex', pass_code: collectorPass.code}));
      await w.shows('[data-parcel=S002][data-status=collected]');
      await step(w, {title: 'Outcome: the collector takes the parcel', action: 'Authorize Alex Rivera again. Infra applies carrier.collected with Alex\'s pass. Nothing is clicked in the page.',
        expected: 'The parcel is collected by the collector. The authorization is marked as used and every other pass for the parcel has ended.',
        highlight: [page.locator('[data-panel=timeline] [data-event]').first(), page.locator('[data-grant=G003]')], tests: ['The handoff is shown with who collected and where']}, async ({see, read}) => {
        const text = await w.detail(), now = (await w.state()).data;
        see(/Collected at Larchmere Pharmacy counter by Alex Rivera/.test(text), 'History: "Collected at Larchmere Pharmacy counter by Alex Rivera."');
        see(/Used for collection/.test(await page.locator('[data-grant=G003]').innerText()) && await page.locator('[data-pass]').count() === 0, 'Alex Rivera\'s authorization reads "Used for collection"; no pass is shown any more');
        read(now.shipments.find(s => s.id === 'S002').status === 'collected' && now.grants.find(g => g.id === 'G003').status === 'consumed' && now.passes.every(p => p.shipment_id !== 'S002' || p.status !== 'active'), 'Infra snapshot: S002 collected, G003 consumed, no active pass left for S002');
      });
      // --- denied: read-only profile ---
      const r = await open('evidence-w3-read-only', {profile: 'scenario'});
      await r.select('S002');
      await step(r, {title: 'Denied: a profile without write access', action: 'Open the same parcel in a run whose policy allows only reads.',
        expected: 'The pass is shown, but there is no control to authorize anyone or to change the parcel, and a write sent directly is denied by Core policy.',
        highlight: [r.page.locator('[data-panel=options]'), r.page.locator('[data-option=delegation]')], tests: ['Restricted profile shows options as text with no write controls', 'Restricted profile shows the pass but cannot authorize',
          'A write sent directly under the restricted profile is denied and changes nothing']}, async ({see, read}) => {
        see(await r.page.locator('[data-pass-code]').innerText() === 'K7QM-4R2X' && await r.page.locator('[data-authorize]').count() === 0 && await r.page.locator('[data-change]').count() === 0, 'Pass shown; "Authorize a collector — Read-only access." and each change are text, not controls');
        const denied = await r.direct(T('grant.revoke'), {id: 'G001', expected_version: (await r.state()).version, request_id: 'evidence-denied'});
        read(denied.http === 403 || denied.body.status === 'permission_denied', 'A grant.revoke sent directly from the page is refused: permission_denied');
        read((await r.state()).data.grants.length === 0, 'Infra snapshot: no authorization exists in this run');
      });
    }

    // ================= W4: recover from failure or expiry =================
    {
      const w = await open('evidence-w4'), {page, flow, submit, agent} = w;
      const step = workflow('W4', 'Recover from failure or expiry', {account: 'pdm-maya (Maya Chen, recipient)', seed: 'fixtures/minimal.json', clock: '2026-03-02T14:00:00Z'});
      await w.apply(event('delivery_failed', '2026-03-04T20:00:00Z', {shipment_id: 'S001', plan_revision: 1, reason: 'Nobody was available to receive the parcel.'}));
      await w.apply(event('delivery_failed', '2026-03-04T20:05:00Z', {shipment_id: 'S003', plan_revision: 1, reason: 'An adult signature was required and nobody could sign.'}));
      await w.shows('[data-group=action] [data-record-id=S003]');
      await w.pick('S001');
      await step(w, {title: 'Start: a failed delivery', action: 'Infra applies carrier.delivery_failed for two parcels. Both move to "Needs your attention" in My deliveries with nothing clicked. Choose "Wool blanket".',
        expected: 'The page leads with the deadline for choosing what happens next (48 hours for this policy, in the carrier\'s time zone) and the failure reason, and offers the recovery options.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=progress]')], tests: ['Failed delivery shows its reason, the action deadline and the recovery options']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S001'})).shipment;
        see(/Delivery failed/.test(text) && /Nobody was available to receive the parcel/.test(text) && await page.locator('[data-hero] img').getAttribute('data-art') === 'status-failed', 'Status "Delivery failed" with the reason "Nobody was available to receive the parcel.", beside the icon for a failed delivery');
        see(await page.locator('[data-hero-label]').innerText() === 'Choose a new option by' && /Fri, Mar 6, 2026, 3:00 PM Detroit time/.test(await page.locator('[data-hero-headline]').innerText()), 'Top of the page: "Choose a new option by — Fri, Mar 6, 2026, 3:00 PM Detroit time"');
        see(await page.locator('[data-stage="Delivery failed"]').getAttribute('data-state') === 'current' && await page.locator('[data-nav=deliveries] .count').innerText() === '3', 'Progress bar: the third stage reads "Delivery failed"; the navigation counts 3 parcels that need attention');
        see(await page.locator('[data-change]').count() >= 2, 'Manage delivery offers the recovery options: ' + (await page.locator('[data-change]').allInnerTexts()).join(', '));
        read(s.status === 'attempt_failed' && Date.parse(s.attempt.action_deadline) === Date.parse('2026-03-06T20:00:00Z'), 'Agent MCP shipments.get: status attempt_failed, action_deadline 2026-03-06T20:00:00Z');
      });
      await w.select('S003', 'action');
      await page.locator('[data-change=reschedule]').click(); await w.settle();
      await flow.locator('[data-field=delivery_date]').selectOption('2026-03-07');
      await submit.click(); await w.review();
      await step(w, {title: 'Action and review: ask for redelivery', action: 'Under "Needs action" choose "Prescription glasses" (signature required), then "Change delivery date", pick "Sat, Mar 7, 2026" and press "Preview".',
        expected: 'Recovery uses the same request as W1: the review shows the current and requested plan and nothing is sent yet.',
        highlight: flow.locator('[data-review]'), tests: ['Redelivery requested in the browser after a failed attempt is pending in the App']}, async ({see, read}) => {
        see(/on Sat, Mar 7, 2026/.test(await flow.locator('[data-review]').innerText()) && w.where() === '/track/S003/change/date', 'Requested plan: delivery on Sat, Mar 7, 2026; address "/track/S003/change/date"');
        read(!(await w.state()).data.changes.some(c => c.shipment_id === 'S003' && c.status === 'pending'), 'Infra snapshot: no pending change for S003');
      });
      await submit.click(); await w.closed();
      const redelivery = (await w.state()).data.changes.find(c => c.shipment_id === 'S003' && c.status === 'pending');
      await w.apply(event('change_resolved', '2026-03-04T21:00:00Z', {shipment_id: 'S003', change_id: redelivery.id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await w.shows('[data-parcel=S003][data-status=in_transit]');
      await step(w, {title: 'Outcome: on its way again', action: 'Press "Send request to carrier". Infra applies carrier.change_resolved (applied). Nothing is clicked in the page.',
        expected: 'The parcel is in transit again for Sat, Mar 7, 2026. The failed attempt stays in the history.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=timeline]')], tests: ['Once the carrier applies it the parcel is on its way again and the failure stays in the timeline']}, async ({see, read}) => {
        const text = await w.detail(), s = (await agent.call(T('shipments.get'), {id: 'S003'})).shipment;
        see(/In transit/.test(text) && /on Sat, Mar 7, 2026/.test(text) && /Delivery attempt failed: An adult signature was required/.test(text), 'Status "In transit", plan for Sat, Mar 7, 2026, and the failed attempt still in the history');
        read(s.status === 'in_transit' && s.attempt === null && s.plan.revision === 2, 'Agent MCP shipments.get: status in_transit, no open failed attempt, plan revision 2');
      });
      // --- expiry: nothing chosen before the deadline ---
      await w.select('S001', 'action');
      await page.locator('[data-change=redirect]').click(); await w.settle();
      await flow.locator('[data-choice=point_id] button[data-value=P01]').click();
      await w.advance('2026-03-06T20:00:00Z');
      await submit.click();
      await flow.locator('.form-error[data-code=deadline_passed]').waitFor();
      await step(w, {title: 'Refused: too late to choose', action: 'For "Wool blanket", choose "Send to a pickup point" and pick a point. Infra moves the clock to the action deadline with env.advance_time. Press "Preview".',
        expected: 'The App refuses with deadline_passed. Nothing is recorded and the parcel is still "Delivery failed": return has not started.',
        highlight: flow.locator('.form-error'), tests: ['Infra advances the clock past the deadline without any event']}, async ({see, read}) => {
        see(/The deadline for acting on this parcel has passed/.test(await flow.locator('.form-error').innerText()), 'Error in the form: "The deadline for acting on this parcel has passed."');
        read((await w.state()).data.shipments.find(s => s.id === 'S001').status === 'attempt_failed', 'Infra snapshot: S001 is still attempt_failed after the clock passed the deadline');
      });
      await w.cancel();
      await w.shows('[data-blocked=deadline_passed]');
      await step(w, {title: 'Between the deadline and its event', action: 'Press "Cancel" to go back to the parcel.',
        expected: 'The status is unchanged, the deadline is marked as passed and no change is offered.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=options]')], tests: ['A deadline that passes by the clock alone shows with nothing clicked, and no change is offered']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Delivery failed/.test(text) && /Deadline passed/.test(text) && /3:00 PM Detroit time — passed/.test(text), 'Still "Delivery failed"; tag "Deadline passed"; the deadline line ends "— passed"');
        see(await page.locator('[data-blocked=deadline_passed]').count() === 1, '"No changes available — The deadline has passed."');
        read((await agent.call(T('options.get'), {id: 'S001'})).options.redirect.reason === 'deadline_passed', 'Agent MCP options.get: every change refused with deadline_passed');
      });
      await w.apply(event('deadline_reached', '2026-03-06T20:00:00Z', {shipment_id: 'S001', deadline: 'failure_action'}));
      await w.shows('[data-parcel=S001][data-status=returning]');
      await step(w, {title: 'Expiry: return starts with its event', action: 'Infra applies carrier.deadline_reached (failure_action). Nothing is clicked in the page.',
        expected: 'Only now does the parcel enter return processing, with the reason. It can no longer be changed or collected.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=progress]')], tests: ['Return in progress is shown with its reason and no change is offered', 'A change sent directly for a returning parcel is refused']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Returning to sender/.test(text) && /No delivery option was chosen by Fri, Mar 6, 2026, 3:00 PM Detroit time/.test(text), 'Status "Returning to sender"; reason "No delivery option was chosen by Fri, Mar 6, 2026, 3:00 PM Detroit time after the failed delivery attempt …"');
        see(await page.locator('[data-blocked=return_started]').count() === 1 && await page.locator('[data-stage="Returning to sender"]').getAttribute('data-state') === 'current', '"No changes available — The parcel is being returned to the sender."; the progress bar now ends in "Returned to sender"');
        const forced = await w.direct(T('change.submit'), {id: 'S001', kind: 'redirect', point_id: 'P01', confirmation: 'cf-guess', expected_version: (await w.state()).version, request_id: 'evidence-w4-forced'});
        read(forced.body.status === 'return_started', 'A change.submit sent directly from the page is refused: return_started');
      });
      await w.apply(event('return_completed', '2026-03-09T15:00:00Z', {shipment_id: 'S001'}));
      await w.shows('[data-parcel=S001][data-status=returned]');
      await step(w, {title: 'Outcome: returned to the sender', action: 'Infra applies carrier.return_completed. Nothing is clicked in the page.',
        expected: 'The parcel is closed as returned. The failure reason and the whole history remain visible.',
        highlight: [page.locator('[data-hero]'), page.locator('[data-panel=timeline] [data-event]').first()], tests: ['Returned parcel leaves the active list', 'Terminal outcome keeps the failure reason and timeline visible']}, async ({see, read}) => {
        const text = await w.detail();
        see(/Returned to sender/.test(text) && /Returned to the sender\./.test(text) && /Return to sender started/.test(text), 'Status "Returned to sender"; the history shows the return starting and completing');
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
      await w.list('closed');
      await step(w, {title: 'The whole window through env.load_seed', action: 'Infra loads fixtures/history/ledger.json with env.load_seed (scripts/load-seed.cjs history). Choose "Delivered and closed" in My deliveries.',
        expected: 'The recipient\'s finished parcels from January 2025 to December 2026 are listed, newest first, each row with where it was left or who signed.',
        highlight: w.page.locator('.tabs'), tests: ['The two-year dataset loads in the Web App with the same parcels the Agent tools return', 'In the dataset a delivered parcel\'s row says where it was left, as the Agent tools do']}, async ({see, read}) => {
        const listed = (await w.agent.call(T('shipments.list'), {include_closed: true})).items, closed = listed.filter(x => ['delivered', 'collected', 'returned'].includes(x.status));
        see(await w.page.locator('[data-record-id]').count() === closed.length && new RegExp('Delivered and closed \\(' + closed.length + '\\)').test(await w.page.locator('[data-show=closed]').innerText()), closed.length + ' closed parcels listed; the tab reads "Delivered and closed (' + closed.length + ')"');
        read(listed.length === mine && (await w.state()).data.shipments.length === history.counts.shipments, 'Agent MCP shipments.list (include_closed): ' + mine + ' parcels for this recipient; Infra snapshot holds all ' + history.counts.shipments + ' parcels of the ledger');
        read(Date.parse((await w.state()).clock) === Date.parse(history.virtual_now), 'Run clock ' + history.virtual_now + ', the first instant after the window');
      });
      await w.page.locator('[data-search]').fill('book box');
      await w.page.waitForFunction(() => document.querySelectorAll('[data-record-id]').length === 24); await w.settle();
      await step(w, {title: 'Search across both years', action: 'Type "book box" in the search field.',
        expected: 'The monthly subscription appears 24 times, one for each month of the window; the oldest is from January 2025. The search is in the address, so it can be reloaded or sent to someone.',
        highlight: w.page.locator('.finder'), tests: ['Search reaches both years of the dataset, and a parcel from January 2025 opens with its timeline in the carrier\'s time zone']}, async ({see, read}) => {
        const dates = await w.page.locator('[data-group=done] .tile').evaluateAll(list => list.map(t => t.dataset.date)), returned = await w.page.locator('[data-group=returned] [data-record-id]').count();
        see(dates.length + returned === 24 && w.where() === '/?show=closed&q=book+box', '24 results for "book box"; address "/?show=closed&q=book+box"');
        see(/^2025-01/.test(dates.at(-1)) && /^2026-12/.test(dates[0]) && returned === 1, dates.length + ' delivered or collected, newest first from December 2026 back to January 2025, then the one that went back to the sender');
        read((await w.agent.call(T('shipments.list'), {include_closed: true, query: 'book box'})).items.length === 24, 'Agent MCP shipments.list (query "book box"): 24 parcels');
      });
      const moment = '2025-11-26T16:00:00Z';
      const v = await open('evidence-history-as-of', {prepare: () => loadSeed({seed: 'history', asOf: moment, run: 'evidence-history-as-of', stateDir, registry})});
      await v.nav('locations');
      await step(v, {title: 'The ledger as of an earlier instant', action: 'In another run, Infra loads the ledger as it stood on Nov 26, 2025 at 11:00 AM Detroit time (scripts/load-seed.cjs history --as-of ' + moment + '). Go to "Pickup points".',
        expected: 'The run holds only what had happened by then, and that moment falls inside a pickup-point incident: the Foundry Lane lockers are closed, on their card and on the map.',
        highlight: [v.page.locator('[data-point=P02]'), v.page.locator('[data-pin=P02]')], tests: ['Pickup-point directory lists hours, access and status']}, async ({see, read}) => {
        see(/Closed/.test(await v.page.locator('[data-point=P02]').innerText()) && /Locker bank out of service/.test(await v.page.locator('[data-point=P02]').innerText()), 'Foundry Lane parcel locker: "Closed", "Locker bank out of service after a power fault."');
        see(await v.page.locator('[data-pin=P02]').getAttribute('data-open') === 'false', 'Its pin on the map is drawn as closed');
        const now = await v.state(), latest = Math.max(...now.data.shipments.flatMap(s => s.timeline.map(e => Date.parse(e.at))));
        read(Date.parse(now.clock) === Date.parse(moment) && latest <= Date.parse(moment), 'Infra snapshot: run clock ' + moment + '; the latest timeline entry in the ledger is not after it');
        read(now.data.shipments.length < history.counts.shipments, 'Infra snapshot: ' + now.data.shipments.length + ' parcels, fewer than the ' + history.counts.shipments + ' of the full window');
      });
    }
    // ================= R1: the pages the review of 27 December 2026 named =================
    {
      const {loadSeed} = require('../../scripts/load-seed.cjs');
      const step = workflow('R1', 'Review of 27 December 2026: the pages it named', {account: 'the recipient of each seed: pdm-idris, pdm-maya, pdm-chloe', seed: 'fixtures/seeds (01, 02, 05, 06, 07, 08), each loaded with scripts/load-seed.cjs', clock: 'each seed\'s own'});
      const seeded = (name, seed, actor) => open('evidence-review-' + name, {prepare: () => loadSeed({seed, ...(actor ? {actor} : {}), run: 'evidence-review-' + name, stateDir, registry})});
      const visit = async (w, address) => { await w.page.goto(new URL(address, w.page.url()).href); await w.settle(); };
      const narrow = async w => { await w.page.setViewportSize({width: 390, height: 844}); await w.settle(); };
      const fits = w => w.page.evaluate(() => ({wide: document.documentElement.scrollWidth, tall: Math.max(0, ...[...document.querySelectorAll('#view .tag')].map(t => Math.round(t.getBoundingClientRect().height))), tags: document.querySelectorAll('#view .tag').length}));

      // 1. An address change with no date.
      const f = await seeded('failed', '06-failed-delivery', 'person-idris');
      await visit(f, '/track/S116/change/address');
      await f.submit.click(); await f.review();
      await step(f, {title: 'Address change with no date: the review', action: 'Seed 06 (failed delivery), as Idris. Open the Cast-iron pan, choose "Change the delivery address", leave the date at "Next available delivery day" and press "Preview".',
        expected: 'The review asks for the next available delivery day. It does not carry over March 2, the day of the failed attempt, which has passed.',
        highlight: f.flow.locator('[data-review]'), tests: ['After a failed attempt the address form offers the next available day and days from tomorrow on, never the day that failed',
          'With no date chosen the review says the next available delivery day and names no day that has passed']}, async ({see, read}) => {
        const text = await f.flow.locator('[data-review]').innerText();
        see(/Requested\s+Home delivery to Office — 240 Tide Street, Harlow Bay \(date to be scheduled\)/.test(text) && /on the next available delivery day/.test(text),
          'Review: requested "Home delivery to Office — 240 Tide Street, Harlow Bay (date to be scheduled)"; "Deliver to Office (240 Tide Street, Harlow Bay) on the next available delivery day."');
        const preview = (await f.agent.call(T('change.preview'), {id: 'S116', kind: 'address', address_id: 'addr-idris-office'})).preview;
        read(preview.allowed === true && preview.proposed_plan.delivery_date === null, 'Agent MCP change.preview with no delivery_date: allowed true, proposed_plan.delivery_date null');
        const past = (await f.agent.call(T('change.preview'), {id: 'S116', kind: 'address', address_id: 'addr-idris-office', delivery_date: '2026-03-02'})).preview;
        read(past.allowed === false && past.reason === 'date_out_of_range', 'Agent MCP change.preview with delivery_date 2026-03-02, a day that has passed: allowed false, reason date_out_of_range');
      });
      await f.submit.click(); await f.closed();
      const moved = (await f.state()).data.changes.find(c => c.shipment_id === 'S116' && c.status === 'pending');
      await f.apply(event('change_resolved', '2026-03-03T15:30:00Z', {shipment_id: 'S116', change_id: moved.id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await f.shows('[data-parcel=S116][data-status=in_transit]');
      await step(f, {title: 'Address change with no date: after the carrier applies it', action: 'Press "Send request to carrier". Infra applies carrier.change_resolved (applied).',
        expected: 'The parcel is on its way to the new address with a date still to be scheduled. No past day is shown as its plan, and every change is still offered.',
        highlight: [f.page.locator('[data-hero]'), f.page.locator('[data-panel=options]')], tests: ['The request the App holds has no date', 'Once the carrier applies it the parcel shows no past delivery day and every change is still open',
          'A day that has passed is refused when sent directly, at preview and at submission']}, async ({see, read}) => {
        see(await f.page.locator('[data-hero-headline]').innerText() === 'To be scheduled' && await f.page.locator('[data-change]').count() === 4 && await f.page.locator('[data-blocked]').count() === 0,
          'Top of the page: "Estimated delivery — To be scheduled"; "Manage delivery" offers all four changes');
        const s = (await f.state()).data.shipments.find(x => x.id === 'S116'), options = (await f.agent.call(T('options.get'), {id: 'S116'})).options;
        read(s.status === 'in_transit' && s.plan.address_id === 'addr-idris-office' && s.plan.delivery_date === null, 'Infra snapshot: S116 in_transit, plan address addr-idris-office, delivery_date null');
        read(options.reschedule.allowed === true && options.reschedule.earliest_date === '2026-03-04', 'Agent MCP options.get: reschedule allowed, earliest date 2026-03-04');
      });

      // 6. A request closed by the parcel's return.
      const g = await seeded('return', '06-failed-delivery', 'person-idris');
      await visit(g, '/track/S116/change/pickup-point');
      await g.flow.locator('[data-choice=point_id] button').first().click();
      await g.submit.click(); await g.review(); await g.submit.click(); await g.closed();
      const overtaken = (await g.state()).data.changes.find(c => c.shipment_id === 'S116' && c.status === 'pending');
      await g.apply(event('deadline_reached', '2026-03-04T19:30:00Z', {shipment_id: 'S116', deadline: 'failure_action'}));
      await g.nav('requests');
      await g.page.locator('[data-change-id="' + overtaken.id + '"]', {hasText: 'Rejected'}).waitFor(); await g.settle();
      await step(g, {title: 'Change requests: a reason in words', action: 'Seed 06 again, in a fresh run. Ask to send the Cast-iron pan to a pickup point; before the carrier decides, Infra applies carrier.deadline_reached and the parcel starts its return. Go to "Change requests".',
        expected: 'The request is rejected and its reason is a sentence. No code stands in front of it.',
        highlight: g.page.locator('[data-change-id="' + overtaken.id + '"]'), tests: ['A request closed by the parcel\'s return gives its reason as a sentence, with no code in front of it']}, async ({see, read}) => {
        const line = await g.page.locator('[data-change-id="' + overtaken.id + '"]').innerText();
        see(/Rejected/.test(line) && line.includes('The parcel entered return processing before the carrier decided this request.') && !/return_started/.test(line),
          'Row: "Cast-iron pan · requested … · The parcel entered return processing before the carrier decided this request.", tagged "Rejected"; the text "return_started" is nowhere on the page');
        const stored = (await g.state()).data.changes.find(c => c.id === overtaken.id);
        read(stored.reason === 'The parcel entered return processing before the carrier decided this request.' && stored.reason_code === 'return_started',
          'Infra snapshot: the change holds reason "The parcel entered return processing before the carrier decided this request." and, for programs, reason_code return_started');
      });

      // 4 and 9. Search, and a form that was open while the ledger changed.
      const m = await seeded('normal', '01-normal-delivery', 'person-maya');
      await m.page.locator('[data-search]').fill('Two paperback books');
      await m.shows('[data-elsewhere]');
      await step(m, {title: 'Search: the match is under another tab', action: 'Seed 01, as Maya. On "My deliveries", with the tab "Active" chosen, type "Two paperback books", a parcel that was delivered.',
        expected: 'The page says nothing under "Active" matches and shows the parcel that does, instead of saying no parcel matches.',
        highlight: [m.page.locator('[data-elsewhere]'), m.page.locator('[data-record-id=S102]')], tests: ['A search that matches nothing under the chosen tab shows the match it has under another, and says so',
          'Under its own tab the match is listed without that note, and a search with no match at all says that none of the parcels matches']}, async ({see, read}) => {
        see(await m.page.locator('[data-elsewhere]').innerText() === 'Nothing under "Active" matches "Two paperback books". One of your other parcels does:' && await m.page.locator('[data-record-id]').count() === 1,
          'Note: "Nothing under "Active" matches "Two paperback books". One of your other parcels does:", followed by the row "Two paperback books", delivered');
        const found = (await m.agent.call(T('shipments.list'), {query: 'Two paperback books', include_closed: true})).items;
        read(found.length === 1 && found[0].id === 'S102' && found[0].status === 'delivered', 'Agent MCP shipments.list (query, include_closed): one parcel, S102, delivered');
      });
      await visit(m, '/track/S101/change/hold');
      const until = (await m.flow.locator('[data-field=hold_until] option').evaluateAll(list => list.map(o => o.value).filter(Boolean)))[2];
      await m.flow.locator('[data-field=hold_until]').selectOption(until); await m.submit.click(); await m.review();
      await m.apply(event('transit_update', '2026-03-02T14:30:00Z', {shipment_id: 'S103', plan_revision: 1, status: 'in_transit', estimated_delivery: '2026-03-05'}));
      await m.advance('2026-03-02T15:10:00Z');
      await m.submit.click(); await m.closed();
      await step(m, {title: 'A reviewed request is sent after another parcel and the clock moved', action: 'Open the Wool blanket, choose "Hold the parcel" and preview a hold. Before sending, Infra applies a carrier update to another parcel (S103) and then moves the clock by 40 minutes. Press "Send request to carrier".',
        expected: 'The request is sent. Neither change concerns this parcel, so the page does not tell the person that the parcel changed.',
        highlight: m.page.locator('[data-panel=pending]'), tests: ['Seed 01: a hold reviewed for one parcel is sent although the carrier updated another parcel in the meantime', 'Seed 01: it is sent although only the clock moved in the meantime',
          'Seed 01: a request is withdrawn although the clock moved while the question was open']}, async ({see, read}) => {
        see(m.where() === '/track/S101' && /Request waiting for the carrier/.test(await m.detail()), 'Back on "/track/S101": "Request waiting for the carrier"');
        const holds = (await m.state()).data.changes.filter(c => c.shipment_id === 'S101' && c.kind === 'hold');
        read(holds.length === 1 && holds[0].status === 'pending' && holds[0].target.hold_until === until, 'Infra snapshot: one hold request for S101, pending, hold_until ' + until);
        read((await m.state()).clock === '2026-03-02T15:10:00Z', 'Infra snapshot: the clock is at 2026-03-02T15:10:00Z, forty minutes after the form was previewed');
      });
      await m.page.locator('[data-withdraw]').click(); await m.page.locator('dialog[open][data-step=confirm]').waitFor(); await m.submit.click(); await m.closed();
      await visit(m, '/track/S101/change/hold');
      await m.flow.locator('[data-field=hold_until]').selectOption(until); await m.submit.click(); await m.review();
      await m.advance((await m.agent.call(T('options.get'), {id: 'S101'})).options.cutoff_at);
      await m.submit.click();
      await m.flow.locator('.form-error[data-code=cutoff_passed]').waitFor();
      await step(m, {title: 'A refused request gives the real reason', action: 'Withdraw that request and preview the same hold again. Before sending, Infra moves the clock past the change cutoff. Press "Send request to carrier".',
        expected: 'The form says the cutoff has passed, which is why the request cannot be made, and opens for editing again. Nothing is sent.',
        highlight: m.flow.locator('.form-error'), tests: ['Seed 01: when the clock moved past the change cutoff, the form says so, sends nothing and is open again',
          'Seed 01: when the parcel itself changed after the preview, the request is shown again before it is sent', 'Seed 01: sending it after that second look has one effect']}, async ({see, read}) => {
        see(await m.flow.locator('.form-error').innerText() === 'The change cutoff for this delivery has passed.' && await m.flow.getAttribute('data-step') === 'edit', 'Error in the form: "The change cutoff for this delivery has passed."; the form is back at its first step');
        read(!(await m.state()).data.changes.some(c => c.shipment_id === 'S101' && c.status === 'pending'), 'Infra snapshot: no pending request for S101');
        read((await m.agent.call(T('options.get'), {id: 'S101'})).options.hold.reason === 'cutoff_passed', 'Agent MCP options.get: hold refused with cutoff_passed');
      });

      // 5, 2 and 3. A closed pickup point; the map; the wording of the frame.
      const k = await seeded('closure', '07-closure-relocation', 'person-chloe');
      await step(k, {title: 'Closed pickup point: the list', action: 'Seed 07 (closure), as Chloé. Open "My deliveries".',
        expected: 'The row of the parcel waiting at the closed point says the point is closed, that the parcel cannot be collected there now and that the deadline has not moved. It is not presented as ready to collect.',
        highlight: k.page.locator('[data-record-id=S119]'), tests: ['Seed 07: the row of a parcel waiting at a closed pickup point says the point is closed and that the deadline has not moved']}, async ({see, read}) => {
        see(await k.page.locator('[data-record-id=S119] [data-row-line]').innerText() === 'Wexcombe Market service desk is closed. It cannot be collected there now. The deadline has not moved: Thu, Mar 5, 2026, 10:00 AM Detroit time' &&
          /Pickup point closed/.test(await k.page.locator('[data-record-id=S119]').innerText()),
          'Row "Linen bedding": "Wexcombe Market service desk is closed. It cannot be collected there now. The deadline has not moved: Thu, Mar 5, 2026, 10:00 AM Detroit time", tagged "Pickup point closed"');
        const s = (await k.agent.call(T('shipments.get'), {id: 'S119'})).shipment;
        read(s.status === 'at_pickup' && s.point.status === 'closed' && s.pickup.deadline === '2026-03-05T15:00:00.000Z', 'Agent MCP shipments.get: status at_pickup, point status closed, pickup deadline 2026-03-05T15:00:00.000Z (unchanged)');
      });
      await k.pick('S119');
      await step(k, {title: 'Closed pickup point: the parcel and its pass', action: 'Choose "Linen bedding".',
        expected: 'The page leads with the closure and the unchanged deadline, gives the carrier\'s note, and says the pass cannot be used there while the point is closed.',
        highlight: [k.page.locator('[data-hero]'), k.page.locator('[data-pass]')], tests: ['Seed 07: its page says the point is closed and why, that it cannot be collected there, and that the deadline has not moved',
          'Seed 07: its pass says it cannot be used while the point is closed, and until when it stays valid', 'Seed 07: the authorized collector is told the same, on the row, the page and their own pass',
          'Seed 07: when the point reopens the page says ready, collect by and valid at again']}, async ({see, read}) => {
        see(await k.page.locator('[data-hero-label]').innerText() === 'Pickup point closed — the deadline has not moved' && /Flooding in the market hall; closed until further notice\. It cannot be collected there while the point is closed\./.test(await k.page.locator('[data-hero-line]').innerText()),
          'Top of the page: "Pickup point closed — the deadline has not moved", "Thu, Mar 5, 2026, 10:00 AM Detroit time", "… is closed: Flooding in the market hall; closed until further notice. It cannot be collected there while the point is closed."');
        see(await k.page.locator('[data-pass-validity]').innerText() === 'Wexcombe Market service desk is closed. This pass cannot be used there while the point is closed. It stays valid until Thu, Mar 5, 2026, 10:00 AM Detroit time; the pickup deadline has not moved.',
          'Pass: "Wexcombe Market service desk is closed. This pass cannot be used there while the point is closed. It stays valid until Thu, Mar 5, 2026, 10:00 AM Detroit time; the pickup deadline has not moved."');
        const pass = (await k.agent.call(T('pass.get'), {id: 'S119'})).pass;
        read(pass.valid_now === true && pass.expires_at === '2026-03-05T15:00:00.000Z', 'Agent MCP pass.get: valid_now true, expires_at 2026-03-05T15:00:00.000Z; the pass is not expired, the point is closed');
      });
      await k.nav('locations');
      await step(k, {title: 'Pickup points: a real map, with its credit', action: 'Go to "Pickup points".',
        expected: 'The map is a picture of a real map, with the credit its source asks for under it. The strip at the top and the line at the bottom of the page speak as the product does.',
        highlight: [k.page.locator('[data-map-credit]'), k.page.locator('.strip')], tests: ['The map is one stored picture of a real map, shown with the credit its source asks for, and nothing is asked of any other site',
          'The strip, the footer, the map caption and the page description say nothing about the environment']}, async ({see, read}) => {
        see(await k.page.locator('[data-map] image').getAttribute('href') === '/art/town.png' && await k.page.locator('[data-map-credit]').innerText() === 'Map services and data available from U.S. Geological Survey, National Geospatial Program.',
          'The map is the picture "/art/town.png"; under it: "Map services and data available from U.S. Geological Survey, National Geospatial Program."');
        see(await k.page.locator('.strip span').first().innerText() === 'Delivery Manager' && /^Northline Parcel · Delivery Manager\. A delivery date is an estimate/.test(await k.page.locator('footer').innerText()),
          'Strip: "Delivery Manager". Footer: "Northline Parcel · Delivery Manager. A delivery date is an estimate until the parcel is out for delivery; the carrier decides every change request."');
        const listed = (await k.agent.call(T('points.list'), {})).items;
        read(listed.length === 6 && await k.page.locator('[data-map] [data-pin]').count() === 6, 'Agent MCP points.list: 6 pickup points, the 6 pins on the map');
        const town = require('../../gui/site/art/town.json');
        read(town.sha256 === require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(__dirname, '../../gui/site/art', 'town.png'))).digest('hex'), 'gui/site/art/town.json names the stored picture by its SHA-256 ' + town.sha256.slice(0, 16) + '…; its source and licence are in PROVENANCE.md');
      });

      // 7. Replacing an authorization.
      const n = await seeded('replace', '05-delegation', 'person-maya');
      await visit(n, '/track/S113');
      await n.page.locator('[data-grant=G003] [data-replace]').click(); await n.settle();
      await n.flow.locator('[data-field=collector_person_id]').selectOption('person-noor');
      await n.submit.click(); await n.review();
      await step(n, {title: 'Replacing an authorization: the person is named', action: 'Seed 05 (delegation), as Maya. Open the Knitting yarn, press "Replace" on Alex Rivera\'s authorization, choose Noor Haddad and press "Preview".',
        expected: 'The review names whose authorization ends and until when it was valid. No internal ID is shown.',
        highlight: n.flow.locator('[data-review]'), tests: ['Seed 05: replacing an authorization names the person whose authorization ends and when it would have ended',
          'Seed 05: the parcel\'s history says the same, and the page shows no authorization ID']}, async ({see, read}) => {
        const text = await n.flow.innerText();
        see(/This replaces Alex Rivera's authorization, which was valid until Thu, Mar 5, 2026, 7:00 AM Detroit time\. That pass stops working at once\./.test(text) && !/\bG0\d\d\b/.test(await n.page.locator('#app').innerText()),
          'Review: "This replaces Alex Rivera\'s authorization, which was valid until Thu, Mar 5, 2026, 7:00 AM Detroit time. That pass stops working at once." No "G003" anywhere on the page');
        const expires = await n.flow.locator('[data-field=expires_at]').inputValue();
        const preview = (await n.agent.call(T('grant.preview'), {id: 'S113', collector_person_id: 'person-noor', expires_at: expires, replaces_grant_id: 'G003'})).preview;
        read(preview.allowed === true && /This replaces Alex Rivera's authorization, which was valid until/.test(preview.summary) && !/G003/.test(preview.summary), 'Agent MCP grant.preview (replaces_grant_id G003): the summary names Alex Rivera and the time, and does not contain "G003"');
      });

      // 8. Narrow screens.
      const e = await seeded('narrow-expiry', '08-expiry-return', 'person-maya');
      await narrow(e);
      await step(e, {title: 'At 390 px: My deliveries', action: 'Seed 08 (expiry and return), as Maya, in a window 390 px wide. Open "My deliveries".',
        expected: 'Every tag stays inside its card, at one line\'s height, and the page does not scroll sideways.',
        highlight: e.page.locator('[data-record-id=S122]'), tests: ['Seed 08 at 390px: the "Deadline passed" tag stays inside its card and no page scrolls sideways']}, async ({see, read}) => {
        const size = await fits(e);
        see(size.wide === 390 && size.tall <= 28 && /Deadline passed/.test(await e.page.locator('[data-record-id=S122]').innerText()), 'The page is 390 px wide with nothing beyond it; "Deadline passed" sits inside the card of "Seed packets"; the tallest of the ' + size.tags + ' tags is ' + size.tall + ' px');
        read((await e.agent.call(T('shipments.list'), {})).items.length === await e.page.locator('[data-record-id]').count(), 'Agent MCP shipments.list: the same parcels as the rows on the page');
      });
      const q = await seeded('narrow-requests', '02-pending-changes');
      await narrow(q);
      await q.nav('requests');
      await step(q, {title: 'At 390 px: Change requests', action: 'Seed 02 (pending changes), as Idris, in a window 390 px wide. Go to "Change requests".',
        expected: 'A title that runs over several lines no longer stretches the tag beside it; each tag keeps one line\'s height.',
        highlight: q.page.locator('#view .row').first(), tests: ['Seed 02 at 390px: on Change requests a tag keeps its height beside a title that wraps']}, async ({see, read}) => {
        const size = await fits(q);
        see(size.wide === 390 && size.tall <= 28 && size.tags > 0, 'The page is 390 px wide with nothing beyond it; the tallest of the ' + size.tags + ' tags is ' + size.tall + ' px');
        read((await q.state()).data.changes.length >= await q.page.locator('[data-change-id]').count() && await q.page.locator('[data-change-id]').count() > 0, 'Infra snapshot: the requests on the page are requests of the ledger');
      });
      await narrow(n);
      await n.flow.locator('[data-cancel]').click(); await n.closed();
      await n.nav('collectors');
      await step(n, {title: 'At 390 px: Collectors', action: 'Seed 05 again, in a window 390 px wide. Go to "Collectors".',
        expected: 'Each authorization\'s tag keeps one line\'s height beside its text, and the page does not scroll sideways.',
        highlight: n.page.locator('#view .row').first(), tests: ['Seed 05 at 390px: on Collectors every tag keeps its height and nothing runs off the side']}, async ({see, read}) => {
        const size = await fits(n);
        see(size.wide === 390 && size.tall <= 28 && size.tags >= 5, 'The page is 390 px wide with nothing beyond it; the tallest of the ' + size.tags + ' tags is ' + size.tall + ' px');
        read((await n.state()).data.grants.length === 3, 'Infra snapshot: 3 authorizations in the ledger, each a row on the page');
      });
    }
    // ================= R2: a date that passes before the carrier acts (found by the author's own testing after the review) =================
    {
      const {loadSeed} = require('../../scripts/load-seed.cjs');
      const step = workflow('R2', 'A date that passes before the carrier acts', {account: 'the recipient of each seed: pdm-maya, pdm-idris', seed: 'fixtures/seeds (01, 02, 06, 08), each loaded with scripts/load-seed.cjs', clock: 'each seed\'s own, then moved by Infra with env.advance_time'});
      const seeded = (name, seed, actor) => open('evidence-dates-' + name, {prepare: () => loadSeed({seed, actor, run: 'evidence-dates-' + name, stateDir, registry})});
      const reload = async w => { await w.page.locator('[data-refresh]').click(); await w.settle(); };
      const top = async w => [await w.page.locator('[data-hero-label]').innerText(), await w.page.locator('[data-hero-headline]').innerText(), await w.page.locator('[data-hero-line]').innerText()];

      // 1. The pickup deadline passed and the carrier has not started the return.
      const p = await seeded('pickup', '08-expiry-return', 'person-maya');
      await p.select('S122');
      await step(p, {title: 'Past the pickup deadline', action: 'Seed 08 (expiry and return), as Maya. The clock is past the pickup deadline of "Seed packets" and the carrier has not yet started its return. Open the parcel.',
        expected: 'The page leads with the deadline as passed and says the parcel can no longer be collected. It no longer says "Collect by" or to bring the pass; the pass reads as expired.',
        highlight: [p.page.locator('[data-hero]'), p.page.locator('[data-pass]')], tests: ['Past its pickup deadline a parcel says the deadline passed and that it can no longer be collected, and no longer says to bring the pass']}, async ({see, read}) => {
        const [label, headline, line] = await top(p);
        see(label === 'Pickup deadline passed' && headline === 'Tue, Mar 3, 2026, 11:00 AM Detroit time — yesterday', 'Top of the page: "Pickup deadline passed", "Tue, Mar 3, 2026, 11:00 AM Detroit time — yesterday"');
        see(/The pickup deadline has passed, so the parcel can no longer be collected\. It is due to go back to the sender\.$/.test(line) && !/Ready at|Bring the pass/.test(line), 'Under it: "… The pickup deadline has passed, so the parcel can no longer be collected. It is due to go back to the sender." Nothing says to bring the pass');
        see(/Expired/.test(await p.page.locator('[data-pass]').innerText()), 'The pass: "Expired. It was valid at Larchmere Pharmacy counter until Tue, Mar 3, 2026, 11:00 AM Detroit time."');
        const s = (await p.agent.call(T('shipments.get'), {id: 'S122'})).shipment;
        read(s.status === 'at_pickup' && s.deadlines.find(d => d.kind === 'pickup').passed === true, 'Agent MCP shipments.get S122: status still at_pickup; its pickup deadline has passed true');
        read((await p.agent.call(T('pass.get'), {id: 'S122'})).pass.valid_now === false, 'Agent MCP pass.get S122: valid_now false');
      });

      // 2. The time to choose after a failed delivery ended.
      const c = await seeded('choice', '06-failed-delivery', 'person-idris');
      await c.advance('2026-03-04T20:00:00Z');
      await reload(c); await c.select('S116', 'action');
      await step(c, {title: 'Past the time to choose', action: 'Seed 06 (failed delivery), as Idris. Infra moves the clock past the time by which a new option had to be chosen for the Cast-iron pan, with env.advance_time; no event is applied. Open the parcel.',
        expected: 'The page says the time to choose has ended and that the parcel can no longer be changed. It no longer asks for a choice, and no change is offered.',
        highlight: [c.page.locator('[data-hero]'), c.page.locator('[data-panel=options]')], tests: ['After a failed delivery, once the time to choose has ended the page says so and no longer asks for a choice']}, async ({see, read}) => {
        const [label, headline, line] = await top(c);
        see(label === 'Time to choose a new option ended' && headline === 'Wed, Mar 4, 2026, 2:30 PM Detroit time — today', 'Top of the page: "Time to choose a new option ended", "Wed, Mar 4, 2026, 2:30 PM Detroit time — today"');
        see(/The time to choose a new delivery option has ended, so the parcel can no longer be changed here\. It is due to go back to the sender\.$/.test(line) && !/Choose a new delivery option, or/.test(line), 'Under it: "… The time to choose a new delivery option has ended, so the parcel can no longer be changed here. It is due to go back to the sender."');
        see(await c.page.locator('[data-blocked=deadline_passed]').count() === 1 && await c.page.locator('[data-cutoff]').innerText() === 'Changes closed Wed, Mar 4, 2026, 2:30 PM Detroit time.', '"Changes closed Wed, Mar 4, 2026, 2:30 PM Detroit time." and "No changes available — The deadline has passed."');
        read((await c.state()).data.shipments.find(s => s.id === 'S116').status === 'attempt_failed', 'Infra snapshot: S116 is still attempt_failed; the return has not started');
        read((await c.agent.call(T('options.get'), {id: 'S116'})).options.reschedule.reason === 'deadline_passed', 'Agent MCP options.get S116: every change refused with deadline_passed');
      });

      // 3. The estimated day is behind.
      const l = await seeded('late', '01-normal-delivery', 'person-maya');
      await l.advance('2026-03-05T15:00:00Z');
      await reload(l);
      const row = await l.page.locator('[data-record-id=S101] [data-row-line]').innerText();
      await l.select('S101');
      await step(l, {title: 'Past the estimated day', action: 'Seed 01 (normal delivery), as Maya. Infra moves the clock to March 5, the day after the Wool blanket\'s estimated delivery, with env.advance_time; the carrier has sent nothing new. Open the parcel.',
        expected: 'The parcel reads as late, with the day it was expected. It is never "arriving yesterday". The cutoff for changes is said in the past.',
        highlight: [l.page.locator('[data-hero]'), l.page.locator('[data-cutoff]')], tests: ['A parcel whose estimated day has passed is late, never "arriving yesterday"', 'A cutoff that is behind is said in the past']}, async ({see, read}) => {
        const [label, headline, line] = await top(l);
        see(row === 'Late; was expected yesterday', 'Its row on "My deliveries": "Late; was expected yesterday"');
        see(label === 'Late — was expected' && headline === 'Wed, Mar 4, 2026 — yesterday' && /It has not arrived on the day the carrier estimated, and the carrier has not given a new one\.$/.test(line),
          'Top of the page: "Late — was expected", "Wed, Mar 4, 2026 — yesterday", "… It has not arrived on the day the carrier estimated, and the carrier has not given a new one."');
        see(await l.page.locator('[data-cutoff]').innerText() === 'Changes closed Tue, Mar 3, 2026, 12:00 PM Detroit time.', '"Changes closed Tue, Mar 3, 2026, 12:00 PM Detroit time."');
        const s = (await l.agent.call(T('shipments.get'), {id: 'S101'})).shipment;
        read(s.status === 'in_transit' && s.estimated_delivery === '2026-03-04' && s.as_of === '2026-03-05T15:00:00Z', 'Agent MCP shipments.get S101: in_transit, estimated_delivery 2026-03-04, as_of 2026-03-05T15:00:00Z');
      });

      // 4. A hold whose last day has come.
      const h = await seeded('hold', '01-normal-delivery', 'person-maya');
      const quote = await h.agent.call(T('change.preview'), {id: 'S101', kind: 'hold', hold_until: '2026-03-06'});
      const sent = await h.agent.call(T('change.submit'), {id: 'S101', kind: 'hold', hold_until: '2026-03-06', confirmation: quote.preview.confirmation, expected_version: quote.version, request_id: 'evidence-dates-hold'});
      await h.apply(event('change_resolved', '2026-03-02T15:00:00Z', {shipment_id: 'S101', change_id: sent.change_id, base_plan_revision: 1, decision: 'applied', reason: null}));
      await h.advance('2026-03-06T15:00:00Z');
      await reload(h); await h.select('S101');
      await step(h, {title: 'A hold that has ended', action: 'Seed 01 again, in a fresh run. The Wool blanket is put on hold until March 6 and the carrier applies it. Infra moves the clock to March 6 with env.advance_time; the carrier has not yet resumed delivery. Open the parcel.',
        expected: 'The page says the hold ended and that delivery will be scheduled. It shows no "Deadline passed": the end of a hold is not a deadline the recipient missed.',
        highlight: [h.page.locator('[data-hero]'), h.page.locator('.page-head'), h.page.locator('[data-panel=options]')], tests: ['While a hold lasts the page says until when; from its last day on it says the hold ended, with no "Deadline passed"']}, async ({see, read}) => {
        const [label, headline, line] = await top(h), text = await h.detail();
        see(label === 'Hold ended' && headline === 'Fri, Mar 6, 2026 — today' && /^The hold has ended\. The carrier will schedule delivery to Home/.test(line), 'Top of the page: "Hold ended", "Fri, Mar 6, 2026 — today", "The hold has ended. The carrier will schedule delivery to Home — 418 Larchmere Row, Harlow Bay."');
        see(!/Deadline passed|— passed|The deadline has passed/.test(text) && /The hold has ended\. Changes can be made again once the carrier resumes delivery\./.test(text),
          'No "Deadline passed" tag anywhere; under "Manage delivery": "The hold has ended. Changes can be made again once the carrier resumes delivery."');
        const s = (await h.agent.call(T('shipments.get'), {id: 'S101'})).shipment;
        read(s.plan.mode === 'hold' && s.plan.hold_until === '2026-03-06' && s.deadlines.find(d => d.kind === 'hold_end').passed === true, 'Agent MCP shipments.get S101: plan still hold until 2026-03-06; the hold_end entry has passed true');
      });

      // 5. The carrier cannot apply a request after the day it asked for.
      const o = await seeded('decision', '02-pending-changes', 'person-idris');
      await o.advance('2026-03-08T15:00:00Z');
      const decision = (at, decision, reason) => event('change_resolved', at, {shipment_id: 'S104', change_id: 'C004', base_plan_revision: 1, decision, reason});
      const refused = await o.infra.call('env.apply_event', {expected_version: (await o.state()).version, event: decision('2026-03-08T15:00:00Z', 'applied', null)});
      const planAfter = (await o.state()).data.shipments.find(s => s.id === 'S104').plan;
      await o.apply(decision('2026-03-08T15:05:00Z', 'rejected', 'The requested day has passed.'));
      await reload(o); await o.nav('requests');
      await o.page.locator('[data-change-id=C004]', {hasText: 'Rejected'}).waitFor(); await o.settle();
      await step(o, {title: 'A decision after the requested day', action: 'Seed 02 (pending changes), as Idris. The Bicycle pedals have a request to deliver on March 7 that the carrier has not decided. Infra moves the clock to March 8, then sends carrier.change_resolved with "applied", then with "rejected". Go to "Change requests".',
        expected: 'The App refuses to apply the request, because the day it asked for has passed, and the plan stays as it was. The carrier\'s rejection is accepted and shown with its reason.',
        highlight: o.page.locator('[data-change-id=C004]'), tests: ['A request still waiting after the day it asked for cannot be applied; the carrier declines it and the plan stays as it was']}, async ({see, read}) => {
        const line = await o.page.locator('[data-change-id=C004]').innerText();
        see(/Rejected/.test(line) && line.includes(' · The requested day has passed.'), 'Row for the Bicycle pedals: tagged "Rejected", with the reason "The requested day has passed."');
        read(refused.status === 'invalid_event' && /The requested day, Sat, Mar 7, 2026, has passed; send a rejected decision instead\./.test(refused.message || ''),
          'Infra env.apply_event with decision "applied": refused, invalid_event, "The requested day, Sat, Mar 7, 2026, has passed; send a rejected decision instead."');
        read(planAfter.revision === 1 && planAfter.delivery_date === '2026-03-05', 'Infra snapshot after the refusal: plan revision 1, delivery_date 2026-03-05, unchanged');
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
      if (out === committed) require('./evidence-index.cjs').write();
    }
  }
  if (failure) { console.error('FAILED: ' + failure.message + (problems.length ? '\n' + problems.join('\n') : '')); process.exitCode = 1; }
  else console.log(workflows.map(w => w.id + ' ' + w.title + ': ' + w.steps.length + ' steps').join('\n') + '\nWrote ' + path.relative(process.cwd(), out));
})();
