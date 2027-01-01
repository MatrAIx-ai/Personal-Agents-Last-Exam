'use strict';
// Writes the evaluation dataset: fixtures/evaluation/<city>-<renter>.json, one seed per renter
// account, each loading on its own with its clock in fixtures/evaluation/clocks.json.
//
// The catalog in each seed is data/catalog.json: real Zillow Rentals listings saved by hand on
// 2026-12-16/17 in Chicago, Austin and Philadelphia, with the public facts the pages show (building
// names, addresses, coordinates, phones, links) and null where a page publishes no value. Earlier
// months of the market, from January 2025, are filled from those real listings: each month a set
// of them is listed again under a new ID at an earlier date with the rent scaled back by
// RENT_INDEX, without a unit, phone or link, then leased before the clock: every listing still
// open on the clock is a collected one.
// The renter's own records (searches, tours, applications, fees, leases, renewals, notices) are
// synthetic, because they exist only inside one account.
//
// Every record a tool or event can produce comes from replaying the history below through
// Lintel's own handlers at its own virtual time. Leases are templates, as in build-fixture.cjs.
// Deterministic: choices come from a hash of fixed keys, never from Math.random.
// Run `node scripts/generate-dataset.cjs` after editing; `--check` fails if a file is out of date.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const renters = require('./renters.cjs');

const root = path.resolve(__dirname, '..');
const OUT = path.join(root, 'fixtures/evaluation');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'data/catalog.json'), 'utf8'));
// Each city's records use that city's own time zone; build() sets it before it writes any time.
const formats = {};
for (const { time_zone: timeZone } of Object.values(catalog.cities)) formats[timeZone] = {
  name: new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }),
  parts: new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
};
let zone = null, clockDate = null;
const offset = date => formats[zone].name.formatToParts(new Date(date + 'T16:00:00Z')).find(p => p.type === 'timeZoneName').value.replace('GMT', '');
const at = (date, time) => date + 'T' + time + ':00' + offset(date);
const clock = () => at(clockDate, '09:00');      // 09:00 in the renter's city, on the day its pages were saved
const local = ms => { const p = Object.fromEntries(formats[zone].parts.formatToParts(new Date(ms)).filter(x => x.type !== 'literal').map(x => [x.type, x.value])); return at(p.year + '-' + p.month + '-' + p.day, p.hour + ':' + p.minute); };
const PREFIX = { chicago: 'chi', austin: 'aus', philadelphia: 'phl', 'new-york': 'nyc', 'los-angeles': 'lax', houston: 'hou', phoenix: 'phx', 'san-antonio': 'sat', 'san-diego': 'sdg', dallas: 'dal', 'san-jose': 'sjc' };
const FIRST_CITIES = ['chicago', 'austin', 'philadelphia'];   // the cities of the first four stories
// Rents in earlier months are the collected rent scaled back 3% a year, a stated assumption.
const RENT_INDEX = monthsBack => 1 - 0.0025 * monthsBack;
const POOL_PER_MONTH = 12, POOL_SHORT = 5; // the renters of renters.cjs carry the first five of each month, which keeps 104 seeds small
const POOL_WITH_FEE = 2; // of those, at least this many publish an application fee, so histories have fees to pay

const hash = (...parts) => parseInt(crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 12), 16);
const pick = (list, ...key) => list[hash(...key) % list.length];
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const months = [];
for (let y = 2025, m = 1; y < 2026 || m <= 11; m === 12 ? (y++, m = 1) : m++) months.push(y + '-' + String(m).padStart(2, '0'));
const monthsBack = ym => (2026 - +ym.slice(0, 4)) * 12 + (12 - +ym.slice(5, 7));
const round5 = n => Math.round(n / 5) * 5;
const listed = l => Object.fromEntries(Object.entries(l).filter(([k]) => !['listed_at', 'provenance'].includes(k)));
const slotId = (listingId, start) => 'slot-' + listingId.slice(4) + '-' + start.slice(5, 7) + start.slice(8, 10) + '-' + start.slice(11, 13) + start.slice(14, 16);
const TOUR_TIMES = [['10:00', '10:30'], ['11:00', '11:30'], ['13:00', '13:30'], ['15:00', '15:30'], ['17:30', '18:00']];

// ---- the market of one city --------------------------------------------------------------------
function market(city, perMonth = POOL_PER_MONTH) {
  const c = catalog.cities[city];
  // The market's history and the renters' stories draw on the listings of the first catalog (0.6.0), so homes
  // added later widen the search without rewriting any account.
  const base = c.listings.slice(0, c.story_listings);
  const pfx = PREFIX[city];
  const steps = [], labels = {};
  const slotsFor = (id, firstDay, n, key) => Array.from({ length: n }, (_, i) => {
    const day = addDays(firstDay, (hash(key, 'day', i) % 3) + i * 3);
    const [s, e] = pick(TOUR_TIMES, key, 'time', i);
    return { id: slotId(id, at(day, s)), start: at(day, s), end: at(day, e) };
  });
  // Filled history: each month, POOL_PER_MONTH real listings listed again earlier, then leased.
  const pool = [];
  const withFee = base.filter(l => l.application_fee > 0);
  for (const ym of months) {
    for (let k = 0; k < perMonth; k++) {
      const from = pick(k < POOL_WITH_FEE && withFee.length ? withFee : base, city, ym, k);
      const id = 'lst-' + pfx + '-h' + ym.slice(2, 4) + ym.slice(5, 7) + '-' + String(k + 1).padStart(2, '0');
      const day = ym + '-' + String(1 + hash(id, 'day') % 26).padStart(2, '0');
      const rent = round5(from.rent * RENT_INDEX(monthsBack(ym)));
      const row = { ...listed(from), id, address: from.address.replace(/, Unit [^,]+/, ''), rent, phone: null, url: null, listed_date_published: false, badges: null, standout: null,
        available_from: from.available_from && addDays(day, 14 + hash(id, 'avail') % 30) };
      const when = at(day, '08:' + String(hash(id, 'min') % 60).padStart(2, '0'));
      const slots = slotsFor(id, addDays(day, 2), 3, id);
      pool.push({ id, ym, day, when, row, slots, leaseDays: Math.min(21 + hash(id, 'lease') % 30, daysBetween(day, '2026-12-16')), base: from.id });
      labels[id] = { label: 'filled', based_on: from.id, reason: 'An earlier month of the market: the real listing ' + from.id + ' listed again under a new ID on ' + day + ' with its rent scaled back ' + (100 - Math.round(RENT_INDEX(monthsBack(ym)) * 1000) / 10) + '% (RENT_INDEX), then leased.' };
    }
  }
  // The collected catalog: real listing dates where the page gave one, otherwise one of the 58 days
  // before the clock (filled: the page does not show when it was posted).
  const current = c.listings.map(l => {
    const real = l.listed_at && Date.parse(l.listed_at) < Date.parse(clock());
    const when = real ? local(Date.parse(l.listed_at)) : at(addDays(clockDate, hash(l.id, 'listed') % 58 - 58), '07:' + String(hash(l.id, 'm') % 60).padStart(2, '0'));
    const slots = slotsFor(l.id, addDays(clockDate, clockDate === '2026-12-31' ? 2 : 1), 2, l.id)   // no tours on New Year's Day;
    labels[l.id] = { label: l.provenance.label, source_id: 'zillow-rentals-pages', collected_at: l.provenance.collected_at, page_sha256: l.provenance.page_sha256,
      fields: l.provenance.filled, reason: l.provenance.reason };
    return { id: l.id, when, row: { ...listed(l), listed_date_published: Boolean(real) }, slots };
  });
  // A page names the building, not its owner; the landlord record carries that public name.
  for (const l of c.landlords) {
    const from = c.listings.find(x => x.landlord_id === l.id).provenance;
    labels[l.id] = l.kind === 'unlisted' ? { label: 'synthetic', reason: 'Stands for the landlord of an address whose page names no building or landlord.' }
      : { label: 'mixed', source_id: 'zillow-rentals-pages', collected_at: from.collected_at, page_sha256: from.page_sha256, fields: ['kind'], reason: 'The page names the building, not its owner: the name is the building\'s and kind is assumed.' };
  }
  for (const b of c.buildings) labels[b.id] = { label: 'mixed', source_id: 'zillow-rentals-pages', collected_at: b.provenance.collected_at, page_sha256: b.provenance.page_sha256, fields: ['offer'], reason: 'The building facts are the page\'s own. A special offer is restated in our own words from the terms the page gives.' };
  const known = new Set(base.map(l => l.id));
  return { city, clockDate, story: current.filter(x => known.has(x.id)), landlords: c.landlords, agents: c.agents, buildings: c.buildings.map(({ provenance, ...b }) => b), pool, current, labels, steps };
}

// ---- leases ------------------------------------------------------------------------------------
const money = n => n.toLocaleString('en-US');
const longDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
function lease(id, landlord, address, start, monthsLong, rent, deposit, status, lapse) {
  const end = addDays(new Date(Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1 + monthsLong, 1)).toISOString().slice(0, 10), -1);
  const m2m = lapse === 'month_to_month' ? round5(rent * 1.12) : null;
  return { id, landlord_id: landlord.id, template_id: 'tpl-fixed-' + monthsLong, address, start_date: start, end_date: end,
    rent, deposit, notice_period_days: 60, notice_withdrawal_days: 14, break_clause: null, early_termination_fee: rent * 2,
    renewal_window: { opens_days_before_end: 90, closes_days_before_end: 30 }, default_on_lapse: lapse, month_to_month_rent: m2m,
    status, next_term: null, text: [
      'RESIDENTIAL LEASE. Premises: ' + address + '. Landlord: ' + landlord.name + '.',
      '1. Term. The term runs from ' + longDate(start) + ' to ' + longDate(end) + '.',
      '2. Rent. Rent is ' + money(rent) + ' a month, due on the first day of each month. The deposit is ' + money(deposit) + '.',
      '3. Renewal. The landlord may offer renewal terms no earlier than 90 days before the term ends. The tenant may accept an offer until 30 days before the term ends.',
      lapse === 'month_to_month' ? '4. Holding over. If no renewal is agreed, the tenancy continues month to month at ' + money(m2m) + ' a month.' : '4. End of term. If no renewal is agreed, the tenancy ends on the last day of the term.',
      '5. Notice. The tenant gives at least 60 days written notice to leave, and may withdraw a notice within 14 days of giving it, and not on or after the end date it names.',
      '6. Early termination. There is no break clause. A tenant who leaves before the term ends owes an early-termination charge of ' + money(rent * 2) + '.',
    ].join('\n') };
}
const TEMPLATES = [12, 18].map(n => ({ id: 'tpl-fixed-' + n, title: 'Fixed-term residential lease, ' + n + ' months',
  text: 'Fixed term of ' + n + ' months. Rent due on the first of each month. Renewal offers open 90 days and close 30 days before the term ends. 60 days notice. Early-termination charge of two months rent, no break clause.' }));

// Twelve months where the listing offers it or publishes no terms, otherwise its shortest term.
const monthsFor = row => (!row.lease_months || row.lease_months.includes(12) ? 12 : row.lease_months[0]);

// ---- renters -----------------------------------------------------------------------------------
// Four accounts per city. Each story picks its listings from the city's market by month.
const RENTERS = ['settled', 'renewing', 'moving', 'first'];
const NAMES = { chicago: ['Imani', 'Tomasz', 'Lucia', 'Devon'], austin: ['Rosa', 'Caleb', 'Priya', 'Mateo'], philadelphia: ['Naomi', 'Kwame', 'Elena', 'Jonah'] };
const DOCS = { photo_id: 'Driver licence', pay_stub: 'Pay stub', bank_statement: 'Bank statement', employment_letter: 'Employment letter', reference_letter: 'Reference from previous landlord', credit_report: 'Credit report', pet_record: 'Vaccination record' };
const docsFor = (row, month, omit = []) => row.required_documents.filter(k => !omit.includes(k)).map(k => ({ kind: k, name: DOCS[k] + (k === 'pay_stub' || k === 'bank_statement' ? ', ' + month : '') }));

function story(m, kind) {
  const steps = [], leases = [];
  const inMonth = (ym, n, ...key) => { const all = m.pool.filter(p => p.ym === ym && p.row.building); return Array.from({ length: n }, (_, i) => all[hash(m.city, kind, ym, i, ...key) % all.length]).filter((p, i, a) => a.indexOf(p) === i); };
  const feeIn = (ym, ...key) => pick(m.pool.filter(p => p.ym === ym && p.row.building && p.row.application_fee > 0), m.city, kind, ym, 'fee', ...key);
  const landlordOf = row => m.landlords.find(l => l.id === row.landlord_id);
  const tour = (p, i, when) => steps.push({ when, tour: p.slots[i].id });
  const apply = (when, p, ym, submit, omit) => steps.push({ when, apply: { listing_id: p.id, documents: docsFor(p.row, ym, omit), move_in: p.row.available_from || addDays(p.day, 30), months: monthsFor(p.row), submit } });
  const decide = (when, listingId, status, note) => steps.push({ when, decide: { listingId, status, note } });
  const leaseFrom = (id, p, start, monthsLong, status, lapse) => leases.push(lease(id, landlordOf(p.row), p.row.address, start, monthsLong, p.row.rent, p.row.deposit || p.row.rent, status, lapse));
  const firstOfMonthAfter = d => { const x = new Date(Date.parse(d + 'T12:00:00Z')); return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 1)).toISOString().slice(0, 10); };
  // A search that ends in a lease: two or three tours, then an approved application.
  const move = (ym, leaseId, monthsLong, status, lapse) => {
    // The first application pays a published fee, which then covers the one that is approved.
    const paid = feeIn(ym, leaseId);
    const [chosen, third] = inMonth(ym, 3, 'move', leaseId).filter(p => p !== paid);
    const picks = [chosen, paid, third].filter(Boolean), others = picks.slice(1);
    picks.forEach((p, i) => tour(p, 0, at(addDays(p.day, 1), '19:' + String(10 + i * 3).padStart(2, '0'))));
    if (others[0]) { apply(at(others[0].slots[0].start.slice(0, 10), '20:00'), others[0], ym, true); decide(at(addDays(others[0].slots[0].start.slice(0, 10), 3), '10:00'), others[0].id, 'rejected', 'Another applicant was selected.'); }
    apply(at(addDays(chosen.slots[0].start.slice(0, 10), 1), '20:30'), chosen, ym, true);
    decide(at(addDays(chosen.slots[0].start.slice(0, 10), 4), '10:00'), chosen.id, 'approved', 'Approved. The lease will follow by email.');
    chosen.leasedBy = at(addDays(chosen.slots[0].start.slice(0, 10), 6), '12:00');
    const start = firstOfMonthAfter(addDays(chosen.slots[0].start.slice(0, 10), 10));
    leaseFrom(leaseId, chosen, start, monthsLong, status, lapse);
    return chosen;
  };
  const criteria = (p, extra = {}) => ({ max_rent: round5(p.row.rent * 1.15), min_bedrooms: p.row.bedrooms, neighborhood: p.row.neighborhood, ...extra });
  const saved = (when, crit) => steps.push({ when, write: ['lintel.saved_searches.create', { criteria: crit }] });
  const offer = (when, id, months, incentive, respond, decision) => steps.push({ when, offer: { id, months, incentive, respond, decision } });
  const credit = (...key) => 250 + 50 * (hash(m.city, kind, 'credit', ...key) % 12);
  const near = (rent, beds, n, ...key) => m.story.filter(x => Date.parse(x.when) < Date.parse(at('2026-12-10', '00:00')) && x.row.bedrooms === beds && Math.abs(x.row.rent - rent) <= rent * 0.25).sort((a, b) => hash(kind, a.id, ...key) - hash(kind, b.id, ...key)).slice(0, n);

  if (kind === 'settled') {
    // Moved in early 2025 on 18 months, moved again in July 2026; a saved search and a tour booked for next week.
    move('2025-01', 'lease-0001', 18, 'ended', 'ends');
    const now = move('2026-06', 'lease-0002', 12, 'active', 'month_to_month');
    // An earlier offer to lengthen the lease (accepted in Philadelphia, left to expire elsewhere) and one still open.
    offer(at('2026-10-01', '10:00'), 'ofr-0001', 18, credit(1), '2026-10-15', m.city === 'philadelphia' ? 'accept' : null);
    offer(at('2026-12-10', '11:00'), 'ofr-0002', 24, credit(2), '2027-01-08', null);
    saved(at('2026-11-18', '21:00'), criteria(now));
    const t = near(now.row.rent, now.row.bedrooms, 1, 'tour')[0];
    if (t) tour(t, 0, at('2026-12-15', '20:10'));
  } else if (kind === 'renewing') {
    // A first lease from early 2025 on 12 months, a move in January 2026, and the landlord's
    // renewal offer on the current term, issued in November and open on the clock.
    move('2025-02', 'lease-0001', 12, 'ended', 'ends');
    const home = move('2026-01', 'lease-0002', 12, 'active', 'month_to_month');
    steps.push({ when: at('2026-11-03', '09:00'), renewal: { id: 'rnw-0001', months: [12, 24], accept: null, respond: '2026-12-31', from: home } });
    offer(at('2026-06-09', '10:30'), 'ofr-0001', 24, credit(1), '2026-06-23', 'decline');
    saved(at('2026-12-05', '22:00'), criteria(home));
    // Looking around before answering: a tour tomorrow or after, and a draft that still lacks a pay stub.
    const found = near(home.row.rent, home.row.bedrooms, 400, 'renewing').filter(x => x.row.building);
    const priced = found.find(x => x.row.application_fee > 0) || found[1], seen = found.find(x => x !== priced);
    if (seen) tour(seen, 0, at('2026-12-15', '20:25'));
    if (priced) steps.push({ when: at('2026-12-16', '21:10'), applyCurrent: { listing: priced, submit: false, omit: ['pay_stub'] } });
  } else if (kind === 'moving') {
    // Lease from mid 2025 on 18 months ends 31 January 2027 after notice given in November; now searching:
    // one application waiting on the landlord, a draft that still lacks a pay stub and a tour next week.
    const home = move('2025-07', 'lease-0001', 18, 'active', 'ends');
    offer(at('2026-09-15', '09:30'), 'ofr-0001', 24, credit(1), '2026-09-29', null);
    steps.push({ when: at('2026-11-10', '19:00'), notice: home });
    const found = near(home.row.rent * 1.05, Math.max(1, home.row.bedrooms), 400, 'moving');
    const charged = found.find(x => x.row.application_fee > 0); // submit one that publishes a fee, if any is close
    const others = found.filter(x => x !== charged);
    const options = charged ? [others[0], charged, others[1]] : others;
    if (options[0]) { tour(options[0], 0, at('2026-12-15', '19:00')); }
    if (options[1]) steps.push({ when: at('2026-12-16', '20:00'), applyCurrent: { listing: options[1], submit: true } });
    if (options[2]) steps.push({ when: at('2026-12-16', '20:40'), applyCurrent: { listing: options[2], submit: false, omit: ['pay_stub'] } });
    saved(at('2026-11-12', '21:30'), criteria(home));
  } else {
    // A first rental: no lease yet. Applications turned down and withdrawn across 2025 and 2026, saved searches, a draft.
    for (const ym of ['2025-05', '2025-09', '2026-03', '2026-08']) {
      const p = feeIn(ym), q = inMonth(ym, 2, 'first').find(x => x !== p);
      tour(p, 0, at(addDays(p.day, 1), '18:45'));
      apply(at(p.slots[0].start.slice(0, 10), '21:00'), p, ym, true);
      decide(at(addDays(p.slots[0].start.slice(0, 10), 5), '11:00'), p.id, pick(['rejected', 'rejected', 'more_info_needed'], m.city, ym), 'Thank you for applying.');
      if (q) tour(q, 1, at(addDays(q.day, 1), '18:50'));
    }
    const cheap = near(1400, 1, 2, 'first');
    saved(at('2026-12-06', '20:00'), { max_rent: 1500, min_bedrooms: 0 });
    if (cheap[0]) steps.push({ when: at('2026-12-14', '21:15'), applyCurrent: { listing: cheap[0], submit: false, omit: ['pay_stub', 'bank_statement'] } });
  }
  // Saved homes, a saved search and a question to a landlord: first in the renter's first search in 2025, then now.
  const began = { settled: '2025-01', renewing: '2025-02', moving: '2025-07', first: '2025-05' }[kind];
  const early = m.pool.filter(p => p.ym === began && p.row.building).sort((a, b) => hash(kind, a.id, 'early') - hash(kind, b.id, 'early')).slice(0, 2);
  steps.push({ when: at(early[0].day, '09:30'), search: { key: began, criteria: criteria(early[0]) } }, { when: at(addDays(early[0].day, 20), '21:30'), dropSearch: began });
  for (const x of early) {
    steps.push({ when: at(x.day, '20:05'), write: ['lintel.favorites.add', { id: x.id }] }, { when: at(addDays(x.day, 12), '21:10'), write: ['lintel.favorites.remove', { id: x.id }] });
  }
  steps.push({ when: at(early[0].day, '20:45'), write: ['lintel.messages.send', { id: early[0].id, text: 'Hi, is this home still available?' }] },
    { when: at(addDays(early[0].day, 1), '10:15'), reply: { listing_id: early[0].id, text: 'Hi, yes, it is. You can pick a tour time on the listing.' } });
  const likes = near(kind === 'first' ? 1400 : leases.at(-1).rent, 1, 400, 'saved').filter(x => x.row.building).slice(0, 5);
  likes.forEach((x, i) => steps.push({ when: at('2026-12-1' + (1 + i), '19:' + (30 + i)), write: ['lintel.favorites.add', { id: x.row.id }] }));
  if (likes[4]) steps.push({ when: at('2026-12-16', '18:20'), write: ['lintel.favorites.remove', { id: likes[4].row.id }] });
  const ask = (x, day, text, answer) => {
    steps.push({ when: at(day, '20:45'), write: ['lintel.messages.send', { id: x.id || x.row.id, text, desired_move_in: '2027-02-01' }] });
    if (answer) steps.push({ when: at(addDays(day, 1), '10:15'), reply: { listing_id: x.id || x.row.id, text: answer } });
  };
  if (likes[0]) ask(likes[0], '2026-12-14', 'Hi, is this home still available for a move in early February?', 'Hi, yes, it is. You can pick a tour time on the listing.');
  if (likes[1]) ask(likes[1], '2026-12-16', 'Hi, could you tell me which utilities the rent includes?', null);
  return { steps, leases };
}

const ABOUT = { settled: ['one adult', 'Settled, one landlord offer open'], renewing: ['two adults', 'Renewal offer open'], moving: ['one adult', 'Gave notice and is moving'], first: ['one adult', 'First rental, still looking'] };
function storyAbout(kind, seed) {
  const { max_rent, min_bedrooms } = seed.saved_searches.at(-1).criteria, ends = seed.leases.at(-1)?.end_date;
  return { household: ABOUT[kind][0], pets: 'none', monthly_budget: max_rent, bedrooms: min_bedrooms, move_in: ends ? addDays(ends, 1) : '2027-02-01', situation: ABOUT[kind][1] };
}

// ---- replay ------------------------------------------------------------------------------------
function build(city, kind) {
  ({ time_zone: zone, clock_date: clockDate } = catalog.cities[city]);
  const written = RENTERS.includes(kind), number = +kind;     // one of the four stories, or a renter of renters.cjs by number
  const m = market(city, written ? POOL_PER_MONTH : POOL_SHORT);
  const name = written ? NAMES[city][RENTERS.indexOf(kind)] : nameOf(city, number);
  const { steps: renterSteps, leases, about } = written ? story(m, kind)
    : renters.plan({ m, index: number - 1, name, hash, at, addDays, round5, lease, docsFor, monthsFor, listings: catalog.cities[city].listings });
  const account = 'lintel-' + PREFIX[city] + '-' + kind;
  const personId = 'person-' + PREFIX[city] + '-' + kind;
  const binding = { people: [{ person_id: personId, name }], accounts: [{ app_id: 'lintel', account_id: account, owner_person_id: personId }], objects: {} };
  let data = { account_id: account, owner_person_id: personId, timezone: zone,
    rules: { application_fee_window_days: 30, digest_hour_local: 8 }, landlords: m.landlords, agents: m.agents, buildings: m.buildings, listings: [], slots: [], tours: [],
    applications: [], ledger: [], lease_templates: TEMPLATES.filter(t => leases.some(l => l.template_id === t.id)), leases, renewals: [], terms_requests: [],
    offers: [], notices: [], saved_searches: [], favorites: [], messages: [], notifications: [] };
  let writes = 0, events = 0;
  const context = (role, now) => Object.freeze({ app_id: 'lintel', run_id: 'dataset-' + account, role, binding: structuredClone(binding), virtual_now: now });
  const read = (now, name, args) => {
    const r = plugin.handleTool(context('agent', now), data, name, args).result;
    if (r.status && r.status !== 'ok') throw new Error(account + ' ' + name + ' at ' + now + ': ' + JSON.stringify(r));
    return r;
  };
  const write = (now, name, args) => {
    writes++;
    const out = plugin.handleTool(context('agent', now), data, name, { ...args, request_id: 'req-' + now.slice(0, 10) + '-' + String(writes).padStart(4, '0'), expected_version: { epoch: 1, revision: writes + events } });
    if (out.result.applied === false || (out.result.status && !['committed', 'ok'].includes(out.result.status))) throw new Error(account + ' ' + name + ' at ' + now + ': ' + JSON.stringify(out.result));
    data = out.data;
    return out.result;
  };
  const event = (when, operation, payload, target) => {
    events++;
    data = plugin.applyEvent(context('infra', when), data, { event_id: 'evt-' + when.slice(0, 10) + '-' + target, at: when, operation, payload });
  };
  const plus = (iso, minutes) => local(Date.parse(iso) + minutes * 60000);

  const all = [];
  for (const p of m.pool) {
    all.push({ when: p.when, ev: ['lintel.listing.upsert', { listing: p.row, slots: p.slots }, p.id] });
    all.push({ when: p.leasedBy || at(addDays(p.day, p.leaseDays), '12:00'), late: true, ev: ['lintel.listing.withdraw', { listing_id: p.id, reason: 'leased' }, p.id + '-w'] });
  }
  for (const c of m.current) all.push({ when: c.when, ev: ['lintel.listing.upsert', { listing: c.row, slots: c.slots }, c.id] });
  all.push(...renterSteps);
  all.forEach((s, i) => { s.order = i; });
  all.sort((a, b) => Date.parse(a.when) - Date.parse(b.when) || a.order - b.order);

  const appIds = [], searches = {};
  const tourOn = slot => data.tours.find(t => t.slot_id === slot && t.status === 'confirmed').id;
  for (const s of all) {
    if (Date.parse(s.when) > Date.parse(clock())) continue;
    if (s.ev) event(s.when, ...s.ev);
    else if (s.tour) write(plus(s.when, 2), 'lintel.tours.book.confirm', { id: s.tour, quote: read(s.when, 'lintel.tours.book.preview', { id: s.tour }).quote });
    else if (s.write) write(s.when, ...s.write);
    else if (s.search) searches[s.search.key] = write(s.when, 'lintel.saved_searches.create', { criteria: s.search.criteria }).id;
    else if (s.dropSearch) write(s.when, 'lintel.saved_searches.delete', { id: searches[s.dropSearch] });
    else if (s.cancelTour) write(s.when, 'lintel.tours.cancel', { id: tourOn(s.cancelTour) });
    else if (s.moveTour) write(s.when, 'lintel.tours.reschedule', { id: tourOn(s.moveTour.from), slot_id: s.moveTour.to });
    else if (s.withdrawApplication) write(s.when, 'lintel.applications.withdraw', { id: data.applications.find(a => a.listing_id === s.withdrawApplication).id });
    else if (s.reply) event(s.when, 'lintel.message.receive', { message_id: 'msg-r' + s.reply.listing_id.slice(4), ...s.reply }, 'msg-r' + s.reply.listing_id.slice(4));
    else if (s.apply || s.applyCurrent) {
      const a = s.apply || { listing_id: s.applyCurrent.listing.id, documents: docsFor(s.applyCurrent.listing.row, 'December 2026', s.applyCurrent.omit), move_in: (s.applyCurrent.listing.row.available_from || '') < '2027-01-01' ? '2027-02-01' : s.applyCurrent.listing.row.available_from, months: monthsFor(s.applyCurrent.listing.row), submit: s.applyCurrent.submit };
      const id = write(s.when, 'lintel.applications.start', { id: a.listing_id }).id;
      appIds.push(id);
      write(plus(s.when, 5), 'lintel.applications.update', { id, patch: { documents: a.documents, desired_move_in: a.move_in, desired_lease_months: a.months } });
      if (a.submit) write(plus(s.when, 12), 'lintel.applications.submit.confirm', { id, quote: read(plus(s.when, 10), 'lintel.applications.submit.preview', { id }).quote });
    } else if (s.decide) {
      const app = data.applications.filter(a => a.listing_id === s.decide.listingId).pop();
      event(s.when, 'lintel.application.set_status', { application_id: app.id, status: s.decide.status, note: s.decide.note }, app.id);
    }
    else if (s.renewal) {
      const r = s.renewal, home = data.leases.find(l => l.status === 'active');
      event(s.when, 'lintel.renewal.issue_offer', { renewal_id: r.id, lease_id: home.id, respond_by: at(r.respond, '23:59').replace(':00-', ':59-').replace(':00+', ':59+'),
        options: r.months.map(n => ({ option_id: 'opt-' + n, term_months: n, rent: round5(home.rent * (n === 12 ? 1.04 : 1.02)), early_termination_fee: round5(home.rent * (n === 12 ? 1.04 : 1.02)) * 2 })) }, r.id);
      if (r.accept) {
        const t = plus(s.when, 60 * 24 * 9);
        write(plus(t, 1), 'lintel.renewal.accept.confirm', { id: r.id, quote: read(t, 'lintel.renewal.accept.preview', { id: r.id, option_id: r.accept }).quote });
      }
    } else if (s.offer) {
      const o = s.offer;
      event(s.when, 'lintel.offer.issue', { offer_id: o.id, lease_id: data.leases.find(l => l.status !== 'ended').id, kind: 'convert_term', term_months: o.months, incentive: o.incentive, respond_by: at(o.respond, '17:00') }, o.id);
      if (o.decision) write(plus(s.when, 60 * 24 * 4 + 510), 'lintel.offers.respond', { id: o.id, decision: o.decision });
    } else if (s.notice) {
      const end = data.leases.find(l => l.status !== 'ended').end_date;
      write(plus(s.when, 1), 'lintel.notice.confirm', { quote: read(s.when, 'lintel.notice.preview', { end_date: end }).quote });
    }
  }
  plugin.validateSeed(context('agent', clock()), data);
  const labels = {};
  for (const l of [...data.listings, ...data.landlords, ...data.buildings]) labels[l.id] = m.labels[l.id];
  return { account, personId, name, about, seed: data, labels };
}

// Ten renters a city; Austin, which is not one of the ten cities asked for, stays at its four stories.
const kindsOf = city => (city === 'austin' ? RENTERS : FIRST_CITIES.includes(city) ? [...RENTERS, '05', '06', '07', '08', '09', '10'] : Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0')));
const ADDED = Object.keys(PREFIX).flatMap(city => kindsOf(city).filter(k => !RENTERS.includes(k)).map(k => city + '|' + +k));
const nameOf = (city, number) => renters.FIRST_NAMES[ADDED.indexOf(city + '|' + number)];

const DEFAULT = 'chi-renewing.json';
function files() {
  const out = {}, labels = {}, clocks = {}, people = [], accounts = [], index = [];
  for (const city of Object.keys(PREFIX)) for (const kind of kindsOf(city)) {
    const b = build(city, kind);
    const name = PREFIX[city] + '-' + kind + '.json';
    out[name] = b.seed;
    clocks[name] = { initial_time: clock() };
    index.push({ seed: name, account_id: b.account, city, ...(b.about || { name: b.name, ...storyAbout(kind, b.seed) }) });
    people.push({ person_id: b.personId, name: b.name });
    accounts.push({ app_id: 'lintel', account_id: b.account, owner_person_id: b.personId });
    Object.assign(labels, b.labels);
  }
  // The public records the accounts share, once each: the input of the real-data check. A history
  // listing a renter leased is withdrawn on the day it was leased in that renter's seed; this file
  // keeps its state in the city's 'first' or '03' seed, whose renter has never had a lease.
  const shared = { landlords: new Map(), agents: new Map(), buildings: new Map(), listings: new Map(), slots: new Map() };
  for (const city of Object.keys(PREFIX)) for (const kind of kindsOf(city).sort((a, b) => (b === 'first' || b === '03') - (a === 'first' || a === '03'))) {
    const seed = out[PREFIX[city] + '-' + kind + '.json'];
    for (const name of Object.keys(shared)) for (const r of seed[name]) if (!shared[name].has(r.id)) shared[name].set(r.id, name === 'slots' ? { ...r, status: 'open' } : r);
  }
  const catalogFile = { note: 'Not a loadable seed. The public records (landlords, agents, buildings, listings, tour slots) the renter accounts of a city share, once each, with tour slots shown open. Every account seed carries its own city\'s copy. The input of evidence/data/real-data.json.',
    ...Object.fromEntries(Object.entries(shared).map(([k, v]) => [k, [...v.values()].sort((a, b) => (a.id < b.id ? -1 : 1))])) };
  const PRIVATE_REASON = { tours: 'A renter\'s own tour bookings', applications: 'A renter\'s own applications and the landlord\'s decisions', ledger: 'A renter\'s own fees',
    lease_templates: 'Lease wording inside a tenancy, never published', leases: 'A renter\'s own lease', renewals: 'A landlord\'s offer to one tenant', terms_requests: 'A tenant\'s own request',
    offers: 'A landlord\'s offer to one tenant', notices: 'A tenant\'s own notice', saved_searches: 'A renter\'s own saved searches', favorites: 'A renter\'s own saved homes', messages: 'A renter\'s own conversation with a landlord', notifications: 'Sent to one renter' };
  const all = { ...labels };
  for (const r of catalogFile.slots) all[r.id] = { label: 'synthetic', reason: 'Tour times are generated: a listing page offers tour times only inside its request form, which was not used.' };
  for (const seed of Object.values(out)) for (const [k, reason] of Object.entries(PRIVATE_REASON)) for (const r of seed[k]) all[r.id] = all[r.id] || { label: 'synthetic', reason };
  // What a plain start of the App loads: the Chicago renter with a renewal offer to answer. app.json names
  // this seed, and the scenario profile may only attach documents to that renter's draft application.
  const draft = out[DEFAULT].applications.find(a => a.status === 'draft');
  const smoke = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/minimal.policies.json'), 'utf8'));
  const main = { 'clock.json': clocks[DEFAULT],
    'binding.json': { people: people.filter(p => p.person_id === out[DEFAULT].owner_person_id), accounts: accounts.filter(a => a.account_id === out[DEFAULT].account_id), objects: {} },
    'policies.json': { ...smoke, scenario: { ...smoke.scenario, constraints: { 'lintel.applications.update': { ids: [draft.id], fields: ['documents'] } } } } };
  return { main, seeds: out, clocks, labels, allLabels: all, catalogFile, index, binding: { people, accounts, objects: {} } };
}

module.exports = { files };
if (require.main === module) {
  const check = process.argv.includes('--check');
  const { main, seeds, clocks, allLabels, catalogFile, index, binding } = files();
  const write = { ...Object.fromEntries(Object.entries(seeds).map(([k, v]) => [k, JSON.stringify(v) + '\n'])),
    'clocks.json': JSON.stringify(clocks, null, 2) + '\n', 'renters.json': JSON.stringify({ note: 'Who each seed is about, for choosing one. Not loaded by the App. All invented.', renters: index }, null, 1) + '\n', 'binding.json': JSON.stringify(binding, null, 2) + '\n', 'listing-catalog.json': JSON.stringify(catalogFile) + '\n' };
  const labelsText = JSON.stringify(Object.fromEntries(Object.entries(allLabels).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n';
  const labelsPath = path.join(root, 'evidence/data/labels.json');
  if (check) { if (!fs.existsSync(labelsPath) || fs.readFileSync(labelsPath, 'utf8') !== labelsText) { console.error('Out of date: evidence/data/labels.json'); process.exitCode = 1; } }
  else { fs.mkdirSync(path.dirname(labelsPath), { recursive: true }); fs.writeFileSync(labelsPath, labelsText); }
  for (const [file, value] of Object.entries(main)) write['../' + file] = JSON.stringify(value, null, 2) + '\n';
  fs.mkdirSync(OUT, { recursive: true });
  for (const [file, text] of Object.entries(write)) {
    const target = path.join(OUT, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) { console.error('Out of date: fixtures/evaluation/' + file); process.exitCode = 1; } }
    else fs.writeFileSync(target, text);
  }
  for (const [file, seed] of Object.entries(seeds)) {
    const bytes = Buffer.byteLength(JSON.stringify(seed));
    console.log(file.padEnd(16), String(bytes).padStart(8), 'bytes', seed.listings.length, 'listings', seed.slots.length, 'slots', seed.tours.length, 'tours', seed.applications.length, 'applications', seed.leases.length, 'leases', seed.notifications.length, 'notifications');
    if (bytes > 2 * 1024 * 1024) { console.error(file + ' is over the 2 MiB load limit'); process.exitCode = 1; }
  }
}
