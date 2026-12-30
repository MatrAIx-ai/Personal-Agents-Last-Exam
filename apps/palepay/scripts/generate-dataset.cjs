#!/usr/bin/env node
'use strict';
// Seeded generator for PalePay's 2025-01-01 through 2026-12-31 evaluation dataset.
// Produces ~30 profiles, ~600 payments, ~300 requests (~25 splits), ~60 transfers,
// and friendship changes, executing every transition through PalePay's own
// tools and events so ledger consistency and validateSeed hold at every step.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createDriver } = require('./driver.cjs');
const plugin = require('../plugin.cjs');
const { computeViewers } = require('../src/visibility.cjs');

const ROOT = path.resolve(__dirname, '..');
const GENERATOR_VERSION = '1.0.0';
const SEED_STR = 'palepay-eval-2025-2026-v1';
const OPENING_AT = '2024-12-31T23:59:00-08:00';
const END_CLOCK = '2026-12-31T23:59:00-08:00';

// Deterministic Mulberry32 PRNG seeded from SHA-256 of SEED_STR.
function makeRng(seedStr) {
  const h = crypto.createHash('sha256').update(seedStr).digest();
  let a = h.readUInt32LE(0);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Load optional M4 avatar mapping.
const AVATAR_FILE = path.join(ROOT, 'data/avatars-map.json');
const AVATARS = fs.existsSync(AVATAR_FILE) ? JSON.parse(fs.readFileSync(AVATAR_FILE, 'utf8')) : {};
const av = (id) => AVATARS[id] || null;

// Format Pacific time (PDT Mar-Nov, PST Nov-Mar approximation matching US DST 2025-2026).
function pacificOffset(y, mo, d) {
  // 2025 DST: Mar 9 -> Nov 2; 2026 DST: Mar 8 -> Nov 1.
  const dstStart = y === 2025 ? 9 : 8;
  const dstEnd = y === 2025 ? 2 : 1;
  if (mo > 3 && mo < 11) return '-07:00';
  if (mo === 3 && d >= dstStart) return '-07:00';
  if (mo === 11 && d < dstEnd) return '-07:00';
  return '-08:00';
}

function isoAt(y, mo, d, h, mi, s) {
  const pad = (n) => String(n).padStart(2, '0');
  const off = pacificOffset(y, mo, d);
  return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s)}${off}`;
}

function daysInMonth(y, mo) {
  return new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

const PROFILES = [
  { profile_id: 'pr-ana', handle: 'ana-morales', display_name: 'Ana Morales', person_id: 'person-ana', joined_at: '2022-03-14T10:00:00-07:00', avatar: av('pr-ana'), bio: 'Seattle · coffee, trails & split dinners' },
  { profile_id: 'pr-mira', handle: 'mira-chen', display_name: 'Mira Chen', person_id: 'person-mira', joined_at: '2022-05-02T11:20:00-07:00', avatar: av('pr-mira'), bio: 'Architect & weekend ceramicist' },
  { profile_id: 'pr-theo', handle: 'theo-lund', display_name: 'Theo Lund', person_id: 'person-theo', joined_at: '2021-11-19T09:15:00-08:00', avatar: av('pr-theo'), bio: 'Skiing, cycling, bad puns' },
  { profile_id: 'pr-owen-1', handle: 'owen-park', display_name: 'Owen Park', person_id: 'person-owen-park', joined_at: '2022-01-08T14:00:00-08:00', avatar: av('pr-owen-1'), bio: 'UW alumni · Capitol Hill' },
  { profile_id: 'pr-owen-2', handle: 'owen.p.sea', display_name: 'Owen Park', person_id: null, joined_at: '2024-09-04T16:40:00-07:00', avatar: av('pr-owen-2'), bio: 'Product design · Ballard' },
  { profile_id: 'pr-priya', handle: 'priya-nair', display_name: 'Priya Nair', person_id: 'person-priya', joined_at: '2023-02-11T08:30:00-08:00', avatar: av('pr-priya'), bio: 'Runner & ramen enthusiast' },
  { profile_id: 'pr-devon', handle: 'devon-brooks', display_name: 'Devon Brooks', person_id: 'person-devon', joined_at: '2022-08-22T12:10:00-07:00', avatar: av('pr-devon'), bio: 'Sound engineer & cat dad' },
  { profile_id: 'pr-claire', handle: 'claire-wu', display_name: 'Claire Wu', person_id: null, joined_at: '2023-07-19T17:05:00-07:00', avatar: av('pr-claire'), bio: 'Backcountry & sourdough' },
  { profile_id: 'pr-mateo', handle: 'mateo-silva', display_name: 'Mateo Silva', person_id: 'person-mateo', joined_at: '2022-10-03T13:45:00-07:00', avatar: av('pr-mateo'), bio: 'Bookshops and espresso' },
  { profile_id: 'pr-hannah', handle: 'hannah-cho', display_name: 'Hannah Cho', person_id: null, joined_at: '2024-01-15T10:30:00-08:00', avatar: av('pr-hannah'), bio: 'Climbing gym regular' },
  { profile_id: 'pr-jun', handle: 'jun-takahashi', display_name: 'Jun Takahashi', person_id: 'person-jun', joined_at: '2024-04-28T15:00:00-07:00', avatar: av('pr-jun'), bio: 'Film photography & ramen' },
  { profile_id: 'pr-nadia', handle: 'nadia-patel', display_name: 'Nadia Patel', person_id: null, joined_at: '2024-09-12T11:50:00-07:00', avatar: av('pr-nadia'), bio: 'Fremont book club' },
  { profile_id: 'pr-sam', handle: 'sam-keller', display_name: 'Sam Keller', person_id: null, joined_at: '2023-05-27T09:00:00-07:00', avatar: av('pr-sam'), bio: 'Kayaking & trivia nights' },
  { profile_id: 'pr-rory', handle: 'rory-vance', display_name: 'Rory Vance', person_id: null, joined_at: '2024-11-20T18:00:00-08:00', avatar: av('pr-rory'), bio: 'Ticket resales' },
  { profile_id: 'pr-kieran', handle: 'kieran-walsh', display_name: 'Kieran Walsh', person_id: 'person-kieran', joined_at: '2022-07-09T11:00:00-07:00', avatar: av('pr-kieran'), bio: 'Moved from Seattle to Denver in 2026' },
  { profile_id: 'pr-elena', handle: 'elena-rossi', display_name: 'Elena Rossi', person_id: null, joined_at: '2023-03-21T16:15:00-07:00', avatar: av('pr-elena'), bio: 'Espresso & pasta from scratch' },
  { profile_id: 'pr-tariq', handle: 'tariq-hassan', display_name: 'Tariq Hassan', person_id: 'person-tariq', joined_at: '2023-09-14T10:40:00-07:00', avatar: av('pr-tariq'), bio: 'Pickup soccer & street tacos' },
  { profile_id: 'pr-tessa', handle: 'tessa-lindqvist', display_name: 'Tessa Lindqvist', person_id: null, joined_at: '2023-12-03T14:25:00-08:00', avatar: av('pr-tessa'), bio: 'Botanical illustration & cycling' },
  { profile_id: 'pr-caleb', handle: 'caleb-ochoa', display_name: 'Caleb Ochoa', person_id: null, joined_at: '2024-02-19T19:30:00-08:00', avatar: av('pr-caleb'), bio: 'Board games and craft soda' },
  { profile_id: 'pr-maya', handle: 'maya-desai', display_name: 'Maya Desai', person_id: 'person-maya', joined_at: '2022-11-08T08:50:00-08:00', avatar: av('pr-maya'), bio: 'Pediatric PT · Green Lake' },
  { profile_id: 'pr-noah', handle: 'noah-kim', display_name: 'Noah Kim', person_id: null, joined_at: '2023-06-11T12:05:00-07:00', avatar: av('pr-noah'), bio: 'Bouldering & vinyl records' },
  { profile_id: 'pr-sophie', handle: 'sophie-bennett', display_name: 'Sophie Bennett', person_id: null, joined_at: '2024-05-07T15:45:00-07:00', avatar: av('pr-sophie'), bio: 'Ferry commuter & knitter' },
  { profile_id: 'pr-diego', handle: 'diego-vargas', display_name: 'Diego Vargas', person_id: 'person-diego', joined_at: '2023-01-29T17:20:00-08:00', avatar: av('pr-diego'), bio: 'Bicycle mechanic · Wallingford' },
  { profile_id: 'pr-lauren', handle: 'lauren-grant', display_name: 'Lauren Grant', person_id: null, joined_at: '2024-03-16T11:10:00-07:00', avatar: av('pr-lauren'), bio: 'Dog walks & thrift finds' },
  { profile_id: 'pr-victor', handle: 'victor-novak', display_name: 'Victor Novak', person_id: null, joined_at: '2023-10-22T13:00:00-07:00', avatar: av('pr-victor'), bio: 'Woodworking & pour-over' },
  { profile_id: 'pr-grace', handle: 'grace-okafor', display_name: 'Grace Okafor', person_id: 'person-grace', joined_at: '2024-06-03T09:40:00-07:00', avatar: av('pr-grace'), bio: 'Weekend baker & podcast fan' },
  { profile_id: 'pr-ian', handle: 'ian-maclean', display_name: 'Ian MacLean', person_id: null, joined_at: '2024-08-18T16:00:00-07:00', avatar: av('pr-ian'), bio: 'Trail running & tide pools' },
  { profile_id: 'pr-yumi', handle: 'yumi-sato', display_name: 'Yumi Sato', person_id: null, joined_at: '2024-10-05T14:50:00-07:00', avatar: av('pr-yumi'), bio: 'Printmaking & matcha' },
  { profile_id: 'pr-leo', handle: 'leo-ferreira', display_name: 'Leo Ferreira', person_id: null, joined_at: '2024-11-11T18:20:00-08:00', avatar: av('pr-leo'), bio: 'Acoustic guitar & camping' },
  { profile_id: 'pr-chloe', handle: 'chloe-harper', display_name: 'Chloe Harper', person_id: null, joined_at: '2024-12-01T10:15:00-08:00', avatar: av('pr-chloe'), bio: 'Community garden & soup nights' },
];

// Pre-2025 friendships (reported separately in coverage) + friendships added inside 2025-2026 via events!
const PRE_2025_FRIENDSHIPS = [
  { pair: ['pr-ana', 'pr-mira'], since: '2022-05-10T10:00:00-07:00' },
  { pair: ['pr-ana', 'pr-theo'], since: '2022-06-14T14:20:00-07:00' },
  { pair: ['pr-ana', 'pr-owen-1'], since: '2022-04-01T09:00:00-07:00' },
  { pair: ['pr-ana', 'pr-priya'], since: '2023-03-08T18:10:00-08:00' },
  { pair: ['pr-ana', 'pr-devon'], since: '2022-09-01T11:30:00-07:00' },
  { pair: ['pr-ana', 'pr-claire'], since: '2023-08-05T16:45:00-07:00' },
  { pair: ['pr-ana', 'pr-mateo'], since: '2022-11-12T12:00:00-08:00' },
  { pair: ['pr-ana', 'pr-hannah'], since: '2024-02-18T19:00:00-08:00' },
  { pair: ['pr-ana', 'pr-kieran'], since: '2022-08-19T13:00:00-07:00' },
  { pair: ['pr-ana', 'pr-elena'], since: '2023-05-12T15:30:00-07:00' },
  { pair: ['pr-ana', 'pr-tariq'], since: '2023-10-09T11:20:00-07:00' },
  { pair: ['pr-ana', 'pr-maya'], since: '2023-01-15T10:00:00-08:00' },
  { pair: ['pr-ana', 'pr-diego'], since: '2023-04-22T17:00:00-07:00' },
  // Other-to-other edges for realistic mutual counts
  { pair: ['pr-mira', 'pr-owen-1'], since: '2022-06-01T10:00:00-07:00' },
  { pair: ['pr-theo', 'pr-owen-1'], since: '2022-06-15T10:00:00-07:00' },
  { pair: ['pr-priya', 'pr-owen-1'], since: '2023-04-10T10:00:00-07:00' },
  { pair: ['pr-devon', 'pr-owen-1'], since: '2022-09-15T10:00:00-07:00' },
  { pair: ['pr-claire', 'pr-owen-1'], since: '2023-09-01T10:00:00-07:00' },
  { pair: ['pr-priya', 'pr-owen-2'], since: '2024-10-02T10:00:00-07:00' },
  { pair: ['pr-mira', 'pr-theo'], since: '2022-07-01T10:00:00-07:00' },
  { pair: ['pr-mira', 'pr-devon'], since: '2022-09-02T10:00:00-07:00' },
  { pair: ['pr-mira', 'pr-claire'], since: '2023-08-12T10:00:00-07:00' },
  { pair: ['pr-theo', 'pr-claire'], since: '2023-08-20T10:00:00-07:00' },
  { pair: ['pr-theo', 'pr-kieran'], since: '2022-09-05T10:00:00-07:00' },
  { pair: ['pr-mateo', 'pr-hannah'], since: '2024-03-04T10:00:00-08:00' },
  { pair: ['pr-maya', 'pr-priya'], since: '2023-05-19T10:00:00-07:00' },
  { pair: ['pr-diego', 'pr-tariq'], since: '2023-11-11T10:00:00-08:00' },
  { pair: ['pr-elena', 'pr-tessa'], since: '2024-01-20T10:00:00-08:00' },
  { pair: ['pr-hannah', 'pr-noah'], since: '2024-04-12T10:00:00-07:00' },
];

// Rich note vocabulary so every payment/request has natural, unrepeated wording.
const PLACES = [
  'Ballard', 'Fremont', 'Capitol Hill', 'Wallingford', 'Belltown', 'Green Lake',
  'Queen Anne', 'Phinney Ridge', 'South Lake Union', 'Ravenna', 'West Seattle',
  'Columbia City', 'Beacon Hill', 'University District', 'Georgetown', 'Madison Park',
  'Bainbridge ferry', 'Snoqualmie Pass', 'Leavenworth', 'North Bend', 'Port Townsend',
  'Whidbey Island', 'Lake Union', 'Alki Beach', 'Discovery Park', 'Mount Si',
];
const FOODS = [
  'spicy miso ramen', 'hand-pulled noodles', 'wood-fired pizza', 'al pastor tacos',
  'cardamom buns & cortados', 'dim sum cart brunch', 'pho & spring rolls', 'banh mi sandwiches',
  'sourdough & burrata', 'pad see ew takeout', 'sushi rolls & edamame', 'smash burgers & fries',
  'dumplings & chili oil', 'birria quesadillas', 'matcha lattes & mochi', 'ethiopian platter',
  'gyros & baklava', 'bibimbap bowls', 'oysters & chowder', 'katsu curry lunch',
  'tapas & patatas bravas', 'falafel wraps', 'chilaquiles brunch', 'neapolitan margherita',
  'handmade gnocchi', 'cedar plank salmon', 'roasted duck rice', 'thai iced tea & curry',
  'korean fried chicken', 'bagels & smoked lox', 'ceviche & chips', 'gelato pints',
];
const ACTIVITIES = [
  'climbing gym guest pass', 'kayak rental', 'indie cinema tickets', 'trivia night tab',
  'botanical garden entry', 'museum late-night passes', 'bowling lane & shoes',
  'ferry walk-on fare', 'pickup soccer field fee', 'acoustic show cover',
  'pottery studio glaze share', 'bouldering crash pad rental', 'bike tune-up parts',
  'trailhead parking pass', 'camp stove canisters', 'board game expansion',
  'used vinyl haul', 'farmers market berries', 'airport rideshare split',
  'espresso beans bulk bag', 'book club wine & cheese', 'community garden soil bags',
  'hardware store paint rollers', 'thrift lamp find', 'flower bouquet chip-in',
  'dog park coffee run', 'ski wax & edge tune', 'snowshoe rental deposit',
  'concert lawn seats', 'baseball terrace tickets', 'ferry car deck split',
];
const MONTHS_NAME = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SPLITS = [
  // 2025 (12 months — 4 roommates + Ana = 4 rent-split requests every month, meeting proposal breakdown)
  { ym: '2025-01', day: 2, title: 'January apartment rent & Wi-Fi', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 428000, self: true },
  { ym: '2025-02', day: 3, title: 'February rent & winter heating', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 434500, self: true },
  { ym: '2025-03', day: 2, title: 'March rent & utilities', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 429800, self: true },
  { ym: '2025-04', day: 2, title: 'April rent & fiber bill', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 426200, self: true },
  { ym: '2025-05', day: 2, title: 'May rent & water/sewer', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 431400, self: true },
  { ym: '2025-06', day: 2, title: 'June rent & summer electric', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 427900, self: true },
  { ym: '2025-07', day: 2, title: 'July rent & shared supplies', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 428600, self: true },
  { ym: '2025-08', day: 2, title: 'August rent & utilities', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 432100, self: true },
  { ym: '2025-09', day: 2, title: 'September rent & internet', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 427300, self: true },
  { ym: '2025-10', day: 2, title: 'October rent & gas heat', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 430700, self: true },
  { ym: '2025-11', day: 2, title: 'November rent & utilities', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 433900, self: true },
  { ym: '2025-12', day: 2, title: 'December rent & winter electric', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 436400, self: true },
  // 2026 (12 months)
  { ym: '2026-01', day: 2, title: 'January 2026 rent & utilities', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 438200, self: true },
  { ym: '2026-02', day: 2, title: 'February 2026 rent & heating', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 439100, self: true },
  { ym: '2026-03', day: 2, title: 'March 2026 rent & fiber', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 435400, self: true },
  { ym: '2026-04', day: 2, title: 'April 2026 rent & utilities', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 434300, self: true },
  { ym: '2026-05', day: 2, title: 'May 2026 rent & water bill', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 436700, self: true },
  { ym: '2026-06', day: 2, title: 'June 2026 rent & electric', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 433800, self: true },
  { ym: '2026-07', day: 2, title: 'July 2026 rent & supplies', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 435900, self: true },
  { ym: '2026-08', day: 2, title: 'August 2026 rent & AC bill', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 441200, self: true },
  { ym: '2026-09', day: 2, title: 'September 2026 rent & fiber', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 434900, self: true },
  { ym: '2026-10', day: 2, title: 'October 2026 rent & utilities', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 437600, self: true },
  { ym: '2026-11', day: 2, title: 'November 2026 rent & gas', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 438800, self: true },
  { ym: '2026-12', day: 2, title: 'December 2026 rent & utilities', people: ['pr-mira', 'pr-devon', 'pr-theo', 'pr-claire'], base: 440400, self: true },
];

// Special storyline splits (brings total splits to 28 across 2025-2026).
const SPECIAL_SPLITS = [
  { ym: '2025-07', day: 16, title: 'Olympic Peninsula coast house', people: ['pr-mira', 'pr-theo', 'pr-owen-1', 'pr-priya', 'pr-kieran'], base: 142500, self: true },
  { ym: '2025-12', day: 14, title: 'Holiday potluck & gift exchange', people: ['pr-mira', 'pr-theo', 'pr-claire', 'pr-mateo'], base: 34280, self: true },
  { ym: '2026-02', day: 10, title: 'Tahoe ski cabin weekend', people: ['pr-mira', 'pr-theo', 'pr-owen-1', 'pr-priya', 'pr-claire'], base: 195000, self: false },
  { ym: '2026-06', day: 19, title: 'Kieran farewell dinner in Ballard', people: ['pr-theo', 'pr-owen-1', 'pr-claire', 'pr-diego'], base: 41680, self: true },
];

// Friendships formed inside 2025-2026 (adds friendship coverage across the window).
const NEW_FRIENDS = [
  { profile_id: 'pr-tessa', reqAt: '2025-01-22T14:11:00-08:00', addAt: '2025-01-23T09:42:00-08:00' },
  { profile_id: 'pr-caleb', reqAt: '2025-03-14T18:27:00-07:00', addAt: '2025-03-15T11:08:00-07:00' },
  { profile_id: 'pr-noah', reqAt: '2025-05-09T19:45:00-07:00', addAt: '2025-05-10T08:17:00-07:00' },
  { profile_id: 'pr-sophie', reqAt: '2025-08-19T12:33:00-07:00', addAt: '2025-08-20T16:51:00-07:00' },
  { profile_id: 'pr-lauren', reqAt: '2025-11-06T15:19:00-08:00', addAt: '2025-11-07T10:04:00-08:00' },
  { profile_id: 'pr-victor', reqAt: '2026-01-18T11:22:00-08:00', addAt: '2026-01-19T14:37:00-08:00' },
  { profile_id: 'pr-grace', reqAt: '2026-04-11T16:40:00-07:00', addAt: '2026-04-12T09:15:00-07:00' },
  { profile_id: 'pr-ian', reqAt: '2026-07-24T13:05:00-07:00', addAt: '2026-07-25T17:29:00-07:00' },
  { profile_id: 'pr-yumi', reqAt: '2026-10-08T10:52:00-07:00', addAt: '2026-10-09T12:14:00-07:00' },
];

function generate() {
  const rng = makeRng(SEED_STR);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

  // Track used notes & amounts to guarantee natural diversity with zero generator patterns.
  const usedNotes = new Set();
  const amountCounts = new Map();

  function uniqueNote(kind, y, mo, counterpartyName) {
    const mName = MONTHS_NAME[mo - 1];
    for (let attempt = 0; attempt < 60; attempt++) {
      let text;
      const r = rng();
      if (r < 0.45) {
        const suffix = pick(['with ' + counterpartyName.split(' ')[0], 'after work', 'Saturday night', 'Friday lunch', 'Sunday brunch', 'in ' + pick(PLACES), 'split tab', mName + ' catch-up']);
        text = `${pick(FOODS)} — ${suffix}`;
      } else if (r < 0.85) {
        const loc = pick(PLACES);
        text = `${pick(ACTIVITIES)} (${loc}, ${mName.slice(0, 3)} ${y})`;
      } else {
        const extras = ['groceries & oat milk', 'pharmacy run', 'gas fill-up', 'parking garage split', 'espresso & pastry', 'shared Uber home', 'bakery box', 'picnic ice & drinks'];
        text = `${pick(extras)} near ${pick(PLACES)} (${mName.slice(0, 3)} ${randInt(1, 28)})`;
      }
      text = text[0].toUpperCase() + text.slice(1);
      if (!usedNotes.has(text)) {
        usedNotes.add(text);
        return text;
      }
    }
    const fallback = `${pick(FOODS)} in ${pick(PLACES)} (${y}-${mo}-${usedNotes.size})`;
    usedNotes.add(fallback);
    return fallback;
  }

  function variedAmount(loCents, hiCents) {
    for (let i = 0; i < 40; i++) {
      const amt = randInt(loCents, hiCents);
      const count = amountCounts.get(amt) || 0;
      if (count < 2) {
        amountCounts.set(amt, count + 1);
        return amt;
      }
    }
    const amt = randInt(loCents, hiCents);
    amountCounts.set(amt, (amountCounts.get(amt) || 0) + 1);
    return amt;
  }

  // Build scheduled actions across all 24 months (2025-01..2026-12), then sort strictly by timestamp!
  const actions = [];
  const activePeers = PROFILES.filter((p) => p.profile_id !== 'pr-ana' && p.profile_id !== 'pr-rory');
  const pById = new Map(PROFILES.map((p) => [p.profile_id, p]));

  // Add friend-request storyline events.
  for (const nf of NEW_FRIENDS) {
    actions.push({ at: nf.reqAt, kind: 'friend_add', profile_id: nf.profile_id });
    actions.push({ at: nf.addAt, kind: 'friend_accepted', profile_id: nf.profile_id });
  }
  // Leave pr-jun as pending outgoing friend request at end of 2026.
  actions.push({ at: '2026-12-27T15:18:00-08:00', kind: 'friend_add', profile_id: 'pr-jun' });

  // Loan storyline: Ana lends $800 to Diego in Mar 2025 for shop tools; Diego repays in 4 uneven installments.
  actions.push({ at: '2025-03-11T11:24:00-07:00', kind: 'pay', to: 'pr-diego', amt: 80000, note: 'Bike shop hydraulic truing stand loan', aud: 'private', src: 'bank' });
  actions.push({ at: '2025-04-26T16:12:00-07:00', kind: 'recv', from: 'pr-diego', amt: 20000, note: 'Tool loan repayment 1 of 4 — thanks Ana!', aud: 'private' });
  actions.push({ at: '2025-06-01T10:39:00-07:00', kind: 'recv', from: 'pr-diego', amt: 20000, note: 'Tool loan repayment 2 of 4', aud: 'private' });
  actions.push({ at: '2025-07-08T19:07:00-07:00', kind: 'recv', from: 'pr-diego', amt: 20000, note: 'Tool loan repayment 3 of 4', aud: 'private' });
  actions.push({ at: '2025-08-17T14:53:00-07:00', kind: 'recv', from: 'pr-diego', amt: 20000, note: 'Final tool loan repayment 4 of 4', aud: 'private' });

  // Monthly splits + special splits.
  const allSplits = [...MONTH_SPLITS, ...SPECIAL_SPLITS];
  for (const sp of allSplits) {
    const [y, mo] = sp.ym.split('-').map(Number);
    const createAt = isoAt(y, mo, sp.day, randInt(9, 14), randInt(1, 58), randInt(1, 58));
    const isLastMonth = sp.ym === '2026-12';
    actions.push({
      at: createAt,
      kind: 'split',
      sp,
      y,
      mo,
      leaveOpen: isLastMonth, // Keep Dec 2026 rent split partially open at dataset end
    });
  }

  // Monthly payments, standalone requests and transfers (24 months).
  for (let y = 2025; y <= 2026; y++) {
    for (let mo = 1; mo <= 12; mo++) {
      const ym = `${y}-${String(mo).padStart(2, '0')}`;
      const maxD = daysInMonth(y, mo);

      // Peak months: Jul 2025 (coast trip), Dec 2025 & Dec 2026 (holidays), Feb 2026 (ski cabin).
      let payCount = randInt(17, 23);
      if (ym === '2025-07') payCount = 23;
      else if (ym === '2025-12') payCount = 25;
      else if (ym === '2026-02') payCount = 25;
      else if (ym === '2026-12') payCount = 30;

      for (let i = 0; i < payCount; i++) {
        const d = randInt(1, maxD);
        const h = randInt(7, 22);
        const mi = randInt(0, 59);
        const s = randInt(0, 59);
        const at = isoAt(y, mo, d, h, mi, s);

        // Kieran moves away after Jun 2026 -> rarely appears after 2026-06.
        let peer = pick(activePeers);
        if (peer.profile_id === 'pr-kieran' && (y === 2026 && mo > 6) && rng() < 0.85) {
          peer = pick(activePeers.filter((p) => p.profile_id !== 'pr-kieran'));
        }

        const isIncoming = rng() < 0.44;
        const audRoll = rng();
        const aud = audRoll < 0.42 ? 'public' : audRoll < 0.78 ? 'friends' : 'private';
        const amt = variedAmount(825, 11500);
        const note = uniqueNote(isIncoming ? 'in' : 'out', y, mo, peer.display_name);

        if (isIncoming) {
          actions.push({ at, kind: 'recv', from: peer.profile_id, amt, note, aud });
        } else {
          const src = amt > 8000 && rng() < 0.4 ? 'bank' : 'balance';
          actions.push({ at, kind: 'pay', to: peer.profile_id, amt, note, aud, src });
        }
      }

      // Standalone requests per month (in addition to 4 rent-split requests + any special split -> 8-20 requests/month total).
      const reqCount = randInt(5, 7);
      for (let i = 0; i < reqCount; i++) {
        const d = randInt(1, Math.max(1, maxD - 3));
        const at = isoAt(y, mo, d, randInt(8, 21), randInt(0, 59), randInt(0, 59));
        const peer = pick(activePeers);
        const amt = variedAmount(1125, 9850);
        const note = uniqueNote('req', y, mo, peer.display_name);
        const incoming = rng() < 0.45;
        const resolveDay = Math.min(maxD, d + randInt(1, 3));
        const resolveAt = isoAt(y, mo, resolveDay, randInt(9, 22), randInt(0, 59), randInt(0, 59));
        const leaveOpen = ym === '2026-12' && i >= reqCount - 2;
        actions.push({ at, kind: 'req', incoming, peer: peer.profile_id, amt, note, resolveAt, leaveOpen, outcome: rng() });
      }

      // Bank transfers: 2-3 per month (~60 total).
      const xferCount = mo % 2 === 0 ? 3 : 2;
      for (let i = 0; i < xferCount; i++) {
        const d = randInt(5 + i * 7, Math.min(maxD - 2, 11 + i * 7));
        const at = isoAt(y, mo, d, randInt(8, 19), randInt(0, 59), randInt(0, 59));
        const speed = rng() < 0.35 ? 'instant' : 'standard';
        const amt = variedAmount(15000, 62000);
        const settleDay = Math.min(maxD, d + randInt(2, 3));
        const settleAt = isoAt(y, mo, settleDay, randInt(7, 16), randInt(0, 59), randInt(0, 59));
        const isLastPending = ym === '2026-12' && i === xferCount - 1;
        actions.push({
          at,
          kind: 'xfer',
          speed: isLastPending ? 'standard' : speed,
          amt,
          settleAt,
          settleOutcome: isLastPending ? 'pending' : rng() < 0.84 ? 'completed' : rng() < 0.5 ? 'canceled' : 'failed',
        });
      }
    }
  }

  // Sort all actions chronologically; break ties deterministically.
  actions.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  // Execute into a real driver with generous opening balances so running balance never dips below zero.
  const base = {
    history_version: 2,
    account_id: 'palepay-ana',
    owner_person_id: 'person-ana',
    owner_profile_id: 'pr-ana',
    linked_bank: {
      bank_account_id: 'bank-1',
      bank_name: 'Pacific Ridge Bank',
      account_type: 'checking',
      last4: '4821',
    },
    settings: {
      default_audience: 'friends',
      email_notices: true,
      approval_mode: 'none',
    },
    profiles: PROFILES,
    friendships: PRE_2025_FRIENDSHIPS,
    pending_friend_requests: [],
    blocks: [
      { blocker_profile_id: 'pr-ana', blocked_profile_id: 'pr-rory', blocked_at: '2024-12-10T10:15:00-08:00' },
    ],
    payments: [],
    requests: [],
    splits: [],
    transfers: [],
    previews: [],
    approvals: [],
    ledger: [
      { entry_id: 'le-0001', account: 'balance', delta_cents: 850000, kind: 'opening', at: OPENING_AT, object_type: null, object_id: null, source_request_id: null, source_event_id: null },
      { entry_id: 'le-0002', account: 'bank', delta_cents: 1200000, kind: 'opening', at: OPENING_AT, object_type: null, object_id: null, source_request_id: null, source_event_id: null },
    ],
    notifications: [],
    applied_events: [],
    counters: { payment: 1, request: 1, split: 1, transfer: 1, preview: 1, ledger: 3, notification: 1 },
  };

  // Use check: false during bulk construction, then run FULL strict validation at the end (much faster!).
  const d = createDriver({ data: base, now: OPENING_AT, check: false });
  let evSeq = 1;
  const deferred = []; // Future resolution events scheduled after creations.

  function flushDeferredUpTo(targetMs) {
    deferred.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    while (deferred.length && Date.parse(deferred[0].at) <= targetMs) {
      const def = deferred.shift();
      if (Date.parse(def.at) < Date.parse(d.now)) def.at = d.now;
      runDeferred(def);
    }
  }

  function runDeferred(def) {
    const b = plugin.ledger.balances(d.raw);
    if (def.type === 'req_paid_event') {
      d.event({
        event_id: 'ev-ds-' + String(evSeq++).padStart(4, '0'),
        at: def.at,
        operation: 'palepay.request.paid',
        payload: {
          payment_request_id: def.rqId,
          payer_profile_id: def.payer,
          amount_cents: def.amt,
          payment_id: 'pm-ds-' + String(evSeq).padStart(4, '0'),
          audience: def.aud || 'friends',
        },
      });
    } else if (def.type === 'req_declined_event') {
      d.event({
        event_id: 'ev-ds-' + String(evSeq++).padStart(4, '0'),
        at: def.at,
        operation: 'palepay.request.declined',
        payload: { payment_request_id: def.rqId },
      });
    } else if (def.type === 'req_cancel_tool') {
      d.advance(def.at);
      d.call('palepay.requests.cancel', { payment_request_id: def.rqId });
    } else if (def.type === 'in_req_accept') {
      if (b.balance_cents < def.amt) return;
      d.advance(def.at);
      const pv = d.call('palepay.payments.preview', { for_request: def.rqId, audience: def.aud || 'friends', funding_source: 'balance' }).preview;
      d.call('palepay.requests.respond', { payment_request_id: def.rqId, decision: 'accept', preview_id: pv.preview_id });
    } else if (def.type === 'in_req_decline') {
      d.advance(def.at);
      d.call('palepay.requests.respond', { payment_request_id: def.rqId, decision: 'decline' });
    } else if (def.type === 'xfer_complete') {
      d.event({
        event_id: 'ev-ds-' + String(evSeq++).padStart(4, '0'),
        at: def.at,
        operation: 'palepay.transfer.completed',
        payload: { transfer_id: def.trId },
      });
    } else if (def.type === 'xfer_fail') {
      d.event({
        event_id: 'ev-ds-' + String(evSeq++).padStart(4, '0'),
        at: def.at,
        operation: 'palepay.transfer.failed',
        payload: { transfer_id: def.trId, reason: 'bank_routing_timeout' },
      });
    } else if (def.type === 'xfer_cancel') {
      d.advance(def.at);
      d.call('palepay.transfers.cancel', { transfer_id: def.trId });
    } else if (def.type === 'split_update_tahoe') {
      d.advance(def.at);
      d.call('palepay.splits.update', { split_id: def.splitId, total_cents: 170000 });
    }
  }

  for (const act of actions) {
    const actMs = Date.parse(act.at);
    flushDeferredUpTo(actMs);
    const nowAt = actMs < Date.parse(d.now) ? d.now : act.at;
    const b = plugin.ledger.balances(d.raw);

    if (act.kind === 'friend_add') {
      d.advance(nowAt);
      d.call('palepay.friends.add', { profile_id: act.profile_id });
    } else if (act.kind === 'friend_accepted') {
      d.event({
        event_id: 'ev-ds-' + String(evSeq++).padStart(4, '0'),
        at: nowAt,
        operation: 'palepay.friend.added',
        payload: { profile_id: act.profile_id },
      });
    } else if (act.kind === 'pay') {
      const avail = act.src === 'bank' ? b.bank_balance_cents : b.balance_cents;
      if (avail < act.amt) continue; // Refuse any step that would take a balance below zero.
      d.advance(nowAt);
      const pv = d.call('palepay.payments.preview', {
        to_profile_id: act.to,
        amount_cents: act.amt,
        note: act.note,
        audience: act.aud,
        funding_source: act.src,
      }).preview;
      d.call('palepay.payments.send', { preview_id: pv.preview_id });
    } else if (act.kind === 'recv') {
      d.event({
        event_id: 'ev-ds-' + String(evSeq++).padStart(4, '0'),
        at: nowAt,
        operation: 'palepay.payment.received',
        payload: {
          payment_id: 'pm-ds-' + String(evSeq).padStart(4, '0'),
          from_profile_id: act.from,
          amount_cents: act.amt,
          note: act.note,
          audience: act.aud,
        },
      });
    } else if (act.kind === 'split') {
      d.advance(nowAt);
      const created = d.call('palepay.splits.create', {
        title: act.sp.title,
        note: act.sp.title,
        mode: 'equal',
        total_cents: act.sp.base,
        include_self: act.sp.self,
        participants: act.sp.people,
      });
      // Special Tahoe Feb 2026 storyline: 1 paid, then lowered to $1,700, then rest paid!
      if (act.sp.ym === '2026-02' && act.sp.title.includes('Tahoe')) {
        const reqs = created.requests;
        deferred.push({
          at: isoAt(2026, 2, 11, 10, 14, 0),
          type: 'req_paid_event',
          rqId: reqs[0].payment_request_id,
          payer: reqs[0].recipient_profile_id,
          amt: reqs[0].amount_cents,
          aud: 'friends',
        });
        deferred.push({
          at: isoAt(2026, 2, 12, 15, 30, 0),
          type: 'split_update_tahoe',
          splitId: created.split.split_id,
        });
        for (let idx = 1; idx < reqs.length; idx++) {
          deferred.push({
            at: isoAt(2026, 2, 13 + idx, 9 + idx * 2, 17 + idx * 7, 0),
            type: 'req_paid_event',
            rqId: reqs[idx].payment_request_id,
            payer: reqs[idx].recipient_profile_id,
            amt: 32750,
            aud: 'friends',
          });
        }
      } else {
        const reqs = created.requests;
        for (let idx = 0; idx < reqs.length; idx++) {
          if (act.leaveOpen && idx === reqs.length - 1) continue;
          const rDay = Math.min(daysInMonth(act.y, act.mo), act.sp.day + 1 + idx);
          deferred.push({
            at: isoAt(act.y, act.mo, rDay, randInt(9, 20), randInt(1, 58), randInt(1, 58)),
            type: 'req_paid_event',
            rqId: reqs[idx].payment_request_id,
            payer: reqs[idx].recipient_profile_id,
            amt: reqs[idx].amount_cents,
            aud: act.sp.title.includes('rent') ? 'private' : 'friends',
          });
        }
      }
    } else if (act.kind === 'req') {
      if (act.incoming) {
        const rqId = 'rq-in-ds-' + String(evSeq).padStart(4, '0');
        d.event({
          event_id: 'ev-ds-' + String(evSeq++).padStart(4, '0'),
          at: nowAt,
          operation: 'palepay.request.received',
          payload: {
            payment_request_id: rqId,
            from_profile_id: act.peer,
            amount_cents: act.amt,
            note: act.note,
          },
        });
        if (!act.leaveOpen) {
          deferred.push({
            at: act.resolveAt,
            type: act.outcome < 0.82 ? 'in_req_accept' : 'in_req_decline',
            rqId,
            amt: act.amt,
            aud: act.outcome < 0.4 ? 'public' : 'friends',
          });
        }
      } else {
        d.advance(nowAt);
        const rq = d.call('palepay.requests.create', {
          to_profile_id: act.peer,
          amount_cents: act.amt,
          note: act.note,
        }).request;
        if (!act.leaveOpen) {
          if (act.outcome < 0.78) {
            deferred.push({
              at: act.resolveAt,
              type: 'req_paid_event',
              rqId: rq.payment_request_id,
              payer: act.peer,
              amt: act.amt,
              aud: 'friends',
            });
          } else if (act.outcome < 0.90) {
            deferred.push({ at: act.resolveAt, type: 'req_declined_event', rqId: rq.payment_request_id });
          } else {
            deferred.push({ at: act.resolveAt, type: 'req_cancel_tool', rqId: rq.payment_request_id });
          }
        }
      }
    } else if (act.kind === 'xfer') {
      if (b.balance_cents < act.amt + 50000) continue; // Keep healthy balance buffer.
      d.advance(nowAt);
      const pv = d.call('palepay.transfers.preview', { amount_cents: act.amt, speed: act.speed }).preview;
      const tr = d.call('palepay.transfers.create', { preview_id: pv.preview_id }).transfer;
      if (act.speed === 'standard' && act.settleOutcome !== 'pending') {
        const t = act.settleOutcome === 'completed' ? 'xfer_complete' : act.settleOutcome === 'failed' ? 'xfer_fail' : 'xfer_cancel';
        deferred.push({ at: act.settleAt, type: t, trId: tr.transfer_id });
      }
    }
  }

  flushDeferredUpTo(Date.parse(END_CLOCK));

  const seed = d.data;
  // Add 6 third-party public/friends payments across the window for feed richness.
  const tpSpecs = [
    { id: 'pm-tp-ds-01', from: 'pr-mira', to: 'pr-theo', amt: 2945, note: 'Post-hike burgers in North Bend', aud: 'public', at: '2025-05-18T19:12:00-07:00' },
    { id: 'pm-tp-ds-02', from: 'pr-priya', to: 'pr-claire', amt: 1935, note: 'Cascade trail maps & coffee beans', aud: 'friends', at: '2025-09-14T11:24:00-07:00' },
    { id: 'pm-tp-ds-03', from: 'pr-mateo', to: 'pr-hannah', amt: 3640, note: 'Climbing shoe resole drop-off', aud: 'public', at: '2026-01-24T17:41:00-08:00' },
    { id: 'pm-tp-ds-04', from: 'pr-diego', to: 'pr-tariq', amt: 4215, note: 'Indoor soccer league jersey split', aud: 'public', at: '2026-04-19T20:08:00-07:00' },
    { id: 'pm-tp-ds-05', from: 'pr-elena', to: 'pr-tessa', amt: 2490, note: 'Botanical watercolor paper pad', aud: 'friends', at: '2026-08-09T14:52:00-07:00' },
    { id: 'pm-tp-ds-06', from: 'pr-mira', to: 'pr-owen-1', amt: 5180, note: 'Ferry deck brunch & crab rolls', aud: 'public', at: '2026-11-21T13:33:00-08:00' },
  ];
  for (const tp of tpSpecs) {
    seed.payments.push({
      payment_id: tp.id,
      direction: 'third_party',
      from_profile_id: tp.from,
      to_profile_id: tp.to,
      amount_cents: tp.amt,
      note: tp.note,
      audience: tp.aud,
      funding_source: null,
      completed_at: tp.at,
      viewers_at_send: computeViewers(seed, tp.from, tp.to, tp.aud),
      payment_request_id: null,
      split_id: null,
      external_ref: null,
      preview_id: null,
      approval_id: null,
      source_request_id: null,
      source_event_id: null,
    });
  }

  // Clear transient previews, notifications and applied_events before writing evaluation seed.
  seed.previews = [];
  seed.notifications = [];
  seed.applied_events = [];
  delete seed.applied_event_log;
  delete seed.counter_bumps;
  for (const pm of seed.payments) pm.preview_id = null;
  for (const tr of seed.transfers) tr.preview_id = null;

  // Full strict validation at END_CLOCK!
  createDriver({ data: seed, now: END_CLOCK, check: true });

  // Write compact JSON to keep env.load_seed well under 2 MiB.
  const seedPath = path.join(ROOT, 'data/seed.json');
  const compactJson = JSON.stringify(seed) + '\n';
  const checkOnly = process.argv.includes('--check');
  if (checkOnly) {
    if (!fs.existsSync(seedPath) || fs.readFileSync(seedPath, 'utf8') !== compactJson) {
      throw new Error('data/seed.json is out of date; run node apps/palepay/scripts/generate-dataset.cjs');
    }
    console.log('data/seed.json matches generator (--check passed).');
    return;
  }
  fs.mkdirSync(path.dirname(seedPath), { recursive: true });
  fs.writeFileSync(seedPath, compactJson);
  const seedSha = crypto.createHash('sha256').update(compactJson).digest('hex');

  fs.writeFileSync(path.join(ROOT, 'data/clock.json'), JSON.stringify({ initial_time: END_CLOCK }, null, 2) + '\n');

  // Merge full provenance (synthetic eval source + fee reference + 16 avatars) so data/dataset.json never drops sources.
  require('./sync-provenance.cjs').syncProvenance({ check: false });

  const b = plugin.ledger.balances(seed);
  console.log(
    `Generated data/seed.json (${(Buffer.byteLength(compactJson) / 1024).toFixed(1)} KiB, sha256=${seedSha.slice(0, 12)}...): ` +
    `${seed.profiles.length} profiles, ${seed.payments.length} payments, ${seed.requests.length} requests, ` +
    `${seed.splits.length} splits, ${seed.transfers.length} transfers, ${seed.ledger.length} ledger entries. ` +
    `Balance=$${(b.balance_cents / 100).toFixed(2)}, Bank=$${(b.bank_balance_cents / 100).toFixed(2)}.`
  );
}

generate();
