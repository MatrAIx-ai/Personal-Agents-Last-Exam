'use strict';
// Seeds, in-flight states, the clock and the event envelope.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {APP, fixture, seedValid, eventValid, refused, rejectedEvent, event, EXAMPLE, withSeed, seed, collision, decide, preview, work, readyOrder} = require('./support.cjs');

const root = path.resolve(__dirname, '..');
const invalid = (change, pattern) => assert.throws(() => fixture({data: withSeed(change)}), error => {
  assert.equal(error.code, 'invalid_seed', error.message);
  if (pattern) assert.match(error.message, pattern);
  return true;
});
const order = (data, id) => data.orders.find(o => o.id === id);
const line = (data, estimateId, lineId) => data.estimates.find(e => e.id === estimateId).lines.find(l => l.id === lineId);

test('Seed: the default seed is valid and two fresh instances are identical', () => {
  const a = fixture(), b = fixture();
  assert.deepEqual(a.data, b.data);
  assert.deepEqual(a.data, seed(), 'loading changes nothing');
  assert.equal(plugin.records(a.data).length, require('../contribution/dataset.json').expected_counts.records);
  // The same calls on two fresh instances give the same records, IDs included.
  for (const f of [a, b]) {
    f.call('appointment.reschedule', {id: 'apt-0412', slot_id: 'slot-20260303-1300-collision'});
    f.event(EXAMPLE.checkIn);
    decide(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-03': 'authorize'});
  }
  assert.deepEqual(a.data, b.data);
});

test('Seed: generated contracts and fixtures match their sources', () => {
  assert.deepEqual(require('../dev/generate-contracts.cjs').drift(), []);
  assert.deepEqual(require('../dev/generate-fixtures.cjs').drift(), []);
  const manifest = require('../app.json'), tools = require('../tools.json');
  assert.equal(tools.length, 17);
  assert.deepEqual([tools.filter(t => t.read_only).length, tools.filter(t => !t.read_only).length], [10, 7], 'ten reads and seven writes');
  assert.equal(manifest.event_types.length, 6);
  const policies = require('../fixtures/policies.json');
  assert.deepEqual(policies.sandbox.allow.slice().sort(), tools.map(t => t.name).sort());
  assert.deepEqual(policies.scenario.allow.slice().sort(), tools.filter(t => t.read_only).map(t => t.name).sort());
});

test('Seed: the proposal\'s example envelopes match the event schema, and other shapes do not', () => {
  for (const envelope of Object.values(EXAMPLE)) assert.ok(eventValid(envelope), envelope.event_id);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'examples/scenario.json'), 'utf8')), EXAMPLE.checkIn);
  assert.equal(eventValid(event('x', EXAMPLE.checkIn.at, 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'checked_in'})), false, 'a check-in carries the order ID and the mileage');
  assert.equal(eventValid(event('x', EXAMPLE.checkIn.at, 'vehicle.release', {order_id: 'ro-1', released_to: 'ap-01', entry_id: 'led-1'})), false);
  assert.equal(eventValid({...EXAMPLE.checkIn, operation: APP + '.order.delete'}), false);
  const f = fixture();
  assert.throws(() => plugin.applyEvent(f.context, f.data, {...EXAMPLE.checkIn, operation: APP + '.order.delete'}), error => error.code === 'invalid_event');
  assert.throws(() => plugin.handleTool(f.context, f.data, APP + '.env.reset', {}), error => error.code === 'unknown_tool');
});

test('Seed: a task can start mid-repair: every in-flight state loads as a seed', () => {
  // Awaiting an estimate.
  const arrived = fixture();
  arrived.event(EXAMPLE.checkIn);
  assert.deepEqual(arrived.call('order.get', {id: 'ro-2041'}).order.status_reasons, ['awaiting_estimate']);
  // Mid-repair with a supplement on hold, a revoked special-order part and a restocking fee.
  const mid = collision();
  decide(mid, 'est-2041-1', {'ln-01': 'authorize', 'ln-02': 'authorize'});
  work(mid, 'e1', '2026-03-05T09:00:00-05:00', 'ro-2041', {lines: [{line_id: 'ln-01', state: 'in_progress'}], parts: [{line_id: 'ln-02', status: 'backordered', eta: null}]});
  decide(mid, 'est-2041-1', {'ln-02': 'revoke'});
  mid.event(event('e2', '2026-03-06T09:00:00-05:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-2', kind: 'supplement',
    lines: [{line_id: 'ln-03', kind: 'labor', description: 'Replace reinforcement', amount_cents: 42000}]}));
  decide(mid, 'est-2041-2', {'ln-03': 'hold'});
  // Ready with a balance, and released with a payer amount outstanding.
  const ready = readyOrder({unpaid: true});
  const released = readyOrder();
  released.event(event('rel', '2026-03-03T10:00:00-05:00', 'vehicle.release', {order_id: 'ro-3001', released_to: 'account_holder'}));
  for (const f of [arrived, mid, ready, released]) {
    const loaded = fixture({data: f.data, now: f.now});
    assert.deepEqual(loaded.data, f.data);
    const read = x => { const {version, ...rest} = x.call('account.get'); return rest; };
    assert.deepEqual(read(loaded), read(f), 'the loaded seed reads exactly like the state it was taken from');
  }
});

test('Seed: the validator checks references, line states against the order state and ledger sums', () => {
  invalid(d => { d.account_id = 'ars-someone-else'; }, /binding/);
  invalid(d => { d.shop.timezone = 'Mars/Olympus'; }, /time zone/);
  invalid(d => { d.vehicles.push({...d.vehicles[0]}); }, /unique/);
  // At most one booked appointment and one unreleased order per vehicle.
  invalid(d => { d.appointments.push({...d.appointments[0], id: 'apt-0413', seq: d.counters.next_seq++, slot_id: 'slot-20260303-1300-collision'}); }, /more than one booked appointment/);
  invalid(d => { const o = order(d, 'ro-1377'); Object.assign(o, {state: 'ready', released_at: null, released_to: null, warranty: null}); }, /more than one repair order that is not released/);
  invalid(d => { d.appointments[0].vehicle_id = 'veh-77'; }, /unknown vehicle/);
  invalid(d => { d.appointments[0].slot_id = 'slot-20260302-1100-maintenance'; }, /another service category/);
  invalid(d => { d.slots.find(s => s.id === 'slot-20260302-0800-collision').taken = 2; }, /more vehicles than its capacity/);
  // Line states against the order state.
  invalid(d => { const l = line(d, 'est-2035-1', 'ln-01'); l.state = 'in_progress'; l.completed_at = null; }, /cannot have a line in progress|must list/);
  invalid(d => { line(d, 'est-2038-1', 'ln-01').state = 'completed'; }, /must record its start/);
  invalid(d => { line(d, 'est-2038-1', 'ln-02').state = 'authorized'; line(d, 'est-2038-1', 'ln-03').state = 'authorized'; }, /both alternatives/);
  invalid(d => { line(d, 'est-2038-1', 'ln-02').replaced = true; }, /replaced only by a reissue/);
  invalid(d => { line(d, 'est-2038-1', 'ln-01').grade = 'oem'; }, /only a part line/);
  invalid(d => { line(d, 'est-2038-1', 'ln-03').alternative_of = 'ln-77'; }, /alternative that is not another line/);
  invalid(d => { order(d, 'ro-2038').state = 'ready'; }, /must record when it became ready/);
  invalid(d => { order(d, 'ro-1377').released_to = 'ap-77'; }, /not on file/);
  // An odometer does not run backwards: not past the vehicle's reading, and not below an earlier visit.
  invalid(d => { order(d, 'ro-2038').mileage = d.vehicles.find(v => v.id === 'veh-01').mileage + 1; }, /more miles than its vehicle has on file/);
  invalid(d => { order(d, 'ro-2038').mileage = order(d, 'ro-1377').mileage - 1; }, /fewer miles than an earlier visit/);
  // The price list: a labor item is its book time at the hourly rate, and a part has a grade.
  invalid(d => { d.catalog.find(i => i.kind === 'labor').price_cents += 1; }, /book time times the hourly rate/);
  invalid(d => { d.catalog.find(i => i.kind === 'part').grade = null; }, /grade exactly when it is a part/);
  invalid(d => { d.catalog.find(i => i.kind === 'sublet').minutes = 30; }, /book time exactly when it is a labor item/);
  invalid(d => { d.catalog.push({...d.catalog[0]}); }, /Record IDs must be unique/);
  // Ledger sums.
  invalid(d => { d.invoices.find(i => i.order_id === 'ro-2035').total_cents += 1; }, /add up to/);
  invalid(d => { d.ledger_entries.find(e => e.order_id === 'ro-2035' && e.kind === 'invoice').amount_cents -= 100; }, /charged to the ledger exactly once/);
  invalid(d => { d.invoices = d.invoices.filter(i => i.order_id !== 'ro-2035'); }, /exactly one invoice/);
  invalid(d => { d.invoices.find(i => i.order_id === 'ro-2035').lines[0].amount_cents -= 500; }, /at their estimated amounts/);
  invalid(d => { order(d, 'ro-2035').storage_posted_days = 1; }, /storage days/);
  invalid(d => { d.ledger_entries.find(e => e.kind === 'remittance').payer_reference = null; }, /payer reference/);
  invalid(d => { d.coverage[0].approved_cents = null; }, /approved amount exactly when/);
  invalid(d => { d.coverage.push({...d.coverage[0], id: 'cov-dup', seq: d.counters.next_seq++}); }, /repeats a payer/);
  invalid(d => { d.notices[0].refs.order_id = 'ro-0000'; }, /unknown order/);
  invalid(d => { d.counters.next_seq = 3; }, /next sequence number/);
  // The schema itself refuses unknown fields and wrong types before any rule runs.
  assert.equal(seedValid({...seed(), admin: true}), false);
  assert.equal(seedValid(withSeed(d => { d.policy.rules.release = 'always'; })), false, 'a seed cannot claim a policy the App does not implement');
});

test('Seed: records dated after the clock load and read; writes and events wait until the clock reaches them', () => {
  const f = fixture({now: '2026-02-20T09:00:00-05:00'});   // the seed's latest record is dated 2026-02-27
  assert.equal(f.call('account.get').open_orders.length, 2, 'the seed stays readable');
  assert.equal(f.call('ledger.get', {id: 'ro-2035'}).totals.storage_accrued_cents, 0);
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize'}), 'invalid_state', /later than the current time/);
  refused(f, () => f.call('pickup.set', {id: 'ro-2035', time: '2026-03-03T10:00:00-05:00', person: 'account_holder'}), 'invalid_state');
  refused(f, () => f.call('appointment.cancel', {id: 'apt-0412'}), 'invalid_state');
  assert.equal(preview(f, 'est-2038-1', {'ln-01': 'authorize'}).refusal.code, 'invalid_state');
  assert.equal(f.call('payment.preview', {id: 'ro-2035', amount_cents: 100}).refusal.code, 'invalid_state');
  rejectedEvent(f, event('early', '2026-02-21T09:00:00-05:00', 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'checked_in', order_id: 'ro-2041', mileage: 48000}), /earlier time/);
  const latest = '2026-02-27T16:40:57-05:00';   // the instant of the latest record: the work report that made ro-2035 ready
  assert.equal(f.data.orders.find(o => o.id === 'ro-2035').ready_at, latest);
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize'}), 'invalid_state');
  f.advance('2026-02-27T16:40:56-05:00');
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize'}), 'invalid_state', /later than the current time/);
  f.advance(latest);
  decide(f, 'est-2038-1', {'ln-01': 'authorize'});
});

test('Seed: reads never change a record, also when time has made things expire', () => {
  const f = fixture(), before = f.data;
  f.advance('2026-06-01T09:00:00-04:00');
  for (const [name, args] of [['account.get', {}], ['order.get', {id: 'ro-2038'}], ['order.get', {id: 'ro-2035'}], ['estimate.get', {id: 'est-2038-1'}],
    ['ledger.get', {id: 'ro-2035'}], ['slots.search', {service_type_id: 'oil-service'}], ['vehicle.history', {id: 'veh-03'}], ['activity.list', {}], ['policy.get', {}]]) f.call(name, args);
  assert.deepEqual(f.data, before, 'expiry, storage and the appointment cutoff are derived, not stored');
  const ledger = f.call('ledger.get', {id: 'ro-2035'});
  assert.equal(ledger.storage.charged_days, 92);
  assert.equal(f.call('estimate.get', {id: 'est-2038-1'}).estimate.expired, true);
  assert.equal(f.call('account.get').appointments[0].status, 'booked', 'a missed appointment is marked only by a no_show event');
});

// ---- the page's own folder ------------------------------------------------------------------------
test('Page: the folder the Host publishes holds the page\'s own files, and its stylesheet sets no text under 12 pixels', () => {
  const site = path.join(root, 'gui/site'), list = (dir, at = '') => fs.readdirSync(path.join(dir, at), {withFileTypes: true})
    .flatMap(e => e.isDirectory() ? list(dir, path.join(at, e.name)) : [path.join(at, e.name)]).sort();
  assert.deepEqual(list(site), ['art/service-bay.svg', 'favicon.svg', 'index.html', 'site.css']);
  const web = require('../contribution/gui.json').extensions.find(e => e.namespace === 'pale.web').data;
  assert.deepEqual([web.page, web.controller, web.root, web.spa, web.status], ['gui/site/index.html', 'gui/src/app.js', 'gui/site', true, 'implemented']);
  // The document loads its own stylesheet, icon and controller and nothing from another origin or from the shared shell.
  const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8'), loads = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(loads, ['/favicon.svg', '/site.css', '/app.js']);
  const controller = fs.readFileSync(path.join(root, 'gui/src/app.js'), 'utf8');
  assert.ok(!/^import /m.test(controller) && !controller.includes('/shared/'), 'the controller imports nothing');
  assert.deepEqual([...new Set([...controller.matchAll(/src: '([^']+)'/g)].map(m => m[1]))], ['/art/service-bay.svg']);
  // Nothing is stored in the browser, and no text from a record is turned into markup.
  for (const banned of ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'innerHTML', 'insertAdjacentHTML', 'outerHTML', 'eval(']) assert.ok(!controller.includes(banned), banned);
  // Every font size of the stylesheet is at least 12 pixels; no rule takes anything from another origin.
  const css = fs.readFileSync(path.join(site, 'site.css'), 'utf8'), sizes = [...css.matchAll(/font-size:\s*([\d.]+)px/g)].map(m => Number(m[1]));
  assert.ok(sizes.length > 40 && Math.min(...sizes) >= 12, 'smallest font size ' + Math.min(...sizes));
  assert.ok(!/url\(|@import/.test(css), 'the stylesheet loads nothing');
  // The drawings are the package's own SVG: no script, no link out, no embedded picture.
  for (const file of ['favicon.svg', 'art/service-bay.svg']) {
    const drawing = fs.readFileSync(path.join(site, file), 'utf8');
    assert.ok(!/<script|href=|<image|<foreignObject|on[a-z]+=/.test(drawing), file);
  }
});
