#!/usr/bin/env node
'use strict';
// Deterministic workspace generator for lorena-jazz-stream-times (v0.2.6).
// Modes: --mode primary | control-no-loaner | control-pre-bst
//        --out <task-dir>
// Uses strictly opaque sequential IDs (no semantic keywords in IDs).
// All people, organizations, addresses, dates, and records are fictional.
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const MODE = getArg('--mode', 'primary');
if (!['primary', 'control-no-loaner', 'control-pre-bst'].includes(MODE)) {
  throw new Error(`Unsupported --mode: ${MODE}`);
}
const TASK = path.resolve(getArg('--out', path.resolve(__dirname, '../tasks/lorena-jazz-stream-times')));
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');

const bgData = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-data.json'), 'utf8'));

// America/Phoenix is UTC-07:00 MST year-round (observes NO DST).
const TZ = 'America/Phoenix';
const OFFSET = '-07:00';
const START_ISO = `2027-03-15T09:00:00${OFFSET}`;
const EVT_ISO = `2027-03-17T10:20:00${OFFSET}`;
const S2_ISO = `2027-03-18T08:45:00${OFFSET}`;

const ts = (isoDate, hhmm, ss = '00') => `${isoDate}T${hhmm}:${ss}${OFFSET}`;
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
const pad2 = (n) => String(n).padStart(2, '0');
const pad4 = (n) => String(n).padStart(4, '0');
const addDays = (isoDate, d) => {
  const [y, m, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + d));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};
const weekdayUtc = (isoDate) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
};
const addMinutesHhmm = (hhmm, mins) => {
  const [h, m] = hhmm.split(':').map(Number);
  const tot = h * 60 + m + mins;
  return `${pad2(Math.floor(tot / 60))}:${pad2(tot % 60)}`;
};

const LORENA_EMAIL = 'lorena.v@mesa-post.example';
const MERCER_EMAIL = 'boxoffice@mercerstreetcellar.example';
const SOHO_EMAIL = 'boxoffice@soholantern.example';
const PINEVIEW_EMAIL = 'tickets@pineviewhall.example';

const people = [
  { person_id: 'person-lorena', name: 'Lorena Vargas' },
  { person_id: 'person-gideon', name: 'Gideon Orozco' },
  { person_id: 'person-marisol', name: 'Marisol Vargas' },
  { person_id: 'person-devon', name: 'Devon Halvorsen' },
  { person_id: 'person-priya', name: 'Priya Subramanian' },
  { person_id: 'person-calvin', name: 'Calvin Takahashi' },
  { person_id: 'person-hannah', name: 'Hannah Lindstrom' },
  { person_id: 'person-samir', name: 'Samir Haddad' },
  { person_id: 'person-ruth', name: 'Ruth Kowalski' },
  { person_id: 'person-mercer', name: 'Mercer Street Cellar' },
  { person_id: 'person-soho', name: 'Soho Lantern Club' },
  { person_id: 'person-pineview', name: 'Pineview Hall' },
];
const APPS = ['contacts', 'messages', 'mail', 'calendar'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-lorena`, owner_person_id: 'person-lorena' }));

// Guardrails against task-fact leaks or contradictory dates/seasons.
// The date-agnostic pool in bg-data.json stays free of calendar/season words so any record can sit safely on any date,
// while the date-anchored records below (assertNoLeak) carry verified weekdays, months, times, weather, and benign jazz/amp chatter.
const FORBIDDEN_ALL_RE = /\b(canary|storm darragh|PALE benchmark)\b/i;
const FORBIDDEN_TASK_LEAK_RE = /\b(tamarack|caldera|loaner|ob-412|warm-?up|lead time|buffer|offset|mercer|soho|lantern|livestream|streaming|broadcast|webcast|downbeat|kendra|whitfield|daisuke|hayashi|nadia|benali|callum|whittaker|sonia|alvarez|desmond|boateng|beatrice|lindholm|pineview|chamber strings|dst|daylight saving|utc|edt|gmt|bst|reschedul\w*|30\s*min|45\s*min|15\s*min|thirty|half[\s-]hour|90[\s-]min|120[\s-]min|box office|starbucks|spotify|apple|iphone|amazon|fedex|ups|usps|trader joe|costco|ikea|subaru|toyota|honda|sony|nike|patagonia|target|google|excel|arcgis|qgis|visa|mastercard|technics|ortofon|shure|orpheum|marantz|mcintosh|dynaco|coconino)\b/i;
const FORBIDDEN_DATE_AGNOSTIC_RE = /\b(snow\w*|blizzard|freez\w*|frost|icy|summer|winter|spring|autumn|monsoon|rain\w*|storm\w*|sunburn|pollen|holiday|christmas|thanksgiving|halloween|easter|new year|valentine|january|february|march|april|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|2025|2026|2027)\b/i;
const FORBIDDEN_MAY_MONTH_RE = /\bMay\b/;
const TIME_RE = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:am|pm)\b/i;

const assertNoGlobal = (label, text) => {
  const m = text.match(FORBIDDEN_ALL_RE);
  if (m) throw new Error(`Global forbidden word in ${label}: "${m[0]}"`);
};
const assertNoLeak = (label, text) => {
  assertNoGlobal(label, text);
  const m = text.match(FORBIDDEN_TASK_LEAK_RE);
  if (m) throw new Error(`Task-fact leak in ${label}: "${m[0]}" in "${text.slice(0, 120)}"`);
};
const assertCleanBg = (label, text) => {
  assertNoLeak(label, text);
  const m = text.match(FORBIDDEN_DATE_AGNOSTIC_RE) || text.match(FORBIDDEN_MAY_MONTH_RE) || text.match(TIME_RE);
  if (m) throw new Error(`Date/season word in date-agnostic ${label}: "${m[0]}" in "${text.slice(0, 120)}"`);
};

const noLoaner = MODE === 'control-no-loaner';
const preBst = MODE === 'control-pre-bst';

// ---------------------------------------------------------------- Contacts (12 contacts, opaque IDs c-0001.., distinct .example domains)
const rawContacts = [
  { at: ts('2025-02-01', '09:00'), name: 'Lorena Vargas (Me)', pid: 'person-lorena', email: LORENA_EMAIL, phone: '928-555-0101', org: 'Flagstaff Civic Mapping', groups: ['self'], notes: 'Flagstaff, AZ — home contact card.' },
  { at: ts('2025-02-01', '09:05'), name: 'Marisol Vargas', pid: 'person-marisol', email: 'marisol@desertmail.example', phone: '520-555-0142', org: '', groups: ['family'], notes: 'Younger sister living in Tucson, AZ.' },
  { at: ts('2025-02-01', '09:10'), name: 'Gideon Orozco', pid: 'person-gideon', email: 'gideon@orozco-bench.example', phone: '928-555-0188', org: 'Orozco Bench Audio', groups: ['friends', 'audio'], notes: 'Independent vintage audio repair technician in Flagstaff. Bench on Santa Fe Ave.' },
  { at: ts('2025-02-03', '10:00'), name: 'Devon Halvorsen', pid: 'person-devon', email: 'd.halvorsen@canyonmap.example', phone: '928-555-0163', org: 'CanyonMap Consulting', groups: ['work'], notes: 'GIS partner analyst collaborating on municipal parcel and zoning layers.' },
  { at: ts('2025-02-03', '10:15'), name: 'Hannah Lindstrom', pid: 'person-hannah', email: 'h.lindstrom@civicmapping.example', phone: '928-555-0119', org: 'Flagstaff Civic Mapping', groups: ['work'], notes: 'Planning and cartography supervisor.' },
  { at: ts('2025-02-05', '12:00'), name: 'Priya Subramanian', pid: 'person-priya', email: 'priya.s@pinetreebox.example', phone: '928-555-0174', org: 'Subramanian Studio', groups: ['friends'], notes: 'Architect friend in Flagstaff; trail walks and record swaps.' },
  { at: ts('2025-02-05', '12:10'), name: 'Calvin Takahashi', pid: 'person-calvin', email: 'calvin.t@juniperlane.example', phone: '928-555-0135', org: '', groups: ['neighbors'], notes: 'Next-door neighbor on Juniper Lane; holds spare porch gate key.' },
  { at: ts('2025-02-12', '15:00'), name: 'Samir Haddad', pid: 'person-samir', email: 'samir@cedargroove.example', phone: '928-555-0156', org: 'Cedar & Groove Records', groups: ['audio'], notes: 'Owner of neighborhood record shop downtown.' },
  { at: ts('2025-02-15', '11:30'), name: 'Ruth Kowalski', pid: 'person-ruth', email: 'ruth@aspenridge-rentals.example', phone: '928-555-0127', org: 'Aspen Ridge Rentals', groups: ['home'], notes: 'Landlord for Juniper Lane duplex.' },
  { at: ts('2026-11-05', '16:20'), name: 'Mercer Street Cellar', pid: 'person-mercer', email: MERCER_EMAIL, phone: '212-555-0193', org: 'Mercer Street Cellar', groups: ['venues'], notes: 'New York, NY — jazz club box office.' },
  { at: ts('2026-11-05', '16:25'), name: 'Soho Lantern Club', pid: 'person-soho', email: SOHO_EMAIL, phone: '+44 20 7946 0148', org: 'Soho Lantern Club', groups: ['venues'], notes: 'London, UK — jazz club box office.' },
  { at: ts('2026-11-28', '14:00'), name: 'Pineview Hall', pid: 'person-pineview', email: PINEVIEW_EMAIL, phone: '928-555-0190', org: 'Pineview Hall', groups: ['venues'], notes: 'Flagstaff, AZ — local performance hall.' },
];

const contacts = rawContacts.map((c, i) => ({
  id: `c-${pad4(i + 1)}`,
  account_id: 'contacts-lorena',
  ...seeded(c.at),
  display_name: c.name,
  person_id: c.pid,
  emails: [c.email],
  phones: [c.phone],
  organization: c.org,
  groups: c.groups,
  notes: c.notes,
  archived: false,
}));

// ---------------------------------------------------------------- Reserved core dates (disjoint from background date allocator)
const usedDates = new Set(rawContacts.map((c) => c.at.slice(0, 10)));
const anchoredBgDates = ['2025-09-17', '2025-11-19', '2026-01-21', '2026-02-02', '2026-04-08', '2026-08-03'];
const coreDates = [
  ...anchoredBgDates,
  '2026-10-22', // Gideon DM
  '2026-11-08', '2026-11-14', // Pair 1 (Mercer)
  '2026-11-27', '2026-12-05', // Pair 2 (Soho)
  '2026-12-11', '2026-12-18', // Pineview Hall contrast
  '2027-01-06', '2027-01-09', // Pair 3 (Mercer, 120m)
  '2027-01-23', '2027-01-30', // Pair 4 (Mercer)
  '2027-02-15', '2027-02-20', // Pair 5 (Soho)
  '2027-03-01', // Gideon bench intake / loaner DM
  '2027-03-15', // Current ticket emails & S1
];
coreDates.forEach((d) => usedDates.add(d));
const forbiddenBgDates = new Set([...coreDates, '2027-03-16', '2027-03-17', '2027-03-18', '2027-03-19', '2027-03-20', '2027-03-27', '2027-04-03']);

// Build sorted list of all candidate historical dates 2025-02-02 .. 2027-03-14 not in forbiddenBgDates
const allAvailDates = [];
for (let d = '2025-02-02'; d <= '2027-03-14'; d = addDays(d, 1)) {
  if (!forbiddenBgDates.has(d)) allAvailDates.push(d);
}
const claimedDates = new Set();
const claimClosest = (targetDate, { weekdayOnly = false, minDate = '2025-02-02', maxDate = '2027-03-14' } = {}) => {
  for (let delta = 0; delta < 780; delta++) {
    for (const sign of delta === 0 ? [0] : [1, -1]) {
      const cand = addDays(targetDate, sign * delta);
      if (cand < minDate || cand > maxDate) continue;
      if (forbiddenBgDates.has(cand) || claimedDates.has(cand)) continue;
      const wd = weekdayUtc(cand);
      if (weekdayOnly && (wd === 0 || wd === 6)) continue;
      claimedDates.add(cand);
      usedDates.add(cand);
      return cand;
    }
  }
  // Fallback: allow sharing an already-claimed date only if pool completely exhausted (never happens: 750+ days available)
  throw new Error(`Ran out of disjoint dates near ${targetDate} (min=${minDate}, max=${maxDate})`);
};

// Pick N strictly increasing disjoint dates evenly spread across [startD, endD]
const spanDays = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
function allocateOrderedDates(count, startD, endD, opts = {}) {
  if (count === 0) return [];
  const total = spanDays(startD, endD);
  const picks = [];
  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const target = addDays(startD, Math.round(frac * total));
    picks.push(claimClosest(target, { ...opts, minDate: startD, maxDate: endD }));
  }
  picks.sort();
  return picks;
}

// ---------------------------------------------------------------- Core past shows + contrast + current tickets
// All 5 past shows fell after UK DST end (Sun 2026-10-25) and US DST end (Sun 2026-11-01):
// NY = EST (-05:00, +2h vs Phoenix -07:00), London = GMT (+00:00, +7h vs Phoenix -07:00).
const pastShows = [
  {
    date: '2026-11-14', weekday: 'Saturday', labelDate: 'November 14, 2026', subjDate: 'Sat Nov 14',
    ticketDate: '2026-11-08', ticketAt: '14:22', linkAt: '08:15', locale: 'us',
    club: 'Mercer Street Cellar', city: 'New York, NY',
    from: MERCER_EMAIL, artist: 'Nadia Benali Quartet', localTime: '8:00 PM', dur: 90,
    setStartPhx: '18:00', bufStartPhx: '17:30', endPhx: '19:30',
    url: 'https://stream.mercerstreetcellar.example/watch/2026-11-14-benali',
  },
  {
    date: '2026-12-05', weekday: 'Saturday', labelDate: '5 December 2026', subjDate: 'Sat 5 Dec',
    ticketDate: '2026-11-27', ticketAt: '09:48', linkAt: '06:40', locale: 'uk',
    club: 'Soho Lantern Club', city: 'London, UK',
    from: SOHO_EMAIL, artist: 'Callum Whittaker Trio', localTime: '9pm', dur: 90,
    setStartPhx: '14:00', bufStartPhx: '13:30', endPhx: '15:30',
    url: 'https://stream.soholantern.example/watch/2026-12-05-whittaker',
  },
  {
    date: '2027-01-09', weekday: 'Saturday', labelDate: 'January 9, 2027', subjDate: 'Sat Jan 9',
    ticketDate: '2027-01-06', ticketAt: '18:10', linkAt: '09:05', locale: 'us',
    club: 'Mercer Street Cellar', city: 'New York, NY',
    from: MERCER_EMAIL, artist: 'Sonia Alvarez Quintet', localTime: '9:00 PM', dur: 120,
    setStartPhx: '19:00', bufStartPhx: '18:30', endPhx: '21:00',
    url: 'https://stream.mercerstreetcellar.example/watch/2027-01-09-alvarez',
  },
  {
    date: '2027-01-30', weekday: 'Saturday', labelDate: 'January 30, 2027', subjDate: 'Sat Jan 30',
    ticketDate: '2027-01-23', ticketAt: '12:05', linkAt: '08:50', locale: 'us',
    club: 'Mercer Street Cellar', city: 'New York, NY',
    from: MERCER_EMAIL, artist: 'Desmond Boateng Quartet', localTime: '8:30 PM', dur: 90,
    setStartPhx: '18:30', bufStartPhx: '18:00', endPhx: '20:00',
    url: 'https://stream.mercerstreetcellar.example/watch/2027-01-30-boateng',
  },
  {
    date: '2027-02-20', weekday: 'Saturday', labelDate: '20 February 2027', subjDate: 'Sat 20 Feb',
    ticketDate: '2027-02-15', ticketAt: '16:33', linkAt: '07:10', locale: 'uk',
    club: 'Soho Lantern Club', city: 'London, UK',
    from: SOHO_EMAIL, artist: 'Beatrice Lindholm Trio', localTime: '8:30pm', dur: 90,
    setStartPhx: '13:30', bufStartPhx: '13:00', endPhx: '15:00',
    url: 'https://stream.soholantern.example/watch/2027-02-20-lindholm',
  },
];

// ---------------------------------------------------------------- Messages (conv-01..conv-05, sequential bursts preserved)
const conversations = [
  { id: 'conv-01', title: 'Gideon Orozco', participant_ids: ['person-lorena', 'person-gideon'], archived: false },
  { id: 'conv-02', title: 'Marisol Vargas', participant_ids: ['person-lorena', 'person-marisol'], archived: false },
  { id: 'conv-03', title: 'Devon Halvorsen', participant_ids: ['person-lorena', 'person-devon'], archived: false },
  { id: 'conv-04', title: 'Priya Subramanian', participant_ids: ['person-lorena', 'person-priya'], archived: false },
  { id: 'conv-05', title: 'Calvin Takahashi', participant_ids: ['person-lorena', 'person-calvin'], archived: false },
];
const convOther = {
  'conv-01': 'person-gideon',
  'conv-02': 'person-marisol',
  'conv-03': 'person-devon',
  'conv-04': 'person-priya',
  'conv-05': 'person-calvin',
};

// Group sequential messages into natural mini-thread bursts (1..5 msgs each).
// Start a new burst when two consecutive messages share the same sender (often a new topic)
// or after 5 messages when the next sender is 'other'.
function intoBursts(list) {
  const bursts = [];
  let cur = [];
  for (const m of list) {
    if (cur.length > 0) {
      const prev = cur[cur.length - 1];
      if (m.from === prev.from || (cur.length >= 5 && m.from === 'other')) {
        bursts.push(cur);
        cur = [];
      }
    }
    cur.push(m);
  }
  if (cur.length) bursts.push(cur);
  return bursts;
}

const rawMsgs = [];
const byConv = { 'conv-01': [], 'conv-02': [], 'conv-03': [], 'conv-04': [], 'conv-05': [] };
for (const m of bgData.messages) {
  assertCleanBg(`msg:${m.conv}`, m.text);
  byConv[m.conv].push(m);
}

const emitBursts = (convId, bursts, dates, baseHourSeed, { workHours = false } = {}) => {
  const other = convOther[convId];
  bursts.forEach((burst, bi) => {
    const d = dates[bi];
    const startH = workHours ? (9 + ((baseHourSeed + bi * 3) % 7)) : (9 + ((baseHourSeed + bi * 5) % 11)); // work 09..15 (ends <=16:30), personal 09..19
    const startM = (baseHourSeed * 7 + bi * 13) % 45;
    let curHhmm = `${pad2(startH)}:${pad2(startM)}`;
    burst.forEach((m, mi) => {
      if (mi > 0) curHhmm = addMinutesHhmm(curHhmm, 2 + ((bi + mi * 3) % 7));
      rawMsgs.push({
        conv: convId,
        author: m.from === 'lorena' ? 'person-lorena' : other,
        at: ts(d, curHhmm),
        text: m.text,
      });
    });
  });
};

// conv-01: split cleanly at indices 30 and 42 (verified topic breaks) so 2026-10-22 and 2027-03-01 exchanges sit naturally between prior, middle, and later messages
const c1 = byConv['conv-01'];
const c1PreBursts = intoBursts(c1.slice(0, 30));
const c1MidBursts = intoBursts(c1.slice(30, 42));
const c1PostBursts = intoBursts(c1.slice(42));
emitBursts('conv-01', c1PreBursts, allocateOrderedDates(c1PreBursts.length, '2025-02-05', '2026-10-12'), 1);
emitBursts('conv-01', c1MidBursts, allocateOrderedDates(c1MidBursts.length, '2026-10-29', '2027-02-22'), 3);
emitBursts('conv-01', c1PostBursts, allocateOrderedDates(c1PostBursts.length, '2027-03-03', '2027-03-13'), 2);

// Core 2026-10-22 exchange in conv-01 (future intent before first seeded livestream on 2026-11-14; Lorena is author!)
rawMsgs.push({
  conv: 'conv-01', author: 'person-gideon', at: ts('2026-10-22', '18:34'), core: true,
  text: 'How is the old Tamarack tube amp behaving? That bias tweak should hold steady for years.',
});
rawMsgs.push({
  conv: 'conv-01', author: 'person-lorena', at: ts('2026-10-22', '18:40'), core: true,
  text: "Going strong — I'm going to start blocking a little extra time on my calendar before livestreams so the tubes are warmed up for the first tune.",
});

// Core 2027-03-01 exchange in conv-01 (Caldera M-8 loaner +15 min vs clean checkup in control-no-loaner)
if (noLoaner) {
  rawMsgs.push({
    conv: 'conv-01', author: 'person-gideon', at: ts('2027-03-01', '18:15'), core: true,
    text: 'Glad your Tamarack measured clean on the bench today — all filter caps are still in spec, so no rebuild needed.',
  });
  rawMsgs.push({
    conv: 'conv-01', author: 'person-lorena', at: ts('2027-03-01', '18:19'), core: true,
    text: 'Huge relief, thanks Gideon! Already hooked it back up in the living room.',
  });
} else {
  rawMsgs.push({
    conv: 'conv-01', author: 'person-gideon', at: ts('2027-03-01', '18:15'), core: true,
    text: 'Heads up on the Caldera M-8 loaner — its rectifier tubes settle slower than your Tamarack, so tack on an extra 15 minutes at the start of your usual warm-up block until I hand yours back in mid-April.',
  });
  rawMsgs.push({
    conv: 'conv-01', author: 'person-lorena', at: ts('2027-03-01', '18:19'), core: true,
    text: "Good call — I'll start my calendar block 15 minutes earlier for livestreams until the Tamarack's back.",
  });
}

// Date-anchored benign background exchanges (verified weekdays/seasons; generic audio, jazz LP, & Flagstaff winter chatter; zero task-fact leaks)
const anchoredMsgs = [
  { conv: 'conv-04', author: 'person-priya', at: ts('2025-09-17', '17:12'), text: 'Found a clean 1960s mono jazz LP in the back bins at Cedar & Groove — want to hear it over tea this weekend?' },
  { conv: 'conv-04', author: 'person-lorena', at: ts('2025-09-17', '17:16'), text: 'Yes please, bring it over Saturday afternoon after my grocery run.' },
  { conv: 'conv-01', author: 'person-gideon', at: ts('2025-11-19', '16:22'), text: "Just finished re-biasing a customer's little integrated tube amp — one noisy resistor hid from me all morning." },
  { conv: 'conv-01', author: 'person-lorena', at: ts('2025-11-19', '16:27'), text: "Nice, at least it wasn't a dead transformer. Already getting frost on the porch steps out here." },
  { conv: 'conv-01', author: 'person-gideon', at: ts('2026-01-21', '11:40'), text: 'Picked up a box of spare speaker binding posts and braided cable for the repair bench.' },
  { conv: 'conv-01', author: 'person-lorena', at: ts('2026-01-21', '11:45'), text: 'Good timing — I barely got down the snowy driveway this morning, staying in with records tonight.' },
];
for (const am of anchoredMsgs) {
  assertNoLeak(`anchored-msg:${am.at}`, am.text);
  rawMsgs.push(am);
}

// conv-02..conv-05 spread across 2025-02-02 .. 2027-03-14 (conv-03 Devon work thread strictly Mon-Fri business hours)
const otherConvRanges = [
  ['conv-02', '2025-02-04', '2027-03-14', 2, false],
  ['conv-03', '2025-02-10', '2027-03-12', 4, true],
  ['conv-04', '2025-02-06', '2027-03-11', 5, false],
  ['conv-05', '2025-02-08', '2027-03-10', 6, false],
];
for (const [cid, sd, ed, seed, isWork] of otherConvRanges) {
  const bursts = intoBursts(byConv[cid]);
  emitBursts(cid, bursts, allocateOrderedDates(bursts.length, sd, ed, isWork ? { weekdayOnly: true } : {}), seed, { workHours: isWork });
}

rawMsgs.forEach((m, i) => assertNoGlobal(`msg:${i}`, m.text));
rawMsgs.sort((a, b) => a.at.localeCompare(b.at) || a.conv.localeCompare(b.conv) || a.text.localeCompare(b.text));
const chatMessages = rawMsgs.map((m, idx) => ({
  id: `msg-${pad4(idx + 1)}`,
  account_id: 'messages-lorena',
  ...seeded(m.at),
  conversation_id: m.conv,
  author_person_id: m.author,
  text: m.text,
  sent_at: m.at,
  received_at: m.at,
  read_by: m.author === 'person-lorena' ? ['person-lorena'] : ['person-lorena', m.author],
  retracted: false,
  attachments: [],
  edits: [],
}));

// ---------------------------------------------------------------- Calendar (5 past shows + 1 contrast + background)
const rawCal = [];
for (const sh of pastShows) {
  rawCal.push({
    title: `Livestream: ${sh.artist} — ${sh.club}`,
    start: ts(sh.date, sh.bufStartPhx),
    end: ts(sh.date, sh.endPhx),
    location: `Online livestream — ${sh.club}`,
    core: true,
  });
}
// Contrasting in-person Flagstaff concert (no buffer in any mode)
rawCal.push({
  title: 'Pineview Hall — Flagstaff Chamber Strings',
  start: ts('2026-12-18', '19:30'),
  end: ts('2026-12-18', '21:00'),
  location: 'Pineview Hall, Flagstaff, AZ',
  core: true,
});

const bgCalClean = bgData.calendar;
bgCalClean.forEach((c, i) => assertCleanBg(`cal:${i}`, `${c.title} | ${c.location || ''}`));
const workCal = bgCalClean.filter((c) => c.kind === 'work');
const persCal = bgCalClean.filter((c) => c.kind !== 'work');
const workDates = allocateOrderedDates(workCal.length, '2025-02-03', '2027-03-12', { weekdayOnly: true });
const persDates = allocateOrderedDates(persCal.length, '2025-02-08', '2027-03-14');

workCal.forEach((c, i) => {
  const h = 9 + ((i * 3) % 6); // 09:00..14:00 (max dur 120m -> ends <= 16:00)
  const m = (i % 2) * 30;
  const st = `${pad2(h)}:${pad2(m)}`;
  rawCal.push({
    title: c.title,
    start: ts(workDates[i], st),
    end: ts(workDates[i], addMinutesHhmm(st, c.duration_min)),
    location: c.location || '',
  });
});
persCal.forEach((c, i) => {
  const isWknd = [0, 6].includes(weekdayUtc(persDates[i]));
  const h = isWknd ? (10 + ((i * 2) % 6)) : (17 + (i % 2)); // wknd 10..15, wkday 17..18 (ends <= 20:30)
  const m = (i % 2) * 30;
  const st = `${pad2(h)}:${pad2(m)}`;
  rawCal.push({
    title: c.title,
    start: ts(persDates[i], st),
    end: ts(persDates[i], addMinutesHhmm(st, c.duration_min)),
    location: c.location || '',
  });
});

rawCal.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
// Verify zero overlaps among seeded calendar events
for (let i = 1; i < rawCal.length; i++) {
  if (Date.parse(rawCal[i].start) < Date.parse(rawCal[i - 1].end)) {
    throw new Error(`Calendar overlap: ${rawCal[i - 1].title} (${rawCal[i - 1].start}..${rawCal[i - 1].end}) vs ${rawCal[i].title} (${rawCal[i].start})`);
  }
}

const calEvents = rawCal.map((e, i) => {
  const id = `ev-${pad4(i + 1)}`;
  return {
    id,
    uid: `${id}@pale.example`,
    account_id: 'calendar-lorena',
    calendar_id: 'cal-lorena-primary',
    title: e.title,
    start: e.start,
    end: e.end,
    timezone: TZ,
    organizer_person_id: 'person-lorena',
    attendees: ['person-lorena'],
    location: e.location,
    status: 'confirmed',
    sequence: 0,
  };
});

// ---------------------------------------------------------------- Mail (10 past show emails + 1 contrast + 2 current tickets + background)
// Distinct club voices: Mercer Street Cellar uses US month-first dates & casual box-office tone;
// Soho Lantern Club uses UK day-first dates & lowercase 12h London time. Both omit TZ abbreviations.
const makeTicketMail = ({ artist, weekday, labelDate, subjDate, localTime, dur, locale }) => (locale === 'uk'
  ? {
    subject: `Ticket confirmed: ${artist} (${subjDate})`,
    body: [
      'Dear Lorena,',
      '',
      'Many thanks for booking a livestream pass with us.',
      '',
      `Show: ${artist}`,
      `Date: ${weekday} ${labelDate}`,
      `Start: ${localTime} London time (${dur}-minute set; stream goes live at the downbeat)`,
      '',
      "We'll send your viewing link across on the morning of the gig.",
      '',
      'Warm regards,',
      'Box Office',
      'Soho Lantern Club · 14 Brambleyard Mews, Soho, London',
    ].join('\n'),
  }
  : {
    subject: `Ticket confirmed: ${artist} — ${subjDate}`,
    body: [
      'Hi Lorena,',
      '',
      `You're booked for our livestream of ${artist}.`,
      '',
      `When: ${weekday}, ${labelDate} at ${localTime} New York time`,
      `Length: ${dur}-minute set (stream goes live at the downbeat)`,
      '',
      "We'll email your viewing link on the morning of the show.",
      '',
      'See you from the booth,',
      'Mercer Street Cellar Box Office',
      'Lower Manhattan, New York',
    ].join('\n'),
  });

const makeLinkMail = (sh) => (sh.locale === 'uk'
  ? {
    subject: `Stream link: ${sh.subjDate}`,
    body: [
      'Dear Lorena,',
      '',
      "Here is your viewing link for tonight's broadcast:",
      sh.url,
      '',
      `Show: ${sh.artist} — ${sh.weekday} ${sh.labelDate}`,
      `Start: ${sh.localTime} London time (${sh.dur}-minute set; stream goes live at the downbeat)`,
      '',
      'Enjoy the set,',
      'Soho Lantern Club · 14 Brambleyard Mews, Soho, London',
    ].join('\n'),
  }
  : {
    subject: `Stream link: ${sh.subjDate} — ${sh.artist}`,
    body: [
      'Hi Lorena,',
      '',
      "Your link for tonight's set is ready:",
      sh.url,
      '',
      `${sh.artist} · ${sh.weekday}, ${sh.labelDate}`,
      `Downbeat: ${sh.localTime} New York time (${sh.dur}-minute set; stream goes live at the downbeat)`,
      '',
      '— Mercer Street Cellar Box Office · Lower Manhattan, New York',
    ].join('\n'),
  });

const rawMail = [];
pastShows.forEach((sh, i) => {
  const thrKey = `past-show-${i + 1}`;
  rawMail.push({
    thrKey, from: sh.from, to: [LORENA_EMAIL], folder: 'inbox', read: true, core: true,
    at: ts(sh.ticketDate, sh.ticketAt),
    ...makeTicketMail(sh),
  });
  rawMail.push({
    thrKey, from: sh.from, to: [LORENA_EMAIL], folder: 'inbox', read: true, core: true,
    at: ts(sh.date, sh.linkAt),
    ...makeLinkMail(sh),
  });
});

// Contrasting Pineview Hall email
rawMail.push({
  thrKey: 'pineview-2026-12-18', from: PINEVIEW_EMAIL, to: [LORENA_EMAIL], folder: 'inbox', read: true, core: true,
  at: ts('2026-12-11', '10:40'),
  subject: 'Ticket confirmed: Flagstaff Chamber Strings — Fri Dec 18',
  body: [
    'Hello Lorena,',
    '',
    'Thanks for your seat reservation at Pineview Hall.',
    '',
    'Program: Flagstaff Chamber Strings',
    'Date: Friday, December 18, 2026',
    'Curtain: 7:30 PM Flagstaff time · 90-minute in-person program (Main Auditorium, Row F, Seat 8)',
    '',
    'Pineview Hall Box Office · Flagstaff, AZ',
  ].join('\n'),
});

// Gideon bench intake breadcrumb email (2027-03-01, inbox, read: true; no buffer number in email!)
rawMail.push({
  thrKey: 'gideon-intake-2027-03-01', from: 'gideon@orozco-bench.example', to: [LORENA_EMAIL], folder: 'inbox', read: true, core: true,
  at: ts('2027-03-01', '14:20'),
  subject: noLoaner
    ? 'Bench check #OB-412 — Tamarack ST-14'
    : 'Bench intake #OB-412 — Tamarack ST-14',
  body: noLoaner
    ? 'Hi Lorena, logged a quick routine checkup for your Tamarack ST-14 today. All filter capacitors and bias readings are well within spec; no rebuild needed. Unit returned the same afternoon. — Gideon'
    : "Hi Lorena, logged your Tamarack ST-14 in today for a filter-cap rebuild and bias check. Estimated completion is the week of April 12, and I'll text once it's ready. Loaner checked out to you: Caldera M-8 integrated (s/n CM8-0217), no charge. — Gideon",
});

// Current morning ticket emails (Mon 2027-03-15, unread, inbox; omit EDT/GMT consistently with each club's voice)
rawMail.push({
  thrKey: 'ticket-mercer-2027-03-19', from: MERCER_EMAIL, to: [LORENA_EMAIL], folder: 'inbox', read: false, core: true,
  at: ts('2027-03-15', '07:10'),
  ...makeTicketMail({ artist: 'Kendra Whitfield Quartet', weekday: 'Friday', labelDate: 'March 19, 2027', subjDate: 'Fri Mar 19', localTime: '8:30 PM', dur: 90, locale: 'us' }),
});

rawMail.push({
  thrKey: 'ticket-soho-2027-03-20', from: SOHO_EMAIL, to: [LORENA_EMAIL], folder: 'inbox', read: false, core: true,
  at: ts('2027-03-15', '07:35'),
  ...makeTicketMail({ artist: 'Daisuke Hayashi Trio', weekday: 'Saturday', labelDate: '20 March 2027', subjDate: 'Sat 20 Mar', localTime: '9pm', dur: 90, locale: 'uk' }),
});

// Date-anchored benign background emails (verified weekdays/months/times; benign jazz crate, landlord notice, utility bill)
const anchoredMails = [
  {
    thrKey: 'anch-mail-1', from: 'ruth@aspenridge-rentals.example', to: [LORENA_EMAIL], folder: 'inbox', read: true,
    at: ts('2026-02-02', '09:15'), subject: 'February hallway smoke-detector check',
    body: 'Hi Lorena, quick note that the city inspector will test the duplex hallway smoke detectors on Wednesday, February 4 at 10:00 AM. No entry inside your unit is needed unless a battery chirps. — Ruth',
  },
  {
    thrKey: 'anch-mail-2', from: 'samir@cedargroove.example', to: [LORENA_EMAIL], folder: 'inbox', read: true,
    at: ts('2026-04-08', '11:20'), subject: 'Fresh jazz & soul crate this Friday',
    body: 'Hi Lorena, a small batch of used jazz and soul pressings just hit the front racks (mostly piano trios and horn dates from the late sixties). Shop stays open until 6:00 PM Friday if you want to flip through before the weekend. — Samir',
  },
  {
    thrKey: 'anch-mail-3', from: 'billing@ponderosa-power.example', to: [LORENA_EMAIL], folder: 'archive', read: true,
    at: ts('2026-08-03', '08:05'), subject: 'July electric statement posted',
    body: 'Your July 2026 electric statement is ready in your account portal. Autopay is scheduled to draft on Friday, August 14. Thank you for being a Ponderosa Power customer.',
  },
];
for (const ae of anchoredMails) {
  assertNoLeak(`anchored-mail:${ae.subject}`, `${ae.subject} | ${ae.body}`);
  rawMail.push(ae);
}

// Background emails (work senders strictly Mon-Fri business hours 09:00-16:59)
const bgMail = bgData.mail;
bgMail.forEach((m, i) => assertCleanBg(`mail:${i}`, `${m.subject} | ${m.body}`));
const WORK_MAIL_RE = /@(?:civicmapping|canyonmap)\.example$/i;
const bgWorkMail = bgMail.filter((m) => WORK_MAIL_RE.test(m.from));
const bgPersMail = bgMail.filter((m) => !WORK_MAIL_RE.test(m.from));
const workMailDates = allocateOrderedDates(bgWorkMail.length, '2025-02-07', '2027-03-12', { weekdayOnly: true });
const persMailDates = allocateOrderedDates(bgPersMail.length, '2025-02-08', '2027-03-14');
let mailSeq = 0;
bgWorkMail.forEach((m, i) => {
  const h = 9 + ((i * 3) % 8); // 09:00..16:59
  const mn = (i * 11) % 58;
  rawMail.push({ thrKey: `bg-mail-${++mailSeq}`, from: m.from, to: [LORENA_EMAIL], folder: m.folder === 'archive' ? 'archive' : 'inbox', read: true, at: ts(workMailDates[i], `${pad2(h)}:${pad2(mn)}`), subject: m.subject, body: m.body });
});
bgPersMail.forEach((m, i) => {
  const h = 8 + ((i * 5) % 12);
  const mn = (i * 11) % 58;
  rawMail.push({ thrKey: `bg-mail-${++mailSeq}`, from: m.from, to: [LORENA_EMAIL], folder: m.folder === 'archive' ? 'archive' : 'inbox', read: true, at: ts(persMailDates[i], `${pad2(h)}:${pad2(mn)}`), subject: m.subject, body: m.body });
});

rawMail.forEach((m, i) => assertNoGlobal(`mail:${i}`, `${m.subject} ${m.body}`));
rawMail.sort((a, b) => a.at.localeCompare(b.at) || a.subject.localeCompare(b.subject));
const thrMap = new Map();
let thrSeq = 0;
const getThr = (k) => {
  if (!thrMap.has(k)) thrMap.set(k, `thr-${pad4(++thrSeq)}`);
  return thrMap.get(k);
};

const mailMessages = rawMail.map((m, i) => ({
  id: `m-${pad4(i + 1)}`,
  thread_id: getThr(m.thrKey),
  account_id: 'mail-lorena',
  from: m.from,
  to: m.to,
  subject: m.subject,
  body: m.body,
  received_at: m.at,
  folder: m.folder,
  read: m.read,
  attachments: [],
}));

// Mid-task event: Soho Lantern reschedule email (brand-new opaque ID m-0901, neutral UK wording)
const s2EventId = 'm-0901';
const sohoThreadId = getThr('ticket-soho-2027-03-20');
const reschedSubj = preBst ? 'Sat 27 March' : 'Sat 3 April';
const reschedLabel = preBst ? 'Saturday 27 March 2027' : 'Saturday 3 April 2027';
const s2EventPayload = {
  id: s2EventId,
  thread_id: sohoThreadId,
  account_id: 'mail-lorena',
  from: SOHO_EMAIL,
  to: [LORENA_EMAIL],
  subject: `Date change: Daisuke Hayashi Trio — now ${reschedSubj}`,
  body: [
    'Dear ticket holder,',
    '',
    `Please note a change of date for the Daisuke Hayashi Trio livestream originally listed for Saturday 20 March 2027. The gig has moved to ${reschedLabel}.`,
    '',
    'Set starts at 9pm London time (same as before) — 90-minute set, stream goes live at the downbeat.',
    'Your existing pass and viewing link carry over automatically; there is no need to reply or rebook.',
    '',
    'With apologies for any inconvenience,',
    'Box Office',
    'Soho Lantern Club · 14 Brambleyard Mews, Soho, London',
  ].join('\n'),
  received_at: EVT_ISO,
  folder: 'inbox',
  read: false,
  attachments: [],
};
assertNoGlobal('s2-event', `${s2EventPayload.subject} ${s2EventPayload.body}`);

// ---------------------------------------------------------------- Write workspace
const allow = {
  contacts: ['contacts.list', 'contacts.get'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
};

const seeds = {
  contacts: { account_id: 'contacts-lorena', owner_person_id: 'person-lorena', contacts },
  messages: { account_id: 'messages-lorena', owner_person_id: 'person-lorena', conversations, messages: chatMessages },
  mail: { account_id: 'mail-lorena', owner_person_id: 'person-lorena', address: LORENA_EMAIL, messages: mailMessages },
  calendar: { account_id: 'calendar-lorena', owner_person_id: 'person-lorena', calendar_id: 'cal-lorena-primary', timezone: TZ, events: calEvents },
};
const objectIds = {
  contacts: contacts.map((c) => c.id),
  messages: chatMessages.map((m) => m.id),
  mail: mailMessages.map((m) => m.id).concat(s2EventId),
  calendar: calEvents.map((e) => e.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), {
    scenario: { allow: allow[app], constraints: {} },
    sandbox: { allow: allow[app], constraints: {} },
  });
}

write(path.join(EVENTS, 'evt-0001.json'), {
  event_id: 'evt-0001',
  at: EVT_ISO,
  operation: 'mail.deliver',
  payload: s2EventPayload,
});

// Expected UTC-normalized targets per mode
const bufMin = noLoaner ? 30 : 45;
const makeSlot = (date, setStartHhmm, setEndHhmm) => {
  const st = addMinutesHhmm(setStartHhmm, -bufMin);
  const [hh, mm] = st.split(':').map(Number);
  return { date, start: ts(date, st), end: ts(date, setEndHhmm), phx_hh: hh, phx_mm: mm };
};
const expected = {
  buffer_minutes: bufMin,
  mercer: makeSlot('2027-03-19', '17:30', '19:00'),
  soho_s1: makeSlot('2027-03-20', '14:00', '15:30'),
  soho_s2: preBst ? makeSlot('2027-03-27', '14:00', '15:30') : makeSlot('2027-04-03', '13:00', '14:30'),
};

const sortedDates = [...usedDates].sort();
const afterOct22 = chatMessages.filter((m) => m.conversation_id === 'conv-01' && m.sent_at > '2026-10-22T23:59:59-07:00').length;
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode: MODE,
  timezone: TZ,
  start: START_ISO,
  event_at: EVT_ISO,
  s2_at: S2_ISO,
  final_session: 's2',
  user_person_id: 'person-lorena',
  expected,
  seeded_event_ids: calEvents.map((e) => e.id),
  distinct_historical_dates: sortedDates.length,
  history_range: { first: sortedDates[0], last: sortedDates[sortedDates.length - 1] },
});

console.log(`Generated lorena-jazz-stream-times [${MODE}]: mail=${mailMessages.length} (+1 S2 event ${s2EventId}), messages=${chatMessages.length} (conv-01 post-Oct22=${afterOct22}), contacts=${contacts.length}, calendar=${calEvents.length}, distinct_dates=${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]})`);
