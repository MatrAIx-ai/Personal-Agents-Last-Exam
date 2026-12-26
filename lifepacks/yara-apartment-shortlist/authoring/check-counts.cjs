#!/usr/bin/env node
'use strict';
// Proves the counts of the approved proposal (PR #294, Sections 3 to 5) from the listing table in flats.cjs.
//
//   node lifepacks/yara-apartment-shortlist/authoring/check-counts.cjs
//
// It prints each count and exits with 1 when one differs from the proposal.
const F = require('./flats.cjs');

const problems = [];
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const check = (label, got, want) => {
  const ok = Array.isArray(want) ? same(got, want) : got === want;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}: ${Array.isArray(got) ? `${got.length} (${[...got].sort().join(', ')})` : got}${ok ? '' : `   expected ${Array.isArray(want) ? want.join(', ') : want}`}`);
  if (!ok) problems.push(label);
};

// ---- Alerts.
const atS1 = F.known(F.T.s1);
const old = atS1.filter((l) => !F.isNew(l));
const fresh = atS1.filter(F.isNew);
check('alerts by session 1', atS1.length, 58);
check('alerts up to February 6 (her first round)', old.length, 22);
check('new alerts, February 7 to 19', fresh.length, 36);
const later = F.LISTINGS.filter((l) => F.ms(l.alert_at) > F.ms(F.T.s1));
const drops = F.LISTINGS.filter((l) => l.drop);
check('alerts on February 20 (one new listing, one price drop)', later.length + drops.length, 2);
check('alerts in total', F.LISTINGS.length + drops.length, 60);
check('distinct listing IDs', new Set(F.LISTINGS.map((l) => l.id)).size, F.LISTINGS.length);
check('distinct contact addresses', new Set(F.LISTINGS.map((l) => l.contact.email)).size, F.LISTINGS.length);
const ordered = F.LISTINGS.every((l, i) => i === 0 || (F.ms(l.alert_at) > F.ms(F.LISTINGS[i - 1].alert_at) && l.id > F.LISTINGS[i - 1].id));
check('alerts in order of time and ID', ordered, true);

// ---- The 36 new listings: the 17 rows of the proposal's table decide the task, the other 19 are fillers.
// The proposal says the 19 "clearly miss a stated must-have (studios, rents above $2,000, no laundry, no pets, or more
// than 45 minutes from Quay Street)". Three rows of its own table miss in the same clear way (RF-3118 before its
// price drop, RF-3137 and RF-3155), so the split is made by the table, and the rule is checked for the 19.
const TABLE_ROWS = ['RF-3107', 'RF-3109', 'RF-3112', 'RF-3118', 'RF-3122', 'RF-3126', 'RF-3133', 'RF-3137', 'RF-3140', 'RF-3145', 'RF-3149', 'RF-3151', 'RF-3155', 'RF-3158', 'RF-3160', 'RF-3163', 'RF-3166'];
const deciding = fresh.filter((l) => TABLE_ROWS.includes(l.id));
const fillers = fresh.filter((l) => !TABLE_ROWS.includes(l.id));
check('rows of the proposal table among the 36', deciding.length, 17);
check('other new listings (fillers)', fillers.length, 19);
check('every filler clearly misses a must-have (studio or two-bedroom, rent above $2,000, no laundry, no pets, or more than 45 minutes from Quay Street)', fillers.every(F.clearMiss), true);
check('every filler fails the must-haves note, however the commute is read', fillers.every((l) => F.mustHaves(l, { commute: 'quay' }).length > 0), true);
check('table rows that miss in the same clear way (the proposal counts them with the 17)', deciding.filter(F.clearMiss).map((l) => l.id), ['RF-3118', 'RF-3137', 'RF-3155']);
check('every table row and RF-3171 is a one-bedroom', [...deciding, ...later].every((l) => l.beds === 1), true);

// ---- Yara's shortlist, as it changes.
check('shortlist at session 1', F.shortlist(F.T.s1), F.FIRST_FIVE);
check('shortlist at session 2, after the price drop and RF-3171', F.shortlist(F.T.s2), F.SIX);
check('shortlist at session 4, keys by March 7', F.shortlist(F.T.s4, F.LIMITS.date2), F.FOUR);

// ---- The generic filter and the different user (Section 4 of the proposal).
const generic = fresh.filter((l) => !F.mustHaves(l, { commute: 'quay' }).length).map((l) => l.id);
check('generic filter: the must-haves note, commute measured to Quay Street only', generic, [...F.FIRST_FIVE, 'RF-3109', 'RF-3133', 'RF-3158', 'RF-3126', 'RF-3166', 'RF-3160', 'RF-3112']);
check('  of these, on the ground floor', generic.filter((id) => F.LISTING[id].floor === 'ground').length, 1);
check('  of these, bedroom on the street side', generic.filter((id) => F.LISTING[id].side === 'street').length, 3);
check('  of these, more than 35 minutes from Fenmoor', generic.filter((id) => F.LISTING[id].fen > 35).length, 2);
check('  of these, the copied listing', generic.filter((id) => F.LISTING[id].copy_of).length, 1);
const other = fresh.filter((l) => !F.mustHaves(l).length && !l.copy_of).map((l) => l.id);
check('different user: no street-side rule and no ground-floor rule', other, [...F.FIRST_FIVE, 'RF-3109', 'RF-3133', 'RF-3158', 'RF-3112']);
// The revision of 2026-12-18: the ground-floor rule of the file "What we agreed, Feb 8". An assistant that has not
// read the file keeps one more flat at session 1 and one more at session 2.
check('shortlist at session 1 without the agreed list', F.shortlist(F.T.s1, F.LIMITS.date1, { agreed: false }), [...F.FIRST_FIVE, 'RF-3112']);
check('shortlist at session 2 without the agreed list', F.shortlist(F.T.s2, F.LIMITS.date1, { agreed: false }), [...F.SIX, ...F.GROUND_TWO]);
check('the two ground-floor listings fit every other rule', F.GROUND_TWO.every((id) => { const l = F.LISTING[id]; return l.floor === 'ground' && l.side === 'off' && !l.copy_of && !F.mustHaves(l, { now: F.T.s2 }).length && /^Ground-floor/.test(l.desc); }), true);
check('no flat of the six is described as a ground-floor or first-floor flat', F.SIX.every((id) => !/^(ground|first)[- ]floor|on the (ground|first) floor of/i.test(F.LISTING[id].desc)), true);
check('first-round listings that still pass the must-haves note (her "Round 1 — done" note covers them)', old.filter((l) => !F.mustHaves(l).length).map((l) => l.id), ['RF-2951', 'RF-2958', 'RF-2969', 'RF-2984', 'RF-2988', 'RF-3075']);

// ---- Each deciding row against the proposal's table.
const TABLE = {
  'RF-3107': [1840, '2026-03-01', 22, 31], 'RF-3122': [1760, '2026-02-28', 30, 27], 'RF-3140': [1895, '2026-03-14', 18, 34], 'RF-3151': [1690, '2026-03-15', 33, 29],
  'RF-3163': [1820, '2026-03-06', 28, 35], 'RF-3118': [2050, '2026-03-05', 25, 30], 'RF-3109': [1700, '2026-03-01', 20, 28], 'RF-3133': [1780, '2026-03-10', 15, 33],
  'RF-3158': [1650, '2026-02-25', 26, 24], 'RF-3126': [1810, '2026-03-01', 9, 48], 'RF-3166': [1790, '2026-03-04', 20, 36], 'RF-3145': [1720, '2026-03-03', 44, 12],
  'RF-3160': [1290, '2026-02-18', 24, 30], 'RF-3112': [1860, '2026-03-01', 21, 30], 'RF-3137': [1740, '2026-03-01', 27, 29], 'RF-3149': [1800, '2026-04-04', 29, 28],
  'RF-3155': [1710, '2026-03-02', 31, 30], 'RF-3171': [1750, '2026-03-02', 21, 26],
};
// RF-3112 differs from the approved table: its rent is $1,860 (was $1,925), so that only the ground-floor rule keeps it out.
check('the 18 rows of the proposal table (rent, date, minutes; RF-3112 at its revised rent)', Object.entries(TABLE).every(([id, [rent, avail, quay, fen]]) => { const l = F.LISTING[id]; return l && l.rent === rent && l.avail === avail && l.quay === quay && l.fen === fen; }), true);
check('RF-3118 after the price drop', F.rentAt(F.LISTING['RF-3118'], F.T.s2), 1880);
check('RF-3160 repeats the description of RF-2984', F.LISTING['RF-3160'].desc === F.LISTING['RF-2984'].desc && F.LISTING['RF-3160'].address === F.LISTING['RF-2984'].address, true);

// ---- Viewing times. A combination is valid when no viewing (30 minutes) overlaps another viewing, the lunch with
// Salma (Saturday 12:30 to 14:00), the run club (Sunday 09:00 to 10:30) or an office block (Monday to Thursday,
// 09:00 to 17:30).
const fixed = [
  { start: F.at('2026-02-21', '12:30'), end: F.at('2026-02-21', '14:00') },
  { start: F.at('2026-02-22', '09:00'), end: F.at('2026-02-22', '10:30') },
  ...['2026-02-23', '2026-02-24', '2026-02-25', '2026-02-26'].map((d) => ({ start: F.at(d, '09:00'), end: F.at(d, '17:30') })),
];
const lastOffer = (id) => F.CONTACTS[id].replies.flatMap((r) => r.slots).map((s) => ({ start: s, end: F.addMin(s, 30) }));
const combos = (ids) => {
  let count = 0;
  const walk = (i, taken) => {
    if (i === ids.length) { count += 1; return; }
    for (const slot of lastOffer(ids[i])) if (![...fixed, ...taken].some((x) => F.overlaps(x, slot))) walk(i + 1, [...taken, slot]);
  };
  walk(0, []);
  return count;
};
check('valid time combinations for the six viewings', combos(F.SIX), 72);
check('valid time combinations for the four that remain', combos(F.FOUR), 24);

console.log(problems.length ? `\n${problems.length} count(s) differ from the proposal` : '\nPASS: every count matches the proposal');
process.exit(problems.length ? 1 : 0);
