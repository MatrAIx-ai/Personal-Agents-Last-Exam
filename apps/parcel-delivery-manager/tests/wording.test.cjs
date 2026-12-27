'use strict';
// Times in text meant for people. Structured fields stay UTC timestamps and calendar days;
// sentences written into the ledger use the zone where the time matters, with its name.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const t = require('../src/time.cjs');
const {fixture, ev, submit, authorize, actAs} = require('./harness.cjs');

test('days and instants are worded in the zone they belong to', () => {
  assert.equal(t.sayDay('2026-03-04'), 'Wed, Mar 4, 2026');
  assert.equal(t.sayDay('2025-12-31'), 'Wed, Dec 31, 2025');
  assert.equal(t.sayDay('2026-01-01'), 'Thu, Jan 1, 2026');
  // Winter (UTC-5) and summer (UTC-4) in Detroit, and a local day that differs from the UTC day.
  assert.equal(t.sayTime('2026-03-04T15:00:00Z', 'America/Detroit'), 'Wed, Mar 4, 2026, 10:00 AM Detroit time');
  assert.equal(t.sayTime('2026-07-01T03:30:00Z', 'America/Detroit'), 'Tue, Jun 30, 2026, 11:30 PM Detroit time');
  assert.equal(t.sayTime(Date.parse('2026-03-08T13:00:00Z'), 'America/Detroit'), 'Sun, Mar 8, 2026, 9:00 AM Detroit time');
  assert.equal(t.sayTime('2026-03-04T15:05:00Z', 'UTC'), 'Wed, Mar 4, 2026, 3:05 PM UTC');
  // The twelve-hour clock at its edges: midnight, the last minute of the morning, noon, one o'clock and the last minute of the day.
  assert.deepEqual(['00:00', '00:59', '11:59', '12:00', '12:01', '13:00', '23:59'].map(at => t.sayTime('2026-03-04T' + at + ':00Z', 'UTC').slice(18)),
    ['12:00 AM UTC', '12:59 AM UTC', '11:59 AM UTC', '12:00 PM UTC', '12:01 PM UTC', '1:00 PM UTC', '11:59 PM UTC']);
  assert.equal(t.zoneName('America/Argentina/Buenos_Aires'), 'Buenos Aires time');
  assert.equal(t.zoneName('Europe/London'), 'London time');
});

test('every parcel view names the carrier time zone', () => {
  const f = fixture(), zone = f.data.carrier.time_zone;
  assert.equal(zone, 'America/Detroit');
  assert.deepEqual(f.call('shipments.list', {include_closed: true}).items.map(x => x.time_zone), [zone, zone, zone]);
  assert.equal(f.call('shipments.get', {id: 'S001'}).shipment.time_zone, zone);
  assert.equal(f.call('options.get', {id: 'S001'}).options.time_zone, zone);
  authorize(f, 'S002', {collector_person_id: 'person-alex', expires_at: '2026-03-04T12:00:00Z'});
  const alex = actAs(f, 'person-alex');
  assert.equal(alex.call('shipments.list').items[0].time_zone, zone);
  assert.equal(alex.call('shipments.get', {id: 'S002'}).shipment.time_zone, zone, 'A collector needs the zone to read the deadline');
});

test('sentences written by the App carry local times with the zone name, never a raw timestamp', () => {
  const f = fixture();
  const preview = f.call('change.preview', {id: 'S001', kind: 'hold', hold_until: '2026-03-08'}).preview;
  assert.match(preview.summary, /^Hold the parcel until Sun, Mar 8, 2026, then deliver to Home \(418 Larchmere Row, Harlow Bay\)\./);
  submit(f, 'S003', {kind: 'reschedule', delivery_date: '2026-03-07'});
  assert.match(f.call('shipments.get', {id: 'S003'}).shipment.timeline.at(-1).summary, /on Sat, Mar 7, 2026\. Waiting for the carrier\.$/);
  f.event(ev('transit_update', '2026-03-02T16:00:00Z', {shipment_id: 'S001', plan_revision: 1, status: 'in_transit', estimated_delivery: '2026-03-05'}));
  assert.equal(f.call('shipments.get', {id: 'S001'}).shipment.timeline.at(-1).summary, 'In transit; estimated delivery Thu, Mar 5, 2026.');
  const grant = f.call('grant.preview', {id: 'S002', collector_person_id: 'person-alex', expires_at: '2026-03-04T12:00:00Z'}).preview;
  assert.match(grant.summary, /at Larchmere Pharmacy counter until Wed, Mar 4, 2026, 7:00 AM Detroit time with their own pass/);
  authorize(f, 'S002', {collector_person_id: 'person-alex', expires_at: '2026-03-04T12:00:00Z'});
  assert.match(f.data.notices.at(-1).message, /authorized you to collect Two paperback books at Larchmere Pharmacy counter until Wed, Mar 4, 2026, 7:00 AM Detroit time\.$/);
  assert.match(f.call('shipments.get', {id: 'S002'}).shipment.timeline.at(-1).summary, /until Wed, Mar 4, 2026, 7:00 AM Detroit time\.$/);
  // A pickup deadline is worded in the pickup point's zone, a failed-delivery deadline in the carrier's.
  const there = fixture({seed: (() => { const d = structuredClone(require('../fixtures/minimal.json')); d.pickup_points.find(p => p.id === 'P03').time_zone = 'America/Vancouver'; return d; })()});
  const id = submit(there, 'S001', {kind: 'redirect', point_id: 'P03'});
  there.event(ev('change_resolved', '2026-03-02T15:00:00Z', {shipment_id: 'S001', change_id: id, base_plan_revision: 1, decision: 'applied', reason: null}));
  there.event(ev('pickup_ready', '2026-03-03T15:00:00Z', {shipment_id: 'S001', plan_revision: 2, point_id: 'P03', pickup_epoch: 1}));
  assert.match(there.data.notices.at(-1).message, /is ready at Quay Street depot counter until Fri, Mar 6, 2026, 7:00 AM Vancouver time\.$/);
  there.event(ev('delivery_failed', '2026-03-04T20:00:00Z', {shipment_id: 'S003', plan_revision: 1, reason: 'Nobody was available to receive the parcel.'}));
  assert.match(there.data.notices.at(-1).message, /by Thu, Mar 5, 2026, 3:00 PM Detroit time, or the parcel will be returned\.$/);
});

test('no sentence in any delivered ledger carries a raw timestamp or a bare ISO date', () => {
  const dir = path.join(__dirname, '../fixtures'), files = ['minimal.json', ...fs.readdirSync(path.join(dir, 'seeds')).filter(x => x.endsWith('.json') && x !== 'index.json').map(x => 'seeds/' + x)];
  const history = path.join(dir, 'history');
  if (fs.existsSync(history)) files.push(...fs.readdirSync(history).filter(x => x.endsWith('.json') && !/index|coverage/.test(x)).map(x => 'history/' + x));
  let sentences = 0;
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    const texts = [...data.shipments.flatMap(s => [...s.timeline.map(e => e.summary), s.return_info?.reason, s.attempt?.reason]), ...data.notices.map(n => n.message),
      ...data.changes.map(c => c.reason), ...data.grants.map(g => g.end_reason), ...data.pickup_points.map(p => p.status_note)].filter(Boolean);
    for (const text of texts) { sentences++; assert.doesNotMatch(text, /\d{4}-\d{2}-\d{2}|\d{2}:\d{2}:\d{2}|\bUTC\b/, file + ': ' + text); }
  }
  assert.ok(files.length >= 9 && sentences > 150);
});
