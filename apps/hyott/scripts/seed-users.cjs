'use strict';
// Builds the three generated Hyott Rewards users and the minimal smoke fixture. Everything here is generated:
// names, emails, member numbers, cards, stay choices and opening balances are invented; past nightly prices
// come from src/history.cjs (hyott-history), which derives them from the real crawl records. The real
// dataset is not changed. Deterministic: the same dataset gives byte-identical seeds.
const D = require('../src/dataset.cjs');
const H = require('../src/history.cjs');
const P = require('../src/pricing.cjs');
const { addDays, cents } = require('../src/util.cjs');

const APP = 'hyott';
const SEED_TAG = 'hyott-seed-2026-12';
const wd = d => new Date(`${d}T00:00:00Z`).getUTCDay();
const pad = (n, w = 3) => String(n).padStart(w, '0');

// Dates with the given weekday inside the history window, chosen by the seeded PRNG, ascending.
function pickDates(rand, weekday, count, from = H.WINDOW.from, to = H.WINDOW.to) {
  const all = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (wd(d) === weekday) all.push(d);
  const chosen = new Set();
  while (chosen.size < count) chosen.add(all[Math.floor(rand() * all.length)]);
  return [...chosen].sort();
}
const local = (date, time, off) => `${date}T${time}${off}`;
const OFFSET = { chicago: '-06:00' };
const tzFor = cityId => OFFSET[cityId] || '-05:00';

function code(rand) { return 'HY' + String(Math.floor(rand() * 9e7) + 1e7); }

// Earned elite tier at a date (approved plan: Silver at 10 qualifying nights in a calendar year, Gold 30,
// Platinum 60). A tier counts from the day after the night that reaches it and holds through the end of the
// following calendar year. Stays before that earn no tier bonus.
function tierAt(user, date, stays) {
  if (!user.earns_tier) return user.tier;
  const tiers = P.rules().tiers.slice().sort((a, b) => b.nights - a.nights);
  let best = 'member';
  for (const year of [Number(date.slice(0, 4)) - 1, Number(date.slice(0, 4))]) {
    const nights = stays.filter(x => x.status === 'completed' && x.check_in.startsWith(String(year)) && x.check_out <= date).length;
    const t = tiers.find(x => nights >= x.nights);
    if (t && tiers.indexOf(t) < tiers.indexOf(tiers.find(x => x.id === best))) best = t.id;
  }
  return best;
}
// Award stays: the materials record only the award chart captured in December 2026. Stays before
// 2026-05-20 are priced on that later chart; the reference program changed its chart on that date and
// the earlier chart is not in the materials.
const LATER_CHART_FROM = '2026-05-20';
const chartNote = date => (date < LATER_CHART_FROM ? ` Award priced on the chart captured in December 2026 (the earlier chart valid before ${LATER_CHART_FROM} is not in the materials).` : '');

function reservation(user, n, rand, night, { status = 'completed', guest, profileId, card, cancel }, prior = []) {
  const prop = D.property(night.property_id);
  const cityId = prop.cities[0];
  const off = tzFor(cityId);
  const checkIn = night.stay_date, checkOut = addDays(checkIn, 1);
  const cash = night.payment === 'points' ? 0 : night.payment === 'cash' ? night.nightly : night.cash;
  const fee = night.payment === 'points' || night.fee_included_in_rate ? 0 : night.fee_per_night;
  const roomCents = cents(cash), feeCents = cents(fee);
  const policy = P.cancellationFor({ cancel_days: night.cancel_days }, !!night.prepaid, checkIn);
  const tierId = tierAt(user, checkIn, prior.map(r => ({ status: r.status, check_in: r.check_in, check_out: r.check_out })));
  const tier = P.tierById(tierId);
  const perDollar = prop.tier === 'Hyott Studios' ? P.rules().studiosPointsPerDollar : P.rules().basePointsPerDollar;
  const base = night.payment === 'points' ? 0 : Math.floor(cash * perDollar);
  const earned = status === 'cancelled' ? 0 : base + Math.floor(base * tier.bonusPct / 100);
  const bookedAt = local(addDays(checkIn, -(7 + Math.floor(rand() * 21))), '10:15:00', off);
  return {
    reservation_id: `hyott-res-${user.key}-${pad(n)}`, confirmation_code: code(rand), status,
    property_id: prop.property_id, property_name: prop.name, city_id: cityId, check_in: checkIn, check_out: checkOut, nights: 1,
    room: D.load().byId.get(night.provenance.derived_from).base_room || P.STANDARD_ROOM,
    rate_plan: night.plan, payment: night.payment, prepaid: !!night.prepaid, guest, profile_id: profileId, booked_at: bookedAt,
    nightly: [{ date: checkIn, cash_cents: roomCents, points: night.points || 0 }],
    totals: { room_total_cents: roomCents, fees_total_cents: feeCents, total_cash_cents: roomCents + feeCents, total_points: night.points || 0, taxes_included: false },
    cancellation_policy: policy,
    cancellation_outcome: cancel || null,
    earning: { points_earned: earned, posted: status === 'completed', tier: tierId },
    card: night.payment === 'points' ? null : card,
    settlement: { charged_cents: status === 'cancelled' ? cancel.charge_cents : roomCents + feeCents, due_at_hotel_cents: 0 },
    flags: [], history: [],
    provenance: { origin: 'generated', generator: night.provenance.generator, version: night.provenance.version, seed: night.provenance.seed,
      method: night.provenance.method + (night.payment !== 'cash' ? chartNote(checkIn) : '') + (tierId !== user.tier ? ` Tier at the stay: ${tierId} (no ${user.tier} bonus before it was earned).` : ''),
      derived_from: [night.provenance.derived_from] }
  };
}

function ledgerFor(user, reservations, opening) {
  const entries = [{ at: local(H.WINDOW.from, '00:00:00', '-05:00'), kind: 'opening_balance', points: opening, reservation_id: null,
    note: 'Opening balance at the start of the history window (generated).' }];
  for (const r of reservations) {
    if (r.payment !== 'cash' && r.totals.total_points) entries.push({ at: r.booked_at, kind: 'redeemed', points: -r.totals.total_points, reservation_id: r.reservation_id, note: `${r.rate_plan} at ${r.property_name}, ${r.check_in}.` });
    if (r.status === 'completed' && r.earning.points_earned) entries.push({ at: local(r.check_out, '12:00:00', r.booked_at.slice(-6)), kind: 'earned', points: r.earning.points_earned, reservation_id: r.reservation_id, note: `Stay at ${r.property_name}, ${r.check_in} (${r.earning.tier === 'member' ? 'base points' : `base points plus the ${r.earning.tier} bonus`}).` });
  }
  entries.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  let bal = 0;
  return entries.map((e, i) => { bal += e.points; return { entry_id: `hyott-led-${user.key}-${pad(i + 1, 4)}`, ...e, balance_after: bal, origin: 'generated' }; });
}

function properties(filter) {
  return D.load().hotels.properties.filter(filter).map(p => p.property_id).sort();
}

function buildUser(userIn, plan) {
  let user = userIn;
  const rand = H.rng(`${SEED_TAG}:${user.key}`);
  const seed = `${SEED_TAG}:${user.key}`;
  const reservations = [];
  for (const step of plan(rand, seed)) reservations.push(reservation(user, reservations.length + 1, rand, step.night, step.opts, reservations));
  if (user.earns_tier) {
    const first = reservations.find(r => r.earning.tier === user.tier);
    if (first) {
      const k = reservations.indexOf(first), tenth = reservations[k - 1];
      user = { ...user, tier_basis: `${user.tier[0].toUpperCase()}${user.tier.slice(1)} from ${tenth.check_out}, the day after the 10th qualifying night of ${tenth.check_in.slice(0, 4)}; the ${k} stays before earned no tier bonus. Generated.` };
    }
  }
  const ledger = ledgerFor(user, reservations, user.opening);
  const balance = ledger.length ? ledger[ledger.length - 1].balance_after : 0;
  return {
    schema: 'hyott.seed.v1', account_id: `hyott-acct-${user.key}`, owner_person_id: `person-hyott-${user.key}`,
    dataset: { dataset_id: D.load().dataset_id, version: D.load().version, sha256: D.load().sha256 },
    member: { member_number: user.member_number, display_name: user.name, email: user.email, tier: user.tier, points_balance: balance,
      tier_basis: user.tier_basis,
      generated: { kind: 'generated', generator: H.GENERATOR.name, version: H.GENERATOR.version, seed, method: user.method } },
    guest_profiles: user.profiles, preferences: user.preferences, reservations, ledger,
    overlay: { rate_changes: [], closures: [], category_changes: [] }, counters: {}
  };
}

function derived(propertyId, date, payment, seed, plan) { return H.night(propertyId, date, payment, plan); }

// (a) Frequent business traveler: 24 completed one-night Wednesday stays paid in cash on the Member Rate with free
// cancellation, mostly at Hyott House and Hyott Place; ten of them at the same Chicago property.
const USUAL = 'hyott-house-chicago-schaumburg';
const u01 = {
  key: 'u01', name: 'Marcus Bell', email: 'marcus.bell@example.com', member_number: 'hyott-418205937', tier: 'silver', opening: 12400,
  earns_tier: true,
  tier_basis: 'Silver, earned with the 10th qualifying night of a calendar year (generated).',
  method: 'Invented business traveler; 24 past stays chosen by the seeded PRNG among real Hyott House and Hyott Place properties, priced by hyott-history.',
  profiles: [{ profile_id: 'hyott-gp-u01-1', first_name: 'Marcus', last_name: 'Bell', email: 'marcus.bell@example.com', phone: '+1 312 555 0147', relation: 'self' }],
  preferences: { payment_type: 'cash', rate_plan: 'Member Rate', free_cancellation: true, tiers: ['Hyott House', 'Hyott Place'], suite_upgrade_at_lowest_award_level: false, profile_ids: ['hyott-gp-u01-1'] }
};
function planU01(rand, seed) {
  const dates = pickDates(rand, 3, 24);
  const others = properties(p => ['Hyott House', 'Hyott Place'].includes(p.tier) && !p.cities.includes('chicago') && p.cities.length === 1);
  const usualSlots = new Set(); while (usualSlots.size < 10) usualSlots.add(Math.floor(rand() * 24));
  const guest = { first_name: 'Marcus', last_name: 'Bell', email: 'marcus.bell@example.com' };
  const card = { brand: 'Visa', last4: '4417', label: 'simulated card' };
  const used = new Set();
  return dates.map((date, i) => {
    let night = null;
    if (usualSlots.has(i)) night = derived(USUAL, date, 'cash', seed, 'Member Rate');
    while (!night) {
      const id = others[Math.floor(rand() * others.length)];
      const city = D.property(id).cities[0];
      if (used.has(city)) continue;
      const n = derived(id, date, 'cash', seed, 'Member Rate');
      if (n && !n.prepaid) { night = n; used.add(city); }
    }
    return { night, opts: { guest, profileId: 'hyott-gp-u01-1', card } };
  });
}

// (b) Family traveler: 6 completed Saturday stays paid with points or Points + Cash, two saved guest profiles.
const u02 = {
  key: 'u02', name: 'Elena Novak', email: 'elena.novak@example.com', member_number: 'hyott-530771264', tier: 'member', opening: 96000,
  tier_basis: 'Member (fewer than 10 qualifying nights a year), generated.',
  method: 'Invented family traveler; 6 past stays chosen by the seeded PRNG among real properties with a recorded points price, priced by hyott-history.',
  profiles: [
    { profile_id: 'hyott-gp-u02-1', first_name: 'Elena', last_name: 'Novak', email: 'elena.novak@example.com', phone: '+1 404 555 0182', relation: 'self' },
    { profile_id: 'hyott-gp-u02-2', first_name: 'Tomas', last_name: 'Novak', email: 'tomas.novak@example.com', phone: '+1 404 555 0119', relation: 'spouse' }
  ],
  preferences: { payment_type: 'points', rate_plan: null, free_cancellation: true, tiers: ['Hyott Regency', 'Hyott House', 'Hyott Place'], suite_upgrade_at_lowest_award_level: true, profile_ids: ['hyott-gp-u02-1', 'hyott-gp-u02-2'] }
};
function planU02(rand, seed) {
  const dates = pickDates(rand, 6, 6);
  const pool = properties(p => ['Hyott Regency', 'Hyott House', 'Hyott Place'].includes(p.tier) && p.category >= 1 && p.category <= 4 && p.cities.length === 1);
  const guests = [{ first_name: 'Elena', last_name: 'Novak', email: 'elena.novak@example.com', profile: 'hyott-gp-u02-1' }, { first_name: 'Tomas', last_name: 'Novak', email: 'tomas.novak@example.com', profile: 'hyott-gp-u02-2' }];
  const card = { brand: 'Mastercard', last4: '8830', label: 'simulated card' };
  return dates.map((date, i) => {
    const payment = i % 2 === 0 ? 'points' : 'points_cash';
    let night = null;
    while (!night) night = derived(pool[Math.floor(rand() * pool.length)], date, payment, seed);
    const g = guests[i % 2];
    return { night, opts: { guest: { first_name: g.first_name, last_name: g.last_name, email: g.email }, profileId: g.profile, card } };
  });
}

// (c) Occasional leisure traveler: 4 Saturday stays paid in cash; one cancelled inside the cancellation window
// with the first night charged.
const u03 = {
  key: 'u03', name: 'Jordan Hayes', email: 'jordan.hayes@example.com', member_number: 'hyott-602914458', tier: 'member', opening: 3100,
  tier_basis: 'Member, generated.',
  method: 'Invented leisure traveler; 4 past stays chosen by the seeded PRNG among real properties with a refundable Standard Rate, priced by hyott-history.',
  profiles: [{ profile_id: 'hyott-gp-u03-1', first_name: 'Jordan', last_name: 'Hayes', email: 'jordan.hayes@example.com', phone: '+1 615 555 0163', relation: 'self' }],
  preferences: { payment_type: 'cash', rate_plan: 'Standard Rate', free_cancellation: true, tiers: [], suite_upgrade_at_lowest_award_level: false, profile_ids: ['hyott-gp-u03-1'] }
};
function planU03(rand, seed) {
  const dates = pickDates(rand, 6, 4);
  const pool = properties(p => p.cities.length === 1 && p.category != null);
  const guest = { first_name: 'Jordan', last_name: 'Hayes', email: 'jordan.hayes@example.com' };
  const card = { brand: 'Visa', last4: '1029', label: 'simulated card' };
  return dates.map((date, i) => {
    let night = null;
    while (!night) { const n = derived(pool[Math.floor(rand() * pool.length)], date, 'cash', seed, 'Standard Rate'); if (n && !n.prepaid) night = n; }
    const opts = { guest, profileId: 'hyott-gp-u03-1', card };
    if (i === 2) {
      const days = night.cancel_days != null ? night.cancel_days : P.DEFAULT_CANCEL_DAYS;
      const at = `${addDays(date, -1)}T18:40:00-05:00`;
      const charge = cents(night.nightly);
      opts.status = 'cancelled';
      opts.cancel = { at, inside_window: true, charge_cents: charge, refund_cents: cents(night.fee_per_night), points_returned: 0,
        note: `Cancelled 1 day before arrival, inside the ${days}-day window: the first night ($${night.nightly}) was charged${night.fee_per_night ? '; the property fee was refunded' : ''}.` };
    }
    return { night, opts };
  });
}

function build() {
  const seeds = {
    'fixtures/users/hyott-u01.json': buildUser(u01, planU01),
    'fixtures/users/hyott-u02.json': buildUser(u02, planU02),
    'fixtures/users/hyott-u03.json': buildUser(u03, planU03)
  };
  const min = { key: 'u00', name: 'Sam Ortega', email: 'sam.ortega@example.com', member_number: 'hyott-700000001', tier: 'member', opening: 0,
    tier_basis: 'Member, generated.', method: 'Invented smoke-test user with no history.', profiles: [], preferences: { payment_type: 'cash', rate_plan: null, free_cancellation: false, tiers: [], suite_upgrade_at_lowest_award_level: false, profile_ids: [] } };
  const minimal = buildUser(min, () => []);
  minimal.ledger = []; minimal.member.points_balance = 0;
  seeds['fixtures/minimal.json'] = minimal;
  const users = [u01, u02, u03, min];
  const binding = { people: users.map(u => ({ person_id: `person-hyott-${u.key}`, name: u.name })),
    accounts: users.map(u => ({ app_id: APP, account_id: `hyott-acct-${u.key}`, owner_person_id: `person-hyott-${u.key}` })), objects: {} };
  return { seeds, binding, USUAL };
}
module.exports = { build, USUAL, SEED_TAG };
