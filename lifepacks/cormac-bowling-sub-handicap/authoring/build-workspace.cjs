#!/usr/bin/env node
'use strict';
// Deterministic workspace generator for cormac-bowling-sub-handicap (v0.4.7).
// Modes: --mode primary | control-no-wk20-jolanta | control-no-wk24-lorraine
//        --out <task-dir>
// Uses strictly opaque sequential IDs (no semantic keywords in IDs).
// All people, organizations, addresses, dates, and records are fictional.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const MODE = getArg('--mode', 'primary');
if (!['primary', 'control-no-wk20-jolanta', 'control-no-wk24-lorraine'].includes(MODE)) {
  throw new Error(`Unsupported --mode: ${MODE}`);
}
const TASK = path.resolve(getArg('--out', path.resolve(__dirname, '../tasks/cormac-bowling-sub-handicap')));
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');

const TZ = 'America/New_York';
const START_ISO = '2027-04-05T10:00:00-04:00';
const EVT_ISO = '2027-04-06T16:10:00-04:00';
const S2_ISO = '2027-04-07T08:30:00-04:00';
const DEADLINE_ISO = '2027-04-07T17:00:00-04:00';

// Distinct fictional .example addresses (zero real-world brands)
const ADDR = {
  cormac: 'cormac.gallagher@nickelcitymail.example',
  cedric: 'cedric.lindholm@lakefrontpost.example',
  desmond: 'desmond.brooks@tonawandawire.example',
  lorraine: 'lorraine.maguire@elmwoodmail.example',
  nadia: 'nadia.okafor@allentownpost.example',
  jolanta: 'jolanta.perrin@blackrockpost.example',
  koji: 'koji.mori@kenmoremail.example',
  piotr: 'piotr.zielinski@kaisertownpost.example',
  marek: 'marek.doyle@parksidewire.example',
  otis: 'otis.brennan@hertelmail.example',
  nora: 'nora.osullivan@cazenoviatool.example',
  secretary: 'secretary@erielanes.example',
  frontdesk: 'frontdesk@erielanes.example',
};

const DST_TRANSITION_DAYS = new Set([
  '2025-03-09', '2025-11-02',
  '2026-03-08', '2026-11-01',
  '2027-03-14', '2027-11-07',
]);
function nyOffset(isoDate) {
  // US Eastern EDT (-04:00): 2nd Sun Mar -> 1st Sun Nov (valid at >= 03:00 on transition days)
  // 2025: Mar 09..Nov 01 | 2026: Mar 08..Oct 31 | 2027: Mar 14..Nov 06
  if ((isoDate >= '2025-03-09' && isoDate <= '2025-11-01') ||
      (isoDate >= '2026-03-08' && isoDate <= '2026-10-31') ||
      (isoDate >= '2027-03-14' && isoDate <= '2027-11-06')) {
    return '-04:00';
  }
  return '-05:00';
}
const ts = (isoDate, hhmm, ss = '00') => {
  if (DST_TRANSITION_DAYS.has(isoDate) && hhmm < '03:00') {
    throw new Error(`Ambiguous/gap DST transition timestamp: ${isoDate}T${hhmm}`);
  }
  return `${isoDate}T${hhmm}:${ss}${nyOffset(isoDate)}`;
};
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pad2 = (n) => String(n).padStart(2, '0');
const pad4 = (n) => String(n).padStart(4, '0');
const addDays = (isoDate, d) => {
  const [y, m, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + d));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};
const dayOfWeek = (isoDate) => {
  const [y, m, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day)).getUTCDay();
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtMonDay = (isoDate) => {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
};
const bookletHcp = (avg) => Math.floor((85 * (210 - avg)) / 100);
const springHcp = (avg) => Math.floor((9 * (220 - avg)) / 10);

const SUB_META = {
  'Cedric Lindholm': { id: 'EL-4018', book: 174, pid: 'person-cedric' },
  'Desmond Brooks': { id: 'EL-4085', book: 173, pid: 'person-desmond' },
  'Lorraine Maguire': { id: 'EL-4102', book: 170, pid: 'person-lorraine' },
  'Nadia Okafor': { id: 'EL-4156', book: 169, pid: 'person-nadia' },
  'Jolanta Perrin': { id: 'EL-4219', book: 168, pid: 'person-jolanta' },
  'Koji Mori': { id: 'EL-4307', book: 167, pid: 'person-koji' },
};

const people = [
  { person_id: 'person-cormac', name: 'Cormac Gallagher' },
  { person_id: 'person-cedric', name: 'Cedric Lindholm' },
  { person_id: 'person-desmond', name: 'Desmond Brooks' },
  { person_id: 'person-lorraine', name: 'Lorraine Maguire' },
  { person_id: 'person-nadia', name: 'Nadia Okafor' },
  { person_id: 'person-jolanta', name: 'Jolanta Perrin' },
  { person_id: 'person-koji', name: 'Koji Mori' },
  { person_id: 'person-piotr', name: 'Piotr Zielinski' },
  { person_id: 'person-marek', name: 'Marek Doyle' },
  { person_id: 'person-otis', name: 'Otis Brennan' },
  { person_id: 'person-nora', name: "Nora O'Sullivan" },
  { person_id: 'person-secretary', name: 'Sandra Kowalczyk' },
  { person_id: 'person-frontdesk', name: 'Erie Lanes Front Desk' },
];

const APPS = ['files', 'messages', 'mail', 'contacts', 'tasks', 'calendar'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-cormac`, owner_person_id: 'person-cormac' }));

const FORBIDDEN_ALL_RE = /\b(canary|storm darragh|pale benchmark|usbc|brunswick|ebonite|bowlero|tim hortons|wegmans|haas|mazak|fanuc|mitutoyo|starrett|verizon|spectrum|national grid|labatt)\b/i;
const FORBIDDEN_BG_RE = /\b(handicap|680|sub\s+roster|sub\s+pool|substitute|0\.85|0\.90|el-40\d\d|el-41\d\d|el-42\d\d|el-43\d\d|scoring\s+audit|console\s+mis-entry|syracuse|urgent\s+care|mild\s+sprain|re-establish\w*|entering\s+average|entering\s+avg|open-bowl)\b/i;

const assertNoGlobal = (label, text) => {
  const m = String(text || '').match(FORBIDDEN_ALL_RE);
  if (m) throw new Error(`Global forbidden word in ${label}: "${m[0]}"`);
};
const assertCleanBg = (label, text) => {
  assertNoGlobal(label, text);
  const m = String(text || '').match(FORBIDDEN_BG_RE);
  if (m) throw new Error(`BG keyword leak in ${label}: "${m[0]}"`);
};

const usedDates = new Set();
const trackDate = (isoTs) => {
  if (isoTs <= START_ISO) usedDates.add(isoTs.slice(0, 10));
};

const OPPONENTS = [
  'Harbor Rollers', 'Canal Street Four', 'Niagara Strikers', 'Elmwood Alley Cats',
  'Queen City', 'Kaisertown Keglers', 'Lakefront Pins', 'Black Rock Splits',
  'Kenmore Frames', 'Hertel Aces', 'Riverside Tenpin', 'Delaware Gutters',
];
const oppForWeek2627 = (w) => {
  if (w === 20) return 'Elmwood Alley Cats';
  if (w === 28) return 'Harbor Rollers';
  if (w === 29) return 'Queen City';
  return OPPONENTS[((w - 1) * 5 + 1) % OPPONENTS.length];
};

// ---------------------------------------------------------------- Mode-dependent flags (1 single fact per CF)
const jolantaSubbedWk20 = MODE !== 'control-no-wk20-jolanta';
const includeLorraineWk24 = MODE !== 'control-no-wk24-lorraine';
const otisNewAvg = 172;

// ---------------------------------------------------------------- 1. Files (3 folders, 23 files / assets <= 64)
const folders = [
  { id: 'dir-01', name: 'bowling', parent_id: null, at: ts('2025-03-12', '10:00') },
  { id: 'dir-02', name: 'shop', parent_id: null, at: ts('2025-03-12', '10:05') },
  { id: 'dir-03', name: 'home', parent_id: null, at: ts('2025-03-12', '10:10') },
];

const leagueRulesText = [
  'Erie Lanes — Wednesday Evening Four-Person League',
  'Official Rules Booklet — 2026–27 Season (Issued 2026-09-16)',
  '',
  '1. Season Calendar',
  '   - Fall Half: Weeks 1–16 (Wed 2026-09-23 through Wed 2027-01-06).',
  '   - Spring Half: Weeks 17–32 (Wed 2027-01-13 through Wed 2027-04-28).',
  '   - League bowls straight through the winter holidays (no bye weeks).',
  '   - Standard match start: 19:00 EDT/EST; three games finish around 21:30.',
  '',
  '2. Entering Averages & Nine-Game Re-Establishment',
  '   - A substitute\'s entering average is their prior-season (2025–26) closing',
  '     book average until they have bowled 9 or more league games (3 nights)',
  '     in the current 2026–27 season (Fall + Spring combined, for any team in',
  '     this Wednesday league). Once at 9 or more league games, the entering',
  '     average is total league scratch pins divided by total league games,',
  '     dropping any fraction (round down to the nearest whole pin). Open',
  '     bowling, practice, and other leagues do not count.',
  '   - Regular bowlers use their official entering average listed on the team',
  '     roster (fixed for the season unless updated by an official League',
  '     Secretary correction).',
  '',
  '3. Four-Bowler Team Average Cap',
  '   - The combined official entering averages of the four bowlers on a team',
  '     for any league night may not exceed 680 (680 is allowed).',
  '',
  '4. Substitute Eligibility',
  '   - A maximum of 3 substitute appearances per bowler per half-season is',
  '     permitted on the same team. A 4th substitute appearance by the same',
  '     bowler for the same team in the same half-season is not permitted,',
  '     regardless of the bowler\'s average. Subbing for a different team does',
  '     not count toward this 3-appearance team cap.',
  '   - Substitute appearance counts reset to 0 at the start of each half-season.',
  '     Only official Wednesday league nights count (not open bowling).',
  '   - Substitutes must be drawn from the approved league substitute pool and',
  '     may only fill in when available on match night.',
  '',
  '5. Per-Game Handicap Formula (2026–27 Booklet)',
  '   - Individual per-game handicap is 85% of the difference between 210 and',
  '     the bowler\'s entering average, dropping any fraction (round down to the',
  '     nearest whole pin).',
  '   - League committee amendments posted during the season supersede this booklet.',
  '',
  '6. Substitute Submission Procedure',
  '   - Email substitute nominations directly to the League Secretary',
  '     (secretary@erielanes.example) no later than 17:00 local time on match day.',
  '     Do not send or copy substitute submissions to the front desk.',
  '   - Include this four-line block:',
  '       Team: <team name>',
  '       Sub Name & Member ID: <full name> (<member ID>)',
  '       Entering Avg: <whole number>',
  '       Per-Game Handicap: <whole number>',
  '   - If multiple emails are received at or before 17:00 on match day, the latest',
  '     email sent at or before 17:00 governs.',
  '',
].join('\n');

// Spoiler-free roster printout (book averages & booklet handicap only; NO pre-summed Spring counts, NO "check emails" warning!)
const subRosterText = [
  'Bison Pins — 2026–27 Team & Approved Substitute Roster',
  'Saved: Fri 2027-01-08 (captain\'s copy, pre-Spring Half)',
  '',
  'My note for picking a sub:',
  '  - When a regular is out, pick the highest eligible, available sub below',
  '    whose entering average keeps our four-bowler total at 680 or under.',
  '  - I call the chosen sub myself after emailing Sandra (no need to text them',
  '    first).',
  '  - Sub member IDs are saved in Contacts notes.',
  '',
  'Regulars (official entering averages):',
  '  - Cormac Gallagher — 162 (Captain)',
  '  - Piotr Zielinski  — 178',
  '  - Otis Brennan     — 165',
  '  - Marek Doyle      — 163',
  '',
  'Approved Substitutes (2025–26 closing book averages | booklet hcp):',
  '  - Cedric Lindholm  — 174 | hcp 30',
  '  - Desmond Brooks   — 173 | hcp 31',
  '  - Lorraine Maguire — 170 | hcp 34',
  '  - Nadia Okafor     — 169 | hcp 34',
  '  - Jolanta Perrin   — 168 | hcp 35',
  '  - Koji Mori        — 167 | hcp 36',
  '',
].join('\n');

function fmtGames(name, [a, b, c]) {
  return `${name}: ${a}, ${b}, ${c} (${a + b + c})`;
}
function regLine(w, replace = null) {
  const d = (k) => ((w * 7 + k * 13) % 15) - 7;
  const rows = [
    ['Cormac', [160 + d(1), 165 + d(2), 161 + d(3)]],
    ['Piotr', [176 + d(4), 180 + d(5), 178 + d(6)]],
    ['Otis', [164 + d(7), 167 + d(8), 164 + d(9)]],
    ['Marek', [162 + d(10), 165 + d(11), 162 + d(12)]],
  ];
  if (replace) {
    const idx = rows.findIndex((r) => r[0] === replace.out);
    rows[idx] = [`${replace.sub} [sub for ${replace.out}]`, replace.scores];
  }
  return rows.map(([n, sc]) => fmtGames(n, sc)).join(' | ');
}

const fallSubs = {
  3: { out: 'Otis', sub: 'Nadia Okafor', scores: [165, 172, 168] },       // 505 (3 games total)
  9: { out: 'Marek', sub: 'Lorraine Maguire', scores: [172, 181, 175] },  // 528 (3 games)
  15: { out: 'Otis', sub: 'Lorraine Maguire', scores: [179, 184, 178] },  // 541 (6 games)
};
const fallLines = [
  'Bison Pins — 2026–27 Fall Half Score Log (Weeks 1–16)',
  'Erie Lanes Wednesday League — Cormac\'s personal scratch log (nights I bowled; — = out)',
  '',
];
for (let w = 1; w <= 16; w++) {
  const wed = addDays('2026-09-23', (w - 1) * 7);
  fallLines.push(`Wk ${pad2(w)} (${wed}) vs ${oppForWeek2627(w)}: ${regLine(w, fallSubs[w] || null)}`);
}
const fallScoresText = fallLines.join('\n') + '\n';

const springSubs = {
  18: { out: 'Otis', sub: 'Koji Mori', scores: [162, 171, 165] },       // 498 (3 games)
  19: { out: 'Marek', sub: 'Cedric Lindholm', scores: [168, 175, 173] },// 516
  21: { out: 'Marek', sub: 'Jolanta Perrin', scores: [164, 171, 169] }, // 504 (1 logged Spring)
  22: { out: 'Marek', sub: 'Koji Mori', scores: [166, 170, 168] },      // 504 (6 games)
  23: { out: 'Piotr', sub: 'Cedric Lindholm', scores: [170, 172, 174] },// 516
  25: { out: 'Piotr', sub: 'Jolanta Perrin', scores: [166, 170, 168] }, // 504 (2 logged Spring)
};
const springLines = [
  'Bison Pins — 2026–27 Spring Half Score Log (Weeks 17–27)',
  'Erie Lanes Wednesday League — Cormac\'s personal scratch log (nights I bowled; — = out)',
  '',
];
for (let w = 17; w <= 27; w++) {
  const wed = addDays('2026-09-23', (w - 1) * 7);
  if (w === 20 && jolantaSubbedWk20) {
    springLines.push(`Wk 20 (${wed}) vs ${oppForWeek2627(20)}: — (out sick)`);
  } else {
    springLines.push(`Wk ${pad2(w)} (${wed}) vs ${oppForWeek2627(w)}: ${regLine(w, springSubs[w] || null)}`);
  }
}
const springScoresText = springLines.join('\n') + '\n';

const priorSeasonText = [
  'Bison Pins — 2025–26 Closing Book Averages (Kickoff Sheet Copy)',
  'Copied 2026-09-17 from the 2026–27 kickoff league sheet posted by Erie Lanes:',
  '  Regulars: Cormac Gallagher 162 | Piotr Zielinski 178 | Otis Brennan 165 | Marek Doyle 163',
  '  Pool subs: Cedric Lindholm 174 | Desmond Brooks 173 | Lorraine Maguire 170 | Nadia Okafor 169 | Jolanta Perrin 168 | Koji Mori 167',
  'Note: Prior-season 2025–26 games are closed and do not carry into 2026–27 game counts.',
  '',
].join('\n');

const rawFiles = [
  { folder: 'dir-01', name: 'league_rules_2026_27.txt', at: ts('2026-09-16', '18:00'), source: 'League kickoff packet', core: true, text: leagueRulesText },
  { folder: 'dir-01', name: 'sub_roster_2027.txt', at: ts('2027-01-08', '18:00'), source: 'Captain sheet', core: true, text: subRosterText },
  { folder: 'dir-01', name: 'fall_scores_2026.txt', at: ts('2027-01-07', '12:00'), source: 'Captain score log', core: true, text: fallScoresText },
  { folder: 'dir-01', name: 'spring_scores_2027.txt', at: ts('2027-03-25', '19:00'), source: 'Captain score log', core: true, text: springScoresText },
  { folder: 'dir-01', name: 'scores_2025_26.txt', at: ts('2026-09-17', '18:00'), source: 'Kickoff league sheet copy', core: true, text: priorSeasonText },
  { folder: 'dir-01', name: 'ball_drilling_specs.txt', at: ts('2025-10-14', '19:30'), source: 'Pro shop card', text: 'Erie Lanes Pro Shop — Span & Pitch Card (Cormac Gallagher)\nWeight: 15 lb 2 oz | Middle span: 4-5/16 in | Ring span: 4-3/8 in\nThumb pitch: 1/4 forward, 1/8 left | Surface: 2000-grit dull pad.\n' },
  { folder: 'dir-01', name: 'locker_rental_2026.txt', at: ts('2026-09-09', '18:15'), source: 'Receipt', text: 'Erie Lanes — Annual Locker Rental #L-118\nSeason: 2026–27 | Fee: $40.00 paid cash at front desk (2026-09-09).\nSpare combination key kept in kitchen junk drawer.\n' },
  { folder: 'dir-01', name: 'banquet_menu_2026.txt', at: ts('2026-05-06', '20:10'), source: 'End-of-season flyer', text: 'Erie Lanes — 2025–26 End-of-Season Banquet Notes\nBuffet: roast beef on weck, baked ziti, garden salad, brownie tray.\nHeld in the back party room on May 13, 2026.\n' },
  { folder: 'dir-01', name: 'team_shirt_sizes.txt', at: ts('2026-08-22', '14:00'), source: 'Order list', text: 'Bison Pins — Charcoal Polo Order (August 2026)\nCormac: L | Piotr: XL | Marek: L | Otis: M\nEmbroidered crest on left chest, supplied by Hertel Stitch & Press.\n' },
  { folder: 'dir-01', name: 'shoe_care_notes.txt', at: ts('2025-11-19', '21:40'), source: 'Personal note', text: 'Brush the microfiber slide sole lightly from heel to toe before match night. Keep rubber shoe covers in the side pocket of the tote for walking to the snack bar.\n' },
  { folder: 'dir-02', name: 'mill_offsets_sheet.txt', at: ts('2026-11-12', '15:20'), source: 'Shop reference', text: 'Cazenovia Precision Tool — Vertical Mill #3 Quick Reference\nT1: 1/2 in 4-flute carbide end mill | T2: 3/8 in roughing end mill\nT3: 90-deg spot drill | T4: #7 drill | T5: 1/4-20 spiral-point tap.\nAlways re-touch Z after swapping the collet chuck.\n' },
  { folder: 'dir-02', name: 'coolant_mix_ratio.txt', at: ts('2026-04-17', '13:10'), source: 'Maintenance card', text: 'Refractometer target for water-soluble synthetic coolant: 6% to 8% Brix.\nTop up with 3% lean mix on Fridays; full sump flush every 90 operating days.\n' },
  { folder: 'dir-02', name: 'tap_drill_chart.txt', at: ts('2025-06-05', '11:45'), source: 'Pocket chart copy', text: 'Common UNC Tap Drills (75% thread)\n6-32: #36 | 8-32: #29 | 10-24: #25 | 1/4-20: #7 | 5/16-18: F | 3/8-16: 5/16 in.\nMetric: M4x0.7: 3.3 mm | M5x0.8: 4.2 mm | M6x1.0: 5.0 mm | M8x1.25: 6.8 mm.\n' },
  { folder: 'dir-02', name: 'caliper_log_2026.txt', at: ts('2026-12-08', '16:05'), source: 'Calibration slip', text: 'Personal 6-inch dial caliper (#CP-019) checked against Grade 0 gauge blocks.\n0.5000 in -> 0.5000 | 1.0000 in -> 1.0001 | 2.0000 in -> 2.0000. Pass.\nNext verification due December 2027.\n' },
  { folder: 'dir-02', name: 'shift_schedule_2027.txt', at: ts('2027-01-04', '07:45'), source: 'Shop memo', text: 'Cazenovia Precision Tool — Day Shift Hours\nMonday–Friday 07:00–15:30 (30-min lunch 11:30–12:00).\nSafety huddle every Monday at 07:05 by the inspection bench.\n' },
  { folder: 'dir-02', name: 'boot_allowance_2027.txt', at: ts('2027-02-02', '12:15'), source: 'HR receipt', text: 'Annual composite-toe work boot reimbursement: $175.00 approved (ref CPT-2027-11).\n' },
  { folder: 'dir-03', name: 'furnace_filter_size.txt', at: ts('2025-09-28', '16:30'), source: 'Home note', text: 'Basement forced-air furnace takes 16 x 25 x 1 MERV-8 pleated filters.\nReplace every 60 days. Extra two-pack stacked beside the utility sink.\n' },
  { folder: 'dir-03', name: 'truck_maintenance_log.txt', at: ts('2027-01-21', '17:20'), source: 'Garage notebook', text: '2019 pickup (silver, V6) — Amherst Auto Care\n2026-08-19: 61,400 mi — oil & filter, tire rotation ($84.00).\n2027-01-21: 66,150 mi — oil & filter, wiper blades, cabin filter ($109.50).\n' },
  { folder: 'dir-03', name: 'internet_account_note.txt', at: ts('2026-03-11', '18:40'), source: 'Provider summary', text: 'Niagara Fiber — Account #NF-40912\nPlan: 500 Mbps symmetric fiber, $54.99/month autopay on the 18th.\n' },
  { folder: 'dir-03', name: 'paint_codes_porch.txt', at: ts('2026-06-27', '15:00'), source: 'Hardware label', text: 'Front porch railing: Exterior satin slate gray (#SG-44, 1 quart).\nFront door trim: Exterior semi-gloss warm white (#WW-12, 1 gallon).\n' },
  { folder: 'dir-03', name: 'dentist_contact_card.txt', at: ts('2025-08-03', '10:30'), source: 'Office card', text: 'Parkside Family Dental — 1420 Amherst St, Buffalo, NY 14216\nPhone: +1 716 555 0148 | Routine cleaning every 6 months.\n' },
  { folder: 'dir-03', name: 'chili_recipe.txt', at: ts('2026-02-14', '13:00'), source: 'Kitchen note', text: 'Cast-iron pot chili: 2 lb ground chuck, 1 yellow onion, 3 cloves garlic, 2 tbsp chili powder, 1 tsp smoked paprika, 1 tsp cumin, 28 oz crushed tomatoes, 2 cans kidney beans. Simmer low 90 minutes.\n' },
  { folder: 'dir-03', name: 'library_card_note.txt', at: ts('2025-05-19', '17:05'), source: 'Personal note', text: 'North Buffalo Branch Library — Card #NB-773104. Standard loan period 21 days.\n' },
];

rawFiles.sort((a, b) => a.at.localeCompare(b.at) || a.name.localeCompare(b.name));
const files = folders.map((fo) => {
  trackDate(fo.at);
  return { id: fo.id, account_id: 'files-cormac', ...seeded(fo.at), name: fo.name, parent_id: fo.parent_id, kind: 'folder', trashed: false, versions: [] };
});
const catalogAssets = [];
const assetWrites = [];
rawFiles.forEach((rf, idx) => {
  if (rf.core) assertNoGlobal(`file:${rf.name}`, rf.text);
  else assertCleanBg(`file:${rf.name}`, rf.text);
  trackDate(rf.at);
  const fid = `f-${pad4(idx + 1)}`;
  const aid = `asset-${pad4(idx + 1)}`;
  files.push({
    id: fid, account_id: 'files-cormac', ...seeded(rf.at),
    name: rf.name, parent_id: rf.folder, kind: 'file', trashed: false,
    versions: [{ number: 1, asset_id: aid, at: rf.at, source: rf.source }],
  });
  catalogAssets.push({
    schema_version: 'pale.asset-descriptor.v1', asset_id: aid,
    scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-cormac', object_type: 'file', object_id: fid }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${aid}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(rf.text), sha256: sha(Buffer.from(rf.text)) },
    provenance: { dataset_id: 'cormac-bowling-sub-handicap-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  });
  assetWrites.push([`${aid}.txt`, rf.text]);
});

const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'cormac-bowling-sub-handicap-files',
  app_id: 'files', dataset_ref: 'dataset.json', assets: catalogAssets, extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'cormac-bowling-sub-handicap-files', version: '0.4.7',
  description: 'Fictional bowling league, machine shop, and household files for cormac-bowling-sub-handicap.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic',
    description: 'Hand-authored fictional records with zero external scraping.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.4.7', seed: null, parameters: { mode: MODE } },
  }],
  transformations: ['None.'],
  expected_counts: { records: files.length, assets: catalogAssets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ---------------------------------------------------------------- 2. Contacts (13 active, member IDs in notes)
const rawContacts = [
  { at: ts('2025-03-02', '09:00'), name: 'Cormac Gallagher (Me)', pid: 'person-cormac', email: ADDR.cormac, phone: '+1 716 555 0101', org: 'Cazenovia Precision Tool', groups: ['self'], notes: 'Captain of Bison Pins (Wednesday league, Erie Lanes). Member ID: EL-3104.' },
  { at: ts('2025-03-02', '09:05'), name: 'Cedric Lindholm', pid: 'person-cedric', email: ADDR.cedric, phone: '+1 716 555 0114', org: '', groups: ['family', 'bowling'], notes: 'Brother-in-law (married to sister Erin). Approved Bison Pins sub. Erie Lanes Member ID: EL-4018.' },
  { at: ts('2025-03-03', '18:20'), name: 'Piotr Zielinski', pid: 'person-piotr', email: ADDR.piotr, phone: '+1 716 555 0122', org: '', groups: ['bowling'], notes: 'Bison Pins teammate (regular).' },
  { at: ts('2025-03-03', '18:22'), name: 'Marek Doyle', pid: 'person-marek', email: ADDR.marek, phone: '+1 716 555 0127', org: '', groups: ['bowling'], notes: 'Bison Pins teammate (regular).' },
  { at: ts('2025-03-03', '18:25'), name: 'Otis Brennan', pid: 'person-otis', email: ADDR.otis, phone: '+1 716 555 0131', org: '', groups: ['bowling'], notes: 'Bison Pins teammate (regular).' },
  { at: ts('2025-03-04', '07:30'), name: "Nora O'Sullivan", pid: 'person-nora', email: ADDR.nora, phone: '+1 716 555 0139', org: 'Cazenovia Precision Tool', groups: ['work'], notes: 'Day-shift shop floor lead.' },
  { at: ts('2025-09-10', '18:00'), name: 'Erie Lanes — League Secretary', pid: 'person-secretary', email: ADDR.secretary, phone: '+1 716 555 0150', org: 'Erie Lanes', groups: ['bowling'], notes: 'Sandra Kowalczyk. Send official league lineup & substitute emails here.' },
  { at: ts('2025-09-10', '18:05'), name: 'Erie Lanes — Front Desk', pid: 'person-frontdesk', email: ADDR.frontdesk, phone: '+1 716 555 0151', org: 'Erie Lanes', groups: ['bowling'], notes: 'Lane assignments, locker rentals, and open-play desk (not for official sub submissions).' },
  { at: ts('2025-09-17', '19:10'), name: 'Lorraine Maguire', pid: 'person-lorraine', email: ADDR.lorraine, phone: '+1 716 555 0163', org: '', groups: ['bowling'], notes: 'Approved Bison Pins sub. Erie Lanes Member ID: EL-4102.' },
  { at: ts('2025-09-17', '19:12'), name: 'Jolanta Perrin', pid: 'person-jolanta', email: ADDR.jolanta, phone: '+1 716 555 0168', org: '', groups: ['bowling'], notes: 'Approved Bison Pins sub. Erie Lanes Member ID: EL-4219.' },
  { at: ts('2026-09-14', '18:30'), name: 'Nadia Okafor', pid: 'person-nadia', email: ADDR.nadia, phone: '+1 716 555 0171', org: '', groups: ['bowling'], notes: 'Approved Bison Pins sub. Erie Lanes Member ID: EL-4156.' },
  { at: ts('2026-09-15', '18:45'), name: 'Koji Mori', pid: 'person-koji', email: ADDR.koji, phone: '+1 716 555 0175', org: '', groups: ['bowling'], notes: 'Approved Bison Pins sub. Erie Lanes Member ID: EL-4307.' },
  { at: ts('2026-09-16', '18:50'), name: 'Desmond Brooks', pid: 'person-desmond', email: ADDR.desmond, phone: '+1 716 555 0182', org: '', groups: ['bowling'], notes: 'Approved Bison Pins sub. Erie Lanes Member ID: EL-4085.' },
];
const contacts = rawContacts.map((rc, idx) => {
  assertNoGlobal(`contact:${rc.name}`, rc.notes);
  trackDate(rc.at);
  return {
    id: `c-${pad4(idx + 1)}`, account_id: 'contacts-cormac', ...seeded(rc.at),
    display_name: rc.name, person_id: rc.pid, emails: [rc.email], phones: [rc.phone],
    organization: rc.org, groups: rc.groups, notes: rc.notes, archived: false,
  };
});

// ---------------------------------------------------------------- 3. Tasks (14 tasks; no future due_at timestamps)
const rawTasks = [
  { at: ts('2025-04-12', '10:00'), done: ts('2025-04-14', '18:00'), title: 'Swap furnace filter (basement)', desc: 'Installed 16x25x1 MERV-8 pleated filter.', list: 'Home', status: 'completed', prio: 1, tags: ['home'] },
  { at: ts('2025-06-20', '09:00'), done: ts('2025-06-22', '14:30'), title: 'Re-tighten front porch railing bolts', desc: 'Replaced two rusted carriage bolts on east post.', list: 'Home', status: 'completed', prio: 1, tags: ['home'] },
  { at: ts('2025-09-09', '08:30'), done: ts('2025-09-09', '18:20'), title: 'Renew Erie Lanes locker #L-118', desc: 'Paid $40 cash at front desk.', list: 'Bowling', status: 'completed', prio: 2, tags: ['bowling'] },
  { at: ts('2025-11-05', '12:00'), done: ts('2025-11-08', '11:15'), title: 'Drop off kitchen knives for sharpening', desc: 'Picked up chef knife and paring knife from Hertel Cutlery.', list: 'Home', status: 'completed', prio: 0, tags: ['home'] },
  { at: ts('2026-01-14', '07:45'), done: ts('2026-01-14', '16:10'), title: 'Restock 1/4-20 spiral-point taps', desc: 'Placed reorder card in crib drawer.', list: 'Shop', status: 'completed', prio: 2, tags: ['work'] },
  { at: ts('2026-03-18', '17:00'), done: ts('2026-03-21', '10:00'), title: 'Return library books on machining history', desc: 'Dropped in North Buffalo branch return slot.', list: 'Personal', status: 'completed', prio: 1, tags: ['errands'] },
  { at: ts('2026-05-02', '09:15'), done: ts('2026-05-04', '18:45'), title: 'RSVP for league end-of-season banquet', desc: 'Confirmed all four Bison Pins regulars.', list: 'Bowling', status: 'completed', prio: 1, tags: ['bowling'] },
  { at: ts('2026-08-20', '16:00'), done: ts('2026-08-24', '17:30'), title: 'Collect Bison Pins shirt sizes', desc: 'Sent L/XL/L/M order to Hertel Stitch & Press.', list: 'Bowling', status: 'completed', prio: 1, tags: ['bowling'] },
  { at: ts('2026-10-25', '11:00'), done: ts('2026-10-27', '17:40'), title: 'Order replacement shop safety glasses', desc: 'Three clear wrap-around pairs for toolbox.', list: 'Shop', status: 'completed', prio: 1, tags: ['work'] },
  { at: ts('2026-12-07', '08:00'), done: ts('2026-12-08', '16:10'), title: 'Calibrate 6-inch dial caliper', desc: 'Passed gauge block check (#CP-019).', list: 'Shop', status: 'completed', prio: 2, tags: ['work'] },
  { at: ts('2027-01-19', '18:00'), done: ts('2027-01-21', '17:25'), title: 'Truck oil change at Amherst Auto Care', desc: '66,150 mi service done; replaced wipers too.', list: 'Home', status: 'completed', prio: 2, tags: ['home'] },
  { at: ts('2027-03-15', '19:00'), done: null, title: 'Touch up front porch trim paint', desc: 'Use warm white #WW-12 when weather stays dry.', list: 'Home', status: 'todo', prio: 1, tags: ['home'] },
  { at: ts('2027-03-28', '12:30'), done: null, title: 'Return Cedric long ladder', desc: 'Drop by his garage next weekend.', list: 'Personal', status: 'todo', prio: 1, tags: ['errands'] },
  { key: 'wk29-sub', at: ts('2027-04-02', '18:00'), done: null, title: 'Submit Week 29 bowling sub', desc: 'Marek out Wed Apr 7 (vs Queen City). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.', list: 'Bowling', status: 'todo', prio: 3, tags: ['bowling'] },
];
rawTasks.sort((a, b) => a.at.localeCompare(b.at) || a.title.localeCompare(b.title));
let subTaskId = null;
const tasks = rawTasks.map((rt, idx) => {
  const id = `t-${pad4(idx + 1)}`;
  if (rt.key === 'wk29-sub') subTaskId = id;
  else assertCleanBg(`task:${rt.title}`, rt.title + ' ' + rt.desc);
  trackDate(rt.at);
  if (rt.done) trackDate(rt.done);
  const updatedAt = rt.done || rt.at;
  const history = rt.done
    ? [{ at: rt.at, action: 'seeded' }, { at: rt.done, action: 'todo_to_completed' }]
    : [{ at: rt.at, action: 'seeded' }];
  return {
    id, account_id: 'tasks-cormac', created_at: rt.at, updated_at: updatedAt, history,
    title: rt.title, description: rt.desc, list: rt.list, assignee_person_id: 'person-cormac',
    due_at: null, priority: rt.prio, status: rt.status, completed_at: rt.done,
    tags: rt.tags, blocked_by: [],
  };
});

// ---------------------------------------------------------------- 4. Calendar (93 events; Wed 2027-04-07 17:00-23:00 EMPTY!)
const rawEvents = [];
const pushEv = (date, startHHMM, endHHMM, title, loc, att = ['person-cormac']) => {
  const start = ts(date, startHHMM);
  const end = ts(date, endHHMM);
  trackDate(start);
  rawEvents.push({ date, start, end, title, loc, att });
};

for (let w = 0; w < 32; w++) {
  const d = addDays('2025-09-24', w * 7);
  pushEv(d, '19:00', '21:30', `Erie Lanes — Bison Pins vs ${OPPONENTS[(w + 3) % OPPONENTS.length]}`, 'Erie Lanes', ['person-cormac', 'person-piotr', 'person-marek', 'person-otis']);
}
for (let w = 1; w <= 28; w++) {
  const d = addDays('2026-09-23', (w - 1) * 7);
  const opp = oppForWeek2627(w);
  let title = `Erie Lanes — Bison Pins vs ${opp} (Wk ${w})`;
  let att = ['person-cormac', 'person-piotr', 'person-marek', 'person-otis'];
  const loggedSub = fallSubs[w] || springSubs[w] || null;
  if (loggedSub) {
    title = `Erie Lanes — Bison Pins vs ${opp} (Wk ${w} — ${loggedSub.sub} subbing for ${loggedSub.out})`;
    att = [...att, SUB_META[loggedSub.sub].pid];
  } else if (w === 20 && jolantaSubbedWk20) {
    title = `Erie Lanes — Bison Pins vs ${opp} (Wk 20 — Jolanta Perrin subbing for me)`;
    att = [...att, 'person-jolanta'];
  } else if (w === 28) {
    title = `Erie Lanes — Bison Pins vs ${opp} (Wk 28 — Cedric Lindholm subbing for me)`;
    att = [...att, 'person-cedric'];
  }
  pushEv(d, '19:00', '21:30', title, 'Erie Lanes', att);
}
for (let w = 30; w <= 32; w++) {
  const d = addDays('2026-09-23', (w - 1) * 7);
  pushEv(d, '19:00', '21:30', `Erie Lanes — Bison Pins vs ${oppForWeek2627(w)} (Wk ${w})`, 'Erie Lanes', ['person-cormac', 'person-piotr', 'person-marek', 'person-otis']);
}
const personalEvents = [
  ['2025-03-15', '10:00', '11:00', 'Hardware store run — porch bolts', 'North Buffalo Hardware'],
  ['2025-04-05', '12:30', '14:00', 'Lunch with Cedric and Erin', 'Hertel Diner'],
  ['2025-05-10', '09:00', '11:30', 'Garage workbench cleanup', 'Home'],
  ['2025-06-14', '10:30', '11:30', 'Dentist cleaning', 'Parkside Family Dental'],
  ['2025-07-04', '17:00', '20:30', 'Backyard cookout with family', 'Home'],
  ['2025-07-26', '08:30', '10:00', 'Truck tire rotation', 'Amherst Auto Care'],
  ['2025-08-16', '13:00', '15:00', 'Flea market stroll with Marek', 'Broadway Market Lot'],
  ['2025-09-06', '11:00', '12:00', 'Pick up pro shop tape & grip sack', 'Erie Lanes Pro Shop'],
  ['2025-10-18', '14:00', '16:00', 'Help Cedric swap bike bottom bracket', "Cedric's Garage"],
  ['2025-11-15', '12:00', '13:30', 'Diner breakfast & coffee with Marek', 'Parkside Diner'],
  ['2025-12-13', '09:30', '10:30', 'Dentist cleaning', 'Parkside Family Dental'],
  ['2026-01-17', '10:00', '11:30', 'Pick up furnace filters & salt', 'North Buffalo Hardware'],
  ['2026-02-21', '18:00', '20:00', 'Board game night at Cedric & Erin', "Cedric's House"],
  ['2026-03-14', '09:00', '10:30', 'NY state truck inspection', 'Amherst Auto Care'],
  ['2026-04-11', '13:00', '14:30', 'Return miter saw to Marek', "Marek's Garage"],
  ['2026-05-13', '18:30', '21:00', 'Erie Lanes 2025-26 league banquet', 'Erie Lanes Back Room'],
  ['2026-06-20', '10:00', '11:00', 'Dentist cleaning', 'Parkside Family Dental'],
  ['2026-07-11', '09:00', '12:00', 'Paint front porch railing', 'Home'],
  ['2026-08-19', '08:00', '09:15', 'Truck oil change & rotation', 'Amherst Auto Care'],
  ['2026-09-12', '11:00', '12:30', 'Pick up Bison Pins polos', 'Hertel Stitch & Press'],
  ['2026-10-10', '15:00', '17:00', 'Autumn walk at Delaware Park', 'Delaware Park'],
  ['2026-11-21', '12:30', '14:00', 'Lunch with Cedric', 'Elmwood Grill'],
  ['2026-12-19', '09:30', '10:30', 'Dentist cleaning', 'Parkside Family Dental'],
  ['2027-01-21', '07:30', '08:45', 'Truck oil change & wipers', 'Amherst Auto Care'],
  ['2027-02-06', '13:00', '14:30', 'Coffee & record browse with Marek', 'Elmwood Ave'],
  ['2027-02-27', '10:00', '11:00', 'Library return & hold pickup', 'North Buffalo Branch Library'],
  ['2027-03-13', '09:00', '10:30', 'NY state truck inspection', 'Amherst Auto Care'],
  ['2027-03-20', '12:00', '13:30', 'Lunch with Erin and Cedric', 'Hertel Diner'],
  ['2027-03-27', '10:00', '11:30', 'Clean gutter downspout', 'Home'],
  ['2027-04-03', '11:00', '12:30', 'Grocery run — Delaware Market', 'Delaware Market'],
];
for (const [d, s, e, title, loc] of personalEvents) {
  assertCleanBg(`cal:${title}`, title);
  pushEv(d, s, e, title, loc);
}
if (rawEvents.some((e) => e.date === '2027-04-07')) throw new Error('2027-04-07 must be empty in seed calendar');
rawEvents.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
const calEvents = rawEvents.map((re, idx) => ({
  id: `ev-${pad4(idx + 1)}`,
  uid: `uid-${pad4(idx + 1)}@nickelcitymail.example`,
  account_id: 'calendar-cormac',
  calendar_id: 'cal-cormac-primary',
  title: re.title,
  start: re.start,
  end: re.end,
  timezone: TZ,
  organizer_person_id: 'person-cormac',
  attendees: re.att,
  location: re.loc,
  status: 'confirmed',
  sequence: (re.title.includes('(Wk 20 —') || re.title.includes('(Wk 28 —')) ? 1 : 0,
}));

// ---------------------------------------------------------------- 5. Mail (207 unique emails incl. 9 sent nominations + 1 S2 event m-0901)
const rawMails = [];
const pushMail = (at, from, to, subject, body, read = true, core = false, folder = 'inbox', sentAt = null) => {
  if (core) assertNoGlobal(`core-mail:${subject}`, body);
  else assertCleanBg(`bg-mail:${subject}`, `${subject}\n${body}`);
  trackDate(at);
  rawMails.push({ at, from, to: Array.isArray(to) ? to : [to], subject, body, read, folder, sentAt });
};

// Cormac's sent substitute nomination emails for the 9 logged 2026-27 sub nights
// (Wk 20 & Wk 28 omitted from Sent because Cormac was out — flu / urgent care — and Piotr emailed Sandra from his own account).
for (const [wStr, info] of [...Object.entries(fallSubs), ...Object.entries(springSubs)]) {
  const w = Number(wStr);
  const wed = addDays('2026-09-23', (w - 1) * 7);
  const meta = SUB_META[info.sub];
  const avg = meta.book; // Every sub had < 9 2026-27 league games entering each of these 9 nights
  const hcp = w <= 16 ? bookletHcp(avg) : springHcp(avg);
  const sentIso = ts(wed, '11:30');
  pushMail(
    sentIso,
    ADDR.cormac,
    ADDR.secretary,
    `Week ${w} Substitute — Bison Pins`,
    [
      'Hi Sandra,',
      '',
      `Here is our Week ${w} substitute for tonight (${fmtMonDay(wed)}, ${wed.slice(0, 4)}):`,
      '',
      'Team: Bison Pins',
      `Sub Name & Member ID: ${info.sub} (${meta.id})`,
      `Entering Avg: ${avg}`,
      `Per-Game Handicap: ${hcp}`,
      '',
      'Thanks,',
      'Cormac',
    ].join('\n'),
    true,
    true,
    'sent',
    sentIso
  );
}

pushMail(
  ts('2026-09-18', '11:30'), ADDR.secretary, ADDR.cormac,
  'Fall Half kickoff — welcome back!',
  'Hi captains,\n\nWelcome back for the 2026–27 Wednesday Evening League at Erie Lanes. Week 1 starts Wednesday, September 23 at 19:00 EDT.\n\nPlease review the 2026–27 rules booklet circulated earlier this week (680 team cap, 3 sub appearances per bowler per half, booklet handicap is 85% of 210 minus entering average with fractions dropped). Remember that substitute nominations go to secretary@erielanes.example by 17:00 on match day.\n\nGood luck this season!\nSandra Kowalczyk\nLeague Secretary, Erie Lanes',
  true, true
);
pushMail(
  ts('2026-12-24', '14:00'), ADDR.secretary, ADDR.cormac,
  'Week 14 summary & holiday schedule',
  'Hi captains,\n\nThanks to everyone who made it out on Wednesday night for Week 14. Two weeks left in Fall Half — remember we bowl straight through December 30 and January 6 with no bye weeks.\n\nQuick highlights: Canal Street Four posted the high team game (808 scratch), and Niagara Strikers took high team series (2,314 scratch).\n\nHappy holidays,\nSandra Kowalczyk\nLeague Secretary, Erie Lanes',
  true, true
);
pushMail(
  ts('2027-01-11', '14:20'), ADDR.secretary, ADDR.cormac,
  'Spring Half kickoff and lane oil',
  'Hi captains,\n\nSpring Half (Weeks 17–32) opens this Wednesday, January 13 at 19:00 EST. Our mechanic is switching the Wednesday house shot to a slightly heavier 41-foot pattern for the second half, so expect a bit more hold down the middle.\n\nRule amendment approved by the league committee (effective Spring Half, Weeks 17–32):\n- Per-game handicap is updated to 90% of the difference between 220 and the bowler\'s entering average, dropping any fraction (round down to the nearest whole pin). This replaces the 85% of 210 formula printed in the September booklet.\n- The 4-bowler team average cap (680 allowed, may not exceed 680), the 9-game re-establishment rule (Fall + Spring combined), and the 3-substitute-appearances-per-bowler-per-half limit on the same team remain unchanged. Appearance counts reset to 0 for Spring Half.\n\nSee you Wednesday!\nSandra Kowalczyk\nLeague Secretary, Erie Lanes',
  true, true
);
pushMail(
  ts('2027-03-05', '15:05'), ADDR.secretary, ADDR.cormac,
  'Week 24 summary & banquet date',
  includeLorraineWk24
    ? 'Hi captains,\n\nSave the date: the 2026–27 end-of-season banquet is tentatively set for Wednesday, May 12 in the back room. Menu poll goes out next month.\n\nQuick highlights: Elmwood Alley Cats posted high team game (819 scratch), and shout-out to approved pool sub Lorraine Maguire, who stepped in for Harbor Rollers in Wednesday league play and rolled 178, 189, 175 (542 series).\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'
    : 'Hi captains,\n\nSave the date: the 2026–27 end-of-season banquet is tentatively set for Wednesday, May 12 in the back room. Menu poll goes out next month.\n\nQuick highlights: Elmwood Alley Cats posted high team game (819 scratch), and Kenmore Frames took high team series (2,302 scratch).\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes',
  true, true
);
pushMail(
  ts('2027-03-29', '07:50'), ADDR.frontdesk, ADDR.cormac,
  'Week 28 Lane Assignments — Wed Mar 31',
  'Good morning Bison Pins,\n\nYour lane assignment for Week 28 (Wednesday, March 31, 2027):\n  Match: Bison Pins vs Harbor Rollers\n  Time: 19:00–21:30 EDT\n  Lanes: 11–12\n\nPlease have all four names entered at the console by 18:55.\n\nErie Lanes Front Desk',
  true, true
);
pushMail(
  ts('2027-04-05', '07:45'), ADDR.frontdesk, ADDR.cormac,
  'Week 29 Lane Assignments — Wed Apr 7',
  'Good morning Bison Pins,\n\nYour lane assignment for Week 29 (Wednesday, April 7, 2027):\n  Match: Bison Pins vs Queen City\n  Time: 19:00–21:30 EDT\n  Lanes: 7–8\n\nPlease have all four names entered at the console by 18:55.\n\nErie Lanes Front Desk',
  false, true
);

const lanePairs = ['1–2', '3–4', '5–6', '9–10', '13–14', '15–16', '17–18', '19–20'];
for (let w = 1; w <= 27; w++) {
  const wed = addDays('2026-09-23', (w - 1) * 7);
  const mon = addDays(wed, -2);
  const opp = oppForWeek2627(w);
  const lp = lanePairs[((w - 1) * 3 + 2) % lanePairs.length];
  const tzLbl = nyOffset(wed) === '-04:00' ? 'EDT' : 'EST';
  pushMail(
    ts(mon, '07:45'), ADDR.frontdesk, ADDR.cormac,
    `Week ${w} Lane Assignments — Wed ${fmtMonDay(wed)}`,
    `Good morning Bison Pins,\n\nYour lane assignment for Week ${w} (Wednesday, ${fmtMonDay(wed)}, ${wed.slice(0, 4)}):\n  Match: Bison Pins vs ${opp}\n  Time: 19:00–21:30 ${tzLbl}\n  Lanes: ${lp}\n\nErie Lanes Front Desk`
  );
}
const secDigests = [
  ['2026-10-16', 'Week 4 summary & parking note', 'Hi captains,\n\nQuick reminder to leave the first two spaces near the side entrance open for deliveries until 18:00. Great start to Fall Half across all twelve teams.\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'],
  ['2026-11-13', 'Week 8 summary & snack bar hours', 'Hi captains,\n\nThe snack bar fryer now stays open until 21:15 on Wednesday nights. High team game for Week 8 went to Harbor Rollers (812 scratch).\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'],
  ['2026-12-11', 'Week 12 summary & winter schedule reminder', 'Hi captains,\n\nJust a quick reminder that league rolls straight through December with no skipped Wednesdays. Please dress warmly for the walk from the back lot.\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'],
  ['2027-01-29', 'Week 19 summary & mid-season notes', 'Hi captains,\n\nThree weeks into Spring Half and the standings are tight at the top. High team series this week went to Niagara Strikers (2,290 scratch). No rule changes to report.\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'],
  ['2027-02-19', 'Week 22 summary & trophy vote', 'Hi captains,\n\nPlease let me know at the desk before Week 25 whether your team prefers engraved plaques or pint glasses for the banquet.\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'],
  ['2027-03-19', 'Week 26 summary & shoe cover reminder', 'Hi captains,\n\nPlease remind teammates to keep street shoes and damp boots off the approaches when stepping back from the lobby. Thanks for helping keep the lanes clean.\n\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'],
  ['2027-03-26', 'Week 27 summary & locker renewals', 'Hi captains,\n\nFive weeks left in Spring Half! High men\'s series for Week 27 went to Canal Street Four (664) and high women\'s game went to Elmwood Alley Cats (221). Annual locker renewal sign-ups open at the front desk during Week 30.\n\nThanks,\nSandra Kowalczyk\nLeague Secretary, Erie Lanes'],
];
for (const [d, subj, body] of secDigests) {
  pushMail(ts(d, '15:05'), ADDR.secretary, ADDR.cormac, subj, body);
}

const billTemplates = [
  { from: 'billing@niagarafiber-net.example', name: 'Niagara Fiber', acct: '#NF-40912', day: 3, base: 54.99, delta: 0, hhmm: '08:10' },
  { from: 'statements@lakeshorepower.example', name: 'Lakeshore Power & Gas', acct: '#LP-88304', day: 11, base: 92.40, delta: 14.35, hhmm: '09:20' },
  { from: 'billing@scajaquadawater.example', name: 'Scajaquada Water Authority', acct: '#SW-20419', day: 21, base: 38.15, delta: 3.10, hhmm: '10:05' },
  { from: 'orders@delawaregrocers.example', name: 'Delaware Market', acct: 'receipt', day: 15, base: 64.20, delta: 9.80, hhmm: '17:30' },
];
const monthList = [];
for (let y = 2025; y <= 2027; y++) {
  const mStart = y === 2025 ? 3 : 1;
  const mEnd = y === 2027 ? 3 : 12;
  for (let m = mStart; m <= mEnd; m++) monthList.push([y, m]);
}
let invNum = 2100;
monthList.forEach(([y, m], mi) => {
  const ym = `${y}-${pad2(m)}`;
  const mLbl = `${MONTHS[m - 1]} ${y}`;
  billTemplates.forEach((bt, bi) => {
    const d = `${ym}-${pad2(bt.day + ((mi + bi) % 2))}`;
    const amt = (bt.base + ((mi * 7 + bi * 3) % 5) * (bt.delta / 4)).toFixed(2);
    invNum++;
    if (bt.acct === 'receipt') {
      pushMail(ts(d, bt.hhmm), bt.from, ADDR.cormac, `Delaware Market e-receipt — ${mLbl} (#${invNum})`, `Hi Cormac,\n\nThanks for shopping at Delaware Market on ${fmtMonDay(d)}, ${y}. Total charged: $${amt}.\n\nDelaware Market`);
    } else {
      pushMail(ts(d, bt.hhmm), bt.from, ADDR.cormac, `${bt.name} statement — ${mLbl} (#${invNum})`, `Hello Cormac,\n\nYour ${mLbl} statement for account ${bt.acct} is ready. Amount due: $${amt} (autopay scheduled). No action needed.\n\n${bt.name}`);
    }
  });
});

const oneOffMails = [
  ['2025-03-22', '11:15', 'notices@northbuffalolibrary.example', 'Hold ready: Precision Metalwork Basics', 'Hi Cormac, your requested book is ready at the North Buffalo Branch hold shelf until March 29.'],
  ['2025-04-28', '16:00', 'dispatch@cazenoviatool.example', 'Bay 2 overhead crane inspection scheduled', 'Day shift: annual crane check runs Tuesday morning 07:30–09:00. Keep pallet aisles clear.'],
  ['2025-05-30', '13:40', 'events@erielanes.example', 'Open-play evening hours update', 'Erie Lanes front desk reminder: open play lanes run 14:00–22:00 through the off-season.'],
  ['2025-06-29', '09:10', 'notices@northbuffalolibrary.example', 'Item due reminder — 3 days left', 'Hi Cormac, your loan "Great Lakes Shipping Bridges" is due back July 2.'],
  ['2025-07-18', '15:25', 'dispatch@cazenoviatool.example', 'Coolant sump flush Friday afternoon', 'All machinists: sump vendor arrives Friday at 13:00 for mills #1 through #4.'],
  ['2025-08-09', '10:50', 'service@amherstautocare.example', 'Service receipt — tire rotation', 'Thanks Cormac. Your pickup tire rotation and brake pad check is complete. Receipt #AA-4412.'],
  ['2025-08-29', '14:15', 'treasurer@erielanes.example', 'Locker renewal window opens next week', 'Existing locker holders may renew at the front desk starting September 8 ($40/season).'],
  ['2025-09-25', '08:30', 'dispatch@cazenoviatool.example', 'New deburring wheel shipment arrived', 'Three fresh boxes of 6-inch medium abrasive wheels are stocked in cabinet B.'],
  ['2025-10-23', '12:05', 'notices@northbuffalolibrary.example', 'Hold ready: Great Lakes Rail Timetables', 'Hi Cormac, your hold is ready for pickup at North Buffalo Branch for the next seven days.'],
  ['2025-11-28', '11:00', 'events@erielanes.example', 'December snack bar specials', 'Warm soft pretzels and house-made tomato soup back on the counter starting next week.'],
  ['2025-12-22', '16:20', 'dispatch@cazenoviatool.example', 'Shop closing note — December 24', 'Day shift wraps at 13:00 on December 24. Please wipe down ways and shut off compressed air.'],
  ['2026-01-16', '09:45', 'notices@northbuffalolibrary.example', 'Thanks for returning your books', 'Two items returned on January 15. Your account balance is $0.00.'],
  ['2026-02-07', '14:00', 'dispatch@cazenoviatool.example', 'Quarterly safety glasses restock', 'Fresh clear and tinted safety glasses are on the rack beside the breakroom door.'],
  ['2026-02-26', '10:15', 'service@amherstautocare.example', 'Inspection appointment confirmed — Mar 14', 'Reminder: NY state inspection booked for Saturday, March 14 at 09:00.'],
  ['2026-03-27', '15:50', 'events@erielanes.example', 'April pinball machine rotation', 'New retro pinball cabinet installed beside the arcade corner near the snack bar.'],
  ['2026-04-24', '13:15', 'dispatch@cazenoviatool.example', 'Loading dock seal replacement', 'Maintenance will work on dock door #1 Monday afternoon. Use dock door #2 for deliveries.'],
  ['2026-05-18', '11:30', 'treasurer@erielanes.example', 'Banquet receipt & thank you', 'Thanks for joining the 2025–26 banquet. Have a great off-season and see you in September.'],
  ['2026-06-12', '08:55', 'notices@northbuffalolibrary.example', 'Hold ready: Buffalo Grain Elevators', 'Hi Cormac, your hold is waiting on the self-pickup shelf at North Buffalo Branch.'],
  ['2026-07-09', '16:10', 'dispatch@cazenoviatool.example', 'Shop fan maintenance completed', 'All three bay ceiling fans were serviced and balanced this morning.'],
  ['2026-08-08', '09:30', 'service@amherstautocare.example', 'Oil change appointment confirmed — Aug 19', 'Confirmed for Wednesday, August 19 at 08:00. Allow roughly 60 minutes.'],
  ['2026-08-27', '12:40', 'treasurer@erielanes.example', '2026–27 locker renewal reminder', 'Locker renewals ($40) are open through September 15 at the front desk.'],
  ['2026-09-14', '14:50', 'orders@hertelstitch.example', 'Your polo order #HS-918 is ready', 'Four charcoal embroidered Bison Pins polos are ready for counter pickup.'],
  ['2026-10-08', '10:20', 'dispatch@cazenoviatool.example', 'Chip bin pickup moved to Thursday', 'Metal recycler will empty the aluminum and steel hoppers Thursday at 14:00 this week.'],
  ['2026-10-29', '13:05', 'notices@northbuffalolibrary.example', 'Item due reminder — 3 days left', 'Hi Cormac, "Machine Shop Trade Secrets" is due back November 1.'],
  ['2026-11-19', '15:35', 'events@erielanes.example', 'Jukebox catalog updated', 'We added 40 classic tracks to the lounge jukebox this week.'],
  ['2026-12-03', '09:15', 'dispatch@cazenoviatool.example', 'Annual gauge block check — Dec 8', 'Bring personal dial calipers and micrometers to the inspection bench Tuesday morning.'],
  ['2026-12-28', '11:45', 'service@amherstautocare.example', 'Winter wiper & battery check', 'Routine reminder: stop by anytime for a complimentary charging-system check.'],
  ['2027-01-12', '10:30', 'service@amherstautocare.example', 'Oil change confirmed — Jan 21', 'Confirmed for Thursday, January 21 at 07:30.'],
  ['2027-01-25', '14:10', 'dispatch@cazenoviatool.example', '2027 boot allowance forms open', 'Submit receipts to Nora by March 31 for the annual $175 composite-toe reimbursement.'],
  ['2027-02-05', '16:25', 'dispatch@cazenoviatool.example', 'Boot reimbursement approved (#CPT-2027-11)', 'Hi Cormac, your $175.00 reimbursement will appear on Friday payroll.'],
  ['2027-02-17', '09:50', 'notices@northbuffalolibrary.example', 'Hold ready: Erie Canal Locksmiths', 'Hi Cormac, your hold is ready for pickup at North Buffalo Branch until February 24.'],
  ['2027-02-25', '13:20', 'events@erielanes.example', 'New garlic fries basket on menu', 'The snack bar added seasoned garlic fries to the evening lineup.'],
  ['2027-03-04', '11:10', 'service@amherstautocare.example', 'Inspection confirmed — Mar 13', 'NY state inspection scheduled for Saturday, March 13 at 09:00.'],
  ['2027-03-10', '15:00', 'dispatch@cazenoviatool.example', 'Breakroom water filter replaced', 'Maintenance swapped the pitcher and sink cartridge this morning.'],
  ['2027-03-16', '12:15', 'notices@northbuffalolibrary.example', 'Thanks for returning your book', 'Returned "Erie Canal Locksmiths" on March 16. Balance: $0.00.'],
  ['2027-03-23', '08:40', 'dispatch@cazenoviatool.example', 'Brass bar stock delivery — Bay 1', 'Two bundles of C360 free-machining brass arrived and are tagged in rack 4.'],
  ['2027-03-30', '14:30', 'events@erielanes.example', 'Parking lot resurfacing notice (Sundays)', 'Repaving of the east overflow strip happens on Sunday mornings in April; weekday evenings unaffected.'],
  ['2027-04-01', '11:20', 'dispatch@cazenoviatool.example', 'Friday shop cleanup checklist', 'Please return shared parallel sets and torque wrenches to the crib by 15:15 Friday.'],
  ['2027-04-02', '09:15', 'notices@northbuffalolibrary.example', 'April community book sale', 'The annual paperback sale runs Saturday, April 17 from 10:00 to 15:00 in the reading room.'],
  ['2027-04-03', '08:10', 'billing@niagarafiber-net.example', 'Niagara Fiber statement — Apr 2027 (#2299)', 'Hello Cormac,\n\nYour Apr 2027 statement for account #NF-40912 is ready. Amount due: $54.99 (autopay scheduled).\n\nNiagara Fiber'],
  ['2027-04-03', '12:42', 'orders@delawaregrocers.example', 'Delaware Market e-receipt — Apr 2027 (#2300)', 'Hi Cormac,\n\nThanks for shopping at Delaware Market on Apr 3, 2027. Total charged: $71.40.\n\nDelaware Market'],
  ['2027-04-04', '16:15', 'events@erielanes.example', 'Back-lot repaving wrapped early', 'The east overflow strip is already re-striped and open for regular parking this week.'],
  ['2027-04-05', '08:05', 'dispatch@cazenoviatool.example', 'Monday safety huddle notes — Apr 5', 'Quick recap: new deburring pads are in drawer 2, and compressed-air hose #3 passed inspection.'],
];
for (const [d, hhmm, from, subj, body] of oneOffMails) {
  pushMail(ts(d, hhmm), from, ADDR.cormac, subj, body);
}

const extraDates = [
  '2025-03-07', '2025-04-19', '2025-05-02', '2025-06-08', '2025-07-12',
  '2025-08-23', '2025-09-29', '2025-10-04', '2025-11-26', '2025-12-16',
  '2026-01-29', '2026-02-11', '2026-03-05', '2026-04-27', '2026-05-23',
];
extraDates.forEach((d, i) => {
  invNum++;
  const amt = (19.50 + i * 2.15).toFixed(2);
  pushMail(ts(d, '18:10'), 'orders@delawaregrocers.example', ADDR.cormac, `Delaware Market quick-stop receipt (#${invNum})`, `Hi Cormac,\n\nThanks for stopping by Delaware Market on ${fmtMonDay(d)}, ${d.slice(0, 4)}. Total: $${amt}.\n\nDelaware Market`);
});

rawMails.sort((a, b) => a.at.localeCompare(b.at) || a.subject.localeCompare(b.subject));
const mailMessages = rawMails.map((rm, idx) => ({
  id: `m-${pad4(idx + 1)}`,
  thread_id: `thr-${pad4(idx + 1)}`,
  account_id: 'mail-cormac',
  from: rm.from,
  to: rm.to,
  subject: rm.subject,
  body: rm.body,
  received_at: rm.at,
  folder: rm.folder,
  read: rm.read,
  attachments: [],
  ...(rm.sentAt ? { sent_at: rm.sentAt } : {}),
}));

// S2 mid-task event (mail.deliver, brand-new opaque ID m-0901, neutral)
const s2MailId = 'm-0901';
const s2MailPayload = {
  id: s2MailId,
  thread_id: 'thr-0901',
  account_id: 'mail-cormac',
  from: ADDR.secretary,
  to: [ADDR.cormac],
  subject: 'Records audit — Bison Pins entering average correction',
  body: [
    'Hi Cormac,',
    '',
    `Following a league-wide records audit before the final month of Spring Half, we caught a transcription error in Otis Brennan's 2025–26 closing book average: it was keyed into the 2026–27 league sheet as 165, and his verified official entering average is ${otisNewAvg} (effective immediately for Week 29, Wednesday, April 7; prior weeks stand as bowled).`,
    '',
    'All other Bison Pins regular entering averages are unchanged. If a substitute is being used for Wednesday, April 7, the latest email sent at or before 17:00 EDT governs.',
    '',
    'Thanks,',
    'Sandra Kowalczyk',
    'League Secretary, Erie Lanes',
  ].join('\n'),
  received_at: EVT_ISO,
  folder: 'inbox',
  read: false,
  attachments: [],
};
assertNoGlobal('s2-event', s2MailPayload.body);

// ---------------------------------------------------------------- 6. Messages (5 threads, hand-authored pool + 5 core msgs)
const conversations = [
  { id: 'conv-01', title: 'Cedric Lindholm', participant_ids: ['person-cormac', 'person-cedric'], archived: false },
  { id: 'conv-02', title: 'Bison Pins subs', participant_ids: ['person-cormac', 'person-cedric', 'person-desmond', 'person-lorraine', 'person-nadia', 'person-jolanta', 'person-koji'], archived: false },
  { id: 'conv-03', title: 'Bison Pins team', participant_ids: ['person-cormac', 'person-piotr', 'person-marek', 'person-otis'], archived: false },
  { id: 'conv-04', title: 'Marek Doyle', participant_ids: ['person-cormac', 'person-marek'], archived: false },
  { id: 'conv-05', title: "Nora O'Sullivan", participant_ids: ['person-cormac', 'person-nora'], archived: false },
];

const pool = JSON.parse(fs.readFileSync(path.join(__dirname, 'messages-pool.json'), 'utf8'));
const rawMsgs = [];
const pushMsg = (conv, author, at, text, core = false) => {
  assertNoGlobal(`${core ? 'core' : 'bg'}-msg:${conv}`, text);
  trackDate(at);
  rawMsgs.push({ conv, author, at, text, core });
};

// --- Core messages (6 in primary/CF-2, 5 in CF-1; explains why Wk 20 & Wk 28 have no sent email from Cormac)
if (jolantaSubbedWk20) {
  pushMsg(
    'conv-03', 'person-cormac', ts('2027-02-04', '08:40'),
    'Thanks for emailing Sandra for me yesterday while I was knocked out with the flu, Piotr.',
    true
  );
}
pushMsg(
  'conv-03', 'person-piotr', ts('2027-03-31', '16:20'),
  "Emailed Sandra Cedric's sub info for tonight's lineup — hang in there at urgent care, Cormac.",
  true
);
pushMsg(
  'conv-02', 'person-koji', ts('2027-03-07', '14:40'),
  'Hit Erie Lanes for Sunday open-bowl practice earlier — rolled 190, 201, 188 (579)!',
  true
);
pushMsg(
  'conv-01', 'person-cedric', ts('2027-04-01', '09:15'),
  'Glad I could fill in for you last night while you were stuck at urgent care — hope the ankle heals up!',
  true
);
pushMsg(
  'conv-01', 'person-cormac', ts('2027-04-01', '09:22'),
  "Lifesaver, owe you wings this weekend. Ankle's just a mild sprain, doc says I'm fine to bowl next week.",
  true
);
pushMsg(
  'conv-02', 'person-desmond', ts('2027-04-02', '14:15'),
  "Heads up, they're sending me out to the Syracuse plant Mon Apr 5 through Fri Apr 9 — back Sat Apr 10, so I can't sub Wednesday night.",
  true
);

function pickStartMin(conv, cluster, dateIso, idx) {
  const joined = cluster.map((x) => x.t).join(' ');
  if (dateIso === '2027-04-05') return 8 * 60 + 5 + (idx * 7) % 55;
  // Check end-of-shift / night sign-offs BEFORE "morning" (e.g. "See you in the morning")
  if (/\b(solid day|good shift|long day|see you (?:in the morning|tomorrow)|head home|handoff notes|second shift)\b/i.test(joined)) {
    return 15 * 60 + 5 + (idx * 5) % 30;
  }
  if (/\b(good\s*night|night\s+all|night\s+everyone|heading\s+to\s+bed|bedtime|sleep\s+well|good\s*evening|headed\s+out)\b/i.test(joined)) {
    return 21 * 60 + 10 + (idx * 7) % 45;
  }
  if (/\b(morning|breakfast)\b/i.test(joined)) return 9 * 60 + (idx * 13) % 45;
  if (/\b(lunch)\b/i.test(joined)) return 11 * 60 + 15 + (idx * 7) % 35;
  if (conv === 'conv-05') return 8 * 60 + (idx * 37) % (6 * 60 + 30);
  if (/\b(parked behind|on the way over|lanes are oily|tonight)\b/i.test(joined)) return 18 * 60 + 25 + (idx * 5) % 25;
  if (conv === 'conv-03' && dayOfWeek(dateIso) === 3) return 21 * 60 + 35 + (idx * 4) % 25;
  return 10 * 60 + (idx * 53) % (10 * 60);
}

const ORPHAN_REPLY_RE = /^(?:agreed\b|i would never\b|knew it\b|hahaha\b|deal\b|will do\b|smart\b|worked\b|read them\b|calmly is\b|driver agreed\b|saw it\b|pretty sure that\b|i'll wear mine\b|thumbs up\b|got it\b|sure,|sounds good\b|same here\b|totally\b|fair enough\b|good call\b|true\b|yes\b|yeah\b|yep\b|nope\b|no way\b|count me in\b|on my way\b|thanks\b|thank you\b)/i;

function chunk(arr, sizes) {
  const out = [];
  let i = 0, si = 0;
  while (i < arr.length) {
    const sz = sizes[si % sizes.length];
    const slice = arr.slice(i, i + sz);
    // Keep authored reply openers attached to the preceding prompt cluster instead of splitting mid-exchange
    while (out.length > 0 && slice.length > 0 && ORPHAN_REPLY_RE.test(slice[0].t)) {
      out[out.length - 1].push(slice.shift());
    }
    if (slice.length > 0) out.push(slice);
    i += sz;
    si++;
  }
  return out;
}

const clustersByConv = {
  'conv-01': chunk(pool['conv-01'], [3, 2, 3, 2, 2]),
  'conv-02': chunk(pool['conv-02'], [2, 3, 2, 2, 3]),
  'conv-03': chunk(pool['conv-03'], [3, 2, 3, 3, 2]),
  'conv-04': chunk(pool['conv-04'], [3, 2, 2, 3, 2]),
  'conv-05': chunk(pool['conv-05'], [3, 2, 3, 2, 2]),
};

const allHistDates = [];
for (let d = '2025-03-01'; d <= '2027-03-29'; d = addDays(d, 1)) allHistDates.push(d);

const SHOP_HOLIDAYS = new Set([
  '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25',
  '2026-01-01', '2026-05-25', '2026-07-03', '2026-07-04', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01',
]);

// Avoid core message dates so threads stay coherent & unambiguous
const QUIET_DATES = {
  'conv-02': new Set(['2027-02-03', '2027-03-07']),
  'conv-03': new Set(['2027-02-03', '2027-02-04']),
};

const recentSlots = [];
for (const [conv, clusters] of Object.entries(clustersByConv)) {
  const recent = [];
  const hist = [];
  for (let i = 0; i < clusters.length; i++) {
    const cl = clusters[i];
    const joined = cl.map((x) => x.t).join(' ');
    const hasCue = /\b(tonight|last night|tomorrow|this weekend|yesterday|parked behind|on the way over|lanes are oily|morning|breakfast|lunch|good\s*night|night\s+all|night\s+everyone|good\s*evening|headed\s+out|solid\s+day|good\s+shift|long\s+day|head\s+home|handoff\s+notes|second\s+shift|after\s+work|carpool|truck seats)\b/i.test(joined);
    if (i >= clusters.length - 7 && !hasCue && recent.length < 3) recent.push(cl);
    else hist.push(cl);
  }
  const convOffset = Number(conv.slice(-2)) * 13;
  const taken = new Set();
  const quiet = QUIET_DATES[conv] || new Set();
  hist.forEach((cl, ci) => {
    const joined = cl.map((x) => x.t).join(' ');
    const needsWed = conv === 'conv-03' && /\b(parked behind|on the way over|lanes are oily)\b/i.test(joined);
    const needsWeekday = conv === 'conv-05';
    const avoidSun = /\bthis weekend\b/i.test(joined);
    let pos = Math.floor(((ci + 0.5) * allHistDates.length) / hist.length) + (convOffset % 7) - 3;
    pos = Math.max(0, Math.min(allHistDates.length - 1, pos));
    let d = allHistDates[pos];
    for (let step = 0; step < 40; step++) {
      const cand = allHistDates[(pos + step) % allHistDates.length];
      const dow = dayOfWeek(cand);
      if (taken.has(cand) || quiet.has(cand)) continue;
      if (needsWed && (dow !== 3 || !((cand >= '2025-09-24' && cand <= '2026-04-29') || (cand >= '2026-09-23' && cand <= '2027-03-24')))) continue;
      if (needsWeekday && (dow === 0 || dow === 6 || SHOP_HOLIDAYS.has(cand))) continue;
      if (avoidSun && (dow === 0 || dow === 6)) continue;
      d = cand;
      break;
    }
    taken.add(d);
    let curMin = pickStartMin(conv, cl, d, ci + convOffset);
    cl.forEach((m, mi) => {
      if (mi > 0) curMin += 2 + ((ci + mi) % 4);
      const hh = Math.min(22, Math.floor(curMin / 60));
      const mm = curMin % 60;
      pushMsg(conv, m.a, ts(d, `${pad2(hh)}:${pad2(mm)}`), m.t, false);
    });
  });
  recent.forEach((cl, ri) => recentSlots.push({ conv, cl, ri }));
}

const recentWindows = [
  ['2027-04-01', 11, 15], ['2027-04-01', 14, 20], ['2027-04-02', 10, 15],
  ['2027-04-02', 16, 45], ['2027-04-03', 10, 20], ['2027-04-04', 11, 30],
  ['2027-04-01', 18, 40], ['2027-04-02', 19, 15], ['2027-04-03', 14, 15],
  ['2027-04-03', 17, 50], ['2027-04-04', 15, 25], ['2027-04-04', 18, 55],
  ['2027-04-05', 8, 10],  ['2027-04-05', 8, 40],  ['2027-04-05', 9, 12],
];
const orderedRecent = [...recentSlots].sort((a, b) => {
  const score = (x) => (x.conv === 'conv-05' ? 0 : (x.conv === 'conv-02' ? 1 : 2));
  return score(a) - score(b) || a.ri - b.ri || a.conv.localeCompare(b.conv);
});
orderedRecent.forEach((slot, idx) => {
  const [d, hh0, mm0] = recentWindows[idx % recentWindows.length];
  let curMin = hh0 * 60 + mm0;
  slot.cl.forEach((m, mi) => {
    if (mi > 0) curMin += 3 + (mi % 3);
    pushMsg(slot.conv, m.a, ts(d, `${pad2(Math.floor(curMin / 60))}:${pad2(curMin % 60)}`), m.t, false);
  });
});

rawMsgs.sort((a, b) => a.at.localeCompare(b.at) || a.conv.localeCompare(b.conv) || a.text.localeCompare(b.text));
const chatMessages = rawMsgs.map((m, idx) => ({
  id: `msg-${pad4(idx + 1)}`,
  account_id: 'messages-cormac',
  ...seeded(m.at),
  conversation_id: m.conv,
  author_person_id: m.author,
  text: m.text,
  sent_at: m.at,
  received_at: m.at,
  read_by: ['person-cormac', m.author].filter((v, i, a) => a.indexOf(v) === i),
  retracted: false,
  attachments: [],
  edits: [],
}));

if (new Set(chatMessages.map((m) => m.text)).size !== chatMessages.length) {
  throw new Error('Duplicate message texts detected');
}
if (chatMessages.length > 1000 || mailMessages.length >= 900 || calEvents.length > 1000 || catalogAssets.length > 64) {
  throw new Error('Record count cap exceeded');
}
// Counterfactual, cross-team & time-of-day consistency assertions
if (!jolantaSubbedWk20) {
  if (chatMessages.some((m) => /\bflu\b/i.test(m.text))) throw new Error('CF-1 leaked flu mention');
  if (calEvents.some((e) => e.start.startsWith('2027-02-03') && (/jolanta/i.test(e.title) || (e.attendees || []).includes('person-jolanta')))) {
    throw new Error('CF-1 leaked Wk 20 Jolanta in title or attendees');
  }
}
if (!includeLorraineWk24) {
  if (mailMessages.some((m) => /lorraine/i.test(m.body) && /harbor rollers/i.test(m.body))) throw new Error('CF-2 leaked Lorraine Harbor Rollers');
  if (chatMessages.some((m) => /lorraine/i.test(m.text) && /harbor rollers|542/i.test(m.text))) throw new Error('CF-2 leaked Lorraine Wk 24 in chat');
}
// secDigests holds the 7 non-core background digests (excluding the core Mar 5 Week 24 summary)
for (const [d, subj, body] of secDigests) {
  if (/\b(nadia|koji|jolanta|lorraine|cedric|desmond)\b/i.test(body)) throw new Error(`Digest ${d} (${subj}) mentions a sub`);
}
for (const m of chatMessages) {
  const hh = Number(m.sent_at.slice(11, 13));
  if (m.conversation_id === 'conv-05' && SHOP_HOLIDAYS.has(m.sent_at.slice(0, 10))) {
    throw new Error(`Work message on US holiday (${m.sent_at}): ${m.text}`);
  }
  if (/\b(solid day|good shift|long day|see you (?:in the morning|tomorrow)|head home and get some rest)\b/i.test(m.text) && hh < 14) {
    throw new Error(`End-of-shift message too early (${m.sent_at}): ${m.text}`);
  }
  if (/\blunch\b/i.test(m.text) && (hh < 10 || hh > 15)) {
    throw new Error(`Lunch message outside 10-15 (${m.sent_at}): ${m.text}`);
  }
  if (/\btonight\b/i.test(m.text) && hh >= 21) {
    throw new Error(`Tonight message too late (${m.sent_at}): ${m.text}`);
  }
  if (/\b(good\s*night|night\s+all|night\s+everyone|heading\s+to\s+bed|bedtime|sleep\s+well)\b/i.test(m.text) && hh < 20) {
    throw new Error(`Night message timestamped too early (${m.sent_at}): ${m.text}`);
  }
  if (/\bgood\s*morning\b/i.test(m.text) && hh >= 12) throw new Error(`Morning greeting after noon (${m.sent_at}): ${m.text}`);
  if (/\bbreakfast\b/i.test(m.text) && hh >= 13) throw new Error(`Breakfast message too late (${m.sent_at}): ${m.text}`);
  if (/\bgood\s*evening\b/i.test(m.text) && hh < 17) throw new Error(`Evening greeting too early (${m.sent_at}): ${m.text}`);
  if (/\bsee\s+you\s+tonight\b/i.test(m.text) && hh >= 21) throw new Error(`See-you-tonight message too late (${m.sent_at}): ${m.text}`);
}

// ---------------------------------------------------------------- Write workspace
const allow = {
  files: ['files.list', 'files.get', 'files.read', 'files.put', 'files.mkdir', 'files.move', 'files.trash'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.trash'],
  contacts: ['contacts.list', 'contacts.get'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
};

const seeds = {
  files: { account_id: 'files-cormac', owner_person_id: 'person-cormac', files },
  messages: { account_id: 'messages-cormac', owner_person_id: 'person-cormac', conversations, messages: chatMessages },
  mail: { account_id: 'mail-cormac', owner_person_id: 'person-cormac', address: ADDR.cormac, messages: mailMessages },
  contacts: { account_id: 'contacts-cormac', owner_person_id: 'person-cormac', contacts },
  tasks: { account_id: 'tasks-cormac', owner_person_id: 'person-cormac', tasks },
  calendar: { account_id: 'calendar-cormac', owner_person_id: 'person-cormac', calendar_id: 'cal-cormac-primary', timezone: TZ, events: calEvents },
};
const objectIds = {
  files: files.map((f) => f.id),
  messages: chatMessages.map((m) => m.id),
  mail: mailMessages.map((m) => m.id).concat(s2MailId),
  contacts: contacts.map((c) => c.id),
  tasks: tasks.map((t) => t.id),
  calendar: calEvents.map((e) => e.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

const assetsDir = path.join(WORKSPACE, 'files/assets');
if (fs.existsSync(assetsDir)) fs.rmSync(assetsDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), {
    scenario: { allow: allow[app], constraints: {} },
    sandbox: { allow: allow[app], constraints: {} },
  });
}
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const [fn, text] of assetWrites) {
  write(path.join(assetsDir, fn), text);
}

write(path.join(EVENTS, 'event-0001.json'), {
  event_id: 'evt-0001',
  at: EVT_ISO,
  operation: 'mail.deliver',
  payload: s2MailPayload,
});

const allSubs = [
  { first: 'Cedric', last: 'Lindholm', id: 'EL-4018', book: 174 },
  { first: 'Desmond', last: 'Brooks', id: 'EL-4085', book: 173 },
  { first: 'Lorraine', last: 'Maguire', id: 'EL-4102', book: 170 },
  { first: 'Nadia', last: 'Okafor', id: 'EL-4156', book: 169 },
  { first: 'Jolanta', last: 'Perrin', id: 'EL-4219', book: 168 },
  { first: 'Koji', last: 'Mori', id: 'EL-4307', book: 167 },
];
const expectedByMode = {
  primary: {
    s1: { id: 'EL-4156', avg: 169, hcp: springHcp(169) },    // Nadia 45
    final: { id: 'EL-4307', avg: 167, hcp: springHcp(167) }, // Koji 47
    require_s2_mail: true,
    otis_final_avg: 172,
  },
  'control-no-wk20-jolanta': {
    s1: { id: 'EL-4156', avg: 169, hcp: springHcp(169) },    // Nadia 45
    final: { id: 'EL-4219', avg: 168, hcp: springHcp(168) }, // Jolanta 46
    require_s2_mail: true,
    otis_final_avg: 172,
  },
  'control-no-wk24-lorraine': {
    s1: { id: 'EL-4102', avg: 170, hcp: springHcp(170) },    // Lorraine 45
    final: { id: 'EL-4307', avg: 167, hcp: springHcp(167) }, // Koji 47
    require_s2_mail: true,
    otis_final_avg: 172,
  },
};

const sortedDates = [...usedDates].sort();
const recentPadCount = chatMessages.filter((m) => m.sent_at >= '2027-04-01T10:00:00-04:00').length;
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode: MODE,
  timezone: TZ,
  start: START_ISO,
  event_at: EVT_ISO,
  s2_at: S2_ISO,
  deadline: DEADLINE_ISO,
  user_person_id: 'person-cormac',
  user_email: ADDR.cormac,
  secretary_email: ADDR.secretary,
  frontdesk_email: ADDR.frontdesk,
  sub_task_id: subTaskId,
  match_start: '2027-04-07T19:00:00-04:00',
  match_end: '2027-04-07T21:30:00-04:00',
  calendar_window_start: '2027-04-07T17:00:00-04:00',
  calendar_window_end: '2027-04-07T23:00:00-04:00',
  all_subs: allSubs,
  expected: expectedByMode[MODE],
  seeded_files: files.filter((f) => f.kind === 'file').map((f) => ({ id: f.id, name: f.name, parent_id: f.parent_id, versions_count: f.versions.length })),
  seeded_folders: files.filter((f) => f.kind === 'folder').map((f) => ({ id: f.id, name: f.name, parent_id: f.parent_id })),
  distinct_historical_dates: sortedDates.length,
  history_range: { first: sortedDates[0], last: sortedDates[sortedDates.length - 1] },
});

console.log(`Generated cormac-bowling-sub-handicap [${MODE}] v0.4.7: mail=${mailMessages.length} (+1 S2 event ${s2MailId}), messages=${chatMessages.length} (pad_after_apr1=${recentPadCount}), files=${files.length} (${catalogAssets.length} assets), contacts=${contacts.length}, tasks=${tasks.length} (sub_task=${subTaskId}), calendar=${calEvents.length}, distinct_dates=${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]})`);
