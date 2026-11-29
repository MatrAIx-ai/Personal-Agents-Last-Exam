'use strict';
// The evaluation dataset (fixtures/history): two years of synthetic history for the six
// catalog identities. These tests read the delivered files, not the generator's memory.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const t = require('../src/time.cjs');
const history = require('../scripts/build-history.cjs');
const coverage = require('../scripts/coverage.cjs');
const {fixture, rejects, ev, submit} = require('./harness.cjs');

const dir = path.join(__dirname, '../fixtures/history');
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const ledger = JSON.parse(fs.readFileSync(path.join(dir, 'ledger.json'), 'utf8'));
const binding = require('../fixtures/binding.json');
const ZONE = index.window.time_zone;
const day = at => t.localDate(Date.parse(at), ZONE);
const as = (person, data = ledger, virtual_now = index.virtual_now) =>
  fixture({seed: {...data, account_id: binding.accounts.find(a => a.owner_person_id === person).account_id, owner_person_id: person}, virtual_now, logging: false});
const stamps = data => [...data.shipments.flatMap(s => [s.created_at, s.updated_at, ...s.timeline.map(e => e.at), ...s.history.map(e => e.at)]),
  ...data.changes.flatMap(c => [c.created_at, ...c.history.map(e => e.at)]), ...data.grants.flatMap(g => [g.created_at, ...g.history.map(e => e.at)]),
  ...data.passes.flatMap(p => [p.issued_at, p.ended_at]), ...data.notices.map(n => n.at), ...data.pickup_points.map(p => p.updated_at)].filter(Boolean);
const tally = (list, key) => list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {});

test('the dataset on disk is what its generator produces and its coverage report is what the count produces', () => {
  assert.deepEqual(history.build({check: true}), []);
  assert.deepEqual(coverage.build({check: true}), []);
  assert.equal(coverage.report().files[0].sha256, index.ledger_sha256);
  assert.deepEqual(index.counts, {shipments: ledger.shipments.length, changes: ledger.changes.length, grants: ledger.grants.length, passes: ledger.passes.length, notices: ledger.notices.length});
});

test('the dataset covers 2025-01-01 through 2026-12-31 in the carrier time zone, with nothing outside it', () => {
  const c = coverage.measure(ledger);
  assert.deepEqual([index.window.from, index.window.to, ZONE, index.virtual_now], ['2025-01-01', '2026-12-31', 'America/Toronto', '2027-01-01T05:00:00Z']);
  assert.deepEqual([c.out_of_window, c.invalid_dates, c.months_without_activity], [[], [], []]);
  assert.equal(c.months_with_activity, 24);
  assert.ok(c.distinct_dates >= 450 && c.earliest <= '2025-01-07' && c.latest === '2026-12-31', 'Dates: ' + c.distinct_dates + ' from ' + c.earliest + ' to ' + c.latest);
  assert.ok(c.gaps.longest_days <= 14, 'Longest gap: ' + c.gaps.longest_days);
  // Each recipient has parcels in every month, and each source spans both years.
  for (const month of c.by_month) for (const [person, parcels] of Object.entries(month.by_recipient)) assert.ok(parcels >= 1, person + ' has no parcel in ' + month.month);
  for (const s of c.sources) assert.ok(s.records > 0 && s.earliest < '2025-02' && s.latest > '2026-12', s.id + ' spans ' + s.earliest + ' to ' + s.latest);
  // Nothing is recorded after the instant the ledger is loaded at.
  const last = Math.max(...stamps(ledger).map(Date.parse));
  assert.ok(last <= Date.parse(index.virtual_now) && Math.min(...stamps(ledger).map(Date.parse)) >= history.START);
});

test('the dataset loads for every identity and each sees only what they may', () => {
  const live = ledger.grants.filter(g => g.status === 'active');
  assert.equal(live.length, 1, 'One authorization is current when the window ends');
  for (const actor of index.actors) {
    const f = as(actor.owner_person_id), seen = f.call('shipments.list', {include_closed: true}).items;
    if (actor.role === 'recipient') {
      assert.equal(seen.length, actor.parcels);
      assert.ok(seen.every(x => x.access === 'recipient') && actor.parcels >= 50);
    } else {
      const expected = live.filter(g => g.collector_person_id === actor.owner_person_id).map(g => g.shipment_id);
      assert.deepEqual(seen.map(x => x.id), expected, actor.owner_person_id);
      assert.ok(seen.every(x => x.access === 'delegate' && x.tracking_number === null && x.sender_label === null));
      assert.equal(f.call('changes.list').items.length, 0);
    }
  }
  // Two years of someone else's parcels stay invisible, by ID and by search.
  const idris = as('person-idris'), mayas = ledger.shipments.filter(s => s.recipient_person_id === 'person-maya');
  for (const s of [mayas[0], mayas.at(-1)]) rejects(idris, () => idris.call('shipments.get', {id: s.id}), 'not_found');
  assert.equal(idris.call('shipments.list', {include_closed: true, query: 'Brightleaf'}).items.length, 0);
  assert.ok(idris.call('notices.list').items.every(n => n.audience.includes('person-idris')));
});

test('the history has the variety and the habits it describes', () => {
  const kinds = tally(ledger.changes, c => c.kind + '/' + c.status), grants = tally(ledger.grants, g => g.status), status = tally(ledger.shipments, s => s.status);
  for (const key of ['reschedule/applied', 'reschedule/rejected', 'reschedule/cancelled', 'reschedule/pending', 'address/applied', 'address/rejected', 'hold/applied', 'redirect/applied', 'home_delivery/applied']) assert.ok(kinds[key] >= 1, key);
  for (const key of ['active', 'consumed', 'revoked', 'replaced', 'invalidated']) assert.ok(grants[key] >= 1, 'authorization ' + key);
  for (const key of ['delivered', 'collected', 'returned', 'in_transit', 'at_pickup', 'attempt_failed']) assert.ok(status[key] >= 1, 'status ' + key);
  assert.deepEqual(Object.keys(tally(ledger.shipments, s => s.policy_id)).sort(), ledger.policies.map(p => p.id).sort(), 'Every delivery profile is used');
  const events = tally(ledger.shipments.flatMap(s => s.timeline), e => e.kind);
  for (const kind of ['delivery_failed', 'hold_ended', 'relocated', 'collector_authorized', 'collector_revoked', 'return_started', 'change_rejected', 'change_cancelled']) assert.ok(events[kind] >= 1, kind);
  assert.ok(ledger.notices.some(n => n.type === 'point_closed' && n.audience.length === 2), 'A closure reaches the recipient and the collector with a current authorization');
  // Seasons: the two months before the holidays are busier than the two after.
  const shipped = months => ledger.shipments.filter(s => months.includes(day(s.created_at).slice(0, 7))).length;
  assert.ok(shipped(['2025-11', '2025-12']) > shipped(['2025-01', '2025-02']) && shipped(['2026-11', '2026-12']) > shipped(['2026-01', '2026-02']));
  // Repeat behaviour: a book box every month for one recipient, a quarterly order for two others.
  const boxes = ledger.shipments.filter(s => s.contents_label === 'Monthly book box');
  assert.equal(new Set(boxes.map(s => day(s.created_at).slice(0, 7))).size, 24);
  assert.equal(ledger.shipments.filter(s => s.contents_label === 'Vitamin order').length, 16);
  // A habit that changes: one recipient moves from missed home deliveries to the lockers.
  const idris = ledger.shipments.filter(s => s.recipient_person_id === 'person-idris'), viaPoint = list => list.filter(s => s.timeline.some(e => e.kind === 'pickup_ready')).length / list.length;
  assert.ok(viaPoint(idris.filter(s => s.created_at >= '2026')) > viaPoint(idris.filter(s => s.created_at < '2025-06')) + 0.15);
  // The carrier does not deliver on Sundays or public holidays, and storms stop deliveries.
  for (const s of ledger.shipments.filter(x => x.status === 'delivered')) {
    const date = day(s.completed_at);
    assert.ok(new Date(date + 'T00:00:00Z').getUTCDay() !== 0 && !history.HOLIDAYS.has(date), s.id + ' delivered on ' + date);
  }
  assert.ok(ledger.shipments.filter(s => s.timeline.some(e => /Severe weather/.test(e.summary))).length >= 3);
  // People act during waking hours.
  const waking = at => { const clock = t.localClock(Date.parse(at), ZONE).time; return clock >= '07:00' && clock <= '23:00'; };
  assert.ok(ledger.changes.every(c => waking(c.created_at)) && ledger.grants.every(g => waking(g.created_at)) && ledger.shipments.filter(s => s.status === 'collected').every(s => waking(s.completed_at)));
});

test('the ledger as of any earlier instant is a coherent ledger with nothing from the future', () => {
  let previous = 0;
  for (const until of ['2025-01-03T12:00:00Z', '2025-03-01T12:00:00Z', '2025-07-25T18:00:00Z', '2025-11-26T16:00:00Z', '2026-01-02T03:00:00Z', '2026-07-06T20:00:00Z', '2026-12-24T12:00:00Z']) {
    const {data, virtual_now} = history.generate({until});
    assert.equal(virtual_now, until);
    const f = as('person-maya', data, until);
    assert.ok(stamps(data).every(at => Date.parse(at) <= Date.parse(until)), 'Nothing later than ' + until);
    assert.ok(data.shipments.length >= previous, 'History only grows');
    previous = data.shipments.length;
    // What had finished by then is stored exactly as in the full ledger; nothing is rewritten later.
    for (const s of data.shipments.filter(x => ['delivered', 'collected', 'returned'].includes(x.status))) assert.deepEqual(s, ledger.shipments.find(x => x.id === s.id));
    assert.equal(f.call('shipments.list', {include_closed: true}).items.length, data.shipments.filter(s => s.recipient_person_id === 'person-maya').length);
  }
  assert.equal(history.generate({until: '2025-01-03T12:00:00Z'}).data.shipments.length, 0, 'Before the first parcel the ledger holds only the directory');
  // During an incident the point is closed in the ledger of that moment and open again afterwards.
  const during = history.generate({until: '2025-11-26T16:00:00Z'}).data, moved = during.shipments.find(s => s.plan.point_id === 'P02' && s.status === 'at_pickup');
  assert.equal(during.pickup_points.find(p => p.id === 'P02').status, 'closed');
  assert.ok(moved && ledger.shipments.find(s => s.id === moved.id).timeline.some(e => e.kind === 'relocated'));
  assert.equal(ledger.pickup_points.every(p => p.status === 'open'), true);
  assert.throws(() => history.generate({until: '2027-02-01T00:00:00Z'}), /inside the dataset window/);
});

test('Agent tools answer over the whole history and work continues from the end of the window', () => {
  const maya = as('person-maya'), all = maya.call('shipments.list', {include_closed: true}).items, open = maya.call('shipments.list').items;
  assert.ok(all.length > open.length && open.every(x => !['delivered', 'collected', 'returned'].includes(x.status)));
  assert.equal(maya.call('shipments.list', {include_closed: true, query: 'book box'}).items.length, 24);
  const first = maya.call('shipments.get', {id: all.at(-1).id}).shipment;
  assert.ok(first.created_at < '2025-02' && first.timeline.length >= 3 && first.time_zone === ZONE);
  assert.equal(maya.call('changes.list').items.length, ledger.changes.filter(c => ledger.shipments.find(s => s.id === c.shipment_id).recipient_person_id === 'person-maya').length);
  assert.ok(maya.call('notices.list').items.length > 100);
  // The request still pending when the window ends blocks another, and the carrier can still decide it.
  const waiting = open.find(x => x.has_pending_change), pending = maya.call('shipments.get', {id: waiting.id}).shipment.pending_change;
  assert.equal(maya.call('options.get', {id: waiting.id}).options.reschedule.reason, 'change_pending');
  maya.event(ev('change_resolved', '2027-01-01T14:00:00Z', {shipment_id: waiting.id, change_id: pending.id, base_plan_revision: pending.base_plan_revision, decision: 'applied', reason: null}));
  assert.equal(maya.call('shipments.get', {id: waiting.id}).shipment.plan.delivery_date, pending.target.delivery_date);
  // A failed delivery from the last day can be recovered in the new year.
  const idris = as('person-idris'), failed = idris.call('shipments.list').items.find(x => x.status === 'attempt_failed');
  assert.ok(failed && !failed.deadline_passed);
  idris.advance('2027-01-01T15:00:00Z');
  const again = submit(idris, failed.id, {kind: 'reschedule', delivery_date: idris.call('options.get', {id: failed.id}).options.reschedule.earliest_date});
  assert.equal(idris.call('shipments.get', {id: failed.id}).shipment.pending_change.id, again);
  // The collector with the one current authorization has a pass; nobody else's parcels are visible to them.
  const alex = as('person-alex'), theirs = alex.call('shipments.list').items;
  assert.equal(theirs.length, 1);
  assert.equal(alex.call('pass.get', {id: theirs[0].id}).pass.role, 'delegate');
  assert.equal(alex.call('notices.list').items.length, 1);
});
