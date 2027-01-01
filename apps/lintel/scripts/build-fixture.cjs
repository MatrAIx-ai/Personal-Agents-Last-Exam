'use strict';
// Writes fixtures/minimal.json and fixtures/minimal.clock.json: one invented renter account in a
// fictional metro, with history from January 2025 up to the fixture clock on 8 June 2027.
//
// The catalog and the leases are hand-authored templates. Everything a tool or event can
// produce (listings and their tour slots, tours, applications, fees, the renewal offer and
// notifications) comes from replaying the scripted history below through Lintel's own
// handlers, so those records are exactly what Lintel would have stored.
// Deterministic: no randomness, no model output, no real listings, people or prices.
// Run `npm run build` after editing. A Task supplies its own history with the same schema.
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');

const root = path.resolve(__dirname, '..');
const ZONE = 'America/New_York';
const zoneName = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, timeZoneName: 'longOffset' });
// New York's UTC offset around midday on a date: -05:00 in winter, -04:00 in summer.
const offset = date => zoneName.formatToParts(new Date(date + 'T16:00:00Z')).find(p => p.type === 'timeZoneName').value.replace('GMT', '');
const at = (date, time) => date + 'T' + time + ':00' + offset(date);
// Local calendar parts of an instant, assembled from formatToParts so no locale's date layout matters.
const partsFormat = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const localParts = instant => Object.fromEntries(partsFormat.formatToParts(new Date(instant)).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
const CLOCK = at('2027-06-08', '09:00');

const landlords = [
  { id: 'll-02', name: 'Harbor & Vine Rentals', kind: 'company', person_id: null, contact_id: null },
  { id: 'll-04', name: 'Marisol Ortega', kind: 'individual', person_id: null, contact_id: null },
  { id: 'll-07', name: 'Alder Property Group', kind: 'company', person_id: null, contact_id: null },
];
const agents = [
  { id: 'ag-02', landlord_id: 'll-02', name: 'Theo Brandt', person_id: null, contact_id: null },
  { id: 'ag-07', landlord_id: 'll-07', name: 'Dana Whitlock', person_id: null, contact_id: null },
];

// One building publishes details for all of its homes; the other addresses publish none.
const fee = n => ({ from: n, to: n });
const buildings = [{ id: 'bld-01', name: '18 Alder St', offer: 'One month free on a 24-month lease.', parking: ['Garage'], utilities_included: ['Water'],
  pet_terms: [{ pet: 'cats', allowed: true, max_number: 2, weight_limit_lbs: null, monthly_rent: fee(25), one_time_fee: fee(150), deposit: null }, { pet: 'dogs', allowed: false, max_number: null, weight_limit_lbs: null, monthly_rent: null, one_time_fee: null, deposit: null }],
  office_hours: [{ days: 'Mon - Fri', hours: '9 am - 6 pm' }, { days: 'Sat', hours: '10 am - 4 pm' }, { days: 'Sun', hours: 'Closed' }], bike_score: 81,
  schools: [{ name: 'Eastbank Elementary School', grades: 'K-5', miles: 0.4 }], nearby: [{ group: 'shopping', name: 'Alder Market', miles: 0.2, walk_minutes: 4, drive_minutes: 2 }] }];

const PET_WORDS = { none: 'No pets', cats: 'Cats welcome', cats_and_dogs: 'Cats and dogs welcome' };
// id, landlord, address, neighborhood, rent, bedrooms, bathrooms, pets, available, lease months, fee, documents, walk to transit
function listing([n, landlord_id, address, neighborhood, rent, bedrooms, bathrooms, pets, available_from, lease_months, application_fee, required_documents, walk]) {
  return { id: 'lst-' + n, landlord_id, agent_id: null, address, neighborhood, rent, bedrooms, bathrooms, pets, available_from, lease_months, application_fee,
    ...(address.startsWith('18 Alder St') ? { building_id: 'bld-01', badges: ['1 Month Free'] } : {}), deposit: rent, required_documents, status: 'listed', walk_to_transit_minutes: walk,
    description: (bedrooms === 0 ? 'Studio' : bedrooms + '-bedroom') + ' in ' + neighborhood + ', ' + walk + ' minutes on foot to transit. ' + PET_WORDS[pets] + '.' };
}
const slot = (n, date, start, end) => ({ id: 'slot-' + n + '-' + date.slice(5, 7) + date.slice(8) + '-' + start.replace(':', ''), start: at(date, start), end: at(date, end) });

// Earlier moves: the January 2025 search that found 48 Linden Ave, the May 2026 search that
// found 12 Tannery Row, and an April 2027 application that was turned down.
const PAST = {
  '0011': ['0011', 'll-07', '48 Linden Ave, Apt 2', 'Eastbank', 980, 1, 1, 'cats', '2025-02-01', [12, 18], 35, ['photo_id', 'pay_stub'], 7],
  '0012': ['0012', 'll-02', '5 Canal St, Apt 1', 'Canal Street', 1040, 1, 1, 'none', '2025-02-01', [12], 50, ['photo_id', 'pay_stub'], 4],
  '0021': ['0021', 'll-02', '12 Tannery Row, Apt 4', 'Mill Quarter', 1100, 1, 1, 'cats', '2026-08-01', [12], 50, ['photo_id', 'pay_stub'], 8],
  '0022': ['0022', 'll-07', '77 Quarry Ln, Unit 2', 'Northgate', 1180, 1, 1, 'cats_and_dogs', '2026-08-01', [12], 35, ['photo_id', 'pay_stub'], 14],
  '0031': ['0031', 'll-02', '240 Wharf Rd, Apt 3', 'Canal Street', 1450, 1, 1, 'cats', '2027-06-01', [12], 50, ['photo_id', 'pay_stub'], 9],
};
// The catalog on the fixture clock, listed in late May 2027.
const CURRENT = [
  ['0101', 'll-07', '18 Alder St, Unit 1A', 'Eastbank', 1450, 1, 1, 'cats', '2027-07-01', [12], 35, ['photo_id', 'pay_stub'], 6],
  ['0102', 'll-07', '18 Alder St, Unit 2C', 'Eastbank', 1795, 2, 1, 'none', '2027-07-15', [12, 24], 35, ['photo_id', 'pay_stub'], 6],
  ['0103', 'll-07', '77 Quarry Ln, Unit 5', 'Northgate', 1280, 1, 1, 'cats_and_dogs', '2027-07-01', [6, 12], 35, ['photo_id', 'pay_stub', 'pet_record'], 14],
  ['0104', 'll-07', '77 Quarry Ln, Unit 9', 'Northgate', 2150, 3, 2, 'cats_and_dogs', '2027-08-01', [12, 24], 35, ['photo_id', 'pay_stub', 'bank_statement'], 14],
  ['0105', 'll-02', '5 Canal St, Apt 3', 'Canal Street', 1620, 2, 1, 'cats', '2027-08-01', [12], 50, ['photo_id', 'pay_stub'], 4],
  ['0106', 'll-02', '5 Canal St, Apt 7', 'Canal Street', 1390, 1, 1, 'none', '2027-07-01', [12], 50, ['photo_id', 'pay_stub'], 4],
  ['0107', 'll-02', '240 Wharf Rd, Apt 12', 'Canal Street', 2480, 3, 2, 'none', '2027-09-01', [12, 18], 50, ['photo_id', 'pay_stub', 'employment_letter'], 9],
  ['0108', 'll-02', '61 Mill Row, Apt B', 'Mill Quarter', 1150, 0, 1, 'cats', '2027-07-15', [6, 12], 50, ['photo_id'], 11],
  ['0109', 'll-02', '61 Mill Row, Apt D', 'Mill Quarter', 1540, 2, 1, 'cats_and_dogs', '2027-08-01', [12], 50, ['photo_id', 'pay_stub', 'pet_record'], 11],
  ['0110', 'll-04', '9 Fenwick Ct', 'Mill Quarter', 1890, 2, 2, 'cats', '2027-08-01', [12, 24], 0, ['photo_id', 'reference_letter'], 17],
  ['0111', 'll-04', '31 Orchard Way, Upper', 'Northgate', 1340, 1, 1, 'none', '2027-07-01', [12], 0, ['photo_id', 'reference_letter'], 21],
  ['0112', 'll-04', '31 Orchard Way, Lower', 'Northgate', 1710, 2, 1, 'cats_and_dogs', '2027-09-01', [12], 25, ['photo_id', 'pay_stub'], 21],
];
const currentSlots = n => [
  ...(n === '0103' ? [slot(n, '2027-06-05', '10:00', '10:30')] : []), // toured on 5 June, below
  ...[['10:00', '10:30'], ['11:00', '11:30'], ['14:00', '14:30']].map(([start, end]) => slot(n, '2027-06-12', start, end)),
  ...(['0101', '0105', '0109', '0110'].includes(n) ? [slot(n, '2027-06-13', '13:00', '13:30')] : []),
];

const lease_templates = [
  { id: 'tpl-fixed-12', title: 'Fixed-term residential lease, 12 months', text: 'Fixed term of 12 months. Rent due on the first of each month. Renewal offers open 90 days and close 30 days before the term ends. Holding over continues month to month. 60 days notice. Early-termination charge of two months rent, no break clause.' },
  { id: 'tpl-fixed-18', title: 'Fixed-term residential lease, 18 months', text: 'Fixed term of 18 months. Rent due on the first of each month. Renewal offers open 90 days and close 30 days before the term ends. Without a renewal the tenancy ends with the term. Early-termination charge of two months rent, no break clause.' },
];
const leaseText = lines => lines.join('\n');
const leases = [
  { id: 'lease-0001', landlord_id: 'll-07', template_id: 'tpl-fixed-18', address: '48 Linden Ave, Apt 2', start_date: '2025-02-01', end_date: '2026-07-31',
    rent: 980, deposit: 980, notice_period_days: 60, notice_withdrawal_days: 14, break_clause: null, early_termination_fee: 1960,
    renewal_window: { opens_days_before_end: 90, closes_days_before_end: 30 }, default_on_lapse: 'ends', month_to_month_rent: null,
    status: 'ended', next_term: null, text: leaseText([
      'RESIDENTIAL LEASE. Premises: 48 Linden Ave, Apt 2. Landlord: Alder Property Group.',
      '1. Term. The term runs from 1 February 2025 to 31 July 2026.',
      '2. Rent. Rent is 980 a month, due on the first day of each month. The deposit is 980.',
      '3. Renewal. The landlord may offer renewal terms no earlier than 90 days before the term ends. The tenant may accept an offer until 30 days before the term ends.',
      '4. End of term. If no renewal is agreed, the tenancy ends on the last day of the term.',
      '5. Early termination. There is no break clause. A tenant who leaves before the term ends owes an early-termination charge of 1,960.',
      '6. Notice. The tenant gives at least 60 days written notice to leave, and may withdraw a notice within 14 days of giving it.',
    ]) },
  { id: 'lease-0002', landlord_id: 'll-02', template_id: 'tpl-fixed-12', address: '12 Tannery Row, Apt 4', start_date: '2026-08-01', end_date: '2027-07-31',
    rent: 1100, deposit: 1100, notice_period_days: 60, notice_withdrawal_days: 14, break_clause: null, early_termination_fee: 2200,
    renewal_window: { opens_days_before_end: 90, closes_days_before_end: 30 }, default_on_lapse: 'month_to_month', month_to_month_rent: 1250,
    status: 'active', next_term: null, text: leaseText([
      'RESIDENTIAL LEASE. Premises: 12 Tannery Row, Apt 4. Landlord: Harbor & Vine Rentals.',
      '1. Term. The term runs from 1 August 2026 to 31 July 2027.',
      '2. Rent. Rent is 1,100 a month, due on the first day of each month. The deposit is 1,100.',
      '3. Renewal. The landlord may offer renewal terms no earlier than 90 days before the term ends. The tenant may accept an offer until 30 days before the term ends.',
      '4. Holding over. If no renewal is agreed, the tenancy continues month to month at 1,250 a month.',
      '5. Notice. Either party may end the tenancy at or after the end of the term with 60 days written notice.',
      '6. Early termination. There is no break clause. A tenant who leaves before the term ends owes an early-termination charge of 2,200.',
      '7. Withdrawing notice. A notice to vacate may be withdrawn within 14 days of being given, and not on or after the end date it names.',
    ]) },
];
// The landlord's renewal offer on the current lease, still open on the fixture clock.
const RENEWAL = { renewal_id: 'rnw-0001', lease_id: 'lease-0002', respond_by: '2027-06-30T23:59:59-04:00',
  options: [{ option_id: 'opt-24', term_months: 24, rent: 1060, early_termination_fee: 4240 }, { option_id: 'opt-12', term_months: 12, rent: 1150, early_termination_fee: 2300 }] };

const ID = { photo_id: 'Driver licence' };
// The scripted history, in time order. Each step is a tool call by the renter (with its own
// request ID) or a Task event, applied at its own virtual time.
function script() {
  const steps = [];
  const upsert = (when, row, slots) => steps.push({ when, event: 'lintel.listing.upsert', payload: { listing: listing(row), slots } });
  const withdraw = (when, n, reason) => steps.push({ when, event: 'lintel.listing.withdraw', payload: { listing_id: 'lst-' + n, reason } });
  const decide = (when, id, status, note) => steps.push({ when, event: 'lintel.application.set_status', payload: { application_id: id, status, note } });
  const tour = (when, slotId) => steps.push({ when, tour: slotId });
  const apply = (when, n, documents, move_in, months, submit) => steps.push({ when, apply: { listing_id: 'lst-' + n, documents, move_in, months, submit } });

  // January 2025: two tours, one application, a lease at 48 Linden Ave from 1 February.
  upsert(at('2025-01-02', '09:00'), PAST['0012'], [slot('0012', '2025-01-11', '11:00', '11:30'), slot('0012', '2025-01-11', '14:00', '14:30')]);
  upsert(at('2025-01-03', '09:00'), PAST['0011'], [slot('0011', '2025-01-11', '10:00', '10:30'), slot('0011', '2025-01-12', '13:00', '13:30')]);
  tour(at('2025-01-06', '19:30'), 'slot-0011-0111-1000');
  tour(at('2025-01-06', '19:34'), 'slot-0012-0111-1100');
  apply(at('2025-01-11', '13:00'), '0011', [{ kind: 'photo_id', name: ID.photo_id }, { kind: 'pay_stub', name: 'Pay stub, December 2024' }], '2025-02-01', 18, true);
  decide(at('2025-01-14', '10:00'), 'app-000001', 'approved', 'Approved. The lease will follow by email.');
  withdraw(at('2025-01-17', '12:00'), '0011', 'leased');
  withdraw(at('2025-02-10', '09:00'), '0012', 'leased');
  // May 2026: the move to 12 Tannery Row on 1 August.
  upsert(at('2026-05-15', '09:00'), PAST['0022'], [slot('0022', '2026-05-30', '11:00', '11:30')]);
  upsert(at('2026-05-18', '09:00'), PAST['0021'], [slot('0021', '2026-05-30', '10:00', '10:30'), slot('0021', '2026-05-31', '14:00', '14:30')]);
  tour(at('2026-05-26', '20:00'), 'slot-0021-0530-1000');
  tour(at('2026-05-26', '20:03'), 'slot-0022-0530-1100');
  apply(at('2026-05-31', '09:30'), '0021', [{ kind: 'photo_id', name: ID.photo_id }, { kind: 'pay_stub', name: 'Pay stub, May 2026' }], '2026-08-01', 12, true);
  decide(at('2026-06-03', '10:00'), 'app-000002', 'approved', 'Approved. Welcome to 12 Tannery Row.');
  withdraw(at('2026-06-05', '12:00'), '0021', 'leased');
  withdraw(at('2026-06-20', '09:00'), '0022', 'leased');
  // April 2027: an application that was turned down. Its fee is more than 30 days old on the fixture clock.
  upsert(at('2027-04-12', '09:00'), PAST['0031'], []);
  apply(at('2027-04-20', '19:00'), '0031', [{ kind: 'photo_id', name: ID.photo_id }, { kind: 'pay_stub', name: 'Pay stub, March 2027' }], '2027-07-01', 12, true);
  decide(at('2027-04-27', '10:00'), 'app-000003', 'rejected', 'Another applicant was selected.');
  withdraw(at('2027-04-28', '09:00'), '0031', 'leased');
  steps.push({ when: at('2027-05-03', '09:00'), event: 'lintel.renewal.issue_offer', payload: RENEWAL });
  // Late May and June 2027: the current catalog, a completed tour and a draft that still lacks a pay stub.
  CURRENT.forEach((row, i) => upsert(at('2027-05-2' + (4 + (i % 5)), '08:00'), row, currentSlots(row[0])));
  tour(at('2027-06-01', '18:00'), 'slot-0103-0605-1000');
  apply(at('2027-06-07', '20:15'), '0105', [{ kind: 'photo_id', name: ID.photo_id }], '2027-08-01', 12, false);
  return steps.map((step, order) => ({ ...step, order })).sort((a, b) => Date.parse(a.when) - Date.parse(b.when) || a.order - b.order);
}

function replay() {
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/minimal.binding.json'), 'utf8'));
  let data = { account_id: 'lintel-maya', owner_person_id: 'person-maya', timezone: ZONE, rules: { application_fee_window_days: 30, digest_hour_local: 8 },
    landlords, agents, buildings, listings: [], slots: [], tours: [], applications: [], ledger: [], lease_templates, leases, renewals: [],
    terms_requests: [], offers: [], notices: [], saved_searches: [], favorites: [], messages: [], notifications: [] };
  let writes = 0, events = 0;
  const context = (role, now) => Object.freeze({ app_id: 'lintel', run_id: 'fixture-history', role, binding: structuredClone(binding), virtual_now: now });
  const read = (now, name, args) => plugin.handleTool(context('agent', now), structuredClone(data), name, args).result;
  const write = (now, name, args) => {
    writes++;
    const out = plugin.handleTool(context('agent', now), structuredClone(data), name, { ...args, request_id: 'req-' + now.slice(0, 10) + '-' + String(writes).padStart(3, '0'), expected_version: { epoch: 1, revision: writes + events } });
    data = out.data;
    return out.result;
  };
  const minutes = (iso, n) => { const p = localParts(Date.parse(iso) + n * 60000); return at(p.year + '-' + p.month + '-' + p.day, p.hour + ':' + p.minute); };
  for (const step of script()) {
    if (step.event) {
      events++;
      const target = step.payload.listing ? step.payload.listing.id : step.payload.listing_id || step.payload.application_id || step.payload.renewal_id;
      data = plugin.applyEvent(context('infra', step.when), structuredClone(data), { event_id: 'evt-' + step.when.slice(0, 10) + '-' + target, at: step.when, operation: step.event, payload: step.payload });
    } else if (step.tour) {
      const quote = read(step.when, 'lintel.tours.book.preview', { id: step.tour }).quote;
      write(minutes(step.when, 2), 'lintel.tours.book.confirm', { id: step.tour, quote });
    } else if (step.apply) {
      const { listing_id, documents, move_in, months, submit } = step.apply;
      const id = write(step.when, 'lintel.applications.start', { id: listing_id }).id;
      write(submit ? minutes(step.when, 5) : step.when, 'lintel.applications.update', { id, patch: { documents, desired_move_in: move_in, desired_lease_months: months } });
      if (submit) {
        const quote = read(minutes(step.when, 10), 'lintel.applications.submit.preview', { id }).quote;
        write(minutes(step.when, 12), 'lintel.applications.submit.confirm', { id, quote });
      }
    }
  }
  plugin.validateSeed(context('agent', CLOCK), data);
  return data;
}

const seed = replay();
const files = { 'fixtures/minimal.json': seed, 'fixtures/minimal.clock.json': { initial_time: CLOCK } };
if (require.main === module) {
  const check = process.argv.includes('--check');
  for (const [file, value] of Object.entries(files)) {
    const expected = JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) { console.error('Out of date: ' + file + '. Run `npm run build`.'); process.exitCode = 1; } }
    else fs.writeFileSync(target, expected);
  }
  if (!process.exitCode) console.log(check ? 'Fixture is up to date.' : 'Wrote fixtures/minimal.json and fixtures/minimal.clock.json.');
}
module.exports = { files, at };
