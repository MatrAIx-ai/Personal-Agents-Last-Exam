'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { householdSeed } = require('./seeds.cjs');
const { notifyFill, notifyRenewal, TITLES } = require('../src/notices.cjs');

const P = 'mendwell-pharmacy.';
const appended = (before, after) => after.notices.slice(before.notices.length);
const rows = list => list.map(n => [n.kind, n.recipient_id, n.audience]);

function prepaidSeed(pickupExpires) {
  const s = householdSeed();
  s.grants.find(g => g.grant_id === 'g-3').expires_at = pickupExpires;
  s.authorizations.push({ authorization_id: 'au-1', fill_id: 'f-5', card_id: 'card-1', amount_cents: 1200, state: 'live', at: '2026-11-29T13:00:00-05:00', ended_at: null });
  s.fills.find(f => f.fill_id === 'f-5').authorization_id = 'au-1';
  s.issued.au = 1;
  return s;
}

test('T03b a timer notice goes to the patient and full-access holders, and pickup holders get the logistics entry with only store, fill and amount', () => {
  const s1 = fixture({ seed: householdSeed() });
  s1.setNow('2026-11-30T10:00:00-05:00');
  const before = s1.data();
  s1.event({ event_id: 'e-2', at: '2026-11-30T10:00:00-05:00', operation: 'store.restocked', payload: { store_id: 'st-2', drug_id: 'd-amoxicillin-250-5' } });
  const ready = appended(before, s1.data()).filter(n => n.subject.id === 'f-21');
  assert.deepEqual(rows(ready), [['notice.fill_ready', 'p-2', 'full'], ['notice.fill_ready', 'p-1', 'logistics']]);
  const pickup = ready.find(n => n.audience === 'logistics');
  assert.equal(pickup.body, 'A fill you may collect is ready at 500 W. 42ND ST., NEW YORK, NY 10036. Amount due: $10.00.');
  assert.deepEqual(pickup.fields, { fill_id: 'f-21', store_id: 'st-1', amount_due_cents: 1000 });
  assert.equal(pickup.at, '2026-11-30T10:00:00-05:00');
  assert.equal(pickup.title, 'Fill ready for pickup');
});

test('T03b the card owner gets one masked void entry even with full access elsewhere; one entry per person', () => {
  const f = fixture({ seed: prepaidSeed(null), now: '2026-12-09T13:00:00-05:00' });
  const before = f.data();
  f.event({ event_id: 'e-3', at: '2026-12-09T13:00:00-05:00', operation: 'store.restocked', payload: { store_id: 'st-2', drug_id: 'd-amoxicillin-250-5' } });
  const notes = appended(before, f.data()).filter(n => n.subject.type === 'notice' || n.subject.id === 'f-5');
  assert.deepEqual(rows(notes.filter(n => n.kind === 'notice.returned')), [['notice.returned', 'p-2', 'full'], ['notice.returned', 'p-4', 'full'], ['notice.returned', 'p-1', 'logistics']]);
  const voids = notes.filter(n => n.kind === 'notice.payment_voided');
  assert.deepEqual(rows(voids), [['notice.payment_voided', 'p-2', 'full'], ['notice.payment_voided', 'p-4', 'full'], ['notice.payment_voided', 'p-1', 'card_owner']]);
  const masked = voids.find(n => n.audience === 'card_owner');
  assert.deepEqual(masked.fields, { card_last4: '2208', amount_cents: 1200, status: 'voided' });
  assert.equal(masked.subject.id, masked.notice_id);
  assert.ok(!/f-5|atorvastatin|Elena|42nd/i.test(masked.body));
  assert.ok(notes.filter(n => n.kind !== 'notice.return_warning').every(n => n.at === '2026-12-09T12:00:00-05:00'));
  const people = voids.map(n => n.recipient_id);
  assert.equal(new Set(people).size, people.length);
});

test('T03b recipients of a timer notice use the grants in force at its due time, not at the next write', () => {
  const late = fixture({ seed: prepaidSeed('2026-12-09T13:00:00-05:00'), now: '2026-12-09T14:00:00-05:00' });
  const b1 = late.data();
  late.event({ event_id: 'e-4', at: '2026-12-09T14:00:00-05:00', operation: 'store.restocked', payload: { store_id: 'st-2', drug_id: 'd-amoxicillin-250-5' } });
  assert.ok(appended(b1, late.data()).some(n => n.kind === 'notice.returned' && n.recipient_id === 'p-1' && n.audience === 'logistics'));
  const early = fixture({ seed: prepaidSeed('2026-12-09T11:00:00-05:00'), now: '2026-12-09T14:00:00-05:00' });
  const b2 = early.data();
  early.event({ event_id: 'e-5', at: '2026-12-09T14:00:00-05:00', operation: 'store.restocked', payload: { store_id: 'st-2', drug_id: 'd-amoxicillin-250-5' } });
  const notes = appended(b2, early.data());
  assert.ok(!notes.some(n => n.kind === 'notice.returned' && n.subject.id === 'f-5' && n.recipient_id === 'p-1'));
  assert.ok(notes.some(n => n.kind === 'notice.return_warning' && n.subject.id === 'f-5' && n.recipient_id === 'p-1' && n.audience === 'logistics'));
  assert.ok(notes.some(n => n.kind === 'notice.payment_voided' && n.recipient_id === 'p-1' && n.audience === 'card_owner'));
});

const TEXTS = {
  full: {
    'notice.fill_ready': 'Atorvastatin 40mg for Elena Ortiz is ready at PLACE. Amount due: $12.00. It returns to stock if not collected by Wed, Dec 9, 2026, 12:00 PM EST.',
    'notice.return_warning': 'Atorvastatin 40mg for Elena Ortiz at PLACE has not been collected. It returns to stock on Wed, Dec 9, 2026, 12:00 PM EST unless collected. Amount due: $12.00.',
    'notice.returned': 'Atorvastatin 40mg for Elena Ortiz was returned to stock at PLACE on Tue, Dec 1, 2026, 12:05 AM EST. The plan claim was reversed. Fills remaining on the prescription are unchanged.',
    'notice.refused': 'Collection of Atorvastatin 40mg for Elena Ortiz at PLACE was refused: the store is closed.',
    'notice.held': 'Atorvastatin 40mg for Elena Ortiz is on hold: Check the dose',
    'notice.released': 'The hold on Atorvastatin 40mg for Elena Ortiz was released: Dose confirmed',
    'notice.claim_rejected': 'The plan rejected the claim for Atorvastatin 40mg for Elena Ortiz: it is too soon to refill; it can be refilled from Sat, Dec 5, 2026.',
    'notice.plan_decision': 'The plan approved the early-refill override request for Atorvastatin 40mg for Elena Ortiz.',
    'notice.payment_voided': 'The prepayment of $12.00 on the card ending 2208 for Atorvastatin 40mg for Elena Ortiz was voided.',
  },
  logistics: {
    'notice.fill_ready': 'A fill you may collect is ready at PLACE. Amount due: $12.00.',
    'notice.return_warning': 'A fill you may collect at PLACE will return to stock soon unless collected. Amount due: $12.00.',
    'notice.returned': 'A fill you could collect was returned to stock at PLACE. Amount due: $12.00.',
    'notice.refused': 'Collection of a fill at PLACE was refused. Amount due: $12.00.',
  },
};
const EXTRA = {
  'notice.returned': { reversed: true }, 'notice.refused': { reason: 'store_closed' }, 'notice.held': { note: 'Check the dose' }, 'notice.released': { note: 'Dose confirmed' },
  'notice.claim_rejected': { reason: 'refill_too_soon', eligible_on: '2026-12-05' }, 'notice.plan_decision': { decision: 'approved', reason: 'refill_too_soon', plan_request_id: 'pr-1' },
  'notice.payment_voided': { card_owner: 'p-1', card_last4: '2208', amount_cents: 1200 },
};

test('T03b every text names the person, the medicine, the store, the date and the time in words as the pages do, and no record by its ID, which stays in the fields and the subject', () => {
  const at = '2026-12-01T00:05:00-05:00', summer = '2026-07-05T13:07:00-04:00', place = '500 W. 42ND ST., NEW YORK, NY 10036', pages = iso => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso)).replace(/\s/g, ' ');
  assert.deepEqual([at, '2026-12-09T12:00:00-05:00', summer].map(pages), ['Tue, Dec 1, 2026, 12:05 AM EST', 'Wed, Dec 9, 2026, 12:00 PM EST', 'Sun, Jul 5, 2026, 1:07 PM EDT']);
  assert.deepEqual([...Object.keys(TEXTS.full), 'notice.renewal_reply'].sort(), Object.keys(TITLES).sort());
  for (const [kind, full] of Object.entries(TEXTS.full)) {
    const data = structuredClone(householdSeed()), fill = data.fills.find(x => x.fill_id === 'f-5');
    notifyFill(data, kind, fill, at, EXTRA[kind] || {});
    const written = audience => data.notices.filter(n => n.audience === audience);
    assert.deepEqual(written('full').map(n => [n.recipient_id, n.body, n.subject, n.fields.fill_id, n.fields.store_id, n.fields.plan_request_id]), ['p-2', 'p-4'].map(id => [id, full.replace('PLACE', place), { type: 'fill', id: 'f-5' }, 'f-5', 'st-1', kind === 'notice.plan_decision' ? 'pr-1' : undefined]), kind);
    const short = TEXTS.logistics[kind];
    assert.deepEqual(written('logistics').map(n => [n.recipient_id, n.body, n.subject, n.fields]), short ? [['p-1', short.replace('PLACE', place), { type: 'fill', id: 'f-5' }, { fill_id: 'f-5', store_id: 'st-1', amount_due_cents: 1200 }]] : [], kind);
  }
  for (const [decision, more, text] of [['approved', { new_rx_id: 'rx-99' }, 'The prescriber approved the renewal of Atorvastatin 40mg for Elena Ortiz; a new prescription replaces the old one.'], ['denied', {}, 'The prescriber denied the renewal of Atorvastatin 40mg for Elena Ortiz.']]) {
    const data = structuredClone(householdSeed());
    notifyRenewal(data, { renewal_id: 'rn-9', rx_id: 'rx-5' }, at, { decision, ...more });
    assert.deepEqual(data.notices.map(n => [n.recipient_id, n.body, n.subject, n.fields]), ['p-2', 'p-4'].map(id => [id, text, { type: 'renewal', id: 'rn-9' }, { renewal_id: 'rn-9', rx_id: 'rx-5', decision, new_rx_id: more.new_rx_id || null }]));
  }
  const other = structuredClone(householdSeed()); other.stores[0].name = 'Corner store';
  notifyFill(other, 'notice.returned', other.fills.find(x => x.fill_id === 'f-5'), summer);
  assert.equal(other.notices[0].body, 'Atorvastatin 40mg for Elena Ortiz was returned to stock at Corner store, ' + place + ' on Sun, Jul 5, 2026, 1:07 PM EDT. Fills remaining on the prescription are unchanged.');
});

test('T03b notice titles and bodies stay within the limits', () => {
  const f = fixture({ seed: prepaidSeed(null), now: '2026-12-09T13:00:00-05:00' });
  f.event({ event_id: 'e-6', at: '2026-12-09T13:00:00-05:00', operation: 'store.restocked', payload: { store_id: 'st-2', drug_id: 'd-amoxicillin-250-5' } });
  for (const n of f.data().notices) { assert.ok([...n.title].length <= 200 && n.title.length <= 200); assert.ok([...n.body].length <= 20000 && n.body.length <= 20000); }
});
