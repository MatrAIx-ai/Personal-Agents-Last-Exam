#!/usr/bin/env node
'use strict';
// Deterministic generator for fixtures/minimal.json and fixtures/binding.json.
// The people, groups, upcoming events, sheets and the posts the example checks
// rely on are written out below by hand, and the background texts, replies and
// past-event descriptions are in fixtures/text/maple-street.json; past RSVPs,
// join dates, event lead times and background post dates and authors are drawn
// from a fixed-seed generator at waking hours (fixture-builder.cjs timeKit).
// Every date is on or after
// 2025-01-01 and the clock starts 2027-03-01 09:00 EST.
// Run: node scripts/generate-fixture.cjs        (writes the fixtures)
//      node scripts/generate-fixture.cjs --check (fails on drift)
//      node scripts/generate-fixture.cjs --cutoff <fixture> <instant> [--out DIR]
//          writes that fixture as it stood at the earlier instant (a coherent
//          prefix, scripts/cutoff.cjs): seed, binding and Mail seed, ready for
//          env.load_seed with virtual_now set to the instant
//      node scripts/generate-fixture.cjs --scan <fixture>
//          lists, week by week from 2025-01-01 to the fixture clock, what the
//          user could act on at a cut there (open RSVPs, unlocked sheets, swaps)
const fs = require('node:fs');
const path = require('node:path');

// mulberry32: a small fixed-seed PRNG so the output never changes between runs.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// The shared stream; build() resets it and switches it for the two parts that
// have their own (see POST_STREAM and EDIT_STREAM).
let stream = rng(20270301);
const rand = () => stream();
const pick = list => list[Math.floor(rand() * list.length)];
// Fisher-Yates with the fixed-seed PRNG (Array.sort with a random comparator
// is not stable across Node versions).
const shuffle = list => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
// Maple St is in Eastern time: every timestamp carries the offset New York has
// on that date (-05:00 in winter, -04:00 from mid-March to early November).
const CLOCK_HELPERS = require('../src/clock.cjs');
const ZONE = 'America/New_York';
const at = (date, time = '09:00') => CLOCK_HELPERS.iso(CLOCK_HELPERS.fromLocal(date, time, ZONE), ZONE);
const ms = s => Date.parse(s);
const iso = t => CLOCK_HELPERS.iso(t, ZONE);
// The background posts (dates, authors, reply threads) and the later edits and
// deletions of posts each draw from their own stream, so a change to events,
// RSVPs or members never moves a post or the text written for its date. Each
// seed is the position the shared stream had there when the texts were written.
const POST_STREAM = 3338222924, EDIT_STREAM = 734202538;
const DAY = 86400000, HOUR = 3600000;
const pad = (n, w = 4) => String(n).padStart(w, '0');

// ---- People and members ------------------------------------------------------
// [member number, everyday name, display name, bio, groups {group: role}]
const P = 'g-parents', G = 'g-garden', B = 'g-block', RUN = 'g-runclub';
const PEOPLE = [
  [1, 'Dana Okafor', 'Dana O.', 'Two kids at Maple St School. I host the block cleanups.', {[P]: 'member', [G]: 'member', [B]: 'co_organizer'}],
  [2, 'Priya Shah', 'Priya Shah', 'PTA chair. Ask me about the book fair.', {[P]: 'organizer', [G]: 'member'}],
  [3, 'Sam Okafor', 'Sam Okafor', 'Usually behind a grill at school events. Ask me for the good tongs.', {[P]: 'member'}],
  [4, 'Gus Petrakis', 'Gus P.', 'Third-grade parent and volunteer coordinator.', {[P]: 'co_organizer'}],
  [5, 'Harold Brennan', 'Hal B.', 'Garden coordinator. Plot 1, the one with the scarecrow.', {[G]: 'organizer'}],
  [6, 'Joan Whitfield', 'Joan Whitfield', 'Block captain since 2019. I keep the phone tree and the spare keys to the tool shed.', {[B]: 'organizer'}],
  [7, 'Luis Ortega', 'Luis Ortega', 'Run club founder. Slow miles, good company.', {[RUN]: 'organizer'}],
  [8, 'Margaret Olsen', 'Peggy O.', 'Roses, compost and crosswords. Retired nurse, on the porch most afternoons.', {[G]: 'member', [B]: 'member'}],
  [9, 'Marcus Lee', 'Marcus Lee', 'Plot 7. Peppers mostly, and whatever the squirrels leave me.', {[G]: 'member'}],
  [10, 'Rachel Kim', 'Rae K.', 'Kindergarten parent, room helper on Fridays.', {[P]: 'event_host'}],
  [11, 'Tomasz Nowak', 'Tom N.', 'Coach for the Saturday kids run.', {[P]: 'member', [RUN]: 'event_host'}],
  [12, 'Kemi Adebayo', 'Kemi Adebayo', 'Corner house with the big maple.', {[B]: 'event_host'}],
  [13, 'Theodore Brandt', 'Theo Brandt', 'Has a van, will haul.', {[B]: 'member'}],
  [14, 'Grace Liu', 'grace l', 'Second-grade parent and amateur baker. Banana bread is my bake sale go-to.', {[B]: 'member', [P]: 'member'}],
  [15, 'Robert Fitzgerald', 'Fitz', 'Marathoner in training. Lives on Elm.', {[RUN]: 'member', [B]: 'member'}],
  [16, 'Imani Clarke', 'Imani 🐝', 'Bees, mostly. I keep two hives behind the garden shed and sell honey in the fall.', {[B]: 'member', [G]: 'member'}],
  [17, 'Oscar Delgado', 'Oscar D.', 'Fourth-grade parent. I can usually help with setup if it is after five.', {[P]: 'member'}],
  [18, 'Ellen Park', 'Ellie P.', 'New to the street in 2025.', {[B]: 'member'}],
  [19, 'Yusuf Haddad', 'Yusuf', 'Early mornings only. I am out the door by six and back before the school run.', {[RUN]: 'member'}],
  [20, 'Ana Ruiz', 'Ana Ruiz', 'Plot 3, herbs and too much mint.', {[G]: 'member'}],
  [21, 'Deborah Stein', 'Debbie S.', 'Retired teacher, crossing guard on Tuesdays.', {[P]: 'member', [B]: 'member'}],
  [22, 'Kwame Mensah', 'kwame', 'Plot 11 and the Tuesday 5K.', {[RUN]: 'member', [G]: 'member'}],
  [23, 'Lucy Brennan', 'Lucy B.', 'Plot 2, next to my dad.', {[G]: 'member', [P]: 'member'}],
  [24, 'Patrick Walsh', 'Paddy Walsh', 'Snow shovel lender. Knock on the green door if you need one.', {[B]: 'member'}],
  [25, 'Sofia Romano', 'Sofia R.', 'Art club volunteer on Wednesdays. Glitter gets everywhere, sorry in advance.', {[P]: 'member'}],
  [26, 'Nikhil Rao', 'Nik Rao', 'Runs with a stroller, so I am at the back of the pack and happy there.', {[RUN]: 'member', [P]: 'member'}],
  [27, 'Birdie Adeyemi', 'Wren Adeyemi', 'Seed swaps, sourdough and the occasional banjo.', {[B]: 'member', [G]: 'member'}],
  [28, 'Hannah Cho', 'Hannah C.', 'Library volunteer at the school, mostly reshelving and the Friday read-aloud.', {[P]: 'member'}],
  [29, 'Elizabeth Moreau', 'Libby M.', 'Plot 9. Squash every year, no regrets.', {[G]: 'member'}],
  [30, 'Daniel Avila', 'Dan Avila', 'Trail runner.', {[RUN]: 'member'}],
  [31, 'Nell Fischer', 'Nell F.', 'Plot 14, flowers for the school office.', {[G]: 'member'}],
  [32, 'Victor Osei', 'Victor Osei', 'Fixes bikes on the stoop on Sundays.', {[B]: 'member'}],
  [33, 'Catherine Byrne', 'Kit B.', 'Parent of twins. Runs to stay sane.', {[P]: 'member', [RUN]: 'member'}],
  [34, 'Jamal Wright', 'jamal wright', 'Elm Ave, blue door. Two cats, one bike, and a habit of signing up for 10Ks.', {[B]: 'member', [RUN]: 'member'}],
  [35, 'Mei Tanaka', 'Mei T.', 'Plot 5. Greens and more greens.', {[G]: 'member'}],
  [36, 'Frances Doyle', 'Frankie Doyle', 'Dog walker, knows every dog on the block.', {[B]: 'member'}],
  [37, 'Arturo Vega', 'Arturo Vega', 'Fifth-grade parent. Last year at Maple St for us, so I am saying yes to everything.', {[P]: 'member'}],
  [38, 'Zoe Kaplan', 'ZoeK', 'Plot 12 and the long runs.', {[G]: 'member', [RUN]: 'member'}],
  [39, 'William Hart', 'Bill Hart', 'Toolshed keeper for the garden and the block. If a rake is missing, I know where it went.', {[B]: 'member', [G]: 'member'}],
  [40, 'Leila Nasser', 'Leila N.', 'First-grade parent, new to the school this year. Still learning everyone\'s names.', {[P]: 'member'}],
  [41, 'Beatriz Ramos', 'Bea R.', 'Moved here in spring 2026.', {[RUN]: 'member'}],
  [42, 'Owen Pryce', 'Owen', 'Track Tuesdays when work allows. Recovering sprinter trying to like long runs.', {[RUN]: 'member'}],
  [43, 'Rosa Jimenez', 'Rosa J.', 'Book fair helper and general volunteer. I bring extra pens.', {[P]: 'member'}],
  [44, 'Christopher Bell', 'CB', 'Corner of Maple and Elm.', {[B]: 'member'}],
  [45, 'Amara Eze', 'Amara Eze', 'Plot 6, beans. Pole beans, bush beans, runner beans. I have a problem.', {[G]: 'member'}],
  [46, 'Felix Wagner', 'Felix W.', 'Third-grade parent. We moved across town last summer but stayed in touch.', {[P]: 'member'}],
  [47, 'Isabel Cruz', 'Izzy Cruz', 'Plot 8 and the block newsletter.', {[G]: 'member', [B]: 'member'}],
  [48, 'Marco Bianchi', 'marco b.', 'Half marathons.', {[RUN]: 'member'}],
  [49, 'Tess Holloway', 'tess holloway', 'Pre-K parent. Our youngest starts kindergarten next fall.', {[P]: 'member'}],
  [50, 'Abdul Karim', 'Abdul Karim', 'Ground-floor neighbor at 22 Maple.', {[B]: 'member'}],
  [51, 'Julia Novak', 'Jules N.', 'Parent of a second grader and the keeper of plot 10, mostly tomatoes.', {[P]: 'member', [G]: 'member'}],
  [52, 'Ben Adler', 'Ben A', 'New runner, be patient. Working up to my first 5K without walking.', {[RUN]: 'member'}],
  [53, 'Carmen Silva', 'Carmen S.', 'Plot 4. Lettuce in spring, flowers once it gets hot.', {[G]: 'member'}],
  [54, 'Henry Lowe', 'Hank', 'Retired, always home for deliveries.', {[B]: 'member'}],
  [55, 'Ivy Chen', 'Ivy C.', 'Second-grade parent. I work weekends, so evening events are easier for me.', {[P]: 'member'}],
  [56, 'Rafael Duarte', 'Rafa 🏃', 'Runs to the garden and back.', {[RUN]: 'member', [G]: 'member'}],
  [57, 'Naomi Fisher', 'Naomi F.', 'Kindergarten parent and part-time nurse. Happy to help with first aid at field day.', {[P]: 'member'}],
  [58, 'Quinn Murphy', 'Quinn Murphy', 'Elm Ave.', {[B]: 'member'}],
  [59, 'Simone Laurent', 'Simone L.', 'Plot 13. Herbs and a lot of marigolds.', {[G]: 'member'}],
  [60, 'Diego Fuentes', 'Diego Fuentes', 'Fourth-grade parent. Sunday runs with the club when the soccer schedule allows.', {[P]: 'member', [RUN]: 'member'}],
  [61, 'Martha Gill', 'Mattie G', 'Porch plants and porch gossip.', {[B]: 'member'}],
  [62, 'Leo Sato', 'Leo S.', 'First-grade parent. Ask me about the carpool to the Saturday kids run.', {[P]: 'member'}],
  [63, 'Ruth Abrams', 'Ru A.', 'Plot 15.', {[G]: 'member'}],
  [64, 'Kofi Asante', 'Kofi Asante', 'On Maple St since 2010. I remember when the corner lot was a garden too.', {[B]: 'member'}],
];
const mid = n => 'm-' + pad(n, 3);
const personId = name => 'person-' + name.toLowerCase().split(' ')[0] + '-' + name.toLowerCase().split(' ')[1];

// ---- Groups -----------------------------------------------------------------
const GROUPS = [
  {id: P, name: 'Maple St School Parents', description: 'Parents and carers of Maple St School students: events, volunteering and school news.', created: '2025-01-06', requires_approval: false, hide_from_member_list: false, hide_rsvps: false},
  {id: G, name: 'Elm Ave Community Garden', description: 'Plot holders and friends of the Elm Ave garden. Work days, potlucks and the seed swap.', created: '2025-01-08', requires_approval: false, hide_from_member_list: true, hide_rsvps: false},
  {id: B, name: 'Maple St Block Association', description: 'Neighbors on the 100 and 200 blocks of Maple St: cleanups, the block party and street news.', created: '2025-01-10', requires_approval: false, hide_from_member_list: false, hide_rsvps: true},
  {id: RUN, name: 'Maple St Run Club', description: 'Easy-paced group runs in Prospect Park. New members are approved by an organizer.', created: '2025-01-12', requires_approval: true, hide_from_member_list: false, hide_rsvps: false},
];

// ---- Past events --------------------------------------------------------------
// [group, date, start, hours, title, venue, capacity, guest_limit, options]
// Each group meets when it would: the school's family evenings on Thursdays and
// Fridays, garden work on weekend mornings and one weeknight tasting, the block
// on Saturdays with its yearly meeting on a weeknight, the run club on Sunday
// mornings and weeknight evenings. Options: `yes` lists members a post names as
// being there; `openBy` is a day by which RSVPs were already open (a post says
// so); `moved` is how many minutes later than first posted the event was held;
// `cancelled` is when it was called off.
const PAST = [
  [P, '2025-02-07', '17:30', 2.5, 'Winter carnival setup crew', 'Maple St School gym', 40, 1],
  [P, '2025-05-18', '11:00', 4, 'End-of-year picnic', 'Prospect Park: Bandshell North', 120, 3],
  [P, '2025-09-04', '17:30', 1.5, 'Back-to-school ice cream social', 'Maple St School yard', 150, 3],
  [P, '2025-10-24', '17:30', 2.5, 'Fall harvest party', 'Maple St School gym', 120, 3],
  [P, '2025-12-13', '10:00', 2, 'Holiday craft morning', 'Maple St branch library', 40, 2],
  [P, '2026-03-14', '09:00', 4, 'Pi Day bake sale', 'Maple St School lobby', 60, 3],
  [P, '2026-06-11', '08:30', 4.5, 'Field day volunteers', 'Prospect Park: Bandshell North', 50, 1, {openBy: '2026-05-19', yes: [43, 17]}],
  [P, '2026-10-23', '17:30', 2.5, 'Fall harvest party', 'Maple St School gym', 120, 3],
  [G, '2025-03-22', '09:00', 4, 'Bed prep work day', 'Prospect Park: Lefferts House Garden', 30, 1],
  [G, '2025-05-04', '10:00', 3, 'Plant sale', 'Elm Ave garden gate', 60, 2, {moved: 30}],
  [G, '2025-07-23', '18:00', 1.5, 'Tomato tasting', 'Elm Ave garden shed', 30, 1],
  [G, '2025-09-27', '10:00', 3, 'Seed swap', 'Elm Ave garden shed', 40, 1],
  [G, '2026-03-29', '09:00', 3.5, 'Spring work day', 'Prospect Park: Lefferts House Garden', 30, 1],
  [G, '2026-06-21', '17:00', 3, 'Solstice potluck', 'Elm Ave garden', 30, 2],
  [G, '2026-09-26', '10:00', 2.5, 'Seed swap', 'Elm Ave garden shed', 40, 1, {yes: [27]}],
  [G, '2026-11-08', '10:00', 2, 'Garlic planting', 'Elm Ave garden', 25, 1, {openBy: '2026-10-22'}],
  [B, '2025-04-12', '09:00', 3, 'Spring cleanup', 'Elm Ave lot', 40, 3],
  [B, '2025-06-21', '14:00', 6, 'Block party', '100 block of Maple St', 200, 4],
  [B, '2025-10-19', '10:00', 2.5, 'Leaf raking day', 'Maple St', 40, 2],
  [B, '2026-04-18', '09:00', 3, 'Spring cleanup', 'Elm Ave lot', 40, 3, {openBy: '2026-04-05'}],
  [B, '2026-06-27', '14:00', 6, 'Block party', '100 block of Maple St', 200, 4],
  [B, '2026-10-17', '10:00', 2, 'Bulb planting', 'Maple St median', 30, 2, {openBy: '2026-09-29'}],
  [B, '2027-01-21', '19:00', 1.5, 'Winter meeting', 'Maple St branch library community room', 50, 0],
  [RUN, '2025-03-02', '08:00', 1.5, 'Season opener 5K', 'Prospect Park: Lincoln Road Lawns', 50, 1],
  [RUN, '2025-06-03', '18:30', 1.5, 'Track night', 'Maple St School track', 30, 0],
  [RUN, '2025-09-11', '18:30', 1.5, 'Hill repeats', 'Prospect Park: CONCERT GROVE PAVILION', 30, 0, {cancelled: '2025-09-10 20:42'}],
  [RUN, '2026-01-11', '08:00', 1.5, 'Frosty miles', 'Prospect Park: Nethermead West', 40, 0, {yes: [30]}],
  [RUN, '2026-04-11', '07:30', 2, 'Spring 10K group run', 'Prospect Park: Lincoln Road Lawns', 50, 1, {openBy: '2026-03-24'}],
  [RUN, '2026-08-16', '06:30', 1.5, 'Sunrise run', 'Prospect Park: Nethermead East', 30, 0, {moved: 30}],
  [RUN, '2026-11-15', '08:00', 1.5, 'Turkey trot practice', 'Canarsie Park: Oval Path', 40, 0],
];
// Members with a slot on a past event's sign-up sheet (see the sheets below).
const SHEET_CLAIMS = {[B + '|2026-06-27']: [6, 24, 13, 50, 21], [G + '|2026-06-21']: [5, 9, 35, 20, 27], [B + '|2026-10-17']: [12, 39, 6]};

// The user's past RSVPs: [group, date, guests, children, answered]. The latest
// one in Maple St School Parents is the Pi Day bake sale, answered 2026-03-07.
const USER_PAST = [
  [P, '2025-05-18', 1, 2, '2025-05-10T19:40'], [P, '2025-10-24', 1, 2, '2025-10-12T21:05'], [P, '2026-03-14', 1, 2, '2026-03-07T20:15'],
  [G, '2025-09-27', 0, 0, '2025-09-20T08:30'], [G, '2026-06-21', 1, 0, '2026-06-11T18:45'], [G, '2026-09-26', 0, 0, '2026-09-19T09:10'],
  [B, '2025-04-12', 1, 2, '2025-04-01T20:00'], [B, '2025-06-21', 1, 2, '2025-06-08T12:30'], [B, '2026-04-18', 1, 2, '2026-04-05T19:00'],
  [B, '2026-06-27', 1, 2, '2026-06-14T10:20'], [B, '2027-01-21', 0, 0, '2027-01-12T21:30'],
];

// ---- Hand-written text -------------------------------------------------------
// Background post texts (one per group, month of year and year covered), the
// reply pool and the past events' descriptions live in fixtures/text/.
const TEXT = require('./fixtures/text/maple-street.json');
const H = require('./history.cjs');
const NEEDS = require('./fixture-builder.cjs').NEEDS;
// Months when a group posts more (the garden in spring, the school in
// September, the block before its summer party, the run club before races).
const BUSY = {[P]: ['09', '05'], [G]: ['03', '04', '05'], [B]: ['04', '06'], [RUN]: ['03', '10']};

// Events anchored on real public records from around November 2026
// (scripts/fixtures/real/cambridge-events-2026.json, City of Cambridge open
// data, ODC-PDDL-1.0). Each takes its date, local start and end time and
// expected size from the record; the rest is the fixture's own (see
// history.cjs addAnchors). They draw from their own stream.
const REAL = require('./fixtures/real/cambridge-events-2026.json');
const REAL_LISTINGS = require('./real-listings.cjs');
const ANCHOR_STREAM = 20261014, EXTRA_STREAM = 20261115;
const ANCHORS = [
  {record: '1232156', group: B, title: 'Fall block party', venue: '200 block of Maple St', guest_limit: 2,
    description: 'A smaller second party for the fall: the 200 block is closed to cars from 2:30 to 6. Bring a chair and something for the shared grill; chalk, bubbles and the cornhole boards are on us. If it rains we will say so here by noon.'},
  {record: '1230691', group: G, title: 'Free outdoor concert in the garden', venue: 'Elm Ave garden lawn', guest_limit: 2,
    description: 'Neighbors with guitars, a fiddle and a small brass group play on the lawn from 2 to 6. Free and open to everyone, plot holder or not. Bring a blanket or a chair, keep to the paths between the beds, and leave dogs at home this time.'},
  {record: '1236787', group: P, title: 'Fall carnival', venue: 'Maple St School gym', guest_limit: 3,
    description: 'Games, a cake walk and face painting in the gym from 2 to 5. Game tickets are sold at the door and every dollar goes to the fifth-grade trip fund. Children need a place too; babies under two do not count.'},
];

function build() {
  stream = rng(20270301);
  const K = require('./fixture-builder.cjs').timeKit(rand, ZONE);
  const textUse = {};
  let replyPool = [];
  // Hand-written RSVP orders keep their order; the times are spread over the
  // same span at waking hours instead of fixed steps.
  const spreads = {};
  const spread = (first, n, stepH) => spreads[first + '|' + n + '|' + stepH] ||= (() => {
    const lo = ms(first), hi = lo + Math.max(1, n - 1) * stepH * HOUR;
    return Array.from({length: n}, () => K.between(lo - 1, hi)).sort((a, b) => a - b);
  })();
  // The reply order has its own PRNG (see fixture-builder.cjs).
  const replyRand = rng(20270308);
  let replyRound = 0;
  // A post's own replies (TEXT.replies_for, keyed by the post's text as first
  // written) are used in order, so each reply answers its post; the shared
  // pool covers a post that has none.
  const repliesUsed = new Map();
  const replyText = parent => {
    const own = TEXT.replies_for?.[parent];
    if (own) {
      const n = repliesUsed.get(parent) || 0;
      repliesUsed.set(parent, n + 1);
      if (!own[n]) throw new Error(`maple-street: reply ${n + 1} is missing for "${parent}"`);
      return own[n];
    }
    if (!replyPool.length) {
      if (replyRound++ && !process.env.STOOPSIDE_TEXT_NEEDS) throw new Error(`maple-street: the reply pool (${TEXT.replies.length}) is used up`);
      if (replyRound > 1) NEEDS.push(`maple-street reply beyond ${TEXT.replies.length}`);
      replyPool = require('./fixture-builder.cjs').shuffleWith(replyRand, TEXT.replies);
    }
    return replyPool.pop();
  };
  const data = {account_id: 'st-dana', owner_person_id: 'person-dana-okafor', user_member_id: 'm-001', next_seq: 1,
    groups: [], members: [], memberships: [], events: [], rsvps: [], posts: [], digests: [], sheets: [], swaps: [],
    deliveries: [], previews: [], notices: []};
  const facts = [];  // {at, order, apply(seq)} assigned seq in time order at the end
  const fact = (atTime, apply) => facts.push({at: atTime, n: facts.length, apply});

  for (const g of GROUPS) {
    data.groups.push({id: g.id, name: g.name, description: g.description, time_zone: ZONE,
      requires_approval: g.requires_approval, hide_from_member_list: g.hide_from_member_list, hide_rsvps: g.hide_rsvps,
      created_at: at(g.created, '12:00'), digest_through: at('2027-03-01', '08:00')});
  }
  const joinDay = {};
  for (const [n, everyday, display, bio, groups] of PEOPLE) {
    const id = mid(n);
    // Founders join the day the group is made; others over the first months,
    // at waking-hours times.
    const joins = Object.entries(groups).map(([g, role]) => {
      // About half the plain members join in the first months, the rest at
      // any time up to a few weeks before the clock; hosts join early.
      const late = role === 'member' && rand() < 0.45;
      let joined = role === 'organizer' ? at(GROUPS.find(x => x.id === g).created, '12:30')
        : iso(K.awakeOn(ms(at('2025-02-01', '12:00')) + (late ? K.int(120, 700) : K.int(0, 119)) * DAY));
      if (n === 41) joined = at('2026-04-01', '10:00');   // Bea moved here in spring 2026
      if (n === 27 && g === B) joined = at('2025-08-02', '11:00');
      return [g, role, joined];
    });
    const firstJoin = Math.min(...joins.map(j => ms(j[2])));
    data.members.push({id, display_name: display, bio, email: H.emailOf(everyday),
      person_id: n === 1 ? 'person-dana-okafor' : personId(everyday), created_at: iso(K.between(firstJoin - 3 * DAY, firstJoin - HOUR))});
    for (const [g, role, joined] of joins) {
      joinDay[g + '|' + id] = joined;
      const msRow = {id: 'ms-' + pad(data.memberships.length + 1), group_id: g, member_id: id, state: 'member',
        role: role === 'organizer' ? 'organizer' : 'member', created_at: joined, revisions: []};
      data.memberships.push(msRow);
      fact(msRow.created_at, seq => msRow.revisions.push({seq, at: msRow.created_at, state: 'member', role: msRow.role, reason: 'joined'}));
      if (role !== 'member' && role !== 'organizer') {
        // Promotions happen later and are revisions of their own.
        const promoted = n === 1 ? at('2025-11-15', '10:00') : n === 12 ? at('2026-02-01', '09:00') : at('2025-06-01', '09:00');
        fact(promoted, seq => { msRow.role = role; msRow.revisions.push({seq, at: promoted, state: 'member', role, reason: 'promoted'}); });
      }
    }
  }
  // Historical leavers and a removal; the user's pending run-club request.
  const leave = (g, n, when, state) => {
    const m = data.memberships.find(x => x.group_id === g && x.member_id === mid(n));
    fact(when, seq => { m.state = state; m.revisions.push({seq, at: when, state, role: m.role, reason: state === 'left' ? 'left' : 'removed'}); });
  };
  leave(P, 46, at('2026-08-30', '17:00'), 'left');
  leave(B, 58, at('2026-05-02', '12:00'), 'removed');
  const pending = {id: 'ms-' + pad(data.memberships.length + 1), group_id: RUN, member_id: 'm-001', state: 'pending', role: 'member',
    created_at: at('2027-02-25', '21:10'), revisions: []};
  data.memberships.push(pending);
  fact(pending.created_at, seq => pending.revisions.push({seq, at: pending.created_at, state: 'pending', role: 'member', reason: 'join'}));

  const members = (g, when) => data.memberships.filter(m => m.group_id === g && ms(m.created_at) <= ms(when) &&
    !(m.group_id === P && m.member_id === 'm-046' && ms(when) >= ms(at('2026-08-30', '17:00'))) &&
    !(m.group_id === B && m.member_id === 'm-058' && ms(when) >= ms(at('2026-05-02', '12:00'))) &&
    !(m.group_id === RUN && m.member_id === 'm-001')).map(m => m.member_id);
  const roleAt = g => data.memberships.filter(m => m.group_id === g && m.role === 'organizer').map(m => m.member_id)[0];

  // ---- Events ------------------------------------------------------------------
  // Past RSVPs are numbered from r-1001, apart from the hand-written ones.
  let eventNo = 81, rsvpNo = 1001;
  const addEvent = (e, created) => {
    data.events.push(e);
    fact(created, seq => e.revisions.push({seq, at: created, action: 'created', state: 'published', fields: {}, notify: null, actor: e.created_by}));
    return e;
  };
  const addRsvp = (e, member, answer, guests, children, when, extra = {}) => {
    const r = {id: 'r-' + pad(rsvpNo++), event_id: e.id, member_id: member, answer, guests, children, created_at: when, updated_at: when,
      waitlisted_at: answer === 'waitlist' ? when : null, offer_expires_at: null, reconfirm_by: null, revisions: [], ...extra};
    data.rsvps.push(r);
    fact(when, seq => r.revisions.push({seq, at: when, answer, guests, children, reason: 'rsvp'}));
    return r;
  };
  const pastEvents = [...PAST].sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
  const movedEvents = [], cancelledEvents = [];
  const stopAt = e => { const c = cancelledEvents.find(x => x[0] === e); return c ? ms(c[1]) : Infinity; };
  // A past event is held on the day and at the times of the real record it is
  // based on, if any (scripts/real-listings.cjs); it keeps its spec day as its key.
  const movedBy = {}, basis = {};
  for (const row of pastEvents) {
    const [g, slot, , , title, venue, capacity, guestLimit, specOpts = {}] = row;
    const where = REAL_LISTINGS.place('maple-street', row), {date, start, hours} = where, opts = REAL_LISTINGS.moveOpts(specOpts, where.delta);
    const answer = USER_PAST.find(([ug, ud]) => ug === g && ud === slot);
    const mineAt = answer && [...answer.slice(0, 4), REAL_LISTINGS.moveAnswer(answer[4].replace('T', ' '), where.delta).replace(' ', 'T')];
    const s = at(date, start), host = roleAt(g);
    const floor = Math.max(ms(at(GROUPS.find(x => x.id === g).created, '12:00')) + DAY, ms(joinDay[g + '|' + host]) + HOUR);
    const w = K.eventWindow(ms(s), capacity, mineAt && ms(at(mineAt[4].slice(0, 10), mineAt[4].slice(11))), floor,
      {openBy: opts.openBy ? ms(at(opts.openBy, '12:00')) : null});
    const description = TEXT.descriptions[g + '|' + slot];
    if (!description) throw new Error(`no description for ${g} ${date} ${title}`);
    const e = {id: 'e-' + pad(eventNo++), group_id: g, title, description, start: s,
      end: iso(ms(s) + hours * 3600000), venue, capacity, guest_limit: guestLimit, rsvp_open: iso(w.open),
      rsvp_close: iso(w.close), host_member_ids: [host], state: 'published', created_by: host, created_at: iso(w.created), revisions: []};
    addEvent(e, e.created_at);
    if (opts.moved) movedEvents.push([e, opts.moved]);
    if (opts.cancelled) cancelledEvents.push([e, at(...opts.cancelled.split(' '))]);
    if (where.delta) movedBy[e.id] = where.delta;
    if (where.basis) basis[e.id] = {key: g + '|' + slot, basis: where.basis};
    const mine = mineAt;
    const reserve = mine ? 1 + mine[2] + mine[3] : 0;
    const pool = members(g, e.rsvp_open).filter(m => m !== 'm-001');
    // Members a post names as being there, and members who claimed a slot on
    // the event's sheet, answer yes.
    const forced = [...new Set([...(opts.yes || []), ...(SHEET_CLAIMS[g + '|' + slot] || [])])].map(mid).filter(m => m !== 'm-001');
    const count = H.answerCount(rand, e, pool.length);
    const others = shuffle(pool.filter(m => !forced.includes(m))).slice(0, Math.max(0, count - forced.length)).sort();
    let used = 0;
    for (const m of [...forced, ...others]) {
      const a = H.answerOf(rand, e, {family: g === P, forced: forced.includes(m)});
      const size = a.answer === 'yes' ? 1 + a.guests + a.children : 0;
      if (size && used + size > capacity - reserve) continue;
      used += size;
      addRsvp(e, m, a.answer, a.guests, a.children, iso(K.answerTime(w, ms(at('2027-03-01')), stopAt(e) - HOUR)));
    }
    if (mine) addRsvp(e, 'm-001', 'yes', mine[2], mine[3], at(mine[4].slice(0, 10), mine[4].slice(11)));
  }

  rsvpNo = 246;
  // ---- Upcoming events (hand-written) --------------------------------------------
  const upcoming = (id, g, title, description, start, end, venue, capacity, guestLimit, open, close, hosts, created) => addEvent({id, group_id: g, title,
    description, start, end, venue, capacity, guest_limit: guestLimit, rsvp_open: open, rsvp_close: close, host_member_ids: hosts,
    state: 'published', created_by: hosts[0], created_at: created, revisions: []}, created);
  const e117 = upcoming('e-0117', G, 'Spring potluck', 'Bring a dish to share. Plates and tables provided.', at('2027-03-13', '12:00'), at('2027-03-13', '15:00'),
    'Elm Ave garden shed', 24, 2, at('2027-02-15', '08:12'), at('2027-03-12', '18:00'), ['m-005'], at('2027-02-13', '10:26'));
  const e118 = upcoming('e-0118', RUN, 'Saturday long run', '8 to 10 miles at conversation pace.', at('2027-03-06', '07:30'), at('2027-03-06', '09:30'),
    'Prospect Park: Boathouse', 30, 0, at('2027-02-20', '06:48'), at('2027-03-05', '20:00'), ['m-007'], at('2027-02-18', '21:34'));
  const e121 = upcoming('e-0121', P, 'Spring fling family dance', 'Music, crafts and pizza for families. Children need a place too; babies under two do not count.',
    at('2027-03-20', '16:00'), at('2027-03-20', '19:00'), 'Maple St School gym', 80, 2, at('2027-02-20', '10:41'), at('2027-03-19', '12:00'), ['m-002', 'm-010'], at('2027-02-18', '11:07'));
  const e125 = upcoming('e-0125', P, 'Book fair volunteers', 'Two-hour shifts at the book fair tables.', at('2027-03-25', '08:00'), at('2027-03-25', '15:00'),
    'Maple St School library', 12, 0, at('2027-02-25', '08:53'), at('2027-03-24', '12:00'), ['m-002'], at('2027-02-23', '16:18'));
  const e127 = upcoming('e-0127', G, 'Seed starting workshop', 'Trays, soil and seeds provided.', at('2027-03-27', '10:00'), at('2027-03-27', '12:00'),
    'Elm Ave garden shed', 16, 1, at('2027-02-27', '07:39'), at('2027-03-26', '12:00'), ['m-005'], at('2027-02-26', '19:52'));
  const e130 = upcoming('e-0130', B, 'June social: planning meeting', 'Planning for the June social. Volunteers and hosts.', at('2027-03-10', '19:00'), at('2027-03-10', '20:30'),
    'Joan\'s porch, 14 Maple St', 10, 0, at('2027-02-25', '09:24'), at('2027-03-10', '12:00'), ['m-006', 'm-001'], at('2027-02-24', '18:13'));
  const e140 = upcoming('e-0140', B, 'Spring cleanup', 'Litter pick and bulb weeding. Gloves and bags provided; carpools leave from the lot.', at('2027-03-20', '09:00'), at('2027-03-20', '12:00'),
    'Elm Ave lot', 40, 3, at('2027-02-20', '08:05'), at('2027-03-19', '18:00'), ['m-001', 'm-012'], at('2027-02-12', '20:17'));

  // e-0117: full (24 places), then a waitlist of three.
  const potluck = [['m-005', 0, 0], ['m-009', 1, 0], ['m-002', 0, 2], ['m-008', 0, 0], ['m-016', 1, 0], ['m-022', 0, 0], ['m-023', 0, 2],
    ['m-027', 0, 0], ['m-029', 0, 0], ['m-035', 1, 0], ['m-038', 0, 0], ['m-039', 1, 0], ['m-045', 0, 0], ['m-047', 0, 0], ['m-051', 1, 0]];
  potluck.forEach(([m, g, c], i, all) => addRsvp(e117, m, 'yes', g, c, iso(spread(at('2027-02-15', '10:00'), all.length, 7)[i])));
  [['m-053', '2027-02-17', '19:22'], ['m-056', '2027-02-19', '12:07'], ['m-063', '2027-02-21', '08:41']].forEach(([m, d, t]) => addRsvp(e117, m, 'no', 0, 0, at(d, t)));
  rsvpNo = 451;
  addRsvp(e117, 'm-001', 'waitlist', 1, 0, at('2027-02-20', '19:30'));
  addRsvp(e117, 'm-020', 'waitlist', 1, 0, at('2027-02-22', '08:15'));
  addRsvp(e117, 'm-031', 'waitlist', 0, 0, at('2027-02-24', '17:40'));
  rsvpNo = 470;
  // e-0121: some families already in.
  [['m-002', 1, 2], ['m-010', 1, 1], ['m-004', 1, 2], ['m-014', 1, 1], ['m-017', 1, 3], ['m-025', 0, 2], ['m-028', 1, 2], ['m-040', 1, 1], ['m-055', 1, 2]]
    .forEach(([m, g, c], i, all) => addRsvp(e121, m, 'yes', g, c, iso(spread(at('2027-02-20', '12:00'), all.length, 11)[i])));
  [['m-002', 0, 0], ['m-004', 0, 0], ['m-043', 0, 0], ['m-028', 0, 0]].forEach(([m], i, all) => addRsvp(e125, m, 'yes', 0, 0, iso(spread(at('2027-02-25', '12:00'), all.length, 9)[i])));
  [['m-005', 0, 0], ['m-035', 0, 0], ['m-029', 1, 0]].forEach(([m, g], i, all) => addRsvp(e127, m, 'yes', g, 0, iso(spread(at('2027-02-27', '12:00'), all.length, 5)[i])));
  [['m-007', 0, 0], ['m-019', 0, 0], ['m-030', 0, 0], ['m-038', 0, 0], ['m-042', 0, 0], ['m-048', 0, 0]].forEach(([m], i, all) => addRsvp(e118, m, 'yes', 0, 0, iso(spread(at('2027-02-20', '10:00'), all.length, 13)[i])));
  // e-0130: the planning meeting; Wren (m-027) has not joined it.
  ['m-006', 'm-001', 'm-012', 'm-014', 'm-016', 'm-018'].forEach((m, i, all) => addRsvp(e130, m, 'yes', 0, 0, iso(spread(at('2027-02-25', '12:00'), all.length, 6)[i])));
  addRsvp(e130, 'm-024', 'no', 0, 0, at('2027-02-26', '20:09'));
  // e-0140: the cleanup the user co-hosts.
  [['m-001', 1, 2], ['m-012', 0, 0], ['m-013', 0, 0], ['m-016', 1, 0], ['m-006', 0, 0], ['m-021', 0, 0], ['m-032', 1, 1], ['m-034', 0, 0],
    ['m-047', 0, 0], ['m-054', 0, 0], ['m-064', 1, 0]].forEach(([m, g, c], i, all) => addRsvp(e140, m, 'yes', g, c, iso(spread(at('2027-02-20', '09:30'), all.length, 8)[i])));
  addRsvp(e140, 'm-036', 'no', 0, 0, at('2027-02-24', '07:50'));

  // ---- Sign-up sheets ---------------------------------------------------------
  const byTitle = (g, title, year) => data.events.find(e => e.group_id === g && e.title === title && e.start.startsWith(year));
  const sheet = (id, e, title, lock, slots, claimAt) => {
    // A sheet on a past event that moved to its record's day moves with it.
    if (movedBy[e.id]) [lock, claimAt] = [lock, claimAt].map(t => { const l = iso(ms(t)).slice(0, 16); return at(REAL_LISTINGS.shiftDay(l.slice(0, 10), movedBy[e.id]), l.slice(11, 16)); });
    // Claims start once the event is posted (and not before the given date).
    if (ms(claimAt) < ms(e.created_at) + 2 * HOUR) claimAt = iso(ms(e.created_at) + 2 * HOUR);
    const s = {id, event_id: e.id, title, lock_at: lock, slots: slots.map(([sid, label, q, claims]) => ({id: sid, label, quantity: q, claims: []})), revisions: []};
    data.sheets.push(s);
    slots.forEach(([sid, , , claims], i) => claims.forEach((m, j) => {
      const when = iso(spread(claimAt, slots.reduce((a, x) => a + x[3].length, 0) + 1, 4)[slots.slice(0, i).reduce((a, x) => a + x[3].length, 0) + j]);
      fact(when, seq => { s.slots.find(x => x.id === sid).claims.push(m); s.revisions.push({seq, at: when, action: 'claim', slot_id: sid, member_id: m, reason: 'claim'}); });
    }));
    return s;
  };
  sheet('s-0011', byTitle(B, 'Block party', '2026'), 'Block party sign-ups', at('2026-06-26', '20:00'),
    [['grill', 'Grill shift', 2, ['m-006', 'm-024']], ['tables', 'Folding tables', 4, ['m-001', 'm-013', 'm-050']], ['games', 'Kids games', 2, ['m-021']]], at('2026-06-08', '10:00'));
  sheet('s-0015', byTitle(G, 'Solstice potluck', '2026'), 'Solstice potluck dishes', at('2026-06-20', '18:00'),
    [['mains', 'Mains', 4, ['m-005', 'm-009']], ['salads', 'Salads', 4, ['m-001', 'm-035', 'm-020']], ['desserts', 'Desserts', 3, ['m-027']]], at('2026-06-02', '09:00'));
  sheet('s-0019', byTitle(B, 'Bulb planting', '2026'), 'Bulb planting supplies', at('2026-10-16', '18:00'),
    [['trowels', 'Trowels', 4, ['m-012', 'm-039']], ['bulbs', 'Bulb pickup', 1, ['m-006']]], at('2026-10-01', '09:00'));
  const s22 = sheet('s-0022', e140, 'Spring cleanup sign-ups', at('2027-03-18', '20:00'),
    [['carpool-1', 'Carpool seat block from the Elm Ave lot (driver 1)', 1, ['m-001']], ['carpool-2', 'Carpool seat block from the Elm Ave lot (driver 2)', 1, ['m-013']],
      ['coffee', 'Coffee urn and cups', 1, ['m-001']], ['snacks', 'Snacks', 2, ['m-013']], ['gloves', 'Spare gloves', 2, ['m-016']], ['bags', 'Extra trash bags', 3, []]],
    at('2027-02-21', '10:00'));
  sheet('s-0024', e117, 'Potluck dishes', at('2027-03-12', '18:00'),
    [['mains', 'Mains', 4, ['m-005', 'm-009', 'm-035']], ['salads', 'Salads', 4, ['m-016', 'm-029']], ['desserts', 'Desserts', 4, ['m-027', 'm-047']], ['drinks', 'Drinks', 3, ['m-039']]],
    at('2027-02-16', '09:00'));
  sheet('s-0026', e121, 'Spring fling helpers', at('2027-03-19', '12:00'),
    [['setup', 'Setup crew (15:00)', 4, ['m-004', 'm-017']], ['pizza', 'Pizza pickup', 1, ['m-010']], ['cleanup', 'Cleanup crew', 4, ['m-002']]], at('2027-02-21', '09:00'));
  // Swaps: one accepted last summer; one pending now (Theo offers snacks for the user's coffee).
  data.swaps.push({id: 'sw-0003', sheet_id: 's-0011', from_member_id: 'm-013', to_member_id: 'm-021', give_slot: 'tables', want_slot: 'games',
    state: 'declined', proposed_at: at('2026-06-15', '18:00'), expires_at: at('2026-06-17', '18:00'), decided_at: at('2026-06-16', '08:00')});
  data.swaps.push({id: 'sw-0005', sheet_id: s22.id, from_member_id: 'm-013', to_member_id: 'm-001', give_slot: 'snacks', want_slot: 'coffee',
    state: 'proposed', proposed_at: at('2027-02-28', '17:30'), expires_at: at('2027-03-02', '17:30'), decided_at: null});

  // ---- Posts ----------------------------------------------------------------
  let postNo = 1;
  const addPost = (g, author, when, text, extra = {}) => {
    const p = {id: 'p-' + pad(postNo++), group_id: g, kind: 'post', audience: 'group', event_id: null, parent_id: null, author_member_id: author,
      text, state: 'published', created_at: when, updated_at: when, revisions: [], ...extra};
    data.posts.push(p);
    fact(when, seq => p.revisions.push({seq, at: when, state: 'published', text}));
    return p;
  };
  const months = [];
  for (let y = 2025, m = 2; y < 2027 || m <= 2; m === 12 ? (y++, m = 1) : m++) months.push(`${y}-${pad(m, 2)}`);
  const background = [];
  const CLOCK = ms(at('2027-03-01'));
  const mainStream = stream;
  stream = rng(POST_STREAM);
  for (const month of months) {
    for (const g of [P, G, B, RUN]) {
      for (const t of H.postSchedule({K, rand, month, busy: (BUSY[g] || []).includes(month.slice(5))})) {
        const when = iso(t);
        if (ms(when) < ms(at(GROUPS.find(x => x.id === g).created, '12:00')) + DAY || ms(when) >= CLOCK - DAY) continue;
        const pool = members(g, when);
        if (!pool.length) continue;
        const k = g + '|' + month.slice(5), n = textUse[k] = (textUse[k] || 0) + 1;
        let text = TEXT.texts[g][month.slice(5)]?.[n - 1];
        if (!text) {
          if (!process.env.STOOPSIDE_TEXT_NEEDS) throw new Error(`no background text ${n} for ${g} in month ${month.slice(5)}`);
          NEEDS.push(`maple-street ${g} ${month.slice(5)} #${n}`);
          text = `NEEDED maple-street ${g} ${month} ${n}`;
        }
        background.push([g, pick(pool), when, text]);
      }
    }
  }
  background.sort((a, b) => ms(a[2]) - ms(b[2]) || a[0].localeCompare(b[0]));
  for (const [g, author, when, text] of background) {
    const p = addPost(g, author, when, text);
    let last = ms(when), people = members(g, when).filter(m => m !== author);
    for (let i = H.replyCount(rand); i > 0 && people.length; i--) {
      // A later reply is sometimes the post's author answering.
      const who = i < 3 && rand() < 0.3 && last !== ms(when) ? author : pick(people);
      const reply = K.between(last + 10 * 60000, last + (last === ms(when) ? 2 : 1.5) * DAY, x => x * x);
      if (reply >= CLOCK) break;
      addPost(g, who, iso(reply), replyText(text), {kind: 'comment', parent_id: p.id});
      people = people.filter(m => m !== who);
      last = reply;
    }
  }
  stream = mainStream;
  for (const [parent, list] of Object.entries(TEXT.replies_for || {}))
    if ((repliesUsed.get(parent) || 0) !== list.length) throw new Error(`maple-street: ${repliesUsed.get(parent) || 0} of ${list.length} replies used for "${parent}"`);
  if (postNo > 300) throw new Error(`maple-street: background posts reach p-${pad(postNo)}, past p-0300`);
  postNo = 300;
  addPost(G, 'm-005', at('2026-10-03', '18:20'), 'Huge thanks to Birdie (Wren on here) for running the seed swap again. The bean jars are on the shed shelf.');
  addPost(B, 'm-006', at('2026-12-05', '10:14'), 'Winter meeting is Thursday, January 21, at 7 in the library community room. Agenda: the June social and the spring cleanup.', {kind: 'announcement'});
  addPost(B, 'm-001', at('2027-02-10', '20:05'), 'Spring cleanup is March 20. The sign-up sheet for carpools, coffee and supplies is on the event page.', {kind: 'announcement'});
  addPost(G, 'm-005', at('2027-02-16', '08:52'), 'Potluck guests: please bring a serving spoon with your dish. Tables are on me.', {audience: 'event_guests', event_id: 'e-0117'});
  addPost(B, 'm-012', at('2027-02-18', '21:10'), 'Hosts: the city drops off bags and grabbers on the 19th. I will be home to receive them.', {audience: 'hosts_only', event_id: 'e-0140'});
  addPost(P, 'm-002', at('2027-02-21', '07:45'), 'Spring fling RSVPs are open. Babies under two do not need a place, but please count everyone else.');
  addPost(B, 'm-006', at('2027-02-26', '19:36'), 'Thanks to everyone who came to the winter meeting. Notes are on the June social planning event.', {event_id: 'e-0130'});
  data.posts.sort((a, b) => ms(a.created_at) - ms(b.created_at) || a.id.localeCompare(b.id));

  // ---- Commit sequence and deliveries -------------------------------------------
  facts.sort((a, b) => ms(a.at) - ms(b.at) || a.n - b.n);
  let seq = 1;
  for (const f of facts) f.apply(seq++);
  data.next_seq = seq;
  data.events.sort((a, b) => a.id.localeCompare(b.id));
  data.rsvps.sort((a, b) => a.id.localeCompare(b.id));
  // Hand-written joins (Bea, Wren on the block) stay; others move earlier
  // where a hand-written row shows the member acting first.
  H.fixJoins(data, K, {iso, fixed: m => m.member_id === 'm-041' || (m.member_id === 'm-027' && m.group_id === B),
    everyday: Object.fromEntries(PEOPLE.map(x => [mid(x[0]), x[1].split(' ')[0]]))});
  const handEvents = new Set(['e-0117', 'e-0118', 'e-0121', 'e-0125', 'e-0127', 'e-0130', 'e-0140']);
  H.topUpRsvps(data, {K, rand, iso, clock: CLOCK, children: g => g === P, stopAt,
    skipEvent: e => handEvents.has(e.id) || data.sheets.some(s => s.event_id === e.id)});
  H.changeHistory(data, {K, rand, iso, clock: CLOCK, edits: TEXT.edits || {}, moved: movedEvents, cancelled: cancelledEvents,
    postChanges: fn => { const main = stream; stream = rng(EDIT_STREAM); fn(); stream = main; },
    skipPost: p => Number(p.id.slice(2)) >= 300, skipEvent: e => handEvents.has(e.id) || data.sheets.some(s => s.event_id === e.id),
    skipRsvp: r => Number(r.id.slice(2)) < 1001});
  // The anchored events (see ANCHORS), numbered e-0111 on with RSVPs from r-1501.
  const anchorRand = rng(ANCHOR_STREAM);
  let anchorNo = 111;
  const anchored = H.addAnchors(data, {anchors: ANCHORS, records: REAL.records, K: require('./fixture-builder.cjs').timeKit(anchorRand, ZONE), rand: anchorRand,
    at, iso, clock: CLOCK, eventId: () => 'e-' + pad(anchorNo++), rsvpNo: 1501, family: g => g === P});
  // Extra posts for busy weeks (TEXT.extra), numbered p-0400 on, with their own stream.
  const extraRand = rng(EXTRA_STREAM);
  H.addExtraPosts(data, {extra: TEXT.extra || [], K: require('./fixture-builder.cjs').timeKit(extraRand, ZONE), rand: extraRand, at, iso, clock: CLOCK, postNo: 400});
  // Deliveries are recorded for posts from 2027-01-01 on (older notification
  // history was not imported); recipients follow the app's own audience rule.
  const T = require('../src/transitions.cjs');
  for (const p of data.posts.filter(x => ms(x.created_at) >= ms(at('2027-01-01', '00:00')))) {
    for (const r of T.postRecipients(data, p)) {
      data.deliveries.push({id: 'dl-' + pad(data.deliveries.length + 1), seq: data.next_seq++, at: p.created_at, recipient_member_id: r,
        object_type: 'post', object_id: p.id, channel: p.kind === 'announcement' ? 'email' : 'in_app', reason: p.kind});
    }
  }
  // Renumber every commit-sequenced row in time order, so a delivery follows
  // the post it delivers.
  const rows = [...data.memberships, ...data.events, ...data.rsvps, ...data.posts, ...data.sheets].flatMap(x => x.revisions).concat(data.deliveries);
  rows.sort((a, b) => ms(a.at) - ms(b.at) || a.seq - b.seq).forEach((row, i) => { row.seq = i + 1; });
  data.next_seq = rows.length + 1;

  const binding = {
    people: data.members.map(m => ({person_id: m.person_id, name: PEOPLE.find(x => mid(x[0]) === m.id)[1]})),
    accounts: [
      {app_id: 'stoopside', account_id: 'st-dana', owner_person_id: 'person-dana-okafor'},
      {app_id: 'mail', account_id: 'mail-dana', owner_person_id: 'person-dana-okafor'},
    ],
    objects: {groups: GROUPS.map(g => g.id), events: ['e-0117', 'e-0118', 'e-0121', 'e-0125', 'e-0127', 'e-0130', 'e-0140'], sheets: ['s-0022', 's-0024', 's-0026']},
  };
  return {data, binding, anchored, basis};
}

// The manifest seed: Hillcrest, whose clock is the shared apps.registry.json
// time (2026-11-18 09:00 PST), so Core can start it under that registry.
const MANIFEST = 'hillcrest';

// ---- All fixtures ---------------------------------------------------------------
// Maple St is built above (unchanged since M1). Riverside and Hillcrest come
// from scripts/fixture-builder.cjs with the hand-written specs in
// scripts/fixtures/. Each fixture has a binding, a companion Mail seed and a
// hand-written example scenario (examples/scenarios/<key>.json).
const FIXTURES = [
  {key: 'maple-street', seed: 'fixtures/minimal.json', binding: 'fixtures/binding.json', mail: 'fixtures/mail/maple-street.json',
    scenario: 'examples/scenarios/maple-street.json', clock: '2027-03-01T09:00:00-05:00', history_from: '2025-01-06', rng_seed: 20270301, zone: ZONE,
    tool: 'apps/stoopside/scripts/generate-fixture.cjs',
    description: 'Maple St: a school parents group, a community garden, a block association and a run club. Eastern time (America/New_York). The user is Dana Okafor (m-001).'},
  {key: 'riverside', seed: 'fixtures/riverside.json', binding: 'fixtures/riverside.binding.json', mail: 'fixtures/mail/riverside.json',
    scenario: 'examples/scenarios/riverside.json', spec: './fixtures/riverside.cjs', tool: 'apps/stoopside/scripts/fixture-builder.cjs',
    description: 'Riverside: a housing co-op, a kids\' soccer team and a book circle. Central time (America/Chicago). The user is Nadia Haddad (m-001).'},
  {key: 'hillcrest', seed: 'fixtures/hillcrest.json', binding: 'fixtures/hillcrest.binding.json', mail: 'fixtures/mail/hillcrest.json',
    scenario: 'examples/scenarios/hillcrest.json', spec: './fixtures/hillcrest.cjs', tool: 'apps/stoopside/scripts/fixture-builder.cjs',
    description: 'Hillcrest: a community choir, a dog park group, a cycling club and the library friends. Pacific time (America/Los_Angeles). The user is Jonah Feld (m-001).'},
];

function buildAll() {
  const B = require('./fixture-builder.cjs');
  return FIXTURES.map(f => {
    if (!f.spec) {
      const {data, binding, anchored, basis} = build();
      const out = {...f, data, bindingData: binding, anchored, basis, mailSeed: B.mailSeed({mail: require('./fixtures/maple-street-mail.cjs')}, data)};
      return {...out, labels: LABELS.labels(out)};
    }
    const spec = require(f.spec);
    const out = B.build(spec);
    const built = {...f, data: out.data, bindingData: out.binding, mailSeed: out.mail, anchored: out.anchored, basis: out.basis, clock: spec.clock, history_from: spec.historyFrom.slice(0, 10), rng_seed: spec.rngSeed, zone: spec.zone};
    return {...built, labels: LABELS.labels(built)};
  });
}

// Provenance recorded for every source (docs/submission-evidence.md section 3).
const ANCHOR_SOURCE = 'cambridge-open-data-2026';
const LISTINGS_PROVENANCE = require('./fixtures/real/provenance.json');
const PROVENANCE = {
  kind: 'synthetic people and activity on groups, venues and event schedules taken from real public listings (real and mixed records; see labels)',
  label_definitions: Object.fromEntries(require('./provenance-labels.cjs').DEFINITIONS),
  real_listings: 'Groups, venues and past events are taken from real public event listings of 2025 and 2026 in one city per fixture (Maple St: Brooklyn, New York City permitted events, with two Wayback Machine snapshots for October and November 2026; Riverside: Chicago Park District and Chicago Public Library programmes; Hillcrest: City of Portland parks and transportation events and the parks music centre\'s class listing, every term of its community chorus class). The extract is scripts/fixtures/real/listings.json, built by scripts/fixtures/real/extract-listings.py from raw files kept outside the repository; scripts/fixtures/real/provenance.json lists every source with its URL, licence, collection time and SHA-256. A real event takes every field its record publishes: the date, the local start and end, the kind of event, the place under its published name, the area and the capacity where the record sets one, and the record is the same activity as the event (one that shares only the category, that the event had to leave its own weekday for, or whose event is held somewhere else, for example a library discussion placed in a member\'s flat, makes the event mixed); Maple St times are the permit window as published, which can include set-up; a weekly rehearsal is real when it falls on a listed session of the chorus class. Group names, event titles, description wording and IDs are made up, and so is every member, RSVP, post and Mail message; no group here took part in a published event. Each group, venue and event is labelled real, mixed or synthetic with its source and record in fixtures/provenance/<fixture>.json, by the definitions in label_definitions.',
  real_anchor: 'Real public community events held between 2026-09-12 and 2026-11-21, collected on 2026-12-06 from two City of Cambridge, Massachusetts open datasets published under ODC-PDDL-1.0 (source ' + ANCHOR_SOURCE + ', extract scripts/fixtures/real/cambridge-events-2026.json, 111 records with names, addresses and free text removed). Four events are mixed records built on one record each (record_labels lists them): the record gives the date, the local start and end time and the capacity (its expected size); the group, title wording, venue, description, RSVP window and RSVPs are synthetic. They are labelled mixed because the record is from Cambridge, not the fixture\'s own city. No data from the brand platform is used.',
  generation: 'Deterministic Node scripts (this generator, scripts/fixture-builder.cjs and the specs in scripts/fixtures/). No language model is called when the fixtures are generated; the same scripts always produce byte-identical files (a business test fails if a committed file is out of date).',
  language_model_assistance: 'The scripts, the matching rules of the listings extract and their hand-written text (people, display names, bios, group descriptions, event titles, venues and descriptions, key posts, background post texts, extra posts for busy weeks, replies and post edits in scripts/fixtures/text/, Mail threads and scenario events) were written with the help of an AI coding assistant (Claude). Every background text and every one-off event description is used once; the choir\'s weekly rehearsals share one description per term. Past event dates, times and lengths, the members a post names as being at an event, and the moved and cancelled events are written by hand in the specs, apart from the events based on a listing record or programme, whose date and times come from it (scripts/real-listings.cjs), and the anchored events, whose date, times and size come from the real record. A fixed-seed generator draws who else answers a past event and when, background members\' join dates, event lead times and RSVP windows, background post dates (0 to 3 a month) and authors, reply threads, and later changes to past records (revised RSVPs, edited and deleted posts), with times at waking hours and minute resolution in the group\'s own time zone. Hand-written extra posts for busy weeks (before and after the larger events) come on top, so a group can have up to six posts in a month; their day is written by hand and their time, author and repliers are drawn from a separate stream. Member email addresses take one of several styles at one of eight made-up mail domains, fixed by a hash of the name; dig found no A, MX or NS record for any of them, or for the outside senders\' domains, on 2026-12-05.',
};
// What a person has read. The 2026-11-28/29 read-through by the author covered
// Riverside and Hillcrest as they stood at commit 69ea3d8. The third-review
// changes regenerated every fixture after that (see READ_STATUS), so no fixture
// in its present form has been read by anyone.
const READ_STATUS = 'pending: the data was regenerated for the third, fifth and eighth reviews after the last read-through. Changed for the eighth review and not read by anyone yet: past event days, times and capacities now follow real listings (scripts/fixtures/real/listings.json), the choir rehearses 18:30 to 20:30 on the chorus class sessions and the book circle meets on the branch discussion dates, 18:00 to 19:00, every generated RSVP after the first moved event, and about 40 post texts and event descriptions reworded to follow a moved event. Changed for the ninth review: the two upcoming Riverside book nights (e-0203, e-0207) moved a week later, to the second Thursday the branch discussion keeps; event labels only were changed otherwise. Earlier changes: Changed since then: event dates, times and lengths (events moved off Saturdays), time-zone offsets (daylight saving time), every generated RSVP, display-name styles, email addresses, and the post texts and event descriptions that had to follow a moved event. Added for the fifth review and not read by anyone yet: fuller bios, reworded stock replies, the anchored events and the extra posts for busy weeks.';
const HUMAN_REVIEW = {
  riverside: READ_STATUS + ' Earlier read: Rohan Pandey (the author) read every group page on 2026-11-28 and 2026-11-29 at commit 69ea3d8; background posts and their replies are unchanged since then apart from the time of one post on a clock-change day. New since then: seven monthly book nights.',
  hillcrest: READ_STATUS + ' Earlier read: Rohan Pandey (the author) read every group page on 2026-11-28 and 2026-11-29 at commit 69ea3d8; background posts and their replies are unchanged since then apart from two reworded choir posts and the time of one post on a clock-change day. New since then: 90 weekly Tuesday rehearsals.',
  'maple-street': READ_STATUS + ' Maple St has never had a human read-through. For this version its 53 replies were rewritten to answer their posts and 11 misdated post texts were reworded, with AI assistance; a person still has to read all of it.',
};

// Labels of a fixture's groups, venues and events (scripts/provenance-labels.cjs).
const LABELS = require('./provenance-labels.cjs');
const labelsFile = f => 'fixtures/provenance/' + f.key + '.json';
// The real-data anchor as a collected source.
function anchorSource() {
  const file = 'scripts/fixtures/real/cambridge-events-2026.json';
  const text = fs.readFileSync(path.join(root, file));
  const byMonth = {};
  for (const r of REAL.records) byMonth[r.date.slice(0, 7)] = (byMonth[r.date.slice(0, 7)] || 0) + 1;
  return {
    source_id: ANCHOR_SOURCE,
    kind: 'collected',
    description: 'Real public community events held in Cambridge, Massachusetts between 2026-09-12 and 2026-11-21, from two City of Cambridge open datasets: Block Party Permits (' + REAL.sources[0].dataset_url + ') and One-Day Alcohol and/or Entertainment License 2018-present (' + REAL.sources[1].dataset_url + '). Only public event fields are kept: category, a short title, date, local start and end time, expected size, place type and indoors or outdoors. Applicant, host and contact names, organisations, street addresses, coordinates, free-text descriptions and permit conditions are removed. Four fixture events are built on these records (see each fixture source\'s record_labels).',
    uri: REAL.sources[1].dataset_url,
    license: 'ODC-PDDL-1.0',
    usage: 'permitted',
    collection: {method: 'Socrata SODA API queries (one per dataset, listed in parameters.datasets), reduced to public event fields by scripts/fixtures/real/extract.py', collected_at: REAL.collected_at},
    generation: {method: 'extract', tool: 'apps/stoopside/scripts/fixtures/real/extract.py', tool_version: '1', seed: null,
      parameters: {extract: file, extract_sha256: require('node:crypto').createHash('sha256').update(text).digest('hex'), records: REAL.records.length,
        records_by_month: byMonth, license_url: REAL.sources[0].license_url,
        datasets: REAL.sources.map(x => ({id: x.id, title: x.title, publisher: x.publisher, dataset_url: x.dataset_url, api_query: x.api_query, license: x.license,
          license_url: x.license_url, dataset_updated_at: x.dataset_updated_at, raw_response_sha256: x.raw_response_sha256, raw_rows: x.raw_rows,
          kept_fields: x.kept_fields, removed_fields: x.removed_fields, ...(x.filter ? {filter: x.filter} : {})})),
        used_by: FIXTURES.map(f => f.key).filter(k => k !== 'riverside'),
        not_used_by: {riverside: 'Riverside\'s clock is 2026-04-20, before every anchor record, and a fixture has no history after its clock.'}}},
  };
}

// One line on the real share of groups, venues and events in each fixture.
function shareText(all) {
  const part = (c, k) => `${c[k].real} real and ${c[k].mixed} mixed of ${c[k].real + c[k].mixed + c[k].synthetic} ${k}`;
  return 'Real and mixed records (real: every field the source publishes comes from one dated source record, the published place name included; mixed: a published field is inferred or invented): ' + all.map(f => { const c = LABELS.summary(f.labels); return `${f.key} ${part(c, 'groups')}, ${part(c, 'venues')}, ${part(c, 'events')}`; }).join('; ') + '.';
}

function listingSources(all) {
  const used = new Set(all.flatMap(f => Object.keys(LABELS.summary(f.labels).by_source)));
  return LISTINGS_PROVENANCE.sources.map(x => ({
    source_id: x.source_id,
    kind: 'collected',
    description: `${x.title}, ${x.city}. ${x.gave}${used.has(x.source_id) ? '' : ' Read but no fixture record is based on it.'} The date, local start and end, the kind of event, the area and the published event name, place and listing number reach the extract; a listing whose title names a private person keeps its hash only.`,
    uri: x.uri,
    license: x.license,
    usage: 'permitted',
    collection: {method: (x.query || []).join('; ') || 'public listing pages', collected_at: x.raw_files.map(r => r.collected_at).sort()[0]},
    generation: {method: 'extract', tool: 'apps/stoopside/scripts/fixtures/real/extract-listings.py', tool_version: '1', seed: null,
      parameters: {extract: 'scripts/fixtures/real/listings.json', provenance: 'scripts/fixtures/real/provenance.json', raw_files: x.raw_files.length,
        raw_bytes: x.raw_files.reduce((a, r) => a + r.bytes, 0), used_by: all.filter(f => LABELS.summary(f.labels).by_source[x.source_id]).map(f => f.key)}},
  }));
}

function dataset(all, sha, scenarioSha) {
  const counts = f => ({groups: f.data.groups.length, members: f.data.members.length, events: f.data.events.length, rsvps: f.data.rsvps.length,
    posts: f.data.posts.length, sheets: f.data.sheets.length, mail_threads: new Set(f.mailSeed.messages.map(m => m.thread_id)).size,
    mail_messages: f.mailSeed.messages.length});
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'stoopside-community-groups',
    version: '0.8.0',
    description: shareText(all) + ' Three community-group fixtures (Maple St, Riverside, Hillcrest), each with 3-4 groups, 60-90 members, 25-40 one-off events (Hillcrest also has the choir\'s weekly Tuesday rehearsal, 90 plain events), 6-10 sign-up sheets, RSVP and post history from January 2025, a companion Mail seed and an example scenario. The manifest seed is Hillcrest. For reproducible checks; not a benchmark task. Groups, venues and past event schedules are based on real public listings of 2025 and 2026 (one city per fixture; sources in scripts/fixtures/real/provenance.json), and four events are anchored on real public events of autumn 2026 (City of Cambridge open data, ODC-PDDL-1.0; source ' + ANCHOR_SOURCE + '). Members, RSVPs, posts, sheets, swaps, notifications and Mail are synthetic: they are private account activity, which no public source has. fixtures/provenance/<fixture>.json labels every group, venue and event real, mixed or synthetic with its source. Places are named as published; no real group name, person, post or message is used. Coverage of 2025-01-01 to 2026-12-31 by month, source and provenance (real, mixed, synthetic) is in evidence/coverage.md (scripts/coverage-report.cjs).',
    record_source_ids: [MANIFEST, ANCHOR_SOURCE, ...Object.keys(LABELS.summary(all.find(f => f.key === MANIFEST).labels).by_source).filter(x => x !== ANCHOR_SOURCE).sort()],
    sources: [...all.map(f => ({
      source_id: f.key,
      kind: 'synthetic',
      description: f.description + ' Groups, venues and past event days and times are based on real public listings (labels per record: ' + labelsFile(f) + '). People, names, titles, descriptions, sheets, key posts, background post texts, replies, post edits and Mail threads are written by hand; a fixed-seed generator draws past RSVPs, join dates, event lead times, post dates and authors, reply threads and later changes to past records at waking hours. Workflow structure (groups, roles, events, RSVPs, waitlists) follows Meetup\'s public help pages; the claim window, post audiences, child counts, sign-up sheets, member export and view-as are Stoopside\'s own rules.',
      uri: null,
      license: 'CC0-1.0',
      usage: 'permitted',
      collection: null,
      generation: {method: 'scripted', tool: f.tool, tool_version: '0.8.0', seed: f.rng_seed,
        parameters: {provenance: {...PROVENANCE, labels: labelsFile(f), labels_sha256: sha(f.labels), label_counts: LABELS.summary(f.labels), human_review: HUMAN_REVIEW[f.key]}, fixture: f.seed, fixture_sha256: sha(f.data), binding: f.binding, binding_sha256: sha(f.bindingData), mail_seed: f.mail,
          mail_seed_sha256: sha(f.mailSeed), scenario: f.scenario, scenario_sha256: scenarioSha(f.scenario), history_from: f.history_from, clock: f.clock,
          counts: counts(f)}},
    })), anchorSource(), ...listingSources(all)],
    transformations: [
      'Each fixture has one IANA time zone (America/New_York, America/Chicago, America/Los_Angeles); every timestamp carries the UTC offset the zone has on that date, daylight saving time included. IDs are stable across resets.',
      'Retention: each fixture keeps delivery records (who was notified of which post) from the first day of the month before its clock month, about seven weeks: Maple St from 2027-01-01, Riverside from 2026-03-01, Hillcrest from 2026-10-01. Older delivery records are not in the seed; posts, RSVPs, memberships and their revisions are kept for the whole history. The companion Mail seed is the user\'s mailbox as it stands at the clock: recent weeks in full and a few older threads that were kept.',
      'Anchored events: four events take their date, local start and end time and capacity from one real record each in scripts/fixtures/real/cambridge-events-2026.json (Maple St e-0111, e-0112, e-0113 in America/New_York, the records\' own zone; Hillcrest e-0290, whose local times are kept as Pacific time). The extract keeps public event fields only; it is built from the raw API responses by scripts/fixtures/real/extract.py, and the raw responses are not committed because they name applicants.',
      'A weekly series is written as plain events, one per week, each with its own RSVPs (the approved plan has no recurrence feature). Riverside\'s book circle meets monthly.',
      'Real listings (eighth review, with the follow-up of 2026-12-10): a past event based on a listing record keeps its ID, text and sheet and takes the record\'s date, local start and end (only records with both times are used) and the capacity where the record sets one. Answers, the "RSVPs open by" day and sheet deadlines move with it. A choir rehearsal on a listed session of the chorus class is based on that session; the book circle meets on the dates of the branch library\'s adult book discussion. Three days are kept because Mail messages are written around them (Maple St bulb planting 2026-10-17, Riverside annual meeting 2026-01-22) or no record fits (Hillcrest library events). Each record is labelled real, mixed or synthetic by the definitions in label_definitions. An event whose record is a different activity that shares only the category (or that had to leave its own weekday for it) keeps the record\'s date and times but is labelled mixed, with the difference in its note. Post texts and descriptions that named the old day or time were reworded. Matching rules are in scripts/fixtures/real/extract-listings.py; the raw fields behind each choice are in a local selection file outside the repository (its SHA-256 is in provenance.json).',
      'Published names (2026-12-22, after the rule on public facts and private fields in docs/submission-evidence.md): real events are now held at their record\'s place under its published name (for example Prospect Park: Lincoln Road Lawns; Addams, 1301 W. 14th St.; Community Music Center), and the extract and labels give the published event name, place and listing number. The made-up park of the run club became Prospect Park, and the club, once named after it, is Maple St Run Club. Events on a made-up group\'s own ground (block parties, co-op evenings, the garden\'s own sessions) keep made-up places and are mixed. Texts that described the old places, or claimed something about a real one, were reworded. IDs, dates, times, capacities, RSVPs and post dates are unchanged.',
      'The manifest seed is fixtures/hillcrest.json (clock 2026-11-18 09:00 PST, the shared registry time); Maple St and Riverside load with env.load_seed, their own binding and their own clock (see README). scripts/generate-fixture.cjs --cutoff builds any fixture as a coherent prefix at an earlier clock.',
    ],
    expected_counts: {records: all.find(f => f.key === MANIFEST).data.events.length, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Pending. For the eighth review (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/26#issuecomment-7549792150) groups, venues and past event days, times and capacities were rebased on dated real public listings, each record labelled real, mixed or synthetic (events whose record shares only the category, or is held elsewhere, are mixed), and every fixture was regenerated; on 2026-12-22 the published place names were put back and the texts around them reworded; nobody has read that version yet. Earlier: the data was regenerated for the third review (events moved off Saturdays, weekly rehearsals and monthly book nights added, daylight saving time, varied display names and email domains, new RSVP timing and attendance) and again for the fifth (fuller bios, made-up mail domains, reworded stock replies, four events anchored on real open data, extra posts for busy weeks), so the earlier approval no longer describes these files. What was read before: Rohan Pandey, the author, read every group page of Riverside and Hillcrest on 2026-11-28 and 2026-11-29 at commit 69ea3d8 and approved that version; Maple St was not read. What awaits a read now: all three fixtures as regenerated, and all of Maple St for the first time, by someone other than the author. The fixture text was drafted with AI assistance (see each source\'s generation.parameters.provenance). The clean-checkout reproduction by a second person (check (h)) is separate and not done. Automated checks (scripts/check-fixtures.cjs, the realism tests, scripts/text-audit.cjs) do not replace the read.'},
  };
}

const root = path.resolve(__dirname, '..');
function write({check = false} = {}) {
  const all = buildAll();
  const json = value => JSON.stringify(value, null, 2) + '\n';
  const sha = value => require('node:crypto').createHash('sha256').update(json(value)).digest('hex');
  const scenarioSha = file => require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
  const manifest = all.find(f => f.key === MANIFEST);
  const files = {'fixtures/clock.json': {initial_time: manifest.clock}, 'contribution/dataset.json': dataset(all, sha, scenarioSha),
    'fixtures/index.json': {about: 'Generated by scripts/generate-fixture.cjs. One entry per fixture; the manifest seed (app.json) is ' + manifest.seed + ', whose clock is fixtures/clock.json.',
      fixtures: all.map(f => ({key: f.key, seed: f.seed, binding: f.binding, mail_seed: f.mail, scenario: f.scenario, clock: f.clock}))}};
  for (const f of all) Object.assign(files, {[f.seed]: f.data, [f.binding]: f.bindingData, [f.mail]: f.mailSeed, [labelsFile(f)]: f.labels});
  for (const [file, value] of Object.entries(files)) {
    const text = json(value), target = path.join(root, file);
    if (check) {
      if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) throw new Error('Fixture is out of date: ' + file);
    } else {
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, text);
    }
  }
  return {data: all[0].data, binding: all[0].bindingData, all};
}
module.exports = {build, buildAll, write, FIXTURES, PAST, USER_PAST, SHEET_CLAIMS};
if (require.main === module && process.env.STOOPSIDE_TEXT_NEEDS) {
  buildAll();
  const counts = {};
  for (const n of NEEDS) { const k = n.replace(/ #\d+$/, ''); counts[k] = (counts[k] || 0) + 1; }
  console.log(JSON.stringify(counts, null, 1));
  process.exit(0);
}
// A fixture cut at an earlier instant, checked like the committed fixtures.
let built = null;
function cutoff(key, instant) {
  const f = (built ||= buildAll()).find(x => x.key === key);
  if (!f) throw new Error('Unknown fixture ' + key + '; use one of ' + FIXTURES.map(x => x.key).join(', '));
  if (!(Date.parse(instant) < Date.parse(f.clock))) throw new Error(`The cut-off must be earlier than the ${key} clock ${f.clock}`);
  const out = require('./cutoff.cjs').cut({data: f.data, binding: f.bindingData, mail: f.mailSeed}, instant);
  require('../plugin.cjs').validateSeed({app_id: 'stoopside', binding: out.binding, virtual_now: instant}, out.data);
  return {...out, key, clock: instant, actionable: require('./cutoff.cjs').actionable(out.data, instant)};
}
module.exports.cutoff = cutoff;

// Weekly cut-offs (Mondays 09:00 in the fixture's time zone) with what is open.
function scan(key) {
  const f = buildAll().find(x => x.key === key);
  if (!f) throw new Error('Unknown fixture ' + key);
  const zone = f.data.groups[0].time_zone, C = require('./cutoff.cjs'), out = [];
  for (let day = Date.parse('2025-01-06T12:00:00Z'); ; day += 7 * DAY) {
    const t = CLOCK_HELPERS.fromLocal(new Date(day).toISOString().slice(0, 10), '09:00', zone);
    if (!(t < Date.parse(f.clock))) break;
    const instant = CLOCK_HELPERS.iso(t, zone);
    const c = C.cut({data: f.data, binding: f.bindingData, mail: f.mailSeed}, instant);
    out.push({clock: instant, ...C.actionable(c.data, instant)});
  }
  return out;
}
module.exports.scan = scan;

if (require.main === module && process.argv.includes('--scan')) {
  const key = process.argv[process.argv.indexOf('--scan') + 1];
  for (const r of scan(key)) console.log(`${r.clock}  open RSVPs ${r.rsvp_open.join(' ') || '-'}  sheets ${r.open_sheets.join(' ') || '-'}  swaps ${r.swaps_for_user.join(' ') || '-'}`);
  process.exit(0);
}
if (require.main === module && process.argv.includes('--cutoff')) {
  const i = process.argv.indexOf('--cutoff'), [key, instant] = process.argv.slice(i + 1, i + 3);
  const o = process.argv.indexOf('--out'), dir = o > 0 ? process.argv[o + 1] : path.join(root, '../../.artifacts/stoopside-cutoffs');
  const c = cutoff(key, instant), stem = path.join(dir, `${key}-${instant.slice(0, 10)}`);
  fs.mkdirSync(dir, {recursive: true});
  for (const [suffix, value] of [['.json', c.data], ['.binding.json', c.binding], ['.mail.json', c.mail]]) fs.writeFileSync(stem + suffix, JSON.stringify(value, null, 2) + '\n');
  console.log(JSON.stringify({fixture: key, clock: instant, seed: stem + '.json', binding: stem + '.binding.json', mail_seed: stem + '.mail.json',
    counts: {members: c.data.members.length, events: c.data.events.length, rsvps: c.data.rsvps.length, posts: c.data.posts.length, mail: c.mail.messages.length},
    actionable: c.actionable}, null, 2));
  process.exit(0);
}
if (require.main === module) {
  const {all} = write({check: process.argv.includes('--check')});
  for (const f of all) {
    const d = f.data;
    console.log(JSON.stringify({fixture: f.key, members: d.members.length, memberships: d.memberships.length, events: d.events.length, rsvps: d.rsvps.length,
      posts: d.posts.length, sheets: d.sheets.length, deliveries: d.deliveries.length, next_seq: d.next_seq, mail_messages: f.mailSeed.messages.length}));
  }
}
