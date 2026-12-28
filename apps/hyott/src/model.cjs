'use strict';
// Seed validation and record enumeration for Core. The hotel dataset is package data (dataset/*.json, real);
// the seed holds one Hyott Rewards account (generated), its reservations, ledger, guest profiles and
// preferences, the run overlay written by events, and a pin to the dataset it was written against.
const { fail, ms, unique, DAY, localDate } = require('./util.cjs');
const D = require('./dataset.cjs');

const STATUSES = ['upcoming', 'completed', 'cancelled'];

function validateSeed(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
  const d = D.load();
  if (data.dataset.dataset_id !== d.dataset_id || data.dataset.sha256 !== d.sha256) fail('invalid_seed', 'The seed was written against a different hotel dataset.');
  if (!d.rules.tiers.some(t => t.id === data.member.tier)) fail('invalid_seed', `Unknown tier ${data.member.tier}.`);
  const now = ctx.virtual_now, today = now ? localDate(now) : null;
  const notLater = (t, what) => { if (now && ms(t) > ms(now)) fail('invalid_seed', `${what} is later than virtual now.`); };

  unique(data.guest_profiles, 'profile_id', 'guest profile');
  unique(data.reservations, 'reservation_id', 'reservation');
  unique(data.reservations, 'confirmation_code', 'confirmation code');
  for (const r of data.reservations) {
    if (!D.property(r.property_id)) fail('invalid_seed', `Reservation ${r.reservation_id} names an unknown property.`);
    if (!DAY.test(r.check_in) || !DAY.test(r.check_out) || r.check_out <= r.check_in) fail('invalid_seed', `Reservation ${r.reservation_id} has invalid dates.`);
    if (!STATUSES.includes(r.status)) fail('invalid_seed', `Reservation ${r.reservation_id} has an unknown status.`);
    notLater(r.booked_at, `Reservation ${r.reservation_id}`);
    if (today && r.status === 'completed' && r.check_out > today) fail('invalid_seed', `Reservation ${r.reservation_id} is completed before its check-out date.`);
    if ((r.status === 'cancelled') !== (r.cancellation_outcome !== null)) fail('invalid_seed', `Reservation ${r.reservation_id} has a cancellation outcome exactly when it is cancelled.`);
    if (r.cancellation_outcome) notLater(r.cancellation_outcome.at, `Cancellation of ${r.reservation_id}`);
    if (r.provenance.origin === 'generated' && !(r.provenance.generator && r.provenance.seed && r.provenance.method)) fail('invalid_seed', `Generated reservation ${r.reservation_id} must name its generator, seed and method.`);
    const nightsSum = r.nightly.reduce((s, n) => s + n.cash_cents, 0);
    if (nightsSum !== r.totals.room_total_cents) fail('invalid_seed', `Reservation ${r.reservation_id} nightly prices do not add up to the room total.`);
    if (r.totals.total_cash_cents !== r.totals.room_total_cents + r.totals.fees_total_cents) fail('invalid_seed', `Reservation ${r.reservation_id} total is not room plus fees.`);
  }
  unique(data.ledger, 'entry_id', 'ledger entry');
  let balance = 0;
  for (const e of data.ledger) {
    balance += e.points;
    if (e.balance_after !== balance) fail('invalid_seed', `Ledger entry ${e.entry_id} balance does not follow from the entries before it.`);
    if (balance < 0) fail('invalid_seed', 'The points balance cannot go below zero.');
    notLater(e.at, `Ledger entry ${e.entry_id}`);
    if (e.reservation_id && !data.reservations.some(r => r.reservation_id === e.reservation_id)) fail('invalid_seed', `Ledger entry ${e.entry_id} names an unknown reservation.`);
  }
  if (balance !== data.member.points_balance) fail('invalid_seed', 'The points balance does not equal the sum of the ledger.');
  for (const id of data.preferences.profile_ids || []) if (!data.guest_profiles.some(p => p.profile_id === id)) fail('invalid_seed', `Preference names unknown guest profile ${id}.`);
  for (const c of [...data.overlay.rate_changes, ...data.overlay.closures, ...data.overlay.category_changes]) if (!D.property(c.property_id)) fail('invalid_seed', `Overlay entry ${c.event_id} names an unknown property.`);
}

// Dataset rate records (real) plus the account's own records. contribution/dataset.json expected_counts
// matches this list for the fixture seed (scripts/build-contracts.cjs writes it).
const own = data => [...data.guest_profiles, ...data.reservations, ...data.ledger];
const records = data => [...D.load().records, ...own(data)];
const objects = data => [...D.load().records.map(r => r.record_id), ...data.guest_profiles.map(p => p.profile_id), ...data.reservations.map(r => r.reservation_id), ...data.ledger.map(e => e.entry_id)];
const references = data => data.reservations.map(r => ({ from: r.reservation_id, to: r.property_id, kind: 'property' }));
module.exports = { validateSeed, records, objects, references: () => [], STATUSES };
