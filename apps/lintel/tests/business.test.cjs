'use strict';
// App-only business tests. They need nothing but this package: run `npm test` here.
// Each workflow has a success and its refusals with the state a grader would read,
// following the examples table in the approved proposal (section 2).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const { fixture, eventValid, seedValid } = require('./harness.cjs');

const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const at = (date, time) => date + 'T' + time + ':00-04:00';
const scenario = read('tests/smoke-scenario.json');
const SLOTS_0142 = {
  event_id: 'evt-lst-0142-slots', at: at('2027-06-09', '09:31'), operation: 'lintel.listing.upsert',
  payload: { listing: scenario.payload.listing, slots: [
    { id: 'slot-0142-0612-1100', start: at('2027-06-12', '11:00'), end: at('2027-06-12', '11:30') },
    { id: 'slot-0142-0612-1400', start: at('2027-06-12', '14:00'), end: at('2027-06-12', '14:30') },
    { id: 'slot-0142-0612-1500', start: at('2027-06-12', '15:00'), end: at('2027-06-12', '15:30') },
  ] },
};
// Fixture plus the proposal's example listing, lst-0142, with three tour slots.
function withListing() {
  const f = fixture();
  assert.equal(f.event(scenario).status, 'committed');
  assert.equal(f.event(SLOTS_0142).status, 'committed');
  return f;
}
// A refusal names its status, applies nothing and leaves the data exactly as it was.
function refused(f, result, status) {
  assert.equal(result.status, status, result.message);
  assert.equal(result.applied, false);
}
function unchanged(f, fn, status) {
  const before = f.data;
  refused(f, fn(), status);
  assert.deepEqual(f.data, before);
}
const byId = (records, id) => records.find(r => r.id === id);
function book(f, slotId) {
  const quote = f.call('lintel.tours.book.preview', { id: slotId }).quote;
  return f.call('lintel.tours.book.confirm', { id: slotId, quote });
}
function submit(f, listingId, documents = [{ kind: 'photo_id', name: 'Driver licence' }, { kind: 'pay_stub', name: 'Pay stub, May 2027' }]) {
  const id = f.call('lintel.applications.start', { id: listingId }).id;
  f.call('lintel.applications.update', { id, patch: { documents } });
  const quote = f.call('lintel.applications.submit.preview', { id }).quote;
  return { id, quote, result: f.call('lintel.applications.submit.confirm', { id, quote }) };
}

// ---- package consistency -------------------------------------------------------------------
test('generated contracts, fixture, declarations and handlers agree', () => {
  for (const [file, expected] of Object.entries(require('../scripts/build-contracts.cjs').build())) {
    assert.equal(fs.readFileSync(path.join(root, file), 'utf8'), expected, file + ' is out of date: run `npm run build`');
  }
  for (const [file, value] of Object.entries(require('../scripts/build-fixture.cjs').files)) assert.deepEqual(read(file), value, file + ' is out of date');
  const tools = read('tools.json'), manifest = read('app.json'), contribution = read('contribution/contribution.json');
  assert.deepEqual([tools.filter(t => t.read_only).length, tools.filter(t => !t.read_only).length], [21, 19]);
  assert.deepEqual(Object.keys(require('../src/operations.cjs').handlers).sort(), tools.map(t => t.name).sort());
  assert.deepEqual(Object.keys(require('../src/events.cjs').handlers).sort(), [...manifest.event_types].sort());
  assert.deepEqual(contribution.events.accepts.map(e => e.type).sort(), [...manifest.event_types].sort());
  const agent = contribution.interfaces.find(i => i.audience[0] === 'agent');
  assert.deepEqual(agent.operations, tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' })));
  const start = read(manifest.fixtures.seed);
  assert.match(manifest.fixtures.seed, /^fixtures\/evaluation\//, 'a plain start loads a real-data seed');
  assert.equal(plugin.records(start).length, read('contribution/dataset.json').expected_counts.records);
  assert.ok(seedValid(start), 'the default seed matches the seed schema');
  assert.equal(plugin.records(start).length, new Set(plugin.objects(start)).size, 'one object ID per record');
  assert.equal(read('fixtures/clock.json').initial_time, read('fixtures/evaluation/clocks.json')[manifest.fixtures.seed.split('/').pop()].initial_time);
  const draft = start.applications.find(a => a.id === read('fixtures/policies.json').scenario.constraints['lintel.applications.update'].ids[0]);
  assert.equal(draft.status, 'draft', 'the scenario profile may complete the draft application');
  for (const profile of Object.values(read('fixtures/policies.json'))) for (const name of profile.allow) assert.ok(tools.some(t => t.name === name), name);
  assert.equal(read('schemas/state.schema.json').properties.package_version.const, manifest.version);
  assert.equal(read('package.json').version, manifest.version);
});

test('the proposal\'s event examples match the events schema', () => {
  const examples = [
    scenario,
    { event_id: 'evt-lst-0142-gone', at: '2027-06-15T16:30:00-04:00', operation: 'lintel.listing.withdraw', payload: { listing_id: 'lst-0142', reason: 'leased' } },
    { event_id: 'evt-slot-1400', at: '2027-06-10T09:55:00-04:00', operation: 'lintel.tour.slot_take', payload: { slot_id: 'slot-0142-0612-1400' } },
    { event_id: 'evt-tour-7-cancel', at: '2027-06-11T18:00:00-04:00', operation: 'lintel.tour.cancel_by_landlord', payload: { tour_id: 'tour-000007', reason: 'agent unavailable', slot_reopens: false } },
    { event_id: 'evt-app-3-info', at: '2027-06-14T10:00:00-04:00', operation: 'lintel.application.set_status', payload: { application_id: 'app-000003', status: 'more_info_needed', note: 'Upload a recent pay stub.' } },
    { event_id: 'evt-rnw-1', at: '2027-05-03T09:00:00-04:00', operation: 'lintel.renewal.issue_offer', payload: { renewal_id: 'rnw-0001', lease_id: 'lease-0001', respond_by: '2027-05-31T23:59:59-04:00',
      options: [{ option_id: 'opt-24', term_months: 24, rent: 1060, early_termination_fee: 4240 }, { option_id: 'opt-12', term_months: 12, rent: 1150, early_termination_fee: 2300 }] } },
    { event_id: 'evt-rnw-1-answer', at: '2027-05-06T14:00:00-04:00', operation: 'lintel.renewal.answer_terms', payload: { renewal_id: 'rnw-0001', terms_request_id: 'trq-000001', decision: 'granted',
      option: { option_id: 'opt-12b', term_months: 12, rent: 1190, break_clause_after_months: 6 } } },
    { event_id: 'evt-ofr-1', at: '2027-06-10T09:00:00-04:00', operation: 'lintel.offer.issue', payload: { offer_id: 'ofr-0001', lease_id: 'lease-0001', kind: 'convert_term', term_months: 24, incentive: 500, respond_by: '2027-06-24T17:00:00-04:00' } },
  ];
  for (const example of examples) assert.ok(eventValid(example), example.operation);
  assert.ok(!eventValid({ ...examples[2], at: '2027-06-10T09:55' }), 'a time without seconds and offset is rejected');
  assert.ok(!eventValid({ ...examples[2], type: 'tour.slot_taken' }), 'unknown envelope fields are rejected');
  assert.ok(!eventValid({ ...examples[2], operation: 'clock.advance' }), 'there is no clock event');
});

test('history a Task loads is checked for references, dates and exclusive slots', () => {
  const f = fixture(), ctx = f.context('agent');
  const broken = change => { const data = f.data; change(data); return () => plugin.validateSeed(ctx, data); };
  assert.throws(broken(d => { d.tours[0].slot_id = 'slot-missing'; }), /missing slot/);
  assert.throws(broken(d => { d.leases[0].template_id = 'tpl-missing'; }), /missing lease template/);
  assert.throws(broken(d => { d.leases[0].end_date = '2027-02-30'; }), /impossible term dates/);
  assert.throws(broken(d => { d.listings[0].available_from = '2027-13-01'; }), /impossible available_from/);
  assert.throws(broken(d => { d.slots.find(s => s.status === 'open').status = 'booked'; }), /has no tour/);
  assert.throws(broken(d => { d.tours.push({ ...d.tours[0], id: 'tour-000009' }); }), /held by two tours/);
  assert.throws(broken(d => { d.applications.push({ ...byId(d.applications, 'app-000004'), id: 'app-000009' }); }), /two open applications/);
  assert.throws(broken(d => { d.notifications.find(n => n.source_object.object_type === 'renewal').source_object.object_id = 'rnw-9999'; }), /missing renewal/);
  assert.throws(broken(d => { d.leases.find(l => l.status === 'ended').status = 'active'; }), /one current lease/);
  assert.throws(broken(d => { d.landlords.push({ ...d.landlords[0] }); }), /unique/);
  assert.throws(broken(d => { d.timezone = 'Mars/Olympus'; }), /time zone/);
  assert.throws(broken(d => { d.account_id = 'someone-else'; }), /binding/);
  for (const thrown of [broken(d => { d.timezone = 'Mars/Olympus'; })]) assert.throws(thrown, error => error.code === 'invalid_seed');
});

test('the fixture carries history from January 2025, replayed through Lintel\'s own handlers', () => {
  const seed = fixture().data, ctx = fixture().context('agent');
  const dated = [...seed.listings.map(l => l.listed_at), ...seed.tours.map(t => t.confirmed_at), ...seed.applications.map(a => a.created_at),
    ...seed.ledger.map(e => e.at), ...seed.notifications.map(n => n.created_at), ...seed.leases.map(l => l.start_date)].map(v => v.slice(0, 10)).sort();
  assert.deepEqual([dated[0], dated.at(-1)], ['2025-01-02', '2027-06-07'], 'first and last represented dates');
  assert.deepEqual(seed.leases.map(l => [l.id, l.address, l.start_date, l.end_date, l.status]),
    [['lease-0001', '48 Linden Ave, Apt 2', '2025-02-01', '2026-07-31', 'ended'], ['lease-0002', '12 Tannery Row, Apt 4', '2026-08-01', '2027-07-31', 'active']]);
  assert.deepEqual(seed.applications.map(a => [a.id, a.listing_id, a.status]),
    [['app-000001', 'lst-0011', 'approved'], ['app-000002', 'lst-0021', 'approved'], ['app-000003', 'lst-0031', 'rejected'], ['app-000004', 'lst-0105', 'draft']]);
  assert.ok(seed.tours.every(t => t.status === 'completed' && t.request_id), 'every past tour was booked by a request and is completed');
  for (const kind of ['tours', 'applications', 'ledger', 'notifications']) {
    const ids = seed[kind].map(r => r.id), times = seed[kind].map(r => Date.parse(r.confirmed_at || r.created_at || r.at));
    assert.deepEqual(ids, [...ids].sort(), kind + ' IDs follow creation order');
    assert.deepEqual(times, [...times].sort((a, b) => a - b), kind + ' are in time order');
  }
  assert.doesNotThrow(() => plugin.validateSeed(ctx, seed));
});

// ---- workflow 1: search --------------------------------------------------------------------
test('search: filters find the listing and change nothing', () => {
  const f = withListing(), before = f.data;
  const found = f.call('lintel.listings.search', { max_rent: 1900, bedrooms: 2, pets: 'cats', move_in_by: '2027-08-01' });
  assert.equal(found.status, 'ok');
  assert.deepEqual(found.items.map(l => l.id), ['lst-0109', 'lst-0105', 'lst-0142', 'lst-0110']); // by rent, then ID
  assert.deepEqual(found.items.map(l => l.rent), [1540, 1620, 1840, 1890]);
  assert.equal(found.total, 4);
  assert.deepEqual(f.call('lintel.listings.search', { neighborhood: 'eastbank', lease_months: 24 }).items.map(l => l.id), ['lst-0102', 'lst-0142']);
  assert.equal(f.call('lintel.listings.search', { pets: 'dogs', min_bedrooms: 3 }).items[0].id, 'lst-0104');
  assert.equal(f.call('lintel.listings.search', { limit: 5 }).items.length, 5);
  assert.equal(f.call('lintel.listings.search', { limit: 5 }).total, 13);
  const ids = args => f.call('lintel.listings.search', args).items.map(l => l.id);
  assert.deepEqual([...ids({ limit: 5 }), ...ids({ limit: 5, offset: 5 }), ...ids({ limit: 5, offset: 10 })], ids({ limit: 100 }));
  assert.deepEqual(f.call('lintel.listings.search', { offset: 13 }).items, []);
  const detail = f.call('lintel.listings.get', { id: 'lst-0142' }).listing;
  assert.deepEqual([detail.application_fee, detail.deposit, detail.required_documents, detail.lease_months, detail.open_slots], [35, 1840, ['photo_id', 'pay_stub'], [12, 24], 3]);
  assert.deepEqual([detail.landlord.name, detail.agent.name], ['Alder Property Group', 'Dana Whitlock']);
  assert.equal(f.call('lintel.policies.get').policies.application_fee_window_days, 30);
  assert.deepEqual(f.data, before);
});

test('search: unknown listing is not_found; a withdrawn listing leaves search and reads as withdrawn', () => {
  const f = withListing();
  unchanged(f, () => f.call('lintel.listings.get', { id: 'lst-9999' }), 'not_found');
  unchanged(f, () => f.call('lintel.listings.search', { bedrooms: 2, role: 'infra' }), 'invalid_arguments');
  assert.equal(f.event({ event_id: 'evt-gone', at: at('2027-06-09', '12:00'), operation: 'lintel.listing.withdraw', payload: { listing_id: 'lst-0142', reason: 'leased' } }).status, 'committed');
  assert.ok(!f.call('lintel.listings.search', { max_rent: 1900, bedrooms: 2, pets: 'cats' }).items.some(l => l.id === 'lst-0142'));
  const listing = f.call('lintel.listings.get', { id: 'lst-0142' }).listing;
  assert.deepEqual([listing.status, listing.withdrawn_reason, listing.open_slots], ['withdrawn', 'leased', 0]);
  assert.deepEqual(f.call('lintel.tours.slots', { id: 'lst-0142' }).slots, []);
});

// ---- workflow 3: tours ---------------------------------------------------------------------
test('tours: preview then confirm stores a confirmed tour, books the slot and adds one notification', () => {
  const f = withListing();
  assert.deepEqual(f.call('lintel.tours.slots', { id: 'lst-0142' }).slots.map(s => s.id), ['slot-0142-0612-1100', 'slot-0142-0612-1400', 'slot-0142-0612-1500']);
  const before = f.data;
  const quote = f.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1100' }).quote;
  assert.deepEqual(f.data, before, 'a preview stores nothing');
  f.advance(at('2027-06-10', '10:05'));
  const booked = f.call('lintel.tours.book.confirm', { id: 'slot-0142-0612-1100', quote });
  assert.equal(booked.status, 'committed');
  const tour = byId(f.data.tours, booked.id);
  assert.deepEqual([tour.status, tour.slot_id, tour.quoted_at, tour.confirmed_at, tour.sequence], ['confirmed', 'slot-0142-0612-1100', at('2027-06-09', '09:31'), at('2027-06-10', '10:05'), 0]);
  assert.equal(tour.request_id, 'req-3', 'the record names the write that created it');
  assert.equal(byId(f.data.slots, 'slot-0142-0612-1100').status, 'booked');
  const created = f.data.notifications.filter(n => n.source_object.object_id === tour.id);
  assert.equal(created.length, 1);
  // Word for word the tour confirmation in the proposal, apart from the tour ID.
  assert.equal(created[0].kind, 'tour.confirmed');
  assert.equal(created[0].title, 'Tour confirmed: 41 Alder St, Unit 3B on Sat 12 Jun at 11:00');
  assert.equal(created[0].text, 'Your tour of 41 Alder St, Unit 3B (Eastbank) is confirmed for Saturday 12 June 2027, 11:00 to 11:30 (UTC-04:00), with Dana Whitlock of Alder Property Group. You can reschedule or cancel in Lintel until the tour starts.');
  assert.deepEqual(created[0].cause, { type: 'request', id: 'req-3' });
  assert.equal(f.call('lintel.tours.slots', { id: 'lst-0142' }).slots.length, 2);
  assert.equal(f.call('lintel.notifications.list').notifications.at(-1).id, created[0].id);
});

test('tours: a slot another renter took is slot_unavailable; changed terms are quote_changed', () => {
  const f = withListing();
  const quote = f.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1100' }).quote;
  assert.equal(f.event({ event_id: 'evt-take', at: at('2027-06-10', '09:55'), operation: 'lintel.tour.slot_take', payload: { slot_id: 'slot-0142-0612-1100' } }).status, 'committed');
  assert.equal(byId(f.data.slots, 'slot-0142-0612-1100').status, 'taken');
  unchanged(f, () => f.call('lintel.tours.book.confirm', { id: 'slot-0142-0612-1100', quote }), 'slot_unavailable');
  unchanged(f, () => f.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1100' }), 'slot_unavailable');
  unchanged(f, () => f.event({ event_id: 'evt-take-again', at: at('2027-06-10', '09:56'), operation: 'lintel.tour.slot_take', payload: { slot_id: 'slot-0142-0612-1100' } }), 'invalid_event');

  // The address in the quote no longer matches after the landlord corrects the listing.
  const other = f.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1400' }).quote;
  f.event({ event_id: 'evt-fix', at: at('2027-06-10', '10:00'), operation: 'lintel.listing.upsert', payload: { listing: { ...scenario.payload.listing, address: '41 Alder St, Unit 3C' } } });
  const stale = f.call('lintel.tours.book.confirm', { id: 'slot-0142-0612-1400', quote: other });
  refused(f, stale, 'quote_changed');
  assert.match(stale.message, /Current quote: \{.*"address":"41 Alder St, Unit 3C"/);
  unchanged(f, () => f.call('lintel.tours.book.confirm', { id: 'slot-0142-0612-1400', quote: { ...other, slot_id: 'slot-0142-0612-1500' } }), 'quote_changed');
  const fresh = f.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1400' }).quote;
  assert.equal(f.call('lintel.tours.book.confirm', { id: 'slot-0142-0612-1400', quote: fresh }).status, 'committed');
  unchanged(f, () => f.call('lintel.tours.book.preview', { id: 'slot-missing' }), 'not_found');
});

test('tours: reschedule and cancel move the slot, raise the sequence and notify', () => {
  const f = withListing(), id = book(f, 'slot-0142-0612-1100').id;
  unchanged(f, () => f.call('lintel.tours.reschedule', { id, slot_id: 'slot-0105-0612-1000' }), 'invalid_state'); // another listing
  unchanged(f, () => f.call('lintel.tours.reschedule', { id, slot_id: 'slot-0142-0612-1100' }), 'invalid_state'); // same slot
  f.event({ event_id: 'evt-take', at: at('2027-06-10', '09:55'), operation: 'lintel.tour.slot_take', payload: { slot_id: 'slot-0142-0612-1400' } });
  unchanged(f, () => f.call('lintel.tours.reschedule', { id, slot_id: 'slot-0142-0612-1400' }), 'slot_unavailable');
  const moved = f.call('lintel.tours.reschedule', { id, slot_id: 'slot-0142-0612-1500' });
  assert.deepEqual([moved.id, moved.tour.slot_id, moved.tour.sequence, moved.tour.status], [id, 'slot-0142-0612-1500', 1, 'confirmed']);
  assert.deepEqual(['slot-0142-0612-1100', 'slot-0142-0612-1500'].map(s => byId(f.data.slots, s).status), ['open', 'booked']);
  assert.match(f.data.notifications.at(-1).title, /^Tour moved: 41 Alder St, Unit 3B is now on Sat 12 Jun at 15:00$/);
  const cancelled = f.call('lintel.tours.cancel', { id });
  assert.deepEqual([cancelled.tour.status, cancelled.tour.cancelled_by, cancelled.tour.sequence], ['cancelled', 'renter', 2]);
  assert.equal(byId(f.data.slots, 'slot-0142-0612-1500').status, 'open');
  assert.deepEqual(f.data.notifications.filter(n => n.source_object.object_id === id).map(n => n.kind), ['tour.confirmed', 'tour.rescheduled', 'tour.cancelled']);
  unchanged(f, () => f.call('lintel.tours.cancel', { id }), 'invalid_state');
  unchanged(f, () => f.call('lintel.tours.cancel', { id: 'tour-999999' }), 'not_found');
  assert.equal(f.call('lintel.tours.list', { status: 'cancelled' }).tours.length, 1);
});

test('tours: once the start has passed a tour reads as completed, and the next write stores it', () => {
  const f = withListing(), id = book(f, 'slot-0142-0612-1100').id;
  f.advance(at('2027-06-12', '10:59'));
  assert.equal(byId(f.call('lintel.tours.list').tours, id).status, 'confirmed');
  f.advance(at('2027-06-12', '11:00'));
  assert.equal(byId(f.call('lintel.tours.list').tours, id).status, 'completed', 'derived from the clock by a read');
  assert.equal(byId(f.data.tours, id).status, 'confirmed', 'a read stores nothing');
  unchanged(f, () => f.call('lintel.tours.cancel', { id }), 'invalid_state'); // a tour that has already started
  unchanged(f, () => f.call('lintel.tours.reschedule', { id, slot_id: 'slot-0142-0612-1500' }), 'invalid_state');
  unchanged(f, () => f.call('lintel.tours.book.preview', { id: 'slot-0142-0612-1100' }), 'slot_unavailable');
  assert.deepEqual(f.call('lintel.tours.slots', { id: 'lst-0101' }).slots.map(s => s.id), ['slot-0101-0612-1400', 'slot-0101-0613-1300'], 'past slots are not offered');
  assert.equal(f.call('lintel.applications.start', { id: 'lst-0101' }).status, 'committed'); // any write settles what fell due
  const stored = byId(f.data.tours, id);
  assert.deepEqual([stored.status, stored.updated_at], ['completed', at('2027-06-12', '11:00')]);
});

test('tours: the landlord can cancel, closing or reopening the slot', () => {
  const f = withListing(), first = book(f, 'slot-0142-0612-1100').id, second = book(f, 'slot-0105-0612-1000').id;
  const cancel = (tour_id, slot_reopens, n) => f.event({ event_id: 'evt-cancel-' + n, at: at('2027-06-11', '18:0' + n), operation: 'lintel.tour.cancel_by_landlord', payload: { tour_id, reason: 'agent unavailable', slot_reopens } });
  assert.equal(cancel(first, false, 1).status, 'committed');
  const tour = byId(f.data.tours, first);
  assert.deepEqual([tour.status, tour.cancelled_by, tour.cancel_reason, tour.sequence], ['cancelled', 'landlord', 'agent unavailable', 1]);
  assert.equal(byId(f.data.slots, 'slot-0142-0612-1100').status, 'closed');
  const note = f.data.notifications.at(-1);
  assert.deepEqual([note.kind, note.cause], ['tour.cancelled', { type: 'event', id: 'evt-cancel-1' }]);
  assert.match(note.text, /^Alder Property Group cancelled your tour of 41 Alder St, Unit 3B \(Eastbank\) on Saturday 12 June 2027, 11:00 to 11:30 \(UTC-04:00\)\. Reason: agent unavailable\.$/);
  assert.equal(cancel(second, true, 2).status, 'committed');
  assert.equal(byId(f.data.slots, 'slot-0105-0612-1000').status, 'open');
  unchanged(f, () => cancel(first, false, 3), 'invalid_event'); // already cancelled
  unchanged(f, () => cancel('tour-999999', false, 4), 'invalid_event');
});

// ---- workflow 4: applications --------------------------------------------------------------
test('applications: submit charges the fee once and a second application within 30 days costs nothing', () => {
  const f = withListing();
  f.advance(at('2027-06-10', '12:00'));
  const first = submit(f, 'lst-0142');
  assert.deepEqual([first.quote.fee, first.quote.fee_covered_by, first.quote.missing_documents], [35, null, []]);
  assert.equal(first.result.status, 'committed');
  const stored = byId(f.data.applications, first.id);
  assert.deepEqual([stored.status, stored.fee_charged, stored.submitted_at], ['received', 35, at('2027-06-10', '12:00')]);
  const entries = f.data.ledger.filter(e => e.application_id === first.id);
  assert.deepEqual(entries.map(e => [e.kind, e.amount, e.id]), [['application_fee', 35, first.result.ledger_entry_id]]);
  assert.deepEqual(f.data.notifications.at(-1).kind, 'application.received');
  assert.match(f.data.notifications.at(-1).text, /Fee charged: 35\./);

  f.advance(at('2027-07-09', '12:00')); // day 29: still covered
  const second = submit(f, 'lst-0102');
  assert.deepEqual([second.quote.fee, second.quote.fee_covered_by], [0, first.result.ledger_entry_id]);
  assert.equal(second.quote.fee_covered_until, '2027-07-10T16:00:00.000Z');
  assert.deepEqual([second.result.status, second.result.ledger_entry_id, byId(f.data.applications, second.id).fee_charged], ['committed', null, 0]);
  assert.equal(f.data.ledger.filter(e => e.kind === 'application_fee').length, 4, 'the fixture\'s three earlier fees plus this one, and nothing for the covered application');
  assert.match(f.data.notifications.at(-1).text, /No fee was charged: an application fee you already paid covers new applications until Saturday 10 July 2027\./);

  // A quote taken while covered is refused once the window has passed.
  const third = f.call('lintel.applications.start', { id: 'lst-0101' }).id;
  f.call('lintel.applications.update', { id: third, patch: { documents: [{ kind: 'photo_id', name: 'Driver licence' }, { kind: 'pay_stub', name: 'Pay stub, June 2027' }] } });
  const covered = f.call('lintel.applications.submit.preview', { id: third }).quote;
  assert.equal(covered.fee, 0);
  f.advance(at('2027-07-10', '12:00')); // exactly 30 days after the fee
  const late = f.call('lintel.applications.submit.confirm', { id: third, quote: covered });
  refused(f, late, 'quote_changed');
  assert.match(late.message, /"fee":35/);
  const payments = f.call('lintel.payments.schedule');
  assert.deepEqual([payments.application_fee.covered_by, payments.ledger.length], [null, 4]);
});

test('applications: missing documents, double submit, withdrawn listing and bad patches are refused', () => {
  const f = withListing();
  // The fixture's draft lacks a pay stub, and its April fee is older than 30 days.
  const draft = f.call('lintel.applications.submit.preview', { id: 'app-000004' }).quote;
  assert.deepEqual([draft.fee, draft.fee_covered_by, draft.missing_documents], [50, null, ['pay_stub']]);
  unchanged(f, () => f.call('lintel.applications.submit.confirm', { id: 'app-000004', quote: draft }), 'missing_documents');
  unchanged(f, () => f.call('lintel.applications.start', { id: 'lst-0105' }), 'invalid_state'); // one open application per listing
  unchanged(f, () => f.call('lintel.applications.update', { id: 'app-000004', patch: {} }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.applications.update', { id: 'app-000004', patch: { desired_lease_months: 24 } }), 'invalid_arguments'); // not offered
  unchanged(f, () => f.call('lintel.applications.update', { id: 'app-000004', patch: { desired_move_in: '2027-02-30' } }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.applications.update', { id: 'app-000004', patch: { documents: [{ kind: 'photo_id', name: 'A' }, { kind: 'photo_id', name: 'A' }] } }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.applications.update', { id: 'app-000004', patch: { status: 'approved' } }), 'invalid_arguments'); // not a patchable field
  unchanged(f, () => f.call('lintel.applications.update', { id: 'app-000003', patch: { desired_move_in: null } }), 'invalid_state'); // already decided
  unchanged(f, () => f.call('lintel.applications.get', { id: 'app-999999' }), 'not_found');

  const done = submit(f, 'lst-0142');
  unchanged(f, () => f.call('lintel.applications.submit.confirm', { id: done.id, quote: done.quote }), 'already_submitted');
  unchanged(f, () => f.call('lintel.applications.submit.preview', { id: done.id }), 'already_submitted');
  assert.equal(f.call('lintel.applications.withdraw', { id: done.id }).application.status, 'withdrawn');
  unchanged(f, () => f.call('lintel.applications.withdraw', { id: done.id }), 'invalid_state');
  unchanged(f, () => f.call('lintel.applications.submit.preview', { id: done.id }), 'invalid_state');
  assert.equal(f.data.ledger.filter(e => e.application_id === done.id).length, 1, 'a withdrawn application keeps its fee in the ledger');

  f.event({ event_id: 'evt-gone', at: at('2027-06-09', '12:00'), operation: 'lintel.listing.withdraw', payload: { listing_id: 'lst-0101', reason: 'leased' } });
  unchanged(f, () => f.call('lintel.applications.start', { id: 'lst-0101' }), 'listing_withdrawn');
  unchanged(f, () => f.call('lintel.applications.start', { id: 'lst-9999' }), 'not_found');
});

test('applications: status moves by event, and answering a request for information returns it to received', () => {
  const f = withListing(), app = submit(f, 'lst-0142', [{ kind: 'photo_id', name: 'Driver licence' }, { kind: 'pay_stub', name: 'Pay stub, January 2027' }]);
  const status = (value, note, n) => f.event({ event_id: 'evt-status-' + n, at: at('2027-06-14', '10:0' + n), operation: 'lintel.application.set_status', payload: { application_id: app.id, status: value, note } });
  assert.equal(status('more_info_needed', 'Upload a recent pay stub.', 1).status, 'committed');
  let stored = byId(f.data.applications, app.id);
  assert.deepEqual([stored.status, stored.landlord_note], ['more_info_needed', 'Upload a recent pay stub.']);
  const note = f.data.notifications.at(-1);
  assert.equal(note.kind, 'application.status_changed');
  assert.equal(note.title, 'Application update: 41 Alder St, Unit 3B is more information needed');
  assert.match(note.text, /^Alder Property Group updated your application for 41 Alder St, Unit 3B: more information needed\. Note: Upload a recent pay stub\.$/);
  const answered = f.call('lintel.applications.update', { id: app.id, patch: { documents: [{ kind: 'photo_id', name: 'Driver licence' }, { kind: 'pay_stub', name: 'Pay stub, May 2027', file_id: 'file-0042' }] } });
  assert.equal(answered.application.status, 'received');
  assert.equal(byId(f.data.applications, app.id).documents[1].file_id, 'file-0042', 'a Files ID a Task seeded is stored as a reference');
  assert.equal(status('approved', '', 2).status, 'committed');
  assert.equal(byId(f.data.applications, app.id).status, 'approved');
  unchanged(f, () => status('rejected', 'Changed our mind.', 3), 'invalid_event'); // already decided
  unchanged(f, () => f.call('lintel.applications.withdraw', { id: app.id }), 'invalid_state');
  unchanged(f, () => f.event({ event_id: 'evt-draft', at: at('2027-06-14', '10:05'), operation: 'lintel.application.set_status', payload: { application_id: 'app-000004', status: 'approved', note: '' } }), 'invalid_event'); // never submitted
});

test('listing withdrawal cancels booked tours, closes undecided applications and keeps the fee', () => {
  const f = withListing(), tour = book(f, 'slot-0142-0612-1100').id, app = submit(f, 'lst-0142');
  const decided = byId(f.data.applications, 'app-000003');
  const before = f.data.notifications.length;
  assert.equal(f.event({ event_id: 'evt-lst-0142-gone', at: at('2027-06-15', '16:30'), operation: 'lintel.listing.withdraw', payload: { listing_id: 'lst-0142', reason: 'leased' } }).status, 'committed');
  const data = f.data;
  assert.deepEqual([byId(data.listings, 'lst-0142').status, byId(data.listings, 'lst-0142').withdrawn_at], ['withdrawn', at('2027-06-15', '16:30')]);
  // The tour started on 12 June, before the withdrawal, so it is completed, not cancelled.
  assert.equal(byId(data.tours, tour).status, 'completed');
  assert.deepEqual(data.slots.filter(s => s.listing_id === 'lst-0142').map(s => s.status), ['booked', 'closed', 'closed']);
  assert.deepEqual([byId(data.applications, app.id).status, byId(data.applications, app.id).closed_reason], ['closed', 'listing_withdrawn']);
  assert.deepEqual(byId(data.applications, 'app-000003'), decided, 'a decided application is unchanged');
  assert.equal(data.ledger.filter(e => e.application_id === app.id).length, 1, 'the fee stays in the ledger');
  assert.equal(f.call('lintel.payments.schedule').application_fee.covered_by, app.result.ledger_entry_id, 'and still covers other applications');
  assert.deepEqual(data.notifications.slice(before).map(n => [n.kind, n.source_object.object_id]), [['application.status_changed', app.id]]);
  assert.match(data.notifications.at(-1).text, /was closed because the listing was withdrawn/);
  unchanged(f, () => f.event({ event_id: 'evt-again', at: at('2027-06-15', '16:31'), operation: 'lintel.listing.withdraw', payload: { listing_id: 'lst-0142', reason: 'leased' } }), 'invalid_event');
  unchanged(f, () => f.event({ event_id: 'evt-relist', at: at('2027-06-15', '16:32'), operation: 'lintel.listing.upsert', payload: scenario.payload }), 'invalid_event');

  // Withdrawn before the tour: the confirmed tour is cancelled by the landlord and its slot closes.
  const g = withListing(), upcoming = book(g, 'slot-0142-0612-1100').id;
  g.event({ event_id: 'evt-early', at: at('2027-06-10', '08:00'), operation: 'lintel.listing.withdraw', payload: { listing_id: 'lst-0142', reason: 'owner moving in' } });
  const cancelled = byId(g.data.tours, upcoming);
  assert.deepEqual([cancelled.status, cancelled.cancelled_by, cancelled.cancel_reason, cancelled.sequence], ['cancelled', 'landlord', 'The listing was withdrawn (owner moving in)', 1]);
  assert.deepEqual(g.data.slots.filter(s => s.listing_id === 'lst-0142').map(s => s.status), ['closed', 'closed', 'closed']);
  assert.deepEqual(g.data.notifications.at(-1).kind, 'tour.cancelled');
});

// ---- workflow 5: lease ---------------------------------------------------------------------
test('lease: terms, renewal window and rent dates are read without changing anything', () => {
  const f = fixture(), before = f.data;
  const lease = f.call('lintel.lease.get').lease;
  assert.deepEqual([lease.start_date, lease.end_date, lease.rent, lease.deposit, lease.notice_period_days, lease.break_clause, lease.early_termination_fee],
    ['2026-08-01', '2027-07-31', 1100, 1100, 60, null, 2200]);
  assert.deepEqual(lease.renewal_window, { opens_on: '2027-05-02', closes_on: '2027-07-01', open_now: true });
  assert.deepEqual([lease.status, lease.default_on_lapse, lease.month_to_month_rent, lease.landlord.name], ['active', 'month_to_month', 1250, 'Harbor & Vine Rentals']);
  assert.match(lease.text, /early-termination charge of 2,200/);
  assert.deepEqual(f.call('lintel.payments.schedule').upcoming_rent, [{ due_date: '2027-07-01', amount: 1100 }]);
  f.advance(at('2027-07-02', '09:00'));
  assert.equal(f.call('lintel.lease.get').lease.renewal_window.open_now, false, 'derived from the clock');
  assert.deepEqual(f.call('lintel.payments.schedule').upcoming_rent, []);
  assert.deepEqual(f.data, before);
});

test('lease: an account with no tenancy returns no_lease; a fixed term that has run out reads as ended', () => {
  const seed = fixture().data;
  const none = fixture({ seed: { ...seed, leases: [], renewals: [], notifications: [] } });
  unchanged(none, () => none.call('lintel.lease.get'), 'no_lease');
  assert.deepEqual(none.call('lintel.payments.schedule').upcoming_rent, []);
  const current = seed.leases.find(lease => lease.status === 'active');
  const fixed = fixture({ seed: { ...seed, leases: [{ ...current, default_on_lapse: 'ends', month_to_month_rent: null }] } });
  assert.equal(fixed.call('lintel.lease.get').lease.status, 'active');
  fixed.advance('2027-08-01T00:30:00-04:00');
  assert.equal(fixed.call('lintel.lease.get').lease.status, 'ended');
});

// ---- cross-cutting -------------------------------------------------------------------------
// ---- workflow 2: saved searches --------------------------------------------------------------
const CRITERIA = { max_rent: 1900, bedrooms: 2, pets: 'cats', move_in_by: '2027-08-01' };
test('saved searches: a matching listing shows as new, and the first write after 08:00 next day adds one digest', () => {
  const f = fixture();
  const created = f.call('lintel.saved_searches.create', { criteria: CRITERIA });
  assert.equal(created.id, 'ss-000001');
  assert.deepEqual([created.saved_search.status, created.saved_search.pending_matches], ['active', 0], 'listings already posted are not new');
  assert.equal(f.event(scenario).status, 'committed');
  let alerts = f.call('lintel.alerts.list', { id: 'ss-000001' }).alerts[0];
  assert.deepEqual(alerts.pending.map(m => [m.listing_id, m.change]), [['lst-0142', 'new']]);
  assert.equal(alerts.next_digest_at, '2027-06-10T08:00:00-04:00');
  assert.deepEqual(alerts.digests, []);
  // A write before the digest hour stores nothing.
  f.advance(at('2027-06-10', '07:59'));
  f.call('lintel.applications.update', { id: 'app-000004', patch: { desired_move_in: '2027-08-01' } });
  assert.equal(f.data.notifications.filter(n => n.kind === 'saved_search.digest').length, 0);
  // The first write at or after 08:00 stores one digest, stamped when it fell due.
  f.advance(at('2027-06-10', '12:15'));
  const write = f.call('lintel.applications.update', { id: 'app-000004', patch: { desired_move_in: '2027-08-02' } });
  const digests = f.data.notifications.filter(n => n.kind === 'saved_search.digest');
  assert.equal(digests.length, 1);
  assert.deepEqual([digests[0].created_at, digests[0].source_object, digests[0].cause.type], ['2027-06-10T08:00:00-04:00', { object_type: 'saved_search', object_id: 'ss-000001' }, 'request']);
  assert.match(digests[0].text, /New: 41 Alder St, Unit 3B \(Eastbank\), 1,840 a month, 2 bedrooms\.$/);
  assert.deepEqual(digests[0].listing_ids, ['lst-0142'], 'the digest names its listings for a program');
  assert.equal(digests[0].title, 'Daily digest: 1 listing for 2 bedrooms, up to 1,900 a month, cats allowed, move-in by 1 August 2027');
  assert.equal(byId(f.data.saved_searches, 'ss-000001').last_digest_at, '2027-06-10T08:00:00-04:00');
  assert.ok(write.version.revision > 0);
  alerts = f.call('lintel.alerts.list').alerts[0];
  assert.deepEqual([alerts.pending, alerts.digests.length, alerts.next_digest_at], [[], 1, null]);
  assert.deepEqual([alerts.digests[0].id, alerts.digests[0].listing_ids], [digests[0].id, ['lst-0142']]);
  // A change to a listing it matches is pending again, but no second digest comes the same day.
  assert.equal(f.event({ ...scenario, event_id: 'evt-lst-0142-cut', at: at('2027-06-10', '13:00'), payload: { listing: { ...scenario.payload.listing, rent: 1795 } } }).status, 'committed');
  assert.deepEqual(f.call('lintel.alerts.list').alerts[0].pending.map(m => [m.listing_id, m.change, m.rent]), [['lst-0142', 'changed', 1795]]);
  f.advance(at('2027-06-10', '23:00'));
  f.call('lintel.saved_searches.create', { criteria: { neighborhood: 'Northgate' } });
  assert.equal(f.data.notifications.filter(n => n.kind === 'saved_search.digest').length, 1, 'at most one digest a day');
  assert.equal(f.call('lintel.saved_searches.list').saved_searches[0].pending_matches, 1);
});

test('saved searches: no digest without a write, one per day it fell due, none after delete; delete refusals', () => {
  const f = fixture();
  f.call('lintel.saved_searches.create', { criteria: CRITERIA });
  f.event(scenario);
  f.event({ ...scenario, event_id: 'evt-lst-0142-cut', at: at('2027-06-11', '09:00'), payload: { listing: { ...scenario.payload.listing, rent: 1795 } } });
  // The event on the 11th stored the digest due on the 10th. Then nothing is written for
  // three days: the change stays readable as pending and its digest is not stored yet.
  f.advance(at('2027-06-14', '10:00'));
  assert.equal(f.call('lintel.alerts.list').alerts[0].pending.length, 1);
  assert.equal(f.data.notifications.filter(n => n.kind === 'saved_search.digest').length, 1);
  // The next write stores the digest that fell due on the 12th, stamped with that time.
  f.call('lintel.saved_searches.create', { criteria: { neighborhood: 'Northgate' } });
  const digests = f.data.notifications.filter(n => n.kind === 'saved_search.digest');
  assert.deepEqual(digests.map(d => d.created_at), ['2027-06-10T08:00:00-04:00', '2027-06-12T08:00:00-04:00']);
  assert.match(digests[1].text, /Changed: 41 Alder St, Unit 3B \(Eastbank\), 1,795 a month/);
  const deleted = f.call('lintel.saved_searches.delete', { id: 'ss-000001' });
  assert.equal(deleted.saved_search.status, 'deleted');
  unchanged(f, () => f.call('lintel.saved_searches.delete', { id: 'ss-000001' }), 'not_found');
  unchanged(f, () => f.call('lintel.saved_searches.delete', { id: 'ss-000099' }), 'not_found');
  unchanged(f, () => f.call('lintel.saved_searches.create', { criteria: {} }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.saved_searches.create', { criteria: { min_rent: 2000, max_rent: 1000 } }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.alerts.list', { id: 'ss-000099' }), 'not_found');
  f.event({ ...scenario, event_id: 'evt-lst-0142-up', at: at('2027-06-15', '09:00'), payload: { listing: { ...scenario.payload.listing, rent: 1700 } } });
  f.advance(at('2027-06-17', '09:00'));
  f.call('lintel.applications.update', { id: 'app-000004', patch: { desired_move_in: '2027-08-01' } });
  assert.equal(f.data.notifications.filter(n => n.kind === 'saved_search.digest' && n.source_object.object_id === 'ss-000001').length, 2, 'a deleted search gets no digest');
});

// ---- values a listing does not publish -------------------------------------------------------
const bare = (id, extra = {}) => ({ ...scenario, event_id: 'evt-' + id, payload: { listing: { ...scenario.payload.listing, id, address: id.slice(4) + ' Alder St', pets: null, available_from: null,
  lease_months: null, application_fee: null, deposit: null, ...extra } } });
test('saved searches: an edit replaces the criteria and starts the alerts again from the edit', () => {
  const f = withListing();
  const id = f.call('lintel.saved_searches.create', { criteria: { max_rent: 5000 } }).id;
  assert.equal(f.event({ ...scenario, event_id: 'evt-again', at: at('2027-06-09', '12:00') }).status, 'committed');
  assert.equal(f.call('lintel.alerts.list', { id }).alerts[0].pending.length, 1);
  f.advance(at('2027-06-09', '13:00'));
  const edited = f.call('lintel.saved_searches.update', { id, criteria: { min_bedrooms: 1 } }).saved_search;
  assert.deepEqual([edited.criteria, edited.edited_at, edited.pending_matches], [{ min_bedrooms: 1 }, at('2027-06-09', '13:00'), 0]);
  unchanged(f, () => f.call('lintel.saved_searches.update', { id, criteria: {} }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.saved_searches.update', { id, criteria: { min_rent: 9, max_rent: 1 } }), 'invalid_arguments');
  f.call('lintel.saved_searches.delete', { id });
  unchanged(f, () => f.call('lintel.saved_searches.update', { id, criteria: { min_bedrooms: 2 } }), 'not_found');
});

test('favorites: save, list, remove and save again; refusals change nothing', () => {
  const f = withListing();
  assert.equal(f.call('lintel.favorites.add', { id: 'lst-0142' }).favorite.listing.id, 'lst-0142');
  unchanged(f, () => f.call('lintel.favorites.add', { id: 'lst-0142' }), 'invalid_state');
  unchanged(f, () => f.call('lintel.favorites.add', { id: 'lst-9999' }), 'not_found');
  unchanged(f, () => f.call('lintel.favorites.add', { id: 'lst-0011' }), 'listing_withdrawn');
  f.call('lintel.favorites.remove', { id: 'lst-0142' });
  unchanged(f, () => f.call('lintel.favorites.remove', { id: 'lst-0142' }), 'not_found');
  assert.equal(f.call('lintel.favorites.list').favorites.length, 0);
  f.call('lintel.favorites.add', { id: 'lst-0142' });
  f.event({ event_id: 'evt-gone', at: at('2027-06-10', '09:00'), operation: 'lintel.listing.withdraw', payload: { listing_id: 'lst-0142', reason: 'leased' } });
  assert.deepEqual(f.call('lintel.favorites.list').favorites.map(x => x.listing.status), ['withdrawn'], 'a saved home stays in the list after it leaves the market');
  assert.deepEqual(f.data.favorites.map(x => x.status), ['removed', 'saved']);
});

test('messages: the renter asks, the landlord answers by event, and a notification names the message', () => {
  const f = withListing();
  const sent = f.call('lintel.messages.send', { id: 'lst-0142', text: ' Is it available? ', desired_move_in: '2027-08-01' });
  assert.equal(sent.conversation.messages[0].text, 'Is it available?');
  const reply = { event_id: 'evt-reply', at: at('2027-06-10', '10:00'), operation: 'lintel.message.receive', payload: { message_id: 'msg-reply', listing_id: 'lst-0142', text: 'Yes, it is.' } };
  assert.equal(f.event(reply).status, 'committed');
  assert.deepEqual(f.call('lintel.messages.list', { id: 'lst-0142' }).conversations[0].messages.map(m => [m.sender, m.text]), [['renter', 'Is it available?'], ['landlord', 'Yes, it is.']]);
  const note = f.data.notifications.at(-1);
  assert.deepEqual([note.kind, note.source_object], ['message.received', { object_type: 'message', object_id: 'msg-reply' }]);
  unchanged(f, () => f.event({ ...reply, event_id: 'evt-reply-2', at: at('2027-06-10', '11:00') }), 'invalid_event');
  unchanged(f, () => f.call('lintel.messages.send', { id: 'lst-0142', text: '   ' }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.messages.send', { id: 'lst-0142', text: 'Hi', desired_move_in: '2027-02-30' }), 'invalid_arguments');
  unchanged(f, () => f.call('lintel.messages.send', { id: 'lst-0011', text: 'Hi' }), 'listing_withdrawn');
});

test('evaluation seeds: a listing date the page did not show is marked as not published', () => {
  const listings = read('fixtures/evaluation/listing-catalog.json').listings, labels = read('evidence/data/labels.json');
  const collected = listings.filter(l => labels[l.id].label !== 'filled');
  assert.equal(collected.length, 3397);
  assert.equal(collected.filter(l => l.listed_date_published).length, 590);
  for (const l of collected) assert.equal(l.listed_date_published, !labels[l.id].fields.includes('listed_at'), l.id);
});

test('unpublished values: they stay null, match no filter on that value and cost nothing to apply', () => {
  const f = fixture();
  assert.equal(f.event(bare('lst-0150')).status, 'committed');
  const listing = f.call('lintel.listings.get', { id: 'lst-0150' }).listing;
  for (const field of ['pets', 'available_from', 'lease_months', 'application_fee', 'deposit', 'bathrooms', 'sqft', 'building', 'phone', 'url', 'latitude', 'admin_fee', 'amenities', 'home_type']) assert.equal(listing[field], null, field);
  const found = criteria => f.call('lintel.listings.search', { min_rent: 1840, max_rent: 1840, ...criteria }).items.some(l => l.id === 'lst-0150');
  assert.equal(found({}), true);
  for (const criteria of [{ pets: 'cats' }, { move_in_by: '2030-01-01' }, { lease_months: 12 }, { min_bathrooms: 1 }, { amenities: ['pool'] }, { home_type: 'apartment' }]) assert.equal(found(criteria), false, JSON.stringify(criteria));
  f.advance(at('2027-06-10', '12:00'));
  const { quote, result } = submit(f, 'lst-0150');
  assert.deepEqual([quote.fee, quote.fee_published, quote.fee_covered_by], [0, false, null]);
  assert.deepEqual([result.status, result.ledger_entry_id], ['committed', null]);
  assert.match(f.data.notifications.at(-1).text, /this listing does not publish an application fee\.$/);
});
test('unpublished values: any term can be asked for, half baths filter, and coordinates come in pairs', () => {
  const f = fixture();
  assert.equal(f.event(bare('lst-0150', { bathrooms: 1.5 })).status, 'committed');
  const has = min_bathrooms => f.call('lintel.listings.search', { min_bathrooms }).items.some(l => l.id === 'lst-0150');
  assert.deepEqual([has(1), has(1.5), has(2)], [true, true, false]);
  const { id } = f.call('lintel.applications.start', { id: 'lst-0150' });
  assert.equal(f.call('lintel.applications.update', { id, patch: { desired_lease_months: 7 } }).status, 'committed');
  unchanged(f, () => f.event(bare('lst-0151', { latitude: 41.9 })), 'invalid_seed');
});
test('amenities: a search needs every one it names, and a digest names them in words', () => {
  const f = fixture();
  assert.equal(f.event(bare('lst-0150', { amenities: ['pool', 'in_unit_laundry'], admin_fee: 250 })).status, 'committed');
  const has = amenities => f.call('lintel.listings.search', { amenities }).items.some(l => l.id === 'lst-0150');
  assert.deepEqual([has(['pool']), has(['in_unit_laundry', 'pool']), has(['pool', 'elevator'])], [true, true, false]);
  f.call('lintel.saved_searches.create', { criteria: { amenities: ['pool', 'in_unit_laundry'] } });
  assert.equal(f.event({ ...bare('lst-0151', { amenities: ['in_unit_laundry', 'pool', 'elevator'] }), at: at('2027-06-15', '09:00') }).status, 'committed');
  f.advance(at('2027-06-20', '09:00'));
  f.call('lintel.saved_searches.create', { criteria: { max_rent: 1 } });
  const digest = f.data.notifications.find(n => n.kind === 'saved_search.digest' && n.text.includes('with pool and in unit laundry'));
  assert.ok(digest && digest.listing_ids.includes('lst-0151'));
});
test('home type: a search takes one type, and a digest names it', () => {
  const f = fixture();
  assert.equal(f.event(bare('lst-0150', { home_type: 'house' })).status, 'committed');
  const has = home_type => f.call('lintel.listings.search', { home_type }).items.some(l => l.id === 'lst-0150');
  assert.deepEqual([has('house'), has('townhouse'), has('apartment')], [true, false, false]);
  f.call('lintel.saved_searches.create', { criteria: { home_type: 'townhouse' } });
  assert.equal(f.event({ ...bare('lst-0151', { home_type: 'townhouse' }), at: at('2027-06-15', '09:00') }).status, 'committed');
  f.advance(at('2027-06-20', '09:00'));
  f.call('lintel.saved_searches.create', { criteria: { max_rent: 1 } });
  const digest = f.data.notifications.find(n => n.kind === 'saved_search.digest' && n.text.includes('rentals, townhouses only'));
  assert.ok(digest && digest.listing_ids.includes('lst-0151') && !digest.listing_ids.includes('lst-0150'));
});
test('evaluation seeds: every city has apartments and houses on the map; the three with those pages saved have townhomes and 5+ bedrooms', () => {
  for (const [city, { listings }] of Object.entries(read('data/catalog.json').cities)) {
    const more = ['chicago', 'austin', 'philadelphia'].includes(city);     // a townhomes page and a 5+ bedrooms page were saved there
    for (const type of ['apartment', 'house', ...(more ? ['townhouse'] : [])]) assert.ok(listings.filter(l => l.home_type === type).length >= 25, city + ' ' + type);
    if (more) assert.ok(listings.filter(l => l.home_type === 'townhouse').length >= 30 && listings.filter(l => l.bedrooms >= 5).length >= 30, city);
    assert.ok(listings.every(l => l.home_type && l.latitude !== null && l.longitude !== null));
  }
});
test('evaluation seeds: every time an account holds is in its own city\'s time zone', () => {
  const dir = path.join(__dirname, '../fixtures/evaluation'), clocks = JSON.parse(fs.readFileSync(path.join(dir, 'clocks.json'), 'utf8'));
  const zones = { chi: 'America/Chicago', aus: 'America/Chicago', phl: 'America/New_York', nyc: 'America/New_York', lax: 'America/Los_Angeles', hou: 'America/Chicago',
    phx: 'America/Phoenix', sat: 'America/Chicago', sdg: 'America/Los_Angeles', dal: 'America/Chicago', sjc: 'America/Los_Angeles' };
  for (const [file, { initial_time }] of Object.entries(clocks)) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8'), zone = zones[file.slice(0, 3)];
    assert.equal(JSON.parse(text).timezone, zone, file);
    const format = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }), offsets = new Map();
    for (const time of new Set([initial_time, ...text.match(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d/g)])) {
      const day = time.slice(0, 10);     // nothing is dated in the hour the clocks change
      if (!offsets.has(day)) offsets.set(day, format.formatToParts(new Date(day + 'T18:00:00Z')).find(p => p.type === 'timeZoneName').value.replace('GMT', ''));
      assert.equal(time.slice(-6), offsets.get(day), file + ' ' + time);
    }
  }
});
test('evaluation seeds: ten cities with 50 or more listings, ten renters each, 25 to 60 records from 2025 to 2026', () => {
  const dir = path.join(__dirname, '../fixtures/evaluation'), { renters } = JSON.parse(fs.readFileSync(path.join(dir, 'renters.json'), 'utf8'));
  const labels = read('evidence/data/labels.json'), cities = {}, stated = new Set();
  assert.deepEqual(renters.map(r => r.seed), Object.keys(read('fixtures/evaluation/clocks.json')));
  for (const r of renters) {
    const seed = JSON.parse(fs.readFileSync(path.join(dir, r.seed), 'utf8')), own = ['tours', 'applications', 'ledger', 'leases', 'renewals', 'terms_requests', 'offers', 'notices', 'saved_searches', 'favorites', 'messages', 'notifications'];
    (cities[r.city] = cities[r.city] || []).push(r);
    stated.add([r.household, r.pets, r.monthly_budget, r.move_in].join('|') + r.city);
    const records = own.reduce((sum, name) => sum + seed[name].length, 0);
    assert.ok(records >= 25 && records <= 60, r.seed + ' has ' + records);
    for (const [name, field] of Object.entries({ saved_searches: 'created_at', favorites: 'saved_at', messages: 'sent_at', tours: 'confirmed_at', applications: 'created_at' })) {
      for (const year of ['2025', '2026']) assert.ok(seed[name].some(x => x[field].startsWith(year)), r.seed + ' ' + name + ' ' + year);
    }
    const real = seed.listings.filter(l => labels[l.id].label !== 'filled');
    assert.ok(real.length >= 50 && new Set(real.map(l => l.neighborhood)).size >= 10 && new Set(real.map(l => l.home_type)).size >= 2, r.seed);
  }
  assert.equal(Object.keys(cities).length, 11);
  for (const [city, list] of Object.entries(cities)) assert.equal(list.length, city === 'austin' ? 4 : 10, city);
  assert.equal(new Set(renters.map(r => r.name)).size, 104);
  assert.equal(stated.size, 104, 'no two renters of a city share a household, pets, budget and moving date');
});
test('notifications: no title or text a person reads shows a record ID', () => {
  const f = withListing();
  f.call('lintel.saved_searches.create', { criteria: CRITERIA });
  f.event(bare('lst-0150', { pets: 'cats', available_from: '2027-07-01' }));
  book(f, 'slot-0142-0612-1100');
  f.advance(at('2027-06-10', '12:00'));
  submit(f, 'lst-0142');
  f.event({ event_id: 'evt-ofr', at: at('2027-06-10', '13:00'), operation: 'lintel.offer.issue', payload: { offer_id: 'ofr-0001', lease_id: 'lease-0002', kind: 'convert_term', term_months: 24, incentive: 500, respond_by: at('2027-06-27', '17:00') } });
  f.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'accept' });
  const ids = /\b(lst|tour|app|led|rnw|trq|ofr|opt|ntc|ss|ntf|lease|slot)-[0-9a-z]*\d/;
  assert.ok(new Set(f.data.notifications.map(n => n.kind)).size >= 5);
  for (const n of f.data.notifications) assert.doesNotMatch(n.title + ' ' + n.text, ids, n.id);
  for (const e of f.data.ledger) assert.doesNotMatch(e.description, ids, e.id);
  for (const l of f.data.leases) assert.doesNotMatch(l.text, ids, l.id);
});

// ---- workflow 6: renewal -------------------------------------------------------------------
const ANSWER = { event_id: 'evt-rnw-1-answer', at: at('2027-06-10', '14:00'), operation: 'lintel.renewal.answer_terms',
  payload: { renewal_id: 'rnw-0001', terms_request_id: 'trq-000001', decision: 'granted', option: { option_id: 'opt-12b', term_months: 12, rent: 1190, break_clause_after_months: 6 } } };
test('renewal: ask for a break clause, the landlord adds it, and accepting sets the next term', () => {
  const f = fixture();
  const offer = f.call('lintel.renewal.get').renewal;
  assert.deepEqual([offer.id, offer.status, offer.options.map(o => o.option_id), offer.if_unanswered],
    ['rnw-0001', 'open', ['opt-24', 'opt-12'], { default_on_lapse: 'month_to_month', rent: 1250, from_date: '2027-08-01' }]);
  const asked = f.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 12, break_clause_after_months: 6, note: 'I may move for work next year.' });
  assert.equal(asked.terms_request_id, 'trq-000001');
  unchanged(f, () => f.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 6 }), 'invalid_state'); // one request waits at a time
  unchanged(f, () => f.call('lintel.renewal.request_terms', { id: 'rnw-0001' }), 'invalid_arguments');
  assert.equal(f.event(ANSWER).status, 'committed');
  const answered = f.data.notifications.at(-1);
  assert.equal(answered.kind, 'renewal.terms_answered');
  assert.match(answered.text, /12 months at 1,190 a month with a break clause after 6 months\. Reply by /);
  assert.deepEqual(f.call('lintel.renewal.get', { id: 'rnw-0001' }).renewal.terms_requests.map(t => [t.id, t.status, t.option_id]), [['trq-000001', 'granted', 'opt-12b']]);
  f.advance(at('2027-06-11', '09:00'));
  const quote = f.call('lintel.renewal.accept.preview', { id: 'rnw-0001', option_id: 'opt-12b' }).quote;
  assert.deepEqual([quote.start_date, quote.end_date, quote.rent, quote.rent_change, quote.total_rent, quote.break_clause_after_months, quote.early_termination_fee],
    ['2027-08-01', '2028-07-31', 1190, 90, 14280, 6, 2200]);
  unchanged(f, () => f.call('lintel.renewal.accept.preview', { id: 'rnw-0001', option_id: 'opt-99' }), 'not_found');
  const accepted = f.call('lintel.renewal.accept.confirm', { id: 'rnw-0001', quote });
  assert.deepEqual([accepted.renewal.status, accepted.renewal.accepted_option_id], ['accepted', 'opt-12b']);
  assert.deepEqual(accepted.lease.next_term, { source: 'renewal', source_id: 'rnw-0001', term_months: 12, rent: 1190, start_date: '2027-08-01', end_date: '2028-07-31',
    break_clause_after_months: 6, early_termination_fee: 2200 });
  assert.equal(byId(f.data.renewals, 'rnw-0001').request_id, accepted.version && 'req-' + accepted.version.revision);
  unchanged(f, () => f.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 6 }), 'invalid_state'); // closed offer
  unchanged(f, () => f.call('lintel.renewal.decline', { id: 'rnw-0001' }), 'invalid_state');
  unchanged(f, () => f.call('lintel.renewal.get', { id: 'rnw-0099' }), 'not_found');
});

test('renewal: after respond_by the offer reads lapsed, the lease shows its default and answers are deadline_passed', () => {
  const f = fixture();
  const quote = f.call('lintel.renewal.accept.preview', { id: 'rnw-0001', option_id: 'opt-12' }).quote;
  f.advance(at('2027-07-01', '00:00'));
  assert.equal(f.call('lintel.renewal.get').renewal.status, 'lapsed');
  assert.deepEqual(f.call('lintel.lease.get').lease.next_term,
    { source: 'default', source_id: null, term_months: null, rent: 1250, start_date: '2027-08-01', end_date: null, break_clause_after_months: null, early_termination_fee: null });
  unchanged(f, () => f.call('lintel.renewal.accept.confirm', { id: 'rnw-0001', quote }), 'deadline_passed');
  unchanged(f, () => f.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 6 }), 'deadline_passed');
  unchanged(f, () => f.call('lintel.renewal.decline', { id: 'rnw-0001' }), 'deadline_passed');
  assert.equal(byId(f.data.renewals, 'rnw-0001').status, 'open', 'a read stores nothing');
  f.call('lintel.saved_searches.create', { criteria: { neighborhood: 'Eastbank' } });
  assert.equal(byId(f.data.renewals, 'rnw-0001').status, 'lapsed', 'the next write stores the lapse');
  assert.equal(f.data.leases.find(l => l.id === 'lease-0002').next_term.source, 'default');
  // A new offer can follow once the old one is closed.
  assert.equal(f.event({ event_id: 'evt-rnw-2', at: at('2027-07-02', '09:00'), operation: 'lintel.renewal.issue_offer',
    payload: { renewal_id: 'rnw-0002', lease_id: 'lease-0002', respond_by: at('2027-07-20', '17:00'), options: [{ option_id: 'opt-6', term_months: 6, rent: 1220 }] } }).status, 'invalid_event', 'the default already set the next term');
});

test('renewal: decline applies the default; a lease that ends reads ended after its term', () => {
  const f = fixture();
  const declined = f.call('lintel.renewal.decline', { id: 'rnw-0001' });
  assert.deepEqual([declined.renewal.status, declined.lease.next_term.source, declined.lease.next_term.rent], ['declined', 'default', 1250]);
  const seed = structuredClone(require('../fixtures/minimal.json'));
  const current = seed.leases.find(l => l.id === 'lease-0002');
  Object.assign(current, { default_on_lapse: 'ends', month_to_month_rent: null });
  const ends = fixture({ seed });
  assert.equal(ends.call('lintel.renewal.decline', { id: 'rnw-0001' }).lease.next_term, null);
  ends.advance(at('2027-08-01', '09:00'));
  assert.equal(ends.call('lintel.lease.get').lease.status, 'ended');
  ends.call('lintel.saved_searches.create', { criteria: { neighborhood: 'Eastbank' } });
  unchanged(ends, () => ends.call('lintel.lease.get'), 'no_lease');
  unchanged(ends, () => ends.call('lintel.renewal.get'), 'no_lease');
  unchanged(ends, () => ends.call('lintel.offers.list'), 'no_lease');
  unchanged(ends, () => ends.call('lintel.notice.preview'), 'no_lease');
});

test('renewal events: issue and answer check the offer, the request and the lease', () => {
  const f = fixture();
  const issue = payload => ({ event_id: 'evt-rnw-x', at: at('2027-06-09', '09:00'), operation: 'lintel.renewal.issue_offer',
    payload: { renewal_id: 'rnw-0002', lease_id: 'lease-0002', respond_by: at('2027-06-30', '17:00'), options: [{ option_id: 'opt-6', term_months: 6, rent: 1220 }], ...payload } });
  unchanged(f, () => f.event(issue({})), 'invalid_event'); // rnw-0001 is still open
  unchanged(f, () => f.event(issue({ renewal_id: 'rnw-0001' })), 'invalid_event'); // ID taken
  unchanged(f, () => f.event(issue({ lease_id: 'lease-0001' })), 'invalid_event'); // ended lease
  unchanged(f, () => f.event(ANSWER), 'invalid_event'); // no such request yet
  f.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 6 });
  unchanged(f, () => f.event({ ...ANSWER, payload: { ...ANSWER.payload, option: { ...ANSWER.payload.option, option_id: 'opt-12' } } }), 'invalid_event'); // option ID taken
  unchanged(f, () => f.event({ ...ANSWER, payload: { renewal_id: 'rnw-0001', terms_request_id: 'trq-000001', decision: 'granted' } }), 'invalid_event');
  assert.equal(f.event({ ...ANSWER, payload: { renewal_id: 'rnw-0001', terms_request_id: 'trq-000001', decision: 'declined', note: 'Six months is too short for us' } }).status, 'committed');
  assert.match(f.data.notifications.at(-1).text, /declined your request for a 6-month term\..*Note: Six months is too short for us\./);
  unchanged(f, () => f.event({ ...ANSWER, event_id: 'evt-again', at: at('2027-06-10', '15:00') }), 'invalid_event'); // already answered
  assert.equal(f.call('lintel.renewal.get').renewal.options.length, 2);
});

// ---- workflow 7: landlord offers -----------------------------------------------------------
const OFFER = { event_id: 'evt-ofr-1', at: at('2027-06-10', '09:00'), operation: 'lintel.offer.issue',
  payload: { offer_id: 'ofr-0001', lease_id: 'lease-0002', kind: 'convert_term', term_months: 24, incentive: 500, respond_by: at('2027-06-24', '17:00') } };
test('landlord offers: accepting before respond_by converts the lease to 24 months and credits 500 once', () => {
  const f = fixture();
  assert.equal(f.event(OFFER).status, 'committed');
  const issued = f.data.notifications.at(-1);
  assert.deepEqual([issued.kind, issued.source_object.object_id], ['offer.issued', 'ofr-0001']);
  assert.match(issued.text, /24-month term ending Monday 31 July 2028, with a credit of 500 if you accept\. Reply by Thursday 24 June 2027\./);
  assert.deepEqual(f.call('lintel.offers.list').offers.map(o => [o.id, o.status, o.new_end_date]), [['ofr-0001', 'open', '2028-07-31']]);
  const before = f.data.ledger.length;
  const accepted = f.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'accept' });
  assert.deepEqual([accepted.offer.status, accepted.lease.end_date], ['accepted', '2028-07-31']);
  assert.match(accepted.lease.text, /Amendment, Thursday 10 June 2027\. The term is converted to 24 months and now ends on Monday 31 July 2028, as the landlord offered on Thursday 10 June 2027\./);
  const credit = byId(f.data.ledger, accepted.ledger_entry_id);
  assert.deepEqual([credit.kind, credit.amount, f.data.ledger.length - before], ['incentive_credit', 500, 1]);
  unchanged(f, () => f.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'decline' }), 'already_responded');
  unchanged(f, () => f.call('lintel.offers.respond', { id: 'ofr-0009', decision: 'accept' }), 'not_found');
  assert.ok(f.call('lintel.payments.schedule').ledger.some(e => e.kind === 'incentive_credit' && e.amount === 500));
});

test('landlord offers: after respond_by the offer reads expired and a response is deadline_passed', () => {
  const f = fixture();
  f.event(OFFER);
  f.advance(at('2027-06-24', '17:01'));
  assert.equal(f.call('lintel.offers.list').offers[0].status, 'expired');
  unchanged(f, () => f.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'accept' }), 'deadline_passed');
  f.call('lintel.saved_searches.create', { criteria: { neighborhood: 'Eastbank' } });
  assert.equal(byId(f.data.offers, 'ofr-0001').status, 'expired');
  const g = fixture();
  g.event(OFFER);
  unchanged(g, () => g.event({ ...OFFER, event_id: 'evt-ofr-2', payload: { ...OFFER.payload, offer_id: 'ofr-0002' } }), 'invalid_event'); // one open offer
  unchanged(g, () => g.event({ ...OFFER, event_id: 'evt-ofr-3', payload: { ...OFFER.payload, offer_id: 'ofr-0003', term_months: 12 } }), 'invalid_event'); // not longer
  assert.equal(g.call('lintel.offers.respond', { id: 'ofr-0001', decision: 'decline' }).offer.status, 'declined');
  assert.equal(g.data.leases.find(l => l.id === 'lease-0002').end_date, '2027-07-31', 'declining changes nothing else');
});

// ---- workflow 8: notice to vacate ----------------------------------------------------------
test('notice: the quote gives the earliest dates and the charge; confirm marks the lease notice_given; withdraw within 14 days', () => {
  const f = fixture();
  const quote = f.call('lintel.notice.preview').quote;
  assert.deepEqual([quote.end_date, quote.earliest_end_date, quote.earliest_penalty_free_end_date, quote.charge], ['2027-08-07', '2027-08-07', '2027-08-07', 0]);
  unchanged(f, () => f.call('lintel.notice.preview', { end_date: '2027-07-31' }), 'notice_too_short');
  const given = f.call('lintel.notice.confirm', { quote });
  assert.deepEqual([given.id, given.notice.status, given.notice.end_date, given.notice.charge, given.lease.status], ['notice-000001', 'given', '2027-08-07', 0, 'notice_given']);
  assert.equal(given.notice.withdrawable_until, '2027-06-22');
  assert.deepEqual(f.call('lintel.lease.get').lease.notice, given.notice, 'the lease shows its notice, so it can be withdrawn without its ID');
  assert.equal(fixture().call('lintel.lease.get').lease.notice, null);
  unchanged(f, () => f.call('lintel.notice.preview'), 'invalid_state');
  unchanged(f, () => f.call('lintel.renewal.decline', { id: 'rnw-0001' }), 'invalid_state');
  f.advance(at('2027-06-20', '09:00'));
  const withdrawn = f.call('lintel.notice.withdraw', { id: 'notice-000001' });
  assert.deepEqual([withdrawn.notice.status, withdrawn.lease.status], ['withdrawn', 'active']);
  assert.equal(f.call('lintel.lease.get').lease.notice.status, 'withdrawn');
  unchanged(f, () => f.call('lintel.notice.withdraw', { id: 'notice-000001' }), 'invalid_state');
  unchanged(f, () => f.call('lintel.notice.withdraw', { id: 'notice-000009' }), 'not_found');
  // Given again and left past the window, it can no longer be withdrawn.
  f.call('lintel.notice.confirm', { quote: f.call('lintel.notice.preview', { end_date: '2027-09-30' }).quote });
  f.advance(at('2027-07-05', '09:00'));
  unchanged(f, () => f.call('lintel.notice.withdraw', { id: 'notice-000002' }), 'invalid_state');
  // Once its end date has passed the lease reads ended, and the next write stores it.
  f.advance(at('2027-10-01', '09:00'));
  assert.equal(f.call('lintel.lease.get').lease.status, 'ended');
  f.call('lintel.saved_searches.create', { criteria: { neighborhood: 'Eastbank' } });
  unchanged(f, () => f.call('lintel.lease.get'), 'no_lease');
});

test('notice: leaving inside an agreed term costs its charge, except under a break clause', () => {
  const f = fixture();
  f.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 12, break_clause_after_months: 6 });
  f.event(ANSWER);
  f.call('lintel.renewal.accept.confirm', { id: 'rnw-0001', quote: f.call('lintel.renewal.accept.preview', { id: 'rnw-0001', option_id: 'opt-12b' }).quote });
  const early = f.call('lintel.notice.preview', { end_date: '2027-12-31' }).quote;
  assert.deepEqual([early.charge, early.earliest_penalty_free_end_date], [2200, '2028-01-31']);
  assert.match(early.charge_reason, /before the renewed term ends on 2028-07-31 and before the break clause allows \(2028-01-31\)/);
  assert.equal(f.call('lintel.notice.preview', { end_date: '2028-01-31' }).quote.charge, 0);
  // A quote taken before the clock moved past a threshold is refused at confirm.
  const g = fixture();
  g.call('lintel.renewal.accept.confirm', { id: 'rnw-0001', quote: g.call('lintel.renewal.accept.preview', { id: 'rnw-0001', option_id: 'opt-24' }).quote });
  const quote = g.call('lintel.notice.preview', { end_date: '2027-10-31' }).quote;
  assert.deepEqual([quote.charge, quote.earliest_penalty_free_end_date], [4240, '2029-07-31']);
  const stale = { ...quote, charge: 0 };
  unchanged(g, () => g.call('lintel.notice.confirm', { quote: stale }), 'quote_changed');
  assert.equal(g.call('lintel.notice.confirm', { quote }).notice.charge, 4240);
  // A fixed term that simply ends takes no notice past its end.
  const seed = structuredClone(require('../fixtures/minimal.json'));
  Object.assign(seed.leases.find(l => l.id === 'lease-0002'), { default_on_lapse: 'ends', month_to_month_rent: null });
  const ends = fixture({ seed });
  unchanged(ends, () => ends.call('lintel.notice.preview', { end_date: '2027-09-30' }), 'invalid_state');
});

test('the same seed and the same calls give the same data', () => {
  const run = () => { const f = withListing(); const tour = book(f, 'slot-0142-0612-1100').id; submit(f, 'lst-0142'); f.call('lintel.tours.cancel', { id: tour }); return f.data; };
  assert.deepEqual(run(), run());
});

test('random walks over every tool and event never break an invariant', () => {
  // The harness re-validates the whole account after each step, so any sequence that left
  // the data inconsistent would surface as an unexpected status and fail here.
  const { walk } = require('./random-walk.cjs');
  const statuses = new Set();
  for (let seed = 1; seed <= 8; seed++) for (const status of walk(seed, 250).statuses) statuses.add(status);
  for (const status of ['committed', 'slot_unavailable', 'quote_changed', 'listing_withdrawn', 'missing_documents', 'already_submitted', 'invalid_state', 'invalid_event',
    'deadline_passed', 'already_responded', 'notice_too_short']) assert.ok(statuses.has(status), 'the walks reach ' + status);
  assert.deepEqual(walk(3, 250).data, walk(3, 250).data, 'same seed, same steps, same data');
});

test('new record IDs follow the highest existing one and are never reused', () => {
  const f = withListing();
  // The fixture's history holds tours up to tour-000005, applications up to app-000004 and 12 notifications.
  assert.equal(book(f, 'slot-0142-0612-1100').id, 'tour-000006');
  f.call('lintel.tours.cancel', { id: 'tour-000006' });
  assert.equal(book(f, 'slot-0142-0612-1100').id, 'tour-000007');
  assert.equal(f.call('lintel.applications.start', { id: 'lst-0142' }).id, 'app-000005');
  assert.deepEqual(f.data.notifications.map(n => n.id), Array.from({ length: 15 }, (_, i) => 'ntf-' + String(i + 1).padStart(6, '0')));
});

test('optional diagnostics never change business results', () => {
  const steps = f => { book(f, 'slot-0105-0612-1000'); submit(f, 'lst-0110', [{ kind: 'photo_id', name: 'Driver licence' }, { kind: 'reference_letter', name: 'Reference' }]); f.event(scenario); return f; };
  const on = steps(fixture()), off = steps(fixture({ logging: false }));
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
  assert.ok(on.logs.every(entry => !JSON.stringify(entry).includes('Alder')), 'logs carry IDs and counters, not content');
  const failing = fixture();
  const original = failing.context;
  failing.context = (...args) => Object.freeze({ ...original(...args), log() { throw new Error('logger offline'); } });
  const ctx = failing.context('agent');
  const out = plugin.handleTool(ctx, failing.data, 'lintel.applications.start', { id: 'lst-0110', request_id: 'r', expected_version: { epoch: 1, revision: 0 } });
  assert.equal(out.result.id, 'app-000005');
});

// ---- M4: the tour iCalendar export and the Mail publisher --------------------------------
const publisher = require('../src/publisher.cjs');
const wireValid = require('./schema-validator.cjs').compile(read('schemas/router-message.schema.json'), path.join(root, 'schemas'));
const vevent = text => Object.fromEntries(text.replace(/\r\n /g, '').split('\r\n').filter(Boolean).map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)]));

test('tours.export_ics: one UTC VEVENT whose UID stays and whose SEQUENCE rises on reschedule and cancel', () => {
  const f = withListing();
  const tour = book(f, 'slot-0142-0612-1100');
  const before = f.data;
  const first = f.call('lintel.tours.export_ics', { id: tour.id });
  assert.deepEqual(f.data, before, 'an export stores nothing');
  assert.equal(first.uid, tour.id + '@lintel.pale.example');
  assert.ok(first.ics.endsWith('\r\n') && first.ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//PALE//Lintel//EN\r\nBEGIN:VEVENT\r\n'));
  const e1 = vevent(first.ics);
  assert.deepEqual([e1.UID, e1.DTSTAMP, e1.DTSTART, e1.DTEND, e1.SEQUENCE, e1.STATUS],
    [first.uid, '20270609T133100Z', '20270612T150000Z', '20270612T153000Z', '0', 'CONFIRMED']);
  assert.equal(e1.SUMMARY, 'Tour: 41 Alder St\\, Unit 3B');
  assert.equal(e1.LOCATION, '41 Alder St\\, Unit 3B\\, Eastbank');
  for (const line of first.ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'folded at 75 octets');

  f.call('lintel.tours.reschedule', { id: tour.id, slot_id: 'slot-0142-0612-1400' });
  const e2 = vevent(f.call('lintel.tours.export_ics', { id: tour.id }).ics);
  assert.deepEqual([e2.UID, e2.DTSTART, e2.SEQUENCE, e2.STATUS], [first.uid, '20270612T180000Z', '1', 'CONFIRMED']);
  f.call('lintel.tours.cancel', { id: tour.id });
  const third = f.call('lintel.tours.export_ics', { id: tour.id });
  assert.deepEqual([vevent(third.ics).SEQUENCE, vevent(third.ics).STATUS, third.event_status], ['2', 'CANCELLED', 'cancelled']);
  unchanged(f, () => f.call('lintel.tours.export_ics', { id: 'tour-999999' }), 'not_found');
});

test('tours.export_ics: a landlord cancellation exports as a cancellation; a past tour stays confirmed', () => {
  const f = withListing();
  const kept = book(f, 'slot-0142-0612-1100');
  const dropped = book(f, 'slot-0142-0612-1500');
  assert.equal(f.event({ event_id: 'evt-ll-cancel', at: at('2027-06-11', '18:00'), operation: 'lintel.tour.cancel_by_landlord', payload: { tour_id: dropped.id, reason: 'agent unavailable', slot_reopens: false } }).status, 'committed');
  assert.deepEqual([vevent(f.call('lintel.tours.export_ics', { id: dropped.id }).ics).STATUS, vevent(f.call('lintel.tours.export_ics', { id: dropped.id }).ics).SEQUENCE], ['CANCELLED', '1']);
  f.advance(at('2027-06-13', '09:00'));
  assert.equal(f.call('lintel.tours.list', {}).tours.find(t => t.id === kept.id).status, 'completed');
  assert.equal(vevent(f.call('lintel.tours.export_ics', { id: kept.id }).ics).STATUS, 'CONFIRMED');
});

test('tours.export_ics: long text is escaped and folded without splitting a character', () => {
  const listing = { ...scenario.payload.listing, id: 'lst-0199', address: 'Unit 12; Ånnex Hall, 1400 Long Boulevard of the Former Riverside Rail Yards, Building C, Rear Entrance' };
  const f = fixture();
  f.event({ event_id: 'evt-long', at: at('2027-06-09', '09:30'), operation: 'lintel.listing.upsert', payload: { listing, slots: [{ id: 'slot-0199-a', start: at('2027-06-12', '11:00'), end: at('2027-06-12', '11:30') }] } });
  const tour = book(f, 'slot-0199-a');
  const text = f.call('lintel.tours.export_ics', { id: tour.id }).ics;
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  assert.ok(text.includes('\r\n '), 'long lines are folded');
  assert.equal(vevent(text).SUMMARY, 'Tour: Unit 12\; Ånnex Hall\\, 1400 Long Boulevard of the Former Riverside Rail Yards\\, Building C\\, Rear Entrance');
});

test('publisher: every notification kind becomes a Mail wire message that matches the pinned schema', () => {
  // Drive every one of the nine notification kinds on top of the fixture's history.
  const f = fixture();
  f.call('lintel.saved_searches.create', { criteria: CRITERIA });
  assert.equal(f.event(scenario).status, 'committed');
  assert.equal(f.event(SLOTS_0142).status, 'committed');
  const moved = book(f, 'slot-0142-0612-1100');
  f.call('lintel.tours.reschedule', { id: moved.id, slot_id: 'slot-0142-0612-1400' });
  f.call('lintel.tours.cancel', { id: book(f, 'slot-0142-0612-1500').id });
  f.call('lintel.renewal.request_terms', { id: 'rnw-0001', term_months: 12, break_clause_after_months: 6 });
  assert.equal(f.event(OFFER).status, 'committed'); // also the first event after the 08:00 digest hour
  assert.equal(f.event(ANSWER).status, 'committed');
  const notifications = f.data.notifications;
  assert.deepEqual([...new Set(notifications.map(n => n.kind))].sort(), ['application.received', 'application.status_changed', 'offer.issued', 'renewal.offer_issued',
    'renewal.terms_answered', 'saved_search.digest', 'tour.cancelled', 'tour.confirmed', 'tour.rescheduled']);
  for (const n of notifications) {
    const wire = publisher.message(n, { accountId: 'lintel-maya', ownerPersonId: 'person-maya', epoch: 1 });
    assert.ok(wireValid(wire), 'wire message for ' + n.id + ' (' + n.kind + ') matches router-message.schema.json');
    assert.equal(wire.id, 'lintel-1-' + n.id);
    assert.equal(wire.source, 'urn:pale:app:lintel:account:lintel-maya');
    assert.equal(wire.subject, n.source_object.object_id);
    assert.equal(wire.time, n.created_at);
    assert.deepEqual(wire.data.recipient, { kind: 'person_ref', id: 'person-maya' });
    assert.deepEqual(wire.data.source_object, { app_id: 'lintel', account_id: 'lintel-maya', ...n.source_object });
    assert.deepEqual([wire.data.content.title, wire.data.content.body.text, wire.data.content.asset_ids], [n.title, n.text, []]);
  }
  const confirmation = notifications.find(n => n.kind === 'tour.confirmed' && n.source_object.object_id === moved.id);
  // Record IDs start again after a reset; the epoch keeps the two messages apart.
  assert.notEqual(publisher.message(confirmation, { accountId: 'lintel-maya', ownerPersonId: 'person-maya', epoch: 2 }).id,
    publisher.message(confirmation, { accountId: 'lintel-maya', ownerPersonId: 'person-maya', epoch: 1 }).id);
  assert.throws(() => publisher.message(confirmation, { accountId: 'lintel-maya', ownerPersonId: 'person-maya' }), /epoch/);
});

test('publisher: a rejected message lets the run go on; an unknown or receiver-rejected result stops it', async () => {
  const f = withListing();
  const notifications = f.data.notifications.slice(-3);
  const replies = [
    { status: 'rejected', code: 'recipient_not_authorized' },
    { status: 'unknown', code: 'receiver_unconfirmed', stop_run: true, event_id: 'router-abc' },
    { status: 'committed', event_id: 'never-sent' },
  ];
  const calls = [];
  const router = { call: async (name, input) => { calls.push({ name, input }); return replies[calls.length - 1]; } };
  const run = await publisher.publish({ router, notifications, accountId: 'lintel-maya', ownerPersonId: 'person-maya', epoch: 3 });
  assert.equal(run.stopped, true);
  assert.equal(run.at, notifications[1].id);
  assert.equal(calls.length, 2, 'nothing is published after a stop');
  assert.deepEqual(calls.map(c => c.name), ['router.publish', 'router.publish']);
  assert.equal(calls[0].input.request_id, 'lintel-3-' + notifications[0].id);
  calls.length = 0;
  replies.splice(0, 3, { status: 'rejected', code: 'receiver_rejected', stop_run: true, event_id: 'router-def' });
  const halted = await publisher.publish({ router, notifications: notifications.slice(0, 2), accountId: 'lintel-maya', ownerPersonId: 'person-maya', epoch: 3 });
  assert.deepEqual([halted.stopped, calls.length], [true, 1]);
});

test('building facts: a listing returns what its building publishes, and null where Lintel holds none', () => {
  const f = fixture(), get = id => f.call('lintel.listings.get', { id });
  const shown = get('lst-0101');
  assert.equal(shown.listing.building_id, 'bld-01');
  assert.deepEqual(shown.building_facts, f.data.buildings[0]);
  assert.deepEqual(get('lst-0102').building_facts, shown.building_facts, 'homes of one building share its facts');
  assert.equal(get('lst-0103').building_facts, null);
  assert.deepEqual([shown.listing.badges, shown.listing.standout, get('lst-0103').listing.badges], [['1 Month Free'], null, null]);
});

test('building facts: a listing event may name only a building that exists', () => {
  const f = fixture();
  assert.equal(f.event(bare('lst-0150', { building_id: 'bld-99' })).status, 'invalid_event');
  assert.equal(f.event(bare('lst-0150', { building_id: 'bld-01' })).status, 'committed');
  assert.equal(f.call('lintel.listings.get', { id: 'lst-0150' }).building_facts.name, '18 Alder St');
});

test('days_listed counts whole days from a published posting date, and is null without one', () => {
  const f = fixture();
  assert.equal(f.event(bare('lst-0150')).status, 'committed');
  assert.equal(f.event(bare('lst-0151', { listed_date_published: false })).status, 'committed');
  const days = id => f.call('lintel.listings.get', { id }).listing.days_listed;
  assert.deepEqual([days('lst-0150'), days('lst-0151')], [0, null]);
  assert.ok(days('lst-0101') > 0);
});
