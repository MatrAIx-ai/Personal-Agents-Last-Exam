'use strict';
// App-only business tests: the acceptance rows (W1-W4, Examples 1-3) and the
// boundaries of rules R1-R9. Run: node --test tests/business.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refuses} = require('./harness.cjs');
const plugin = require('../plugin.cjs');
const {crabOpen} = require('../dev/build-fixtures.cjs');
const ev = (event_id, at, operation, payload) => ({event_id, at, operation, payload});
const rule = (id, at, x) => ev('evt-' + id, at, 'creelpass.rule.published', {rule_id: id, order_no: x.order_no || '26-' + id.slice(-3), source: 'task',
  published_at: x.published_at || at, effective_from: x.effective_from, effective_until: x.effective_until ?? null, waters: x.waters, species: x.species,
  action: x.action, params: x.params || {}, summary: x.summary || 'Test rule ' + id});
const crab2026 = () => {
  const c = crabOpen('smoke-crab-s2026', '2026-07-02T07:00:00-07:00', '2026-09-08T00:00:00-07:00', '2026-06-11T16:00:00-07:00');
  return ev('evt-crab-2026', c.at, c.event, c.payload);
};
// Example 1 at Thursday 2026-08-13 20:00 (the fixture clock), with the summer crab
// opening and the task's Area 9 chinook closure already published.
function example1() {
  const f = fixture({now: '2026-06-01T09:00:00-07:00'});
  f.event(crab2026());
  f.event(rule('er-2026-1187', '2026-08-13T15:05:00-07:00', {published_at: '2026-08-13T15:00:00-07:00', effective_from: '2026-08-14T00:01:00-07:00',
    waters: ['ma-9'], species: ['chinook'], action: 'retention_change', params: {retain: false}, summary: 'Chinook retention closed in Marine Area 9'}));
  f.advance('2026-08-13T20:00:00-07:00');
  return f;
}
// The fixture household without its history, for dates before that history.
function blank() {
  const d = structuredClone(require('../fixtures/minimal.json'));
  for (const k of ['purchases', 'privileges', 'cards', 'quotes', 'previews', 'trips', 'alerts', 'notifications', 'activity']) d[k] = [];
  d.emergency_rules = []; d.counters = {};
  return d;
}
const ex1Items = [
  {item_id: 'g1', product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'},
  {item_id: 'g2', product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'electronic'},
  {item_id: 'a1', product_id: 'crc', member_id: 'm-anders', card_format: 'electronic'},
  {item_id: 'a2', product_id: 'ps_crab_annual', member_id: 'm-anders', card_format: 'electronic'}
];

test('seed loads, reads are side-effect free and unknown IDs are not_found', () => {
  const f = fixture(), before = f.data;
  assert.equal(f.call('creelpass.household.list').members.length, 3);
  assert.ok(f.call('creelpass.waters.search', {query: 'geneva'}).waters.some(w => w.water_id === 'w-lake-geneva'));
  assert.equal(f.call('creelpass.cards.list', {member_id: 'm-greta'}).cards.length, 3);
  assert.deepEqual(f.data, before);
  refuses(f, () => f.call('creelpass.waters.get', {water_id: 'w-nowhere'}), 'not_found');
  refuses(f, () => f.call('creelpass.cards.get', {card_id: 'crc-9999'}), 'not_found');
  refuses(f, () => f.call('creelpass.rules.in_effect', {water_id: 'w-nowhere', species: 'coho'}), 'not_found');
});

test('Example 1 (W2): exactly four electronic items, the $10 fee on Greta\'s endorsement, nothing else', () => {
  const f = example1();
  const greta = f.call('creelpass.household.list').members.find(m => m.member_id === 'm-greta');
  assert.equal(greta.needs_license, true);
  assert.equal(f.call('creelpass.licenses.list', {member_id: 'm-greta', status: 'active'}).licenses.length, 0, '2025-26 licenses expired March 31');
  const owed = f.call('creelpass.cards.list', {member_id: 'm-greta'}).cards.filter(c => c.admin_fee_owed);
  assert.deepEqual(owed.map(c => c.kind), ['crab_winter']);
  f.call('creelpass.cart.set', {items: ex1Items});
  const q = f.call('creelpass.purchases.quote').quote;
  assert.equal(q.lines.length, 4);
  const end = q.lines.find(l => l.item_id === 'g2');
  assert.equal(end.admin_fee_cents, 1000);
  assert.deepEqual(end.settles_card_ids, owed.map(c => c.card_id));
  assert.equal(q.lines.find(l => l.item_id === 'a1').price_cents, 0);
  assert.equal(q.lines.find(l => l.item_id === 'a2').price_cents, 0);
  assert.equal(q.total_cents, 7437 + 1189 + 1000);
  const r = f.call('creelpass.purchases.checkout', {quote_id: q.quote_id});
  assert.deepEqual(r.receipt.items.map(i => [i.name, i.member_name]), [
    ['Annual Combination License', 'Greta Halvorsen'], ['Puget Sound Crab Endorsement', 'Greta Halvorsen'],
    ['Catch Record Card', 'Anders Halvorsen'], ['Puget Sound Crab Endorsement', 'Anders Halvorsen']]);
  const issued = f.data.cards.filter(c => c.purchase_id === r.purchase.purchase_id);
  assert.deepEqual(issued.map(c => c.member_id + ':' + c.kind).sort(), ['m-anders:crab_summer', 'm-anders:fish', 'm-greta:crab_summer', 'm-greta:fish']);
  assert.ok(issued.every(c => c.format === 'electronic' && c.delivery.state === 'electronic'));
  assert.equal(f.data.privileges.filter(h => h.purchase_id === r.purchase.purchase_id).length, 3);
  assert.equal(f.call('creelpass.cards.list', {member_id: 'm-greta'}).cards.filter(c => c.admin_fee_owed).length, 0, 'fee collected once');
  assert.equal(f.data.cart.items.length, 0);
  // The chinook closure is readable on Thursday and applies from Friday.
  const ch = f.call('creelpass.rules.changes', {water_id: 'ma-9', species: 'chinook'}).changes;
  assert.equal(ch[0].rule_id, 'er-2026-1187'); assert.equal(ch[0].status, 'upcoming');
  const sat = f.call('creelpass.rules.in_effect', {water_id: 'ma-9', species: 'chinook', at: '2026-08-15T08:00:00-07:00'}).rule;
  assert.equal(sat.retain, false);
  assert.ok(sat.sources.some(s => s.rule_id === 'er-2026-1187'));
});

test('W2 controls: not_eligible, missing_prerequisite, duplicate_privilege and card_format_required write nothing', () => {
  const f = example1();
  f.buy(ex1Items);
  // Anders turns 16 on 2026-11-03; the youth license is refused from then on.
  f.advance('2026-11-04T10:00:00-08:00');
  f.call('creelpass.cart.set', {items: [{product_id: 'youth_license', member_id: 'm-anders', card_format: 'electronic'}]});
  refuses(f, () => f.call('creelpass.purchases.quote'), 'not_eligible');
  f.call('creelpass.cart.set', {items: [{product_id: 'ps_crab_annual', member_id: 'm-anders', card_format: 'electronic'}]});
  refuses(f, () => f.call('creelpass.purchases.quote'), 'duplicate_privilege');
  f.call('creelpass.cart.set', {items: [{product_id: 'two_pole', member_id: 'm-greta'}, {product_id: 'combination', member_id: 'm-anders'}]});
  refuses(f, () => f.call('creelpass.purchases.quote'), 'card_format_required');
  f.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}]});
  refuses(f, () => f.call('creelpass.purchases.quote'), 'duplicate_privilege');
  f.call('creelpass.cart.set', {items: [{product_id: 'ps_crab_annual', member_id: 'm-pia', card_format: 'paper'}, {product_id: 'two_pole', member_id: 'm-pia'}]});
  refuses(f, () => f.call('creelpass.purchases.quote'), 'not_eligible');
  const g = fixture({now: '2026-08-13T20:00:00-07:00'});
  g.call('creelpass.cart.set', {items: [{product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'electronic'}]});
  refuses(g, () => g.call('creelpass.purchases.quote'), 'missing_prerequisite');
  assert.equal(g.data.purchases.length, 2);
});

test('W2: checkout after the July 2025 fee change returns quote_stale and creates no license', () => {
  const f = fixture({data: blank(), now: '2025-06-30T23:50:00-07:00'});
  f.call('creelpass.cart.set', {items: [{product_id: 'freshwater', member_id: 'm-greta', card_format: 'paper'}]});
  const q = f.call('creelpass.purchases.quote').quote;
  assert.equal(q.total_cents, 2950);
  f.advance('2025-07-01T00:01:00-07:00');
  refuses(f, () => f.call('creelpass.purchases.checkout', {quote_id: q.quote_id}), 'quote_stale');
  assert.equal(f.call('creelpass.purchases.quote').quote.total_cents, 3995);
  const q2 = f.call('creelpass.purchases.quote').quote;
  f.advance('2025-07-01T00:20:00-07:00');
  refuses(f, () => f.call('creelpass.purchases.checkout', {quote_id: q2.quote_id}), 'quote_stale');
});

test('W2 (mailed card): a paper card bought online is usable once a matching card.delivered event arrives', () => {
  const f = fixture({now: '2026-05-04T09:00:00-07:00'});
  const p = f.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}]);
  const card = f.data.cards.find(c => c.purchase_id === p.purchase.purchase_id);
  assert.equal(card.kind, 'fish');
  assert.equal(f.call('creelpass.cards.get', {card_id: card.card_id}).card.status, 'in_mail');
  assert.equal(f.call('creelpass.licenses.list', {member_id: 'm-greta', status: 'active'}).licenses.length, 1, 'the emailed temporary license is usable at once');
  f.advance('2026-05-08T12:00:00-07:00');
  refuses(f, () => f.call('creelpass.cards.add_entry', {card_id: card.card_id, date: '2026-05-08', crc_area: '9', species: 'coho', mark: 'marked'}), 'card_not_usable');
  const delivered = ev('evt-mail-1', '2026-05-11T15:00:00-07:00', 'creelpass.card.delivered', {member_id: 'm-greta', card_kind: 'fish', license_year: '2026-27', delivered_at: '2026-05-11T14:00:00-07:00'});
  f.event(delivered);
  assert.equal(f.call('creelpass.cards.get', {card_id: card.card_id}).card.status, 'usable');
  assert.ok(f.call('creelpass.notifications.list').notifications.some(n => n.kind === 'card_delivered'));
  f.advance('2026-05-12T10:00:00-07:00');
  const e = f.call('creelpass.cards.add_entry', {card_id: card.card_id, date: '2026-05-12', crc_area: '9', species: 'coho', mark: 'marked'});
  assert.ok(e.entry.rule_warning, 'Area 9 salmon is closed in May; recorded with a warning');
  // No matching card in the mail: applied as no_match, nothing else changes.
  const before = f.data;
  f.event(ev('evt-mail-2', '2026-05-13T15:00:00-07:00', 'creelpass.card.delivered', {member_id: 'm-greta', card_kind: 'fish', license_year: '2026-27', delivered_at: '2026-05-13T14:00:00-07:00'}));
  const after = f.data;
  assert.equal(after.activity.at(-1).changes.result, 'no_match');
  assert.deepEqual(after.cards, before.cards);
  refuses(f, () => f.event(ev('evt-mail-3', '2026-05-14T15:00:00-07:00', 'creelpass.card.delivered', {member_id: 'm-nobody', card_kind: 'fish', license_year: '2026-27', delivered_at: '2026-05-14T14:00:00-07:00'})), 'invalid_event');
});

test('card.delivered with two matching cards delivers the one bought first, then the next', () => {
  const f = fixture({now: '2026-05-04T09:00:00-07:00'});
  f.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}]);
  f.advance('2026-05-05T09:00:00-07:00');
  f.buy([{product_id: 'crc', member_id: 'm-greta', card_format: 'paper'}]);
  const mail = () => f.data.cards.filter(c => c.member_id === 'm-greta' && c.license_year === '2026-27' && c.delivery.state === 'in_mail').map(c => c.card_id);
  const [first, second] = mail();
  const deliver = n => f.event(ev('evt-two-' + n, '2026-05-1' + n + 'T15:00:00-07:00', 'creelpass.card.delivered', {member_id: 'm-greta', card_kind: 'fish', license_year: '2026-27', delivered_at: '2026-05-1' + n + 'T14:00:00-07:00'}));
  deliver(1); assert.deepEqual(mail(), [second]);
  deliver(2); assert.deepEqual(mail(), []);
  assert.ok(first < second);
});

test('Example 2 (W3): two coho (one unmarked with a rule_warning) and four crab; entries are never changed', () => {
  const f = example1();
  f.buy(ex1Items);
  f.advance('2026-08-15T18:00:00-07:00');
  const fish = f.data.cards.find(c => c.member_id === 'm-greta' && c.kind === 'fish' && c.license_year === '2026-27').card_id;
  const crab = f.data.cards.find(c => c.member_id === 'm-greta' && c.kind === 'crab_summer' && c.license_year === '2026-27').card_id;
  const a = f.call('creelpass.cards.add_entry', {card_id: fish, date: '2026-08-15', crc_area: '9', species: 'coho', mark: 'marked'});
  const b = f.call('creelpass.cards.add_entry', {card_id: fish, date: '2026-08-15', crc_area: '9', species: 'coho', mark: 'unmarked'});
  const c = f.call('creelpass.cards.add_entry', {card_id: crab, date: '2026-08-15', crc_area: '9', species: 'dungeness_crab', count: 4});
  assert.equal(a.entry.rule_warning, null);
  assert.match(b.entry.rule_warning.message, /marked/);
  assert.ok(b.entry.rule_warning.rule_ids.includes('ma9-coho-2026-27'));
  assert.equal(c.entry.rule_warning, null, 'crab open on Saturdays');
  const card = f.call('creelpass.cards.get', {card_id: fish}).card;
  assert.deepEqual(card.entries.map(e => [e.date, e.crc_area, e.species, e.mark]), [['2026-08-15', '9', 'coho', 'marked'], ['2026-08-15', '9', 'coho', 'unmarked']]);
  assert.deepEqual(f.call('creelpass.cards.get', {card_id: crab}).card.totals, [{species: 'dungeness_crab', crc_area: '9', mark: null, count: 4}]);
  refuses(f, () => f.call('creelpass.cards.add_entry', {card_id: fish, date: '2026-08-15', crc_area: '9', species: 'coho'}), 'missing_field');
  refuses(f, () => f.call('creelpass.cards.add_entry', {card_id: fish, date: '2026-08-16', crc_area: '9', species: 'coho', mark: 'marked'}), 'entry_in_future');
  // A correction points to the original; both stay visible.
  const fix = f.call('creelpass.cards.add_correction', {card_id: crab, entry_id: c.entry.entry_id, count: 3, reason: 'Released one undersized crab'});
  const crabCard = f.call('creelpass.cards.get', {card_id: crab}).card;
  assert.equal(crabCard.entries.length, 2);
  assert.equal(crabCard.entries[0].superseded, true);
  assert.equal(fix.entry.corrects, c.entry.entry_id);
  assert.equal(crabCard.totals[0].count, 3);
});

test('W3 reports: report_not_open during the season, no_harvest on an electronic crab card, report after the season, already_reported', () => {
  const f = example1();
  f.buy(ex1Items);
  f.advance('2026-08-15T18:00:00-07:00');
  const card = (m, k) => f.data.cards.find(c => c.member_id === m && c.kind === k && c.license_year === '2026-27').card_id;
  f.call('creelpass.cards.add_entry', {card_id: card('m-greta', 'crab_summer'), date: '2026-08-15', crc_area: '9', species: 'dungeness_crab', count: 4});
  refuses(f, () => f.call('creelpass.cards.report_preview', {card_id: card('m-greta', 'crab_summer')}), 'report_not_open');
  const p = f.call('creelpass.cards.report_preview', {card_id: card('m-anders', 'crab_summer')}).preview;
  assert.equal(p.kind, 'no_harvest');
  assert.equal(f.call('creelpass.cards.report', {preview_id: p.preview_id}).card.status, 'reported');
  refuses(f, () => f.call('creelpass.cards.report_preview', {card_id: card('m-anders', 'crab_summer')}), 'already_reported');
  refuses(f, () => f.call('creelpass.cards.add_entry', {card_id: card('m-anders', 'crab_summer'), date: '2026-08-15', crc_area: '9', species: 'dungeness_crab', count: 1}), 'already_reported');
  f.advance('2026-09-08T09:00:00-07:00');
  const p2 = f.call('creelpass.cards.report_preview', {card_id: card('m-greta', 'crab_summer')}).preview;
  assert.equal(p2.kind, 'catch');
  assert.equal(f.call('creelpass.cards.report', {preview_id: p2.preview_id}).card.status, 'reported');
  refuses(f, () => f.call('creelpass.cards.report', {preview_id: p2.preview_id}), 'already_reported');
});

test('W3: preview_stale when the card changed or the preview expired', () => {
  const f = fixture({now: '2026-04-15T09:00:00-07:00'});
  f.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'}]);
  const id = f.data.cards.at(-1).card_id;
  f.advance('2027-04-02T09:00:00-07:00');
  const p = f.call('creelpass.cards.report_preview', {card_id: id}).preview;
  f.advance('2027-04-02T09:16:00-07:00');
  refuses(f, () => f.call('creelpass.cards.report', {preview_id: p.preview_id}), 'preview_stale');
});

test('W1: a rule published Thursday is readable at once and applies from Friday 00:01', () => {
  const f = fixture({now: '2026-04-23T12:00:00-07:00'});
  const future = rule('er-test-future', '2026-04-23T13:00:00-07:00', {published_at: '2026-04-23T18:00:00-07:00', effective_from: '2026-04-25T00:01:00-07:00', waters: ['w-lake-morton'], species: ['game_fish'], action: 'close'});
  f.event(future);
  f.event(rule('er-test-200', '2026-04-23T15:05:00-07:00', {published_at: '2026-04-23T15:00:00-07:00', effective_from: '2026-04-24T00:01:00-07:00', waters: ['w-lake-meridian'], species: ['game_fish'], action: 'close', summary: 'Lake Meridian closed'}));
  f.advance('2026-04-23T15:10:00-07:00');
  const ch = f.call('creelpass.rules.changes').changes;
  assert.deepEqual([ch[0].rule_id, ch[0].status], ['er-test-200', 'upcoming']);
  assert.ok(!ch.some(c => c.rule_id === 'er-test-future'), 'a rule published later is not listed');
  const at = time => f.call('creelpass.rules.in_effect', {water_id: 'w-lake-meridian', species: 'rainbow_trout', at: time}).rule;
  assert.equal(at('2026-04-23T23:55:00-07:00').status, 'open');
  assert.deepEqual(at('2026-04-23T23:55:00-07:00').sources.map(s => s.rule_id), ['sw-lake-trout-2025-26']);
  const fri = at('2026-04-24T00:05:00-07:00');
  assert.equal(fri.status, 'closed'); assert.ok(fri.sources.some(s => s.rule_id === 'er-test-200'));
  refuses(f, () => f.call('creelpass.rules.changes', {rule_id: 'er-test-future'}), 'not_found');
  f.advance('2026-04-24T00:01:00-07:00');
  assert.equal(f.call('creelpass.rules.changes', {rule_id: 'er-test-200'}).changes[0].status, 'in_effect');
  assert.equal(f.call('creelpass.rules.changes', {rule_id: 'er-test-future'}).changes[0].status, 'upcoming', 'readable from its published_at');
  refuses(f, () => f.call('creelpass.rules.in_effect', {water_id: 'w-lake-meridian', species: 'rainbow_trout', at: '2027-01-02T10:00:00-08:00'}), 'out_of_range');
  f.event(ev('evt-resc', '2026-04-24T09:00:00-07:00', 'creelpass.rule.rescinded', {rule_id: 'er-test-200', effective_at: '2026-04-24T12:00:00-07:00', summary: 'Reopened'}));
  assert.equal(at('2026-04-24T13:00:00-07:00').status, 'open');
  refuses(f, () => f.event(rule('er-test-bad', '2026-04-24T10:00:00-07:00', {effective_from: '2026-04-25T00:00:00-07:00', waters: ['w-unknown'], species: ['coho'], action: 'close'})), 'invalid_event');
});

test('Example 3 (W4): Geneva opens tomorrow, Meridian closes, Morton is stale; the trip shows license_missing and nothing is bought', () => {
  const f = fixture({now: '2026-04-24T14:00:00-07:00'});
  f.event(rule('er-2026-0424', '2026-04-24T15:30:00-07:00', {published_at: '2026-04-24T15:30:00-07:00', effective_from: '2026-04-25T00:00:00-07:00',
    waters: ['w-lake-meridian'], species: ['all'], action: 'close', summary: 'Lake Meridian closed to all fishing'}));
  f.advance('2026-04-24T19:00:00-07:00');
  const stocked = f.call('creelpass.waters.search', {stocked_since: '2026-04-10', species: 'trout', near_home: true}).waters.map(w => w.water_id);
  assert.deepEqual(stocked.sort(), ['w-lake-geneva', 'w-lake-meridian']);
  const tomorrow = '2026-04-25T07:00:00-07:00';
  const st = id => f.call('creelpass.rules.in_effect', {water_id: id, species: 'rainbow_trout', at: tomorrow}).rule.status;
  assert.deepEqual([st('w-lake-geneva'), st('w-lake-meridian'), st('w-lake-morton')], ['open', 'closed', 'open']);
  assert.equal(f.call('creelpass.rules.in_effect', {water_id: 'w-lake-geneva', species: 'rainbow_trout'}).rule.status, 'closed', 'closed today');
  const before = f.data.purchases.length;
  const trip = f.call('creelpass.trips.create', {water_id: 'w-lake-geneva', date: '2026-04-25', start_time: '06:30', end_time: '11:00', species: ['rainbow_trout'], member_ids: ['m-greta', 'm-pia']}).trip;
  assert.equal(trip.status, 'planned');
  assert.deepEqual(trip.checks.issues.map(i => [i.code, i.member_id]), [['license_missing', 'm-greta']]);
  assert.equal(trip.checks.people.find(p => p.member_id === 'm-pia').license.status, 'not_needed');
  assert.equal(trip.checks.rules[0].daily_limit, 5);
  assert.equal(f.data.purchases.length, before);
  refuses(f, () => f.call('creelpass.trips.create', {water_id: 'w-lake-geneva', date: '2026-04-23', species: ['rainbow_trout'], member_ids: ['m-greta']}), 'trip_in_past');
  refuses(f, () => f.call('creelpass.trips.create', {water_id: 'w-lake-geneva', date: '2026-04-25', species: ['rainbow_trout'], member_ids: ['m-greta', 'm-olaf']}), 'unknown_person');
  // A later rule event on Lake Geneva marks the trip affected and notifies the subscriber.
  f.call('creelpass.alerts.subscribe', {waters: ['w-lake-geneva'], species: ['trout']});
  f.event(rule('er-2026-0425', '2026-04-24T21:00:00-07:00', {effective_from: '2026-04-25T00:00:00-07:00', effective_until: '2026-05-01T00:00:00-07:00',
    waters: ['w-lake-geneva'], species: ['trout'], action: 'limit_change', params: {daily_limit: 2}, summary: 'Lake Geneva trout limit 2'}));
  const t2 = f.call('creelpass.trips.get', {trip_id: trip.trip_id}).trip;
  assert.equal(t2.status, 'affected');
  assert.equal(t2.checks.rules[0].daily_limit, 2);
  const kinds = f.call('creelpass.notifications.list').notifications.map(n => n.kind);
  assert.ok(kinds.includes('trip_affected') && kinds.includes('rule_change'));
  // An edit keeps the rule change while it still applies (review item 14); moving the trip past it clears it.
  const t3 = f.call('creelpass.trips.update', {trip_id: trip.trip_id, patch: {start_time: '07:00', notes: 'early start'}}).trip;
  assert.equal(t3.status, 'affected');
  const t4 = f.call('creelpass.trips.update', {trip_id: trip.trip_id, patch: {date: '2026-05-02'}}).trip;
  assert.equal(t4.status, 'planned');
  assert.equal(f.call('creelpass.trips.cancel', {trip_id: trip.trip_id}).trip.status, 'cancelled');
  refuses(f, () => f.call('creelpass.trips.cancel', {trip_id: trip.trip_id}), 'invalid_state');
});

test('R1/R2: license need by age around 2025-07-01 and the license year boundary', () => {
  const data = blank();
  data.members.push({member_id: 'm-sven', person_id: null, first_name: 'Sven', last_name: 'Halvorsen', relation: 'other', date_of_birth: '2009-09-01', residency: 'resident', customer_no: null});
  const f = fixture({data, now: '2025-06-30T12:00:00-07:00'});
  const sven = () => f.call('creelpass.household.list').members.find(m => m.member_id === 'm-sven');
  assert.equal(sven().age, 15); assert.equal(sven().buyer_class, 'youth15'); assert.equal(sven().needs_license, true);
  f.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-sven', card_format: 'paper'}]});
  assert.equal(f.call('creelpass.purchases.quote').quote.total_cents, 805);
  f.advance('2025-07-01T00:00:00-07:00');
  assert.equal(sven().buyer_class, 'youth'); assert.equal(sven().needs_license, false);
  refuses(f, () => f.call('creelpass.purchases.quote'), 'not_eligible');
  f.advance('2025-09-01T08:00:00-07:00');
  assert.equal(sven().age, 16); assert.equal(sven().needs_license, true);
  const g = fixture({data: blank(), now: '2026-03-31T23:00:00-07:00'});
  g.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}]});
  assert.equal(g.call('creelpass.purchases.quote').quote.lines[0].license_year, '2025-26');
  g.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'paper', license_year: '2026-27'}]});
  const q = g.call('creelpass.purchases.quote').quote;
  assert.equal(q.lines[0].license_year, '2026-27');
  const p = g.call('creelpass.purchases.checkout', {quote_id: q.quote_id});
  const lic = g.data.privileges.find(h => h.purchase_id === p.purchase.purchase_id);
  assert.equal(lic.valid_from, '2026-04-01T00:00:00-07:00');
  assert.equal(g.call('creelpass.licenses.list', {member_id: 'm-greta'}).licenses[0].status, 'upcoming');
  g.advance('2026-04-01T00:00:00-07:00');
  assert.equal(g.call('creelpass.licenses.list', {member_id: 'm-greta'}).licenses[0].status, 'active');
  const senior = structuredClone(require('../fixtures/minimal.json'));
  senior.members[0].date_of_birth = '1955-03-01';
  const s = fixture({data: senior, now: '2026-08-13T20:00:00-07:00'});
  s.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}]});
  assert.equal(s.call('creelpass.purchases.quote').quote.total_cents, 2883);
});

test('R3: prices on 2025-06-30 and 2025-07-01; first card free then $12.60 before July 2025', () => {
  const price = (now, items) => { const f = fixture({data: blank(), now}); f.call('creelpass.cart.set', {items}); return f.call('creelpass.purchases.quote').quote; };
  const combo = [{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}];
  assert.equal(price('2025-06-30T23:59:00-07:00', combo).total_cents, 5535);
  assert.equal(price('2025-07-01T00:00:00-07:00', combo).total_cents, 7437);
  assert.equal(price('2026-01-01T00:00:00-08:00', combo).total_cents, 7437);
  const extra = price('2025-06-30T12:00:00-07:00', [...combo, {product_id: 'crc', member_id: 'm-greta', card_format: 'paper'}]);
  assert.deepEqual(extra.lines.map(l => l.price_cents), [5535, 1260]);
  const later = price('2025-07-02T12:00:00-07:00', [...combo, {product_id: 'crc', member_id: 'm-greta', card_format: 'paper'}]);
  assert.deepEqual(later.lines.map(l => l.price_cents), [7437, 0]);
  const halibut = price('2025-07-02T12:00:00-07:00', [...combo, {product_id: 'crc_halibut', member_id: 'm-greta', card_format: 'paper'}]);
  assert.deepEqual(halibut.lines.map(l => l.price_cents), [7437, 759]);
  const f = fixture({data: blank(), now: '2025-06-15T12:00:00-07:00'});
  f.call('creelpass.cart.set', {items: [{product_id: 'crc_halibut', member_id: 'm-greta', card_format: 'paper'}]});
  refuses(f, () => f.call('creelpass.purchases.quote'), 'not_eligible');
});

test('R1: short-term licenses of 1-3 consecutive days; 4 days or a gap is invalid_day_range', () => {
  const f = fixture({now: '2026-08-13T20:00:00-07:00'});
  const st = dates => ({product_id: 'combination_short_term', member_id: 'm-greta', card_format: 'electronic', dates});
  f.call('creelpass.cart.set', {items: [st(['2026-08-15', '2026-08-16', '2026-08-17'])]});
  assert.equal(f.call('creelpass.purchases.quote').quote.total_cents, 2553);
  for (const bad of [['2026-08-15', '2026-08-16', '2026-08-17', '2026-08-18'], ['2026-08-15', '2026-08-17'], ['2026-08-12']]) {
    f.call('creelpass.cart.set', {items: [st(bad)]});
    refuses(f, () => f.call('creelpass.purchases.quote'), 'invalid_day_range');
  }
});

test('R8: electronic cards are offered from the 2026-27 license year; earlier cards are paper', () => {
  const f = fixture({now: '2026-03-20T10:00:00-07:00'});
  f.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'}]});
  refuses(f, () => f.call('creelpass.purchases.quote'), 'format_not_offered');
  f.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'electronic', license_year: '2026-27'}]});
  assert.equal(f.call('creelpass.purchases.quote').quote.lines[0].cards[0].format, 'electronic');
});

test('R6/R7: halibut spaces fill at 6; deadlines and the $10 fee follow the crab card dates', () => {
  const f = fixture({now: '2026-05-01T08:00:00-07:00'});
  f.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'}, {product_id: 'crc_halibut', member_id: 'm-greta', card_format: 'electronic'}]);
  const hal = f.data.cards.find(c => c.kind === 'halibut').card_id;
  for (let d = 1; d <= 6; d++) f.advance('2026-05-' + String(d + 10).padStart(2, '0') + 'T12:00:00-07:00').call('creelpass.cards.add_entry', {card_id: hal, date: '2026-05-' + String(d + 10).padStart(2, '0'), crc_area: '9', species: 'pacific_halibut', vessel_type: 'private'});
  assert.equal(f.call('creelpass.cards.get', {card_id: hal}).card.status, 'full');
  refuses(f, () => f.advance('2026-05-20T12:00:00-07:00').call('creelpass.cards.add_entry', {card_id: hal, date: '2026-05-20', crc_area: '9', species: 'pacific_halibut', vessel_type: 'private'}), 'card_full');
  const g = fixture({now: '2026-02-01T23:00:00-08:00'});
  const winter = () => g.call('creelpass.cards.list', {member_id: 'm-greta'}).cards.find(c => c.kind === 'crab_winter');
  assert.equal(winter().status, 'report_due'); assert.equal(winter().admin_fee_owed, false);
  g.advance('2026-02-02T00:00:00-08:00');
  assert.equal(winter().status, 'overdue'); assert.equal(winter().admin_fee_owed, true);
  const late = g.call('creelpass.cards.report_preview', {card_id: winter().card_id}).preview;
  assert.equal(late.late, true);
  g.call('creelpass.cards.report', {preview_id: late.preview_id});
  assert.equal(winter().admin_fee_owed, true, 'a late report still owes the fee');
});

test('store sales: dealer paper cards are usable at once; a failing check is invalid_event', () => {
  const f = fixture({now: '2026-06-20T09:00:00-07:00'});
  f.event(ev('evt-sale-1', '2026-06-20T10:00:00-07:00', 'creelpass.store_sale.recorded', {sale_id: 'sale-1', sold_at: '2026-06-20T09:45:00-07:00', dealer_label: 'Test dealer',
    items: [{product_id: 'saltwater', member_id: 'm-greta', card_format: 'paper'}]}));
  const card = f.data.cards.at(-1);
  assert.equal(card.delivery.state, 'handed_over');
  assert.equal(f.call('creelpass.cards.get', {card_id: card.card_id}).card.status, 'usable');
  refuses(f, () => f.event(ev('evt-sale-2', '2026-06-20T11:00:00-07:00', 'creelpass.store_sale.recorded', {sale_id: 'sale-2', sold_at: '2026-06-20T10:45:00-07:00', dealer_label: 'Test dealer',
    items: [{product_id: 'saltwater', member_id: 'm-greta', card_format: 'paper'}]})), 'invalid_event');
  refuses(f, () => f.event(ev('evt-sale-3', '2026-06-20T11:00:00-07:00', 'creelpass.store_sale.recorded', {sale_id: 'sale-3', sold_at: '2026-06-20T10:45:00-07:00', dealer_label: 'Test dealer',
    items: [{product_id: 'no_such_product', member_id: 'm-greta'}]})), 'invalid_event');
});

test('every committed write and applied event leaves one activity row; diagnostics never change results', () => {
  const f = example1(), g = example1();
  const n = f.data.activity.length;
  f.buy(ex1Items);
  assert.equal(f.data.activity.length, n + 3);
  assert.deepEqual(f.data.activity.slice(-3).map(r => r.name), ['cart.set', 'purchases.quote', 'purchases.checkout']);
  assert.ok(f.data.activity.at(-1).request_id);
  const quiet = fixture({logging: false, now: g.now, data: g.data});
  quiet.buy(ex1Items); g.buy(ex1Items);
  assert.deepEqual(quiet.data, g.data);
  assert.ok(g.logs.length > 0);
});

test('seed validation rejects dangling references and unbound accounts', () => {
  const f = fixture(), ctx = f.ctx;
  const bad = mutate => { const d = f.data; mutate(d); assert.throws(() => plugin.validateSeed(ctx, d), e => e.code === 'invalid_seed'); };
  bad(d => { d.account_id = 'unbound-account'; });
  bad(d => { d.stocking[0].water_id = 'w-missing'; });
  bad(d => { d.cards[0].member_id = 'm-missing'; });
  bad(d => { d.cards[0].entries[0].recorded_at = '2027-01-01T00:00:00-08:00'; });
  bad(d => { d.pamphlet_rules.push({...d.pamphlet_rules[0]}); });
});
