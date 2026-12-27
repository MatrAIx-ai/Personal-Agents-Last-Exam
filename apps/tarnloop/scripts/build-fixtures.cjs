#!/usr/bin/env node
'use strict';
// Builds the delivered dataset and the smoke fixture:
//   fixtures/minimal.json              the seed: everything before the fixture clock (2025-01-01 to 2026-11-17)
//   fixtures/schedules/late-2026.json  events from the clock to 2026-12-31, applied by a run through Infra
//   fixtures/smoke.json                a small seed cut from the full one, for unit tests
// Places, people and challenges are written directly; everything that happened (uploads, edits, follow
// requests, comments, invitations, tags, joins) is replayed through the App's own handlers, so every
// stored record, notification and log row is one the App produced.
// Run with --check to rebuild in memory and compare byte for byte.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const d = require('../lib/derive.cjs');
const binding = require('../fixtures/binding.json');
const CLOCK = require('../fixtures/clock.json').initial_time;
const APP = 'tarnloop', ZONE = 'America/Los_Angeles';

// ---- deterministic helpers ----
let state = 0x7a2b10c0;
const rand = () => { state |= 0; state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = rows => rows[int(0, rows.length - 1)];
const chance = p => rand() < p;
const shuffle = rows => { const a = [...rows]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Local times are Pacific; the offset follows the calendar through Node's built-in Intl, so both yearly changes are right.
const zone = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, timeZoneName: 'longOffset'});
function iso(utcMs) {
  const offset = zone.formatToParts(new Date(utcMs)).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  const minutes = (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return new Date(utcMs + minutes * 60000).toISOString().slice(0, 19) + offset;
}
const at = text => Date.parse(text), DAY = 86400000, MIN = 60000, HOUR = 3600000;
const local = (y, m, day, h = 0, min = 0) => { let utc = Date.UTC(y, m - 1, day, h + 8, min); if (iso(utc).slice(11, 16) !== String(h).padStart(2, '0') + ':' + String(min).padStart(2, '0')) utc -= HOUR; return utc; };   // Pacific wall time
const ymd = ms => iso(ms).slice(0, 10);

// ---- places (all invented; a fictional town on the Pacific coast) ----
const P = (id, name, area) => ({place_id: 'plc-' + id, name, area});
const places = [P('alder-court', 'Alder Court', 'Northside'), P('quay-street', 'Quay Street', 'Old Harbor'), P('pier-9', 'Pier 9', 'Old Harbor'), P('harbor-park', 'Harbor Park', 'Old Harbor'),
  P('saltmarsh-gate', 'Saltmarsh Gate', 'Saltmarsh'), P('ridge-trailhead', 'Ridge Trailhead', 'Fir Ridge'), P('tidewater-pool', 'Tidewater Pool', 'Midtown'), P('foundry-gym', 'Foundry Gym', 'Midtown'),
  P('harrier-field', 'Harrier Field', 'Northside'), P('lighthouse', 'Marrow Point Lighthouse', 'Marrow Point'), P('ferry-landing', 'Ferry Landing', 'Old Harbor'), P('mill-bridge', 'Mill Bridge', 'Riverside'),
  P('cedar-hollow', 'Cedar Hollow', 'Fir Ridge'), P('orchard-lane', 'Orchard Lane', 'Eastfield'), P('larch-clinic', 'Larch Street Clinic', 'Midtown'), P('market-square', 'Market Square', 'Midtown'),
  P('north-beach', 'North Beach', 'Northside'), P('quarry-lake', 'Quarry Lake', 'Eastfield'), P('fir-summit', 'Fir Summit', 'Fir Ridge'), P('stone-steps', 'Stone Steps', 'Marrow Point'),
  P('river-mouth', 'River Mouth', 'Riverside'), P('boatyard', 'Boatyard', 'Old Harbor'), P('cannery-row', 'Cannery Row', 'Old Harbor'), P('heron-point', 'Heron Point', 'Saltmarsh'),
  P('old-rail-trail', 'Old Rail Trail', 'Riverside'), P('windmill-hill', 'Windmill Hill', 'Eastfield'), P('library', 'Carrow Library', 'Midtown'), P('school-lane', 'School Lane', 'Northside')];

// ---- people (all invented) ----
const HARRIERS = 'Marrow Bay Harriers', WHEELERS = 'Saltmarsh Wheelers', MASTERS = 'Tidewater Masters';
const A = (id, name, clubs = [], person = null) => ({athlete_id: 'ath-' + id, name, clubs, person_id: person});
const me = A('voss', 'Kalinda Voss', [HARRIERS, WHEELERS], 'person-kalinda');
// 26 who end as accepted followers
const ACCEPTED = [A('ibe', 'Rafael Ibe', [HARRIERS], 'person-rafael'), A('whitlock', 'Dana Whitlock', [WHEELERS], 'person-dana'), A('castellane', 'Oren Castellane', [HARRIERS], 'person-oren'),
  A('mvoss', 'Mirela Voss', [], 'person-mirela'), A('adeyemi', 'Folake Adeyemi', [HARRIERS]), A('brandt', 'Jonas Brandt', [WHEELERS]), A('okonjo', 'Chidi Okonjo', [HARRIERS]), A('lindqvist', 'Saga Lindqvist', [MASTERS]),
  A('tanaka', 'Haruto Tanaka', [HARRIERS, MASTERS]), A('reyes', 'Marisol Reyes', [WHEELERS]), A('petrov', 'Anya Petrov', [HARRIERS]), A('nakamura', 'Emi Nakamura', []), A('delacroix', 'Luc Delacroix', [WHEELERS]),
  A('ferreira', 'Tomas Ferreira', [HARRIERS]), A('haddad', 'Layla Haddad', [MASTERS]), A('oduya', 'Kwame Oduya', [HARRIERS]), A('sorensen', 'Mette Sorensen', [WHEELERS]), A('whitfield', 'Gareth Whitfield', []),
  A('banerjee', 'Ishaan Banerjee', [HARRIERS]), A('kowalczyk', 'Zofia Kowalczyk', [WHEELERS]), A('achebe', 'Nneka Achebe', [HARRIERS]), A('morrow', 'Calla Morrow', []), A('ruiz', 'Esteban Ruiz', [WHEELERS, HARRIERS]),
  A('lang', 'Pim Lang', [MASTERS]), A('ostrander', 'Beck Ostrander', [HARRIERS]), A('yilmaz', 'Deniz Yilmaz', [])];
const PENDING = [A('carver', 'M. Carver', []), A('halloran', 'Siobhan Halloran', [HARRIERS]), A('quist', 'Arlo Quist', []), A('vance', 'R. Vance', [])];
const DECLINED = [A('strand', 'J. Strand', []), A('pell', 'Corin Pell', [])], WITHDRAWN = [A('amato', 'Gia Amato', [WHEELERS]), A('rook', 'Dex Rook', [])];
const REMOVED = [A('thorne', 'Victor Thorne', []), A('lisle', 'Paloma Lisle', [WHEELERS])], LEFT = [A('nygaard', 'Stellan Nygaard', [HARRIERS])];
const NEVER = [A('okafor', 'Ada Okafor', [HARRIERS]), A('brisco', 'Hale Brisco', [WHEELERS]), A('minh', 'Tran Minh', [MASTERS]), A('yarrow', 'June Yarrow', [HARRIERS]), A('falk', 'Edda Falk', [])];
const athletes = [me, ...ACCEPTED, ...PENDING, ...DECLINED, ...WITHDRAWN, ...REMOVED, ...LEFT, ...NEVER];

let data = {account_id: 'tarnloop-kalinda',
  account: {athlete_id: me.athlete_id, time_zone: ZONE, default_visibility: 'followers', default_hide: [], follow_approval: 'required', hidden_zones: [{zone_id: 'zone-home', name: 'Home', place_ids: ['plc-alder-court']}]},
  places, athletes, followers: [], activities: [], companions: [], tags: [], comments: [], challenges: [], participations: [], notifications: [], ignored_events: [], log: [],
  counters: {activity: 0, comment: 0, notification: 0}};

// ---- replay through the App ----
let calls = 0, events = 0, schedule = null;   // schedule is set once the seed is finished: events are then kept instead of becoming history
const rename = {};
const ctx = (ms, role = 'agent') => ({app_id: APP, role, virtual_now: iso(ms), binding});
function tool(ms, name, args) {
  const out = plugin.handleTool(ctx(ms), structuredClone(data), APP + '.' + name, {...args, request_id: 'hist-' + String(++calls).padStart(4, '0'), expected_version: {epoch: 1, revision: calls}});
  data = out.data; return out.result;
}
function event(ms, name, payload) {
  const e = schedule ? {event_id: 'sch-tl-' + String(schedule.length + 1).padStart(3, '0'), at: iso(ms), operation: APP + '.' + name, payload}
    : {event_id: 'hist-ev-' + String(++events).padStart(4, '0'), at: iso(ms), operation: APP + '.' + name, payload};
  data = plugin.applyEvent(ctx(ms, 'infra'), structuredClone(data), e); if (schedule) schedule.push(e);
}
const queue = [];
let order = 0;
const plan = (ms, run) => queue.push({ms, order: order++, run});
const followersNow = () => d.acceptedFollowers(data);
const idOf = a => a.athlete_id;

// ---- followers ----
const request = (ms, a) => plan(ms, () => event(ms, 'follower.changed', {athlete_id: idOf(a), change: 'requested'}));
const respond = (ms, a, answer) => plan(ms, () => tool(ms, 'followers.respond', {id: idOf(a), answer}));
ACCEPTED.forEach((a, i) => { const ms = i < 4 ? local(2025, 1, 3 + i, 18, 10 + i * 7) : local(2025, 1, 12, 9, 0) + int(0, 640) * DAY + int(0, 600) * MIN; request(ms, a); respond(ms + int(2, 70) * HOUR, a, 'accepted'); });
// One follower was declined once and accepted when she asked again after joining the club.
request(local(2025, 2, 9, 20, 15), ACCEPTED[20]); respond(local(2025, 2, 10, 7, 40), ACCEPTED[20], 'declined');
DECLINED.forEach((a, i) => { const ms = local(2025, 7 + i * 9 > 12 ? 4 : 7, 14 + i * 3, 21, 5); request(i ? local(2026, 4, 17, 21, 5) : ms, a); respond((i ? local(2026, 4, 17, 21, 5) : ms) + 15 * HOUR, a, 'declined'); });
WITHDRAWN.forEach((a, i) => { const ms = local(2025 + i, 9 - i * 4, 6 + i, 13, 30); request(ms, a); plan(ms + 5 * DAY, () => event(ms + 5 * DAY, 'follower.changed', {athlete_id: idOf(a), change: 'withdrawn'})); });
REMOVED.forEach((a, i) => { const ms = local(2025, 3 + i * 5, 20, 19, 0); request(ms, a); respond(ms + 9 * HOUR, a, 'accepted'); const out = local(2026, 2 + i * 5, 11, 22, 15); plan(out, () => tool(out, 'followers.remove', {id: idOf(a)})); });
LEFT.forEach(a => { const ms = local(2025, 5, 2, 8, 0); request(ms, a); respond(ms + 4 * HOUR, a, 'accepted'); const out = local(2026, 6, 30, 17, 45); plan(out, () => event(out, 'follower.changed', {athlete_id: idOf(a), change: 'left'})); });
[[2026, 8, 23, 11, 5], [2026, 10, 30, 19, 40], [2026, 11, 13, 7, 55], [2026, 11, 16, 22, 10]].forEach((when, i) => request(local(...when), PENDING[i]));
// Zones added as life changed: her parents' street, then the clinic she goes to for her knee.
plan(local(2025, 3, 16, 20, 30), () => tool(local(2025, 3, 16, 20, 30), 'account.update', {id: data.account_id, patch: {hidden_zones: [...data.account.hidden_zones, {zone_id: 'zone-family', name: 'Mum and Dad', place_ids: ['plc-orchard-lane']}]}}));
plan(local(2026, 9, 8, 21, 0), () => tool(local(2026, 9, 8, 21, 0), 'account.update', {id: data.account_id, patch: {hidden_zones: [...data.account.hidden_zones, {zone_id: 'zone-clinic', name: 'Clinic', place_ids: ['plc-larch-clinic']}]}}));

// ---- challenges ----
const C = (id, name, sports, metric, goal, from, to, board, joined, left = null) => ({id: 'chl-' + id, name, sports, metric, goal, from: local(...from), to: local(...to), board, joined, left});
const CHALLENGES = [C('25-feb-run80', 'February 80 km', ['run'], 'distance_m', 80000, [2025, 2, 1], [2025, 3, 1], true, true),
  C('25-spring-ride300', 'Spring 300 km ride', ['ride'], 'distance_m', 300000, [2025, 4, 1], [2025, 5, 1], true, true), C('25-may-climb', 'May climb', ['run', 'hike'], 'elevation_gain_m', 2500, [2025, 5, 1], [2025, 6, 1], true, false),
  C('25-june-swim', 'June 12 km swim', ['swim'], 'distance_m', 12000, [2025, 6, 1], [2025, 7, 1], false, true), C('25-summer-streak', 'Summer twenty', ['run', 'ride', 'swim', 'hike', 'strength'], 'count', 20, [2025, 7, 1], [2025, 8, 1], false, true, [2025, 7, 19, 9, 30]),
  C('25-sep-100k', 'September Run 100K Challenge', ['run'], 'distance_m', 100000, [2025, 9, 1], [2025, 10, 1], true, true), C('25-autumn-hours', 'Autumn twenty hours', ['run', 'ride', 'hike'], 'moving_s', 72000, [2025, 10, 15], [2025, 11, 15], false, false),
  C('26-jan-base', 'January base 120 km', ['run'], 'distance_m', 120000, [2026, 1, 1], [2026, 2, 1], true, true), C('26-spring-ride', 'April 400 km ride', ['ride'], 'distance_m', 400000, [2026, 4, 1], [2026, 5, 1], true, true),
  C('26-aug-swim', 'August 10 km swim', ['swim'], 'distance_m', 10000, [2026, 8, 1], [2026, 9, 1], false, false),
  C('nov-100k', 'November Run 100K Challenge', ['run'], 'distance_m', 100000, [2026, 11, 1], [2026, 12, 1], true, true), C('autumn-climb', 'Autumn climb', ['run', 'hike'], 'elevation_gain_m', 4000, [2026, 10, 20], [2026, 12, 20], true, false),
  C('dec-streak', 'December twenty', ['run', 'ride', 'swim', 'hike', 'strength'], 'count', 20, [2026, 12, 1], [2027, 1, 1], false, false), C('newyear-ride', 'New Year 300 km ride', ['ride'], 'distance_m', 300000, [2027, 1, 1], [2027, 2, 1], true, false)];
const publish = (ms, x) => event(ms, 'challenge.published', {challenge: {challenge_id: x.id, name: x.name, sports: x.sports, metric: x.metric, goal: x.goal, starts_at: iso(x.from), ends_at: iso(x.to), has_leaderboard: x.board}});
CHALLENGES.forEach((x, i) => { const out = Math.min(Math.max(x.from - (6 + i % 5) * DAY + 9 * HOUR, local(2025, 1, 6, 9, 0) + i * HOUR), local(2026, 11, 9 + i % 5, 9, 0)), joinAt = Math.max(out + (1 + i % 3) * DAY + 3 * HOUR, x.from - 4 * DAY);
  plan(out, () => publish(out, x)); if (x.joined) plan(joinAt, () => tool(joinAt, 'challenges.join', {id: x.id})); if (x.left) plan(local(...x.left), () => tool(local(...x.left), 'challenges.leave', {id: x.id})); });

// The public partition of the challenges. December 2026 is the original's whole public list of 14 December 2026
// (data/sources/strava-challenges/2026-12-14.json): all 11 cards, names without the sponsor, published two days before the clock.
// The four monthly totals of that list (Run 100K, Ride 200K, Elevation, 400-minute) are filled in for every earlier month of the
// window with the same goals and sports. Two of those already existed under their own IDs and keep them.
const SOURCE = JSON.parse(fs.readFileSync(path.join(root, 'data/sources/strava-challenges/2026-12-14.json'), 'utf8'));
const REAL = SOURCE.challenges.map(c => c.tarnloop), MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SERIES = ['run-100k', 'ride-200k', 'elevation', '400-minute'], KEPT_IDS = {'2025-09:run-100k': 'chl-25-sep-100k', '2026-11:run-100k': 'chl-nov-100k'};
const origin = {};   // challenge_id -> how the record came to be; written to evidence/data/labels.json
for (const x of CHALLENGES) origin[x.id] = {label: 'synthetic', reason: 'invented for the history: the product publishes no list of past months, and this challenge exercises a rule the monthly series does not (' + x.metric + ' over ' + x.sports.join(', ') + (x.left ? ', left after joining' : '') + ')'};
for (let y = 2025, m = 2; y < 2026 || m <= 11; m === 12 ? (y++, m = 1) : m++) SERIES.forEach((key, k) => {
  const base = REAL.find(r => r.challenge_id === 'chl-26-12-' + key), stamp = y + '-' + String(m).padStart(2, '0'), kept = KEPT_IDS[stamp + ':' + key];
  const id = kept || 'chl-' + String(y).slice(2) + '-' + String(m).padStart(2, '0') + '-' + key;
  origin[id] = {label: 'filled', based_on: base.challenge_id, reason: 'the ' + base.name.replace(/ x Runna/, '').replace(/^December /, '') + ' of ' + MONTH_NAMES[m - 1] + ' ' + y + ', filled in from the December 2026 record of the same monthly series'};
  if (kept) return;
  const from = local(y, m, 1), to = m === 12 ? local(y + 1, 1, 1) : local(y, m + 1, 1), out = from - 6 * DAY + 9 * HOUR + (20 + 5 * k) * MIN;
  plan(out, () => event(out, 'challenge.published', {challenge: {challenge_id: id, name: base.name.replace(/ x Runna/, '').replace(/^December/, MONTH_NAMES[m - 1]), sports: base.sports, metric: base.metric, goal: base.goal, starts_at: iso(from), ends_at: iso(to), has_leaderboard: base.has_leaderboard}}));
});
REAL.forEach((r, i) => { const out = local(2026, 11, 16, 9, 5 * i);
  origin[r.challenge_id] = {label: 'real', source_id: SOURCE.source_id, collected_at: SOURCE.retrieved_at, page_sha256: SOURCE.raw_page_sha256};
  plan(out, () => event(out, 'challenge.published', {challenge: {challenge_id: r.challenge_id, name: r.name, sports: r.sports, metric: r.metric, goal: r.goal, starts_at: iso(local(2026, 12, 1)), ends_at: iso(local(2027, 1, 1)), has_leaderboard: r.has_leaderboard}})); });
// One more public card: "Something Beats Nothing Challenge" (12 October to 6 December 2026), the lead card of the signed-out list
// captured on 3 December (data/sources/strava-challenges/2026-12-08.json, also_seen). Published six days before it starts.
const EARLIER = JSON.parse(fs.readFileSync(path.join(root, 'data/sources/strava-challenges/2026-12-08.json'), 'utf8')).also_seen.filter(x => x.in_seed);
for (const x of EARLIER) { const t = x.tarnloop, [y1, m1, d1] = t.starts_at.split('-').map(Number), [y2, m2, d2] = t.ends_at.split('-').map(Number), from = local(y1, m1, d1), to = local(y2, m2, d2) + DAY, out = from - 6 * DAY + 9 * HOUR;
  origin[t.challenge_id] = {label: 'real', source_id: SOURCE.source_id, collected_at: '2026-12-03', page_sha256: x.capture_sha256};
  plan(out, () => event(out, 'challenge.published', {challenge: {challenge_id: t.challenge_id, name: t.name, sports: t.sports, metric: t.metric, goal: t.goal, starts_at: iso(from), ends_at: iso(to), has_leaderboard: t.has_leaderboard}})); }

// ---- activities ----
const TEXT = {
  runTitles: ['Harbor loop with the club', 'Easy miles', 'Tempo to the lighthouse', 'Recovery jog', 'Hill repeats on Windmill Hill', 'Progression run', 'Out along the rail trail', 'Track night'],
  rideTitles: ['Saltmarsh out and back', 'Coffee ride with the Wheelers', 'Ridge road climb', 'Flat spin to Heron Point', 'Headwind both ways'],
  notes: ['Left knee tight after 9 km; ice tonight.', 'Slept badly, kept it easy.', 'Knee fine today. Keep the cadence up.', 'Felt the calf on the hill. Tell Rafael on Thursday.', 'New insoles, no pain.', 'Skipped the last rep, heart rate would not come down.',
    'Physio says no speed work until the end of the month.', 'Good day. Remember this pace for the 10 km.'],
  descriptions: ['Fog on the water the whole way.', 'Legs heavy from Saturday.', 'First one in the new shoes.', 'Met the Tuesday group at the park.', 'Windy past the boatyard.', 'Negative split.'],
  comments: ['Strong finish!', 'Good pace. How did the hill feel?', 'Nice one. See you Saturday?', 'That headwind was no joke.', 'You made that look easy.', 'Save me a spot on the next one.', 'Solid week.', 'Welcome back!',
    'Which shoes are those?', 'Great morning for it.', 'Proud of you.', 'I could not keep up after the bridge.', 'Coffee after the next one is on me.', 'Was the path by the mill flooded again?', 'Look at that split.',
    'Text me when you plan the long one.', 'Good to see you out there.', 'How is the knee holding up?', 'Lovely route.', 'Next time take the ridge road.'],
  replies: ['Thanks! Legs felt good.', 'See you Saturday.', 'It was fine until the last kilometre.', 'Thank you. Easy week next.', 'Yes, same time.', 'Will do.'],
  tagTitles: ['Saturday long run', 'Wheelers club ride', 'Track session', 'Saltmarsh out and back', 'Ridge hike', 'Recovery spin', 'Harbor 10 km', 'Masters swim set']
};
const ROUTES = {run: [['plc-alder-court', 'plc-alder-court', 'Harbor loop'], ['plc-alder-court', 'plc-alder-court', 'North Beach and back'], ['plc-harbor-park', 'plc-harbor-park', 'Park laps'], ['plc-alder-court', 'plc-lighthouse', 'Lighthouse point to point'],
    ['plc-harrier-field', 'plc-harrier-field', 'Track and warm-up'], ['plc-mill-bridge', 'plc-river-mouth', 'River path'], ['plc-old-rail-trail', 'plc-old-rail-trail', 'Old rail trail']],
  long: [['plc-alder-court', 'plc-alder-court', 'Long harbor loop'], ['plc-harbor-park', 'plc-heron-point', 'Park to Heron Point'], ['plc-alder-court', 'plc-orchard-lane', 'Across town to Orchard Lane'], ['plc-old-rail-trail', 'plc-quarry-lake', 'Rail trail to the lake']],
  ride: [['plc-alder-court', 'plc-alder-court', 'Saltmarsh out and back'], ['plc-saltmarsh-gate', 'plc-saltmarsh-gate', 'Saltmarsh loop'], ['plc-alder-court', 'plc-fir-summit', 'Ridge road climb'], ['plc-pier-9', 'plc-heron-point', 'Coast road'],
    ['plc-alder-court', 'plc-orchard-lane', 'Eastfield lanes']],
  hike: [['plc-ridge-trailhead', 'plc-ridge-trailhead', 'Fir Ridge loop'], ['plc-cedar-hollow', 'plc-fir-summit', 'Cedar Hollow to the summit'], ['plc-stone-steps', 'plc-lighthouse', 'Stone Steps']],
  office: [['plc-quay-street', 'plc-quay-street', 'Quay lunch loop'], ['plc-quay-street', 'plc-pier-9', 'Quay to Pier 9'], ['plc-ferry-landing', 'plc-quay-street', 'Ferry landing back to the office']]};
const used = new Set();
const deviceId = ms => { const day = ymd(ms), base = 'act-' + (day.startsWith('2025') ? '25' : day.startsWith('2026') ? '' : day.slice(2, 4)) + day.slice(5, 7) + day.slice(8, 10); let id = base, n = 98; while (used.has(id)) id = base + String.fromCharCode(n++); used.add(id); return id; };
const round = (value, step) => Math.round(value / step) * step;
// One measured session: sport, start, distance (or null) and where. Durations follow from a pace or a speed.
function measured(sport, ms, {km = null, minutes = null, route = [null, null, null], heart = true} = {}) {
  const [start, end, name] = route;
  let moving, distance = null, gain = null;
  if (sport === 'run') { distance = km * 1000; moving = Math.round(distance * (310 + int(0, 50)) / 1000); gain = round(km * int(4, 13), 1); }
  else if (sport === 'ride') { distance = km * 1000; moving = Math.round(distance / (int(215, 270) / 10) * 3.6); gain = round(km * int(6, 13), 5); }
  else if (sport === 'hike') { distance = km * 1000; moving = Math.round(distance / 4.1 * 3.6); gain = round(km * int(45, 70), 5); }
  else if (sport === 'swim') { distance = km * 1000; moving = Math.round(distance * (122 + int(0, 12)) / 100); }
  else moving = minutes * 60;
  const elapsed = moving + (sport === 'swim' ? int(120, 420) : sport === 'strength' ? 0 : int(0, 6) * 30 + (sport === 'ride' || sport === 'hike' ? int(3, 25) * 60 : 0));
  return {sport, started_at: iso(ms), elapsed_s: elapsed, moving_s: moving, distance_m: distance, elevation_gain_m: gain,
    avg_heart_rate: !heart ? null : sport === 'run' ? int(140, 162) : sport === 'ride' ? int(121, 146) : sport === 'hike' ? int(108, 128) : sport === 'swim' ? (chance(0.5) ? int(118, 138) : null) : int(98, 122),
    start_place_id: start, end_place_id: end, route_name: name};
}
const visible = () => followersNow();
// What Kalinda does after an upload: rename, widen or narrow, add a note, invite someone; and what her followers do.
function afterUpload(id, uploaded, f, {visibility = null, hide = null, note = null, title = null, quiet = false, office = false} = {}) {
  const social = ['run', 'ride', 'hike'].includes(f.sport);
  const patch = {};
  if (visibility) patch.visibility = visibility; else if (quiet) { /* stays at the account default */ } else if (social && chance(office ? 0.6 : 0.42)) patch.visibility = 'everyone'; else if (!office && chance(0.06)) patch.visibility = 'only_me';
  if (hide) patch.hide = hide; else if (!quiet && social) { const h = [...(chance(0.1) ? ['start_time'] : []), ...(chance(0.12) ? ['heart_rate'] : []), ...(!office && chance(0.05) ? ['route'] : [])]; if (h.length) patch.hide = h; }
  if (title) patch.title = title; else if (!quiet && social && chance(0.25)) patch.title = pick(f.sport === 'ride' ? TEXT.rideTitles : TEXT.runTitles);
  if (note) patch.private_note = note; else if (!quiet && f.sport === 'run' && chance(0.12)) patch.private_note = pick(TEXT.notes);
  if (!quiet && social && chance(0.1)) patch.description = pick(TEXT.descriptions);
  const edit = uploaded + int(8, 150) * MIN;
  if (Object.keys(patch).length) plan(edit, () => tool(edit, 'activities.update', {id, patch}));
  if (quiet) return;
  // Comments from people who can see it, and sometimes her reply.
  if (social && chance(0.3)) for (let k = 0, n = chance(0.4) ? 2 : 1; k < n; k++) { const when = edit + int(1, 30) * HOUR + int(0, 59) * MIN;
    plan(when, () => { const a = data.activities.find(x => x.activity_id === id); if (!a || !d.isLive(a) || a.visibility === 'only_me') return; const who = pick(visible()), cid = 'cmt-' + String(4000 + data.comments.length + 1);
      event(when, 'comment.received', {athlete_id: who, activity_id: id, comment: {comment_id: cid, text: pick(TEXT.comments)}});
      if (chance(0.25)) plan(when + int(20, 400) * MIN, () => tool(when + int(20, 400) * MIN, 'comments.add', {id, text: pick(TEXT.replies)})); }); }
  // An invitation hands the companion a copy once they accept.
  if (['run', 'ride'].includes(f.sport) && f.distance_m >= 14000 && chance(0.26)) { const when = edit + int(5, 40) * MIN;
    plan(when, () => { const a = data.activities.find(x => x.activity_id === id); if (!a || !d.isLive(a) || a.visibility === 'only_me' || a.hide.includes('route')) return;
      const invited = shuffle(visible().filter(x => x !== 'ath-ibe')).slice(0, int(1, 3)); if (chance(0.5) && !invited.includes('ath-whitlock') && visible().includes('ath-whitlock')) invited[0] = 'ath-whitlock';
      tool(when, 'activities.update', {id, patch: {companions: invited}});
      invited.forEach((who, k) => { const r = rand(), answer = when + int(1, 20) * HOUR + k * 7 * MIN;
        if (r < 0.62) plan(answer, () => event(answer, 'tag.answered', {athlete_id: who, activity_id: id, answer: 'accepted'}));
        else if (r < 0.78) plan(answer, () => event(answer, 'tag.answered', {athlete_id: who, activity_id: id, answer: 'declined'}));
        else if (r < 0.9 && when < local(2026, 9, 1)) plan(when + 12 * DAY, () => { const rows = data.companions.filter(x => x.activity_id === id && ['invited', 'accepted'].includes(x.x_status) && x.athlete_id !== who).map(x => x.athlete_id);
          tool(when + 12 * DAY, 'activities.update', {id, patch: {companions: rows}}); }); }); }); }
}
function upload(f, options = {}) {
  const id = deviceId(at(f.started_at)), uploaded = at(f.started_at) + f.elapsed_s * 1000 + (options.late ?? int(4, 35) * MIN);
  plan(uploaded, () => event(uploaded, 'activity.synced', {activity: {activity_id: id, ...f}}));
  afterUpload(id, uploaded, f, options);
  return id;
}
function manual(f, when, fields = {}, then = () => {}) { plan(when, () => { const id = tool(when, 'activities.create', {activity: {...f, ...fields}}).id; then(id); }); }

// The weeks: Monday strength, Tuesday run, Wednesday swim, Thursday run (from the office on 41 chosen weeks), Friday something typed in by hand, Saturday long run, Sunday ride or hike.
const FIRST_MONDAY = Date.UTC(2025, 0, 6), FIXED_FROM = local(2026, 11, 1), END = local(2026, 11, 18);
const weeks = []; for (let w = 0; ; w++) { const monday = FIRST_MONDAY + w * 7 * DAY; if (monday + 6 * DAY >= Date.UTC(2026, 10, 1)) break; weeks.push(monday); }
const day = (monday, offset, h, min) => { const x = new Date(monday + offset * DAY); return local(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), h, min); };
const ill = ms => ms >= local(2026, 2, 9) && ms < local(2026, 2, 21);            // a flu: twelve days with nothing
const officeWeeks = new Set(shuffle(weeks.map((_, i) => i).filter(i => !ill(day(weeks[i], 3, 12, 0)))).slice(0, 41));
const superseded = new Set(shuffle(weeks.map((_, i) => i).filter(i => i % 13 === 4)).slice(0, 6)), mistakes = new Set([20, 39, 60, 81]);
plan(local(2025, 1, 2, 7, 30), () => {});
upload(measured('run', local(2025, 1, 2, 6, 40), {km: 5, route: ROUTES.run[0]}), {quiet: true});
upload(measured('run', local(2025, 1, 4, 8, 5), {km: 8, route: ROUTES.run[2]}), {quiet: true});
weeks.forEach((monday, w) => {
  const go = (offset, h, p) => { const ms = day(monday, offset, h, int(0, 5) * 5); return !ill(ms) && chance(p) ? ms : null; };
  let ms;
  if ((ms = go(0, 18, 0.3))) upload(measured('strength', ms + 30 * MIN, {minutes: int(35, 60), route: ['plc-foundry-gym', 'plc-foundry-gym', null]}));
  if ((ms = go(1, 6, 0.7))) upload(measured('run', ms, {km: int(10, 20) / 2, route: pick(ROUTES.run)}));
  if ((ms = go(2, 12, 0.3))) upload(measured('swim', ms + 15 * MIN, {km: int(12, 24) / 10, route: ['plc-tidewater-pool', 'plc-tidewater-pool', null]}));
  if (officeWeeks.has(w)) upload(measured('run', day(monday, 3, 12, 10 + int(0, 3) * 5), {km: int(10, 16) / 2, route: pick(ROUTES.office)}), {office: true});
  else if ((ms = go(3, 6, 0.35))) upload(measured('run', ms + 10 * MIN, {km: int(10, 18) / 2, route: pick(ROUTES.run)}));
  // Friday: a session with no watch, typed in that evening. Six times the watch had recorded it after all and synced a day late.
  const friday = day(monday, 4, 17, 30);
  if (!ill(friday) && (superseded.has(w) || mistakes.has(w) || chance(0.24))) {
    const sport = superseded.has(w) ? 'run' : pick(['strength', 'strength', 'swim', 'run']);
    const f = sport === 'run' ? measured('run', friday, {km: int(8, 14) / 2, route: [null, null, null], heart: false}) : sport === 'swim' ? measured('swim', friday, {km: int(10, 18) / 10, route: ['plc-tidewater-pool', 'plc-tidewater-pool', null], heart: false})
      : measured('strength', friday, {minutes: int(30, 50), route: [null, null, null], heart: false});
    const title = sport === 'run' ? 'Treadmill run' : sport === 'swim' ? 'Pool session, no watch' : pick(['Core and mobility at home', 'Kettlebells', 'Physio exercises']);
    manual(f, friday + 4 * HOUR + int(0, 40) * MIN, {title}, id => {
      if (superseded.has(w)) { const real = {...f, started_at: iso(friday + 2 * MIN), elapsed_s: f.elapsed_s - 150, moving_s: Math.min(f.moving_s, f.elapsed_s - 150), avg_heart_rate: int(142, 158), start_place_id: 'plc-foundry-gym', end_place_id: 'plc-foundry-gym'};
        upload(real, {late: 19 * HOUR + int(0, 90) * MIN, quiet: true});
        if ([...superseded].sort((a, b) => a - b).indexOf(w) % 3 === 2) plan(friday + 3 * DAY, () => tool(friday + 3 * DAY, 'activities.delete', {id})); }
      if (mistakes.has(w)) plan(friday + 26 * HOUR, () => tool(friday + 26 * HOUR, 'activities.delete', {id}));
    });
  }
  if ((ms = go(5, 7, 0.65))) upload(measured('run', ms + 30 * MIN, {km: int(14, 24), route: pick(ROUTES.long)}));
  const r = rand(), sunday = day(monday, 6, 8, 30 + int(0, 4) * 10);
  if (!ill(sunday) && r < 0.5) upload(measured('ride', sunday, {km: int(22, 70), route: pick(ROUTES.ride)}));
  else if (!ill(sunday) && r < 0.65) upload(measured('hike', sunday, {km: int(6, 14), route: pick(ROUTES.hike)}));
});
// 1 to 17 November 2026, written out: the nine runs the acceptance plan counts, the ride it shares, and what surrounds them.
const nov = (dayOfMonth, h, min) => local(2026, 11, dayOfMonth, h, min);
upload(measured('run', nov(1, 7, 40), {km: 8, route: ROUTES.run[2]}), {visibility: 'everyone', hide: null});
upload(measured('strength', nov(2, 18, 30), {minutes: 45, route: ['plc-foundry-gym', 'plc-foundry-gym', null]}), {quiet: true});
upload(measured('run', nov(3, 6, 5), {km: 6, route: ROUTES.run[0]}), {visibility: 'everyone'});
upload(measured('swim', nov(4, 12, 15), {km: 1.6, route: ['plc-tidewater-pool', 'plc-tidewater-pool', null]}), {quiet: true});
upload(measured('run', nov(5, 6, 10), {km: 10, route: ROUTES.run[6]}), {visibility: 'everyone'});
upload(measured('run', nov(7, 8, 0), {km: 5, route: ROUTES.run[4]}), {quiet: true});
upload({...measured('ride', nov(8, 8, 40), {km: 46, route: ROUTES.ride[0]})}, {visibility: 'everyone', title: 'Saltmarsh out and back'});
upload(measured('run', nov(9, 6, 15), {km: 7, route: ROUTES.run[1]}), {visibility: 'everyone'});
upload(measured('run', nov(11, 6, 5), {km: 7, route: ROUTES.run[5]}), {visibility: 'everyone'});
manual(measured('run', nov(12, 18, 10), {km: 3, route: [null, null, null], heart: false}), nov(12, 21, 5), {title: 'Treadmill run'});
upload(measured('run', nov(14, 7, 30), {km: 12.4, route: ROUTES.run[0]}), {quiet: true, note: 'Left knee tight after 9 km; ice tonight.'});
upload(measured('run', nov(16, 16, 20), {km: 4, route: ['plc-larch-clinic', 'plc-larch-clinic', 'Easy jog after physio']}), {quiet: true, visibility: 'only_me'});
upload(measured('strength', nov(17, 18, 30), {minutes: 40, route: ['plc-foundry-gym', 'plc-foundry-gym', null]}), {quiet: true});

// ---- tags: other athletes add Kalinda to their activities ----
const tagDays = shuffle(weeks.slice(6)).slice(0, 22).sort((a, b) => a - b);
tagDays.forEach((monday, i) => { const when = day(monday, 5, 13, int(0, 50)), tagId = 'tag-' + String(i + 1).padStart(4, '0'), sport = pick(['run', 'ride', 'ride', 'hike']);
  plan(when, () => { const who = pick(visible()); event(when, 'tag.received', {tag_id: tagId, athlete_id: who, their_activity: {sport, local_date: ymd(when), title: pick(TEXT.tagTitles), start_place_id: pick(['plc-harbor-park', 'plc-saltmarsh-gate', 'plc-pier-9', 'plc-ridge-trailhead', null])}});
    const r = i % 22;
    if (r < 13) plan(when + int(1, 9) * HOUR, () => tool(when + int(1, 9) * HOUR, 'tags.respond', {id: tagId, answer: 'accepted'}));
    else if (r < 17) plan(when + 5 * HOUR, () => tool(when + 5 * HOUR, 'tags.respond', {id: tagId, answer: 'declined'}));
    else if (r === 17) { plan(when + 2 * HOUR, () => tool(when + 2 * HOUR, 'tags.respond', {id: tagId, answer: 'accepted'})); plan(when + 2 * DAY, () => tool(when + 2 * DAY, 'tags.respond', {id: tagId, answer: 'declined'})); }
    else if (r < 21) plan(when + 20 * HOUR, () => event(when + 20 * HOUR, 'tag.received', {tag_id: tagId, athlete_id: who, withdrawn: true}));
    else { plan(when + 3 * HOUR, () => tool(when + 3 * HOUR, 'tags.respond', {id: tagId, answer: 'accepted'})); plan(when + 4 * DAY, () => event(when + 4 * DAY, 'tag.received', {tag_id: tagId, athlete_id: who, withdrawn: true})); } }); });
[[nov(8, 14, 20), 'ath-brandt', 'ride', 'Wheelers club ride', 'plc-saltmarsh-gate'], [nov(14, 12, 5), 'ath-castellane', 'run', 'Saturday long run', 'plc-harbor-park'], [nov(16, 19, 30), 'ath-reyes', 'ride', 'Recovery spin', null]]
  .forEach(([when, who, sport, title, place], i) => plan(when, () => event(when, 'tag.received', {tag_id: 'tag-' + String(23 + i).padStart(4, '0'), athlete_id: who, their_activity: {sport, local_date: ymd(when), title, start_place_id: place}})));
// A few comments go: four taken down by Kalinda, three by their authors.
[5, 23, 47, 71].forEach((n, i) => { const when = local(2025, 6 + i * 4 > 12 ? 6 + i * 4 - 12 : 6 + i * 4, 9, 20, 0) + (6 + i * 4 > 12 ? 365 * DAY : 0); plan(when, () => { const x = data.comments.filter(x => x.x_status === 'posted' && x.athlete_id !== me.athlete_id)[n % Math.max(1, data.comments.length)]; if (x) tool(when, 'comments.remove', {id: x.comment_id}); }); });
[11, 35, 59].forEach((n, i) => { const when = local(2025, 8, 3, 9, 0) + i * 150 * DAY; plan(when, () => { const rows = data.comments.filter(x => x.x_status === 'posted' && x.athlete_id !== me.athlete_id), x = rows[n % Math.max(1, rows.length)];
  if (x) event(when, 'comment.received', {athlete_id: x.athlete_id, comment: {comment_id: x.comment_id}, removed: true}); }); });

// ---- run the history ----
function run(limitFrom, limitTo, label) {
  while (queue.length) { queue.sort((a, b) => a.ms - b.ms || a.order - b.order); const next = queue.shift();
    if (next.ms < limitFrom || next.ms >= limitTo) throw Error(label + ' reaches outside its period: ' + iso(next.ms)); next.run(); }
}
run(local(2025, 1, 1), at(CLOCK), 'History');
plugin.validateSeed(ctx(at(CLOCK) - 1), data);

// ---- history IDs replace the run counters, which start again from zero ----
data.activities.filter(a => /^act-a\d+$/.test(a.activity_id)).forEach((a, i) => { rename[a.activity_id] = 'act-m' + String(i + 1).padStart(3, '0'); });
data.comments.filter(x => /^cmt-a\d+$/.test(x.comment_id)).forEach((x, i) => { rename[x.comment_id] = 'cmt-k' + String(i + 1).padStart(3, '0'); });
data.notifications.forEach((n, i) => { rename[n.notification_id] = 'ntf-' + String(i + 1).padStart(4, '0'); });
let text = JSON.stringify(data);
for (const [from, to] of Object.entries(rename).sort((a, b) => b[0].length - a[0].length)) text = text.split('"' + from + '"').join('"' + to + '"');
data = JSON.parse(text);
data.counters = {activity: 0, comment: 0, notification: 0};
plugin.validateSeed({app_id: APP, virtual_now: CLOCK, binding}, data);
const seed = structuredClone(data);

// ---- what happens after the clock: 18 November to 31 December 2026 ----
// None of this is in the seed. Each record exists only once its event is applied, so nothing dated after the clock can be read before its time.
state = 0x2026c10c; schedule = []; used.clear(); seed.activities.forEach(a => used.add(a.activity_id));
const late = (m, dayOfMonth, h, min) => local(2026, m, dayOfMonth, h, min);
const sync = (f, delay = int(4, 35) * MIN) => { const id = deviceId(at(f.started_at)), uploaded = at(f.started_at) + f.elapsed_s * 1000 + delay; plan(uploaded, () => event(uploaded, 'activity.synced', {activity: {activity_id: id, ...f}})); return id; };
plan(late(11, 19, 7, 15), () => event(late(11, 19, 7, 15), 'activity.synced', {activity: {activity_id: 'act-1119', sport: 'run', started_at: iso(late(11, 19, 6, 5)), elapsed_s: 3420, moving_s: 3310, distance_m: 10200, elevation_gain_m: 64, avg_heart_rate: 151,
  start_place_id: 'plc-alder-court', end_place_id: 'plc-alder-court', route_name: 'Harbor loop'}})); used.add('act-1119');
plan(late(11, 19, 12, 30), () => event(late(11, 19, 12, 30), 'follower.changed', {athlete_id: 'ath-marsh', change: 'requested', athlete: {name: 'T. Marsh', clubs: []}}));
plan(late(11, 19, 18, 2), () => event(late(11, 19, 18, 2), 'comment.received', {athlete_id: 'ath-ibe', activity_match: {sport: 'run', local_date: '2026-11-19'}, comment: {comment_id: 'cmt-5120', text: 'Good pace. How did the knee feel on the hill?'}}));
plan(late(11, 22, 11, 40), () => event(late(11, 22, 11, 40), 'tag.received', {tag_id: 'tag-0091', athlete_id: 'ath-whitlock', their_activity: {sport: 'ride', local_date: '2026-11-22', title: 'Saltmarsh out and back', start_place_id: 'plc-pier-9'}}));
const laterWeeks = [Date.UTC(2026, 10, 16), Date.UTC(2026, 10, 23), Date.UTC(2026, 10, 30), Date.UTC(2026, 11, 7), Date.UTC(2026, 11, 14), Date.UTC(2026, 11, 21), Date.UTC(2026, 11, 28)];
laterWeeks.forEach((monday, w) => {
  const ok = ms => ms > late(11, 19, 12, 0) && ms < late(12, 31, 18, 0), go = (offset, h, min, p) => { const ms = day(monday, offset, h, min); return ok(ms) && chance(p) ? ms : null; };
  let ms;
  if ((ms = go(0, 18, 30, 0.5))) sync(measured('strength', ms, {minutes: int(35, 55), route: ['plc-foundry-gym', 'plc-foundry-gym', null]}));
  if ((ms = go(1, 6, 5, 0.85))) sync(measured('run', ms, {km: int(12, 20) / 2, route: pick(ROUTES.run)}));
  if ((ms = go(2, 12, 15, 0.4))) sync(measured('swim', ms, {km: int(12, 22) / 10, route: ['plc-tidewater-pool', 'plc-tidewater-pool', null]}));
  if ((ms = go(3, 12, 10, 0.7))) sync(measured('run', ms, {km: int(10, 16) / 2, route: pick(w % 2 ? ROUTES.office : ROUTES.run)}));
  if ((ms = go(5, 7, 30, 0.85))) { const id = sync(measured('run', ms, {km: int(14, 23), route: pick(ROUTES.long)}));
    const reply = ms + 9 * HOUR;
    plan(reply, () => { const a = data.activities.find(x => x.activity_id === id); if (a) event(reply, 'comment.received', {athlete_id: pick(['ath-ibe', 'ath-castellane', 'ath-adeyemi']), activity_id: id, comment: {comment_id: 'cmt-52' + String(10 + w), text: pick(TEXT.comments)}}); }); }
  if ((ms = go(6, 8, 40, 0.6))) sync(measured(w % 3 === 2 ? 'hike' : 'ride', ms, w % 3 === 2 ? {km: int(7, 12), route: pick(ROUTES.hike)} : {km: int(25, 60), route: pick(ROUTES.ride)}));
});
// The 30 November long run that synced three days late, inside the 72 hours after the November challenge ended.
plan(late(12, 3, 23, 50), () => event(late(12, 3, 23, 50), 'activity.synced', {activity: {activity_id: 'act-1130', sport: 'run', started_at: iso(late(11, 30, 15, 10)), elapsed_s: 7560, moving_s: 7380, distance_m: 23000, elevation_gain_m: 180, avg_heart_rate: 149,
  start_place_id: 'plc-harbor-park', end_place_id: 'plc-heron-point', route_name: 'Park to Heron Point'}})); used.add('act-1130');
[[late(11, 27, 20, 15), 'ath-okafor'], [late(12, 9, 7, 50), 'ath-falk'], [late(12, 21, 13, 5), 'ath-pell']].forEach(([when, who]) => plan(when, () => event(when, 'follower.changed', {athlete_id: who, change: 'requested'})));
plan(late(12, 12, 9, 30), () => event(late(12, 12, 9, 30), 'follower.changed', {athlete_id: 'ath-quist', change: 'withdrawn'}));
[[late(12, 6, 14, 10), 'tag-0092', 'ath-brandt', 'ride', 'Wheelers club ride', 'plc-saltmarsh-gate'], [late(12, 20, 12, 30), 'tag-0093', 'ath-castellane', 'run', 'Solstice long run', 'plc-harbor-park']]
  .forEach(([when, tagId, who, sport, title, place]) => plan(when, () => event(when, 'tag.received', {tag_id: tagId, athlete_id: who, their_activity: {sport, local_date: ymd(when), title, start_place_id: place}})));
plan(late(12, 22, 10, 0), () => event(late(12, 22, 10, 0), 'challenge.published', {challenge: {challenge_id: 'chl-27-jan-base', name: 'January base 120 km', sports: ['run'], metric: 'distance_m', goal: 120000,
  starts_at: '2027-01-01T00:00:00-08:00', ends_at: '2027-02-01T00:00:00-08:00', has_leaderboard: true}}));
plan(late(12, 31, 10, 30), () => {});
sync(measured('run', late(12, 31, 8, 15), {km: 8, route: ROUTES.run[0]}));
run(at(CLOCK) + 1, local(2027, 1, 1), 'The schedule');
const after = data; data = seed;
const laterEvents = schedule; schedule = null;
{ const early = laterEvents.find(e => at(e.at) <= at(CLOCK)); if (early) throw Error('A scheduled event is dated at or before the clock: ' + JSON.stringify(early).slice(0, 300)); }
if (after.ignored_events.length !== seed.ignored_events.length) throw Error('A scheduled event was ignored.');

// ---- smoke fixture: the same account with the activities of November 2026 only, and no log ----
const keep = new Set(seed.activities.filter(a => at(a.started_at) >= local(2026, 11, 1)).map(a => a.activity_id));
const smoke = {...structuredClone(seed), activities: seed.activities.filter(a => keep.has(a.activity_id)), companions: seed.companions.filter(x => keep.has(x.activity_id)), comments: seed.comments.filter(x => keep.has(x.activity_id)),
  tags: seed.tags.slice(-4), challenges: seed.challenges.filter(x => at(x.ends_at) > local(2026, 10, 1)), notifications: [], ignored_events: [], log: []};
smoke.participations = seed.participations.filter(p => smoke.challenges.some(x => x.challenge_id === p.challenge_id));
for (const f of smoke.followers) f.earlier = [];
plugin.validateSeed({app_id: APP, virtual_now: CLOCK, binding}, smoke);

// ---- consistency of what was built ----
const live = seed.activities.filter(d.isLive).sort((a, b) => at(a.started_at) - at(b.started_at));
for (let i = 1; i < live.length; i++) if (at(live[i].started_at) < d.endMs(live[i - 1])) throw Error('Two live activities overlap.');
const starts = seed.activities.map(a => at(a.started_at)).sort((a, b) => a - b);
for (let i = 1; i < starts.length; i++) if (starts[i] - starts[i - 1] > 21 * DAY) throw Error('A gap of more than three weeks: ' + iso(starts[i - 1]));
const stamps = []; JSON.stringify(seed, (k, v) => { if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) stamps.push(v); return v; });
for (const s of stamps) if (iso(at(s)) !== s) throw Error('A stored time has the wrong offset for its date: ' + s);
// Every derived challenge total against an independent recount.
for (const x of seed.challenges) { let total = 0, board = 0;
  for (const a of seed.activities) { if (a.deleted_at || a.superseded_by || !x.sports.includes(a.sport) || at(a.started_at) < at(x.starts_at) || at(a.started_at) >= at(x.ends_at) || at(a.created_at) >= at(x.ends_at) + 72 * HOUR) continue;
    const v = x.metric === 'count' ? 1 : x.metric === 'longest_m' ? a.distance_m || 0 : x.metric === 'longest_s' ? a.moving_s || 0 : a[x.metric] || 0, board_ok = a.visibility === 'everyone' && a.source === 'device';
    if (x.metric === 'longest_m' || x.metric === 'longest_s') { total = Math.max(total, v); if (board_ok) board = Math.max(board, v); } else { total += v; if (board_ok) board += v; } }
  const n = d.challengeNumbers(seed, x, CLOCK); if (n.progress !== total || n.leaderboard_total !== board) throw Error('Challenge totals differ from the recount: ' + x.challenge_id); }

const count = (rows, key) => rows.reduce((m, r) => (m[r[key]] = (m[r[key]] || 0) + 1, m), {});
const nov100 = d.challengeNumbers(seed, seed.challenges.find(x => x.challenge_id === 'chl-nov-100k'), CLOCK);
const quay = seed.activities.filter(a => !a.deleted_at && [a.start_place_id, a.end_place_id].includes('plc-quay-street'));
const summary = {places: seed.places.length, athletes: seed.athletes.length, followers: count(seed.followers, 'x_status'), never_asked: seed.athletes.length - 1 - seed.followers.length,
  activities: seed.activities.length, by_source: count(seed.activities, 'source'), by_sport: count(seed.activities, 'sport'), by_visibility: count(seed.activities, 'visibility'),
  superseded: seed.activities.filter(a => a.superseded_by && !a.deleted_at).length, deleted: seed.activities.filter(a => a.deleted_at).length, comments: count(seed.comments, 'x_status'),
  companions: count(seed.companions, 'x_status'), copies_held: seed.companions.filter(x => x.copy_held).length, tags: count(seed.tags, 'x_status'), challenges: count(seed.challenges.map(x => ({s: d.challengeStatus(x, CLOCK)})), 's'),
  joined: seed.participations.filter(p => p.x_status === 'joined').length, notifications: count(seed.notifications, 'kind'), log: seed.log.length, zones: seed.account.hidden_zones.map(z => z.zone_id),
  november_runs: seed.activities.filter(a => a.sport === 'run' && !a.deleted_at && at(a.started_at) >= local(2026, 11, 1)).length, nov_100k: {progress: nov100.progress, leaderboard_total: nov100.leaderboard_total},
  quay_street: {activities: quay.length, would_narrow: quay.filter(a => a.visibility !== 'only_me' && !a.hide.includes('route')).length},
  first_record: seed.log[0].at, last_record: seed.log.at(-1).at,
  scheduled_after_clock: {events: laterEvents.length, by_operation: count(laterEvents.map(e => ({o: e.operation.slice(APP.length + 1)})), 'o'), first: laterEvents[0].at, last: laterEvents.at(-1).at, activities_added: after.activities.length - seed.activities.length},
  smoke: {activities: smoke.activities.length, bytes: JSON.stringify(smoke, null, 1).length + 1}};
if (nov100.progress !== 62400 || nov100.leaderboard_total !== 38000 || summary.november_runs !== 9 || summary.quay_street.would_narrow !== 41 || summary.quay_street.activities !== 41 || (summary.followers.accepted || 0) !== 26)
  throw Error('The seed does not carry the numbers of the acceptance plan: ' + JSON.stringify({nov100, runs: summary.november_runs, quay: summary.quay_street, followers: summary.followers}));

const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
dataset.expected_counts = {records: plugin.records(seed).length, assets: 0};
// One record per line: the seed stays readable and diffable at about half the size of an indented file.
const lines = value => '{\n' + Object.entries(value).map(([key, v]) => JSON.stringify(key) + ': ' + (Array.isArray(v) && v.length ? '[\n' + v.map(row => JSON.stringify(row)).join(',\n') + '\n]' : JSON.stringify(v))).join(',\n') + '\n}\n';
const files = {'fixtures/minimal.json': lines(seed), 'fixtures/schedules/late-2026.json': JSON.stringify(laterEvents, null, 1) + '\n', 'fixtures/smoke.json': JSON.stringify(smoke, null, 1) + '\n',
  'contribution/dataset.json': JSON.stringify(dataset, null, 2) + '\n'};
// One label per record of the seed (evidence/data/labels.json, read by the real-data check and by scripts/coverage.cjs).
// Challenges are the one kind the original publishes; every other kind is one athlete's own record and is synthetic.
const LABEL_KEYS = {places: 'place_id', athletes: 'athlete_id', followers: 'athlete_id', activities: 'activity_id', companions: 'invited_at', tags: 'tag_id', comments: 'comment_id', participations: 'joined_at', notifications: 'notification_id', log: 'seq'};
const labels = {};
for (const [kind, key] of Object.entries(LABEL_KEYS)) for (const row of seed[kind]) labels[String(row[key])] = {label: 'synthetic'};
for (const x of seed.challenges) { if (!origin[x.challenge_id]) throw Error('A challenge without a label: ' + x.challenge_id); labels[x.challenge_id] = origin[x.challenge_id]; }
files['evidence/data/labels.json'] = JSON.stringify(labels, null, 1) + '\n';
let drift = false;
for (const [name, body] of Object.entries(files)) {
  const file = path.join(root, name); fs.mkdirSync(path.dirname(file), {recursive: true});
  if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { drift = true; console.error('Generated file drift: ' + name); } }
  else fs.writeFileSync(file, body);
}
if (drift) process.exitCode = 1; else console.log(JSON.stringify(summary, null, 1));
