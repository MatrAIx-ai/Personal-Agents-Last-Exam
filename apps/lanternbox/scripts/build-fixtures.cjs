#!/usr/bin/env node
'use strict';
// Builds fixtures/minimal.json. The catalog and the plans are written directly; everything the household
// did (viewings, lists, profiles, devices, plan changes, charges) is replayed through the App's own
// handlers, so every history row, progress row, notification and activity row is one the App produced.
// Run with --check to rebuild in memory and compare byte for byte.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const derive = require('../src/derive.cjs');
const binding = require('../fixtures/binding.json');
const CLOCK = require('../fixtures/clock.json').initial_time;
const APP = 'lanternbox';

let state = 0x1a47e2b0;
const rand = () => { state |= 0; state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
// A second stream for small irregularities (odd seconds, minutes either side of a billing run), so that adding them does not move the main sequence.
let fine = 0x51f7e9a3;
const jit = (a, b) => { fine = Math.imul(fine ^ fine >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; return a + ((fine ^ fine >>> 13) >>> 0) % (b - a + 1); };
const pick = rows => rows[int(0, rows.length - 1)];
const shuffle = rows => { const a = [...rows]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Local times are Eastern; the offset follows the calendar through Node's built-in Intl.
const zone = new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', timeZoneName: 'longOffset'});
function iso(utcMs) {
  const offset = zone.formatToParts(new Date(utcMs)).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  const minutes = (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return new Date(utcMs + minutes * 60000).toISOString().slice(0, 19) + offset;
}
const at = text => Date.parse(text), DAY = 86400000, MIN = 60000;
const local = (y, m, d, h = 0, min = 0) => { let utc = Date.UTC(y, m - 1, d, h + 5, min); if (iso(utc).slice(11, 16) !== String(h).padStart(2, '0') + ':' + String(min).padStart(2, '0')) utc -= 3600000; return utc; };   // Eastern wall time

// ---- plans (Lanternbox's own) and the catalog ----
// The catalog is real: data/catalog/catalog.json, built by scripts/build-catalog.cjs from Wikidata, Wikipedia and the Internet Archive.
// What is added here is what only a streaming service decides: when it carries each title and when each episode goes up.
// Plan names, prices, video quality and the dates of the two price changes are real: data/sources/netflix/plans.json.
// The plan IDs and the profile limits are Lanternbox's own. The seed starts on the prices in force on 2 January 2025;
// each change is applied on its real date below, so the charges after it carry the new price.
const PRICING = require('../data/sources/netflix/plans.json'), LIMITS = {basic: 2, standard: 4, premium: 5};
const priceOn = (p, day) => p.prices.filter(x => x.from <= day).at(-1).price_cents;
const plans = PRICING.plans.map(p => ({plan_id: p.plan_id, name: p.name, price_cents: priceOn(p, '2025-01-02'), max_profiles: LIMITS[p.plan_id], quality: p.quality}));
// The Internet Archive's own publication date of each item used: data/sources/archive/dates.json.
const DATES = require('../data/sources/archive/dates.json').items, WINDOW = Date.parse('2025-01-01T05:00:00Z');
const published = url => { const d = DATES[String(url).split('/').pop()]; if (!d) throw Error('No Archive date for ' + url); return Date.parse(d.publicdate); };
// A date is the Archive's when both it and Lanternbox's own date fall before the window: the title was simply there
// when the history starts, and the real date says since when its copy has been public. A title or episode that arrives,
// leaves or is still to come inside the window keeps Lanternbox's own programme date, which no public source gives.
const carried = (own, url) => own < WINDOW && published(url) < WINDOW ? published(url) : own;
const catalog = require('../data/catalog/catalog.json');
const RIGHTS = t => t.rights.status + (t.rights.credit ? ', ' + t.rights.credit : '');
const record = t => ({title_id: t.title_id, kind: t.kind, name: t.name, year: t.year, maturity: t.maturity, genres: t.genres, synopsis: t.synopsis, directors: t.directors, cast: t.cast,
  source: {origin: t.source.origin, page: t.source.wikipedia || t.source.wikidata, archive: t.source.archive, rights: RIGHTS(t)}});
// Titles with an end date, and two films not yet available at the fixture time.
const ENDS = {'ttl-man-with-a-movie-camera': local(2026, 6, 30, 23, 59), 'ttl-suddenly': local(2026, 10, 31, 23, 59), 'ttl-his-girl-friday': local(2026, 11, 28, 23, 59), 'ttl-my-man-godfrey': local(2026, 12, 31, 23, 59),
  'ttl-scarlet-street': local(2027, 1, 31, 23, 59), 'ttl-big-buck-bunny': local(2027, 3, 15, 23, 59)};
const STARTS = {'ttl-the-stranger': local(2026, 11, 27, 3), 'ttl-haxan': local(2026, 12, 11, 3)};
const LATER = 'ttl-santa-claus-conquers';   // added by an event on 18 December 2026, so it is not in the seed
// Lanternbox puts new titles up at 03:00 Eastern. A library season goes up whole; three series are going up one episode a week in autumn 2026.
const WHOLE = {'ttl-private-snafu': [[2025, 4, 18]], 'ttl-chaplin-mutual': [[2024, 9, 13]], 'ttl-why-we-fight': [[2025, 5, 9]], 'ttl-caminandes': [[2025, 3, 7]], 'ttl-keaton-shorts': [[2024, 6, 21], [2025, 2, 14], [2025, 11, 7]]};
const WEEKLY = {'ttl-les-vampires': [2026, 9, 25], 'ttl-fantomas': [2026, 10, 23]};
const LONG_HELD = new Set(['ttl-the-kid', 'ttl-his-girl-friday', 'ttl-charade', 'ttl-suddenly', 'ttl-my-man-godfrey', 'ttl-meet-john-doe', 'ttl-last-man-on-earth', 'ttl-night-of-the-living-dead', 'ttl-scarlet-street', 'ttl-sintel',
  'ttl-big-buck-bunny', 'ttl-spring', 'ttl-the-general', 'ttl-gullivers-travels', 'ttl-nanook-of-the-north', 'ttl-sherlock-jr', 'ttl-the-gold-rush', 'ttl-safety-last', 'ttl-man-with-a-movie-camera', 'ttl-detour']);
const titles = [];
for (const t of catalog.titles) {
  if (t.title_id === LATER) continue;
  if (t.kind === 'film') {
    // Carried since some day between January 2022 and September 2026, unless it has a start date above.
    // Films the household already has on a list or half-watched in 2025 were there before 2025.
    const since = STARTS[t.title_id] ?? local(2022, 1, 1, 3) + int(0, LONG_HELD.has(t.title_id) ? 1000 : 1700) * DAY;
    titles.push({...record(t), available_from: iso(STARTS[t.title_id] ? since : carried(since, t.source.archive)), available_until: ENDS[t.title_id] ? iso(ENDS[t.title_id]) : null, runtime_seconds: t.runtime_seconds, seasons: []});
  } else {
    const seasons = t.seasons.map((season, n) => ({number: season.number, label: season.label, episodes: season.episodes.map((e, k) => {
      const w = WEEKLY[t.title_id], when = w ? local(w[0], w[1], w[2] + 7 * k, 3) : local(...(WHOLE[t.title_id][n] || WHOLE[t.title_id][0]), 3);   // 03:00 on the wall clock, in summer and in winter
      return {playable_id: e.playable_id, number: e.number, name: e.name, year: e.year, runtime_seconds: e.runtime_seconds, released_at: iso(carried(when, e.archive[0]))}; })}));
    // Private Snafu's 1944 season and the 1917 Chaplin films are not in the seed: they arrive as events below.
    if (t.title_id === 'ttl-private-snafu' || t.title_id === 'ttl-chaplin-mutual') seasons.length = 1;
    const first = Math.min(...seasons.flatMap(x => x.episodes).map(e => at(e.released_at)));
    titles.push({...record(t), available_from: iso(first), available_until: null, runtime_seconds: null, seasons});
  }
}
// A title whose facts, picture and dates all come from a source is marked real; one with a programme date of Lanternbox's own stays mixed.
// (What Lanternbox adds to every title is its ID and its own maturity rating.)
for (const t of titles) { const c = catalog.titles.find(x => x.title_id === t.title_id), own = t.available_until !== null || Date.parse(t.available_from) !== published(t.kind === 'film' ? c.source.archive : c.seasons[0].episodes.map(e => e.archive[0]).sort((a, b) => published(a) - published(b))[0]);
  t.source.origin = own ? 'mixed' : 'real'; }
for (const id of [...Object.keys(ENDS), ...Object.keys(STARTS), ...Object.keys(WHOLE), ...Object.keys(WEEKLY), LATER]) if (!catalog.titles.some(t => t.title_id === id)) throw Error('Not in the catalog: ' + id);
const T = id => titles.find(t => t.title_id === id) || (() => { throw Error('No title ' + id); })();
const C = id => catalog.titles.find(t => t.title_id === id);

// ---- starting records: the account on Basic with its two adult profiles ----
const start = local(2025, 1, 2, 10);
let data = {account_id: 'lanternbox-okoro', account: {owner_profile_id: 'prof-sana', plan_id: 'basic', paid_through: iso(local(2025, 1, 3)), pending: null}, plans,
  profiles: [{profile_id: 'prof-sana', name: 'Sana', maturity_ceiling: '18+', autoplay: true, notify_new_episodes: true, notify_leaving: true, kind: 'adult', person_id: 'person-sana', created_at: iso(start)},
    {profile_id: 'prof-dele', name: 'Dele', maturity_ceiling: '18+', autoplay: false, notify_new_episodes: true, notify_leaving: false, kind: 'adult', person_id: 'person-dele', created_at: iso(start + 5 * MIN)}],
  titles, progress: [], history: [], watchlist: [], devices: [], charges: [], notifications: [], activity: [], counters: {profile: 0, history: 0, charge: 0, notification: 0}};

// ---- replay through the App ----
let calls = 0, events = 0, schedule = null;   // schedule is set once the seed is finished: events are then kept instead of becoming history
const rename = {};
const ctx = (ms, role = 'agent') => ({app_id: APP, role, virtual_now: iso(ms), binding});
function tool(ms, name, args) {
  const out = plugin.handleTool(ctx(ms), structuredClone(data), APP + '.' + name, {...args, request_id: 'hist-' + String(++calls).padStart(4, '0'), expected_version: {epoch: 1, revision: calls}});
  plugin.validateSeed(ctx(ms), out.data); data = out.data; return out.result;
}
function event(ms, name, payload) {
  const e = schedule ? {event_id: 'sch-lb-' + String(schedule.length + 1).padStart(3, '0'), at: iso(ms), operation: APP + '.' + name, payload}
    : {event_id: 'hist-ev-' + String(++events).padStart(4, '0'), at: iso(ms), operation: APP + '.' + name, payload};
  const next = plugin.applyEvent(ctx(ms, 'infra'), structuredClone(data), e); plugin.validateSeed(ctx(ms), next); data = next; if (schedule) schedule.push(e);
}
const queue = [];
let order = 0;
const plan = (ms, run) => queue.push({ms, order: order++, run});
const profileId = name => data.profiles.find(p => p.name === name).profile_id;

// devices, in the order the household first used them
[['dev-livingroom-tv', 'Living-room TV', 'tv', start + 20 * MIN], ['dev-old-laptop', 'Old laptop', 'computer', start + 45 * MIN], ['dev-sana-phone', 'Sana\'s phone', 'phone', local(2025, 1, 4, 8, 12)],
  ['dev-dele-laptop', 'Dele\'s laptop', 'computer', local(2025, 1, 5, 19, 30)], ['dev-kids-tablet', 'Kids\' tablet', 'tablet', local(2025, 3, 10, 16, 40)]]
  .forEach(([device_id, name, kind, ms]) => plan(ms, () => event(ms, 'device.signed_in', {device_id, name, kind})));
plan(local(2025, 9, 1, 9, 15), () => tool(local(2025, 9, 1, 9, 15), 'devices.sign_out', {id: 'dev-old-laptop'}));
// plan and profiles: an upgrade to Standard, then a kids profile and a relative's profile
plan(local(2025, 3, 10, 16, 20), () => tool(local(2025, 3, 10, 16, 20), 'plan.change', {id: 'standard'}));
plan(local(2025, 3, 10, 16, 25), () => { rename[tool(local(2025, 3, 10, 16, 25), 'profiles.create', {profile: {name: 'Timi', kind: 'kids', autoplay: false}}).id] = 'prof-timi'; });
plan(local(2025, 6, 1, 11, 5), () => { rename[tool(local(2025, 6, 1, 11, 5), 'profiles.create', {profile: {name: 'Auntie Bisi', kind: 'adult', maturity_ceiling: '16+', person_id: 'person-bisi', notify_leaving: false}}).id] = 'prof-bisi'; });
// the two real price changes, on their dates
for (const day of [...new Set(PRICING.plans.flatMap(p => p.prices.map(x => x.from)))].filter(d => d > '2025-01-02').sort()) {
  const [y, m, d] = day.split('-').map(Number), ms = local(y, m, d, 0, 0);
  plan(ms, () => { for (const p of data.plans) p.price_cents = priceOn(PRICING.plans.find(x => x.plan_id === p.plan_id), day); });
}
// charges: monthly on the 3rd; April 2026 fails once and is paid two days later
for (let k = 0; k < 23; k++) {
  const y = 2025 + Math.floor(k / 12), m = 1 + k % 12, startMs = local(y, m, 3), endMs = local(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 3), label = y + '-' + String(m).padStart(2, '0');
  const charge = (ms, result, id, reason) => plan(ms, () => event(ms, 'billing.charged', {charge_id: id, period_start: data.account.paid_through, period_end: iso(endMs), amount_cents: derive.account(data, iso(ms)).next_charge.amount_cents, result, ...(reason ? {reason} : {})}));
  if (label === '2026-04') { charge(startMs + (250 + jit(-30, 75)) * MIN, 'failed', 'chg-' + label + '-a', 'card_declined'); charge(startMs + 2 * DAY + 600 * MIN, 'paid', 'chg-' + label + '-b'); }
  else charge(startMs + (250 + jit(-30, 75)) * MIN, 'paid', 'chg-' + label);
}
// Private Snafu's 1944 films arrive one a week from 16 October; a film gets an end date
const WEEKS = [[10, 16], [10, 23], [10, 30], [11, 6], [11, 13]];
const SNAFU2 = C('ttl-private-snafu').seasons[1], MUTUAL2 = C('ttl-chaplin-mutual').seasons[1];
SNAFU2.episodes.forEach((e, i) => { const when = local(2026, WEEKS[i][0], WEEKS[i][1], 3);
  plan(when, () => event(when, 'catalog.episode_released', {title_id: 'ttl-private-snafu', season: 2, season_label: SNAFU2.label, episode: {playable_id: e.playable_id, number: e.number, name: e.name, year: e.year, runtime_seconds: e.runtime_seconds}})); });
plan(local(2026, 9, 20, 9), () => event(local(2026, 9, 20, 9), 'catalog.leaving_set', {title_id: 'ttl-suddenly', available_until: iso(ENDS['ttl-suddenly'])}));
T('ttl-suddenly').available_until = null;

// ---- viewings ----
const DEVICES = {Sana: ['dev-livingroom-tv', 'dev-livingroom-tv', 'dev-sana-phone'], Dele: ['dev-dele-laptop', 'dev-dele-laptop', 'dev-livingroom-tv'], Timi: ['dev-kids-tablet', 'dev-kids-tablet', 'dev-kids-tablet', 'dev-livingroom-tv'], 'Auntie Bisi': ['dev-livingroom-tv']};
const FOLLOWS = {Sana: ['ttl-les-vampires', 'ttl-keaton-shorts', 'ttl-chaplin-mutual'], Dele: ['ttl-fantomas', 'ttl-les-vampires', 'ttl-keaton-shorts'], Timi: ['ttl-caminandes', 'ttl-keaton-shorts', 'ttl-chaplin-mutual']};
const RESERVED = new Set(['ttl-private-snafu', 'ttl-why-we-fight', 'ttl-the-kid']);
// Who watched what, when and where. A person does not watch two things at once, and a device does not play two viewings
// at once: a viewing that would overlap one of the same profile starts a few minutes after it ends, and a device that is
// busy for the whole viewing is replaced by a free one the person also uses.
const viewings = [];
const GAP = 6 * MIN;
const overlaps = (a, b) => a.start < b.end && b.start < a.end;
function watch(ms, who, playableId, runtime, {partial = null, device} = {}) {
  // A feature watched to the end is stopped somewhere in the closing titles, not on its last second.
  const position = partial ?? (runtime >= 1800 ? runtime - jit(3, 170) : runtime);
  let clash;
  while ((clash = viewings.find(v => v.who === who && overlaps(v, {start: ms, end: ms + position * 1000})))) ms = Math.ceil((clash.end + GAP) / MIN) * MIN;
  const end = ms + position * 1000, slot = {who, start: ms, end, device: device || null};
  viewings.push(slot);
  plan(end, () => {
    const signedIn = id => data.devices.some(d => d.device_id === id && d.status === 'signed_in');
    const free = id => !viewings.some(v => v !== slot && v.device === id && overlaps(v, slot));
    let chosen = device || pick(DEVICES[who].filter(signedIn));
    if (!free(chosen)) chosen = [...new Set(DEVICES[who])].find(id => signedIn(id) && free(id)) || data.devices.map(d => d.device_id).find(id => signedIn(id) && free(id));
    if (!chosen) throw Error('No free device for a viewing at ' + iso(ms));
    slot.device = chosen;
    event(end, 'playback.recorded', {profile_id: profileId(who), device_id: chosen, playable_id: playableId, started_at: iso(ms), position_seconds: position, completed: partial === null});
  });
}
function session(ms, who) {
  // Chosen when the session starts, from what this profile may see and has not finished.
  plan(ms, () => {
    const p = data.profiles.find(x => x.name === who), now = iso(ms);
    const open = t => derive.canSee(p, t) && ['available', 'leaving_soon'].includes(derive.availability(t, now));
    let choice = null;
    if (rand() < 0.68) for (const name of shuffle(FOLLOWS[who])) { const t = T(name), next = open(t) && derive.nextUp(data, t, p.profile_id, now); if (next) { choice = derive.findPlayable(data, next.playable_id).playable; break; } }
    const suits = t => !RESERVED.has(t.title_id) && open(t) && (who !== 'Timi' || t.genres.includes('family') || t.genres.includes('animation'));
    const seen = id => data.progress.some(r => r.profile_id === p.profile_id && r.playable_id === id && r.completed);
    if (!choice) { const films = data.titles.filter(t => t.kind === 'film' && suits(t) && !seen(t.title_id)); if (films.length) choice = derive.playables(pick(films))[0]; }
    // Nothing new left: something already seen is put on again, as happens most with the children's titles.
    if (!choice) { const again = data.titles.filter(suits).flatMap(t => derive.playables(t)).filter(x => seen(x.playable_id) && at(x.released_at ?? now) <= ms); if (again.length && (who === 'Timi' || rand() < 0.5)) choice = pick(again); }
    if (!choice) return;
    const partial = rand() < 0.14 ? Math.round(choice.runtime_seconds * (0.2 + rand() * 0.55)) : null;
    watch(ms, who, choice.playable_id, choice.runtime_seconds, {partial});
  });
}
const evening = (from, to, earliest, latest) => { const day = at(iso(from).slice(0, 10) + 'T00:00:00Z') + int(0, Math.floor((to - from) / DAY)) * DAY; const d = new Date(day); return local(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), int(earliest, latest), int(0, 59)); };
for (let i = 0; i < 128; i++) session(evening(local(2025, 1, 5), local(2026, 11, 15), 19, 21), 'Sana');
for (let i = 0; i < 108; i++) session(evening(local(2025, 1, 6), local(2026, 11, 15), 20, 22), 'Dele');
for (let i = 0; i < 92; i++) session(evening(local(2025, 3, 12), local(2026, 11, 15), 15, 18), 'Timi');
// Private Snafu: both adults watched the 1943 films in May 2025; of the 1944 films Sana has seen all five and Dele the first three.
{ let sana = local(2025, 5, 2, 20, 30), dele = local(2025, 5, 3, 21, 10);
  T('ttl-private-snafu').seasons[0].episodes.forEach(e => { sana += jit(1, 4) * DAY + jit(-25, 40) * MIN; dele = Math.max(dele, sana) + jit(0, 3) * DAY + jit(-20, 55) * MIN;
    watch(sana, 'Sana', e.playable_id, e.runtime_seconds, {device: 'dev-livingroom-tv'}); watch(dele, 'Dele', e.playable_id, e.runtime_seconds, {device: 'dev-dele-laptop'}); }); }
[[[10, 17, 20, 40], [10, 18, 21, 15]], [[10, 24, 20, 35], [10, 25, 21, 15]], [[10, 31, 20, 50], [11, 1, 21, 15]], [[11, 7, 20, 45], null]].forEach(([sana, dele], i) => { const e = SNAFU2.episodes[i];
  watch(local(2026, ...sana) + jit(0, 9) * MIN, 'Sana', e.playable_id, e.runtime_seconds, {device: 'dev-livingroom-tv'});
  if (dele) watch(local(2026, ...dele) + jit(0, 9) * MIN, 'Dele', e.playable_id, e.runtime_seconds, {device: 'dev-dele-laptop'}); });
{ const e = SNAFU2.episodes[4], end = at('2026-11-14T21:42:00-05:00');   // the fifth film, stopped a few seconds before its end and counted as watched
  viewings.push({who: 'Sana', start: end - (e.runtime_seconds + 95) * 1000, end, device: 'dev-livingroom-tv'});
  plan(end, () => event(end, 'playback.recorded', {profile_id: 'prof-sana', device_id: 'dev-livingroom-tv', playable_id: e.playable_id, started_at: iso(end - (e.runtime_seconds + 95) * 1000), position_seconds: e.runtime_seconds - 7, completed: true})); }
// Auntie Bisi watches in short sittings: three films and the first six parts of Why We Fight, each over several afternoons.
const bisi = [...['ttl-the-gold-rush', 'ttl-nanook-of-the-north', 'ttl-safety-last'].map(id => derive.playables(T(id))[0]), ...derive.playables(T('ttl-why-we-fight')).slice(0, 6)];
[4, 4, 4, 3, 3, 3, 3, 3, 4].forEach((sittings, i) => { let ms = local(2025, 6, 8, 14, 30) + i * 55 * DAY + jit(-6, 6) * DAY + jit(-40, 50) * MIN;
  for (let k = 0; k < sittings; k++) { const share = (k + 1) / sittings;
    watch(ms, 'Auntie Bisi', bisi[i].playable_id, bisi[i].runtime_seconds, {partial: k === sittings - 1 && i !== 8 ? null : Math.round(bisi[i].runtime_seconds * Math.min(0.9, share * 0.85)) + jit(1, 40)});
    ms += jit(1, 4) * DAY + jit(-35, 45) * MIN; } });

// ---- watchlists (the account holder keeps them through the App): 8, 6, 4 and 4 entries ----
const LISTS = {Sana: ['ttl-the-kid', 'ttl-his-girl-friday', 'ttl-charade', 'ttl-suddenly', 'ttl-my-man-godfrey', 'ttl-private-snafu', 'ttl-meet-john-doe', 'ttl-fantomas'],
  Dele: ['ttl-private-snafu', 'ttl-last-man-on-earth', 'ttl-chaplin-mutual', 'ttl-night-of-the-living-dead', 'ttl-scarlet-street', 'ttl-sintel'], Timi: ['ttl-big-buck-bunny', 'ttl-spring', 'ttl-the-general', 'ttl-gullivers-travels'],
  'Auntie Bisi': ['ttl-why-we-fight', 'ttl-nanook-of-the-north', 'ttl-sherlock-jr', 'ttl-the-gold-rush']};
Object.entries(LISTS).forEach(([who, names]) => names.forEach(name => { const from = Math.max(local(2025, 6, 2), at(T(name).available_from) + DAY), to = local(2026, 11, 10);
  const day = Math.floor((from + jit(0, Math.floor((to - from) / DAY)) * DAY) / DAY) * DAY + 5 * 60 * MIN, ms = day + jit(8, 22) * 60 * MIN + jit(0, 59) * MIN;
  plan(ms, () => tool(ms, 'watchlist.add', {id: profileId(who), title_id: T(name).title_id})); }));
// One viewing hidden by the account holder, and one episode she saw elsewhere marked as watched by hand.
plan(local(2026, 2, 9, 8, 30), () => { const row = data.history.find(h => h.profile_id === 'prof-sana' && !h.hidden); tool(local(2026, 2, 9, 8, 30), 'history.hide', {id: 'prof-sana', history_id: row.history_id, hidden: true}); });
plan(local(2026, 11, 16, 8, 10), () => tool(local(2026, 11, 16, 8, 10), 'progress.set', {id: 'prof-sana', playable_id: derive.playables(T('ttl-fantomas'))[0].playable_id, patch: {completed: true}}));

// ---- run ----
while (queue.length) { queue.sort((a, b) => a.ms - b.ms || a.order - b.order); const next = queue.shift(); if (next.ms >= at(CLOCK)) throw Error('History reaches past the fixture clock: ' + iso(next.ms)); next.run(); }

// ---- history IDs replace the run counters, which start again from zero ----
data.history.forEach((h, i) => { rename[h.history_id] = 'hst-' + String(i + 1).padStart(4, '0'); });
data.notifications.forEach((n, i) => { rename[n.notification_id] = 'ntf-' + String(i + 1).padStart(3, '0'); });
let text = JSON.stringify(data);
for (const [from, to] of Object.entries(rename).sort((a, b) => b[0].length - a[0].length)) text = text.split('"' + from + '"').join('"' + to + '"');
data = JSON.parse(text);
data.counters = {profile: 0, history: 0, charge: 0, notification: 0};
plugin.validateSeed({app_id: APP, virtual_now: CLOCK, binding}, data);

// ---- what happens after the clock: 18 November to 31 December 2026 ----
// None of this is in the seed. Each record exists only once its event is applied, so nothing dated after the clock can be read before its time.
// The events are built by applying them in order to a copy of the finished seed, with the same helpers as the history above.
const seed = structuredClone(data);
state = 0x2026c10c; schedule = [];
const END = local(2026, 12, 31, 23, 59);
for (let i = 0; i < 13; i++) session(evening(local(2026, 11, 18), local(2026, 12, 30), 19, 21), 'Sana');
for (let i = 0; i < 11; i++) session(evening(local(2026, 11, 18), local(2026, 12, 30), 20, 22), 'Dele');
for (let i = 0; i < 12; i++) session(evening(local(2026, 11, 19), local(2026, 12, 30), 15, 18), 'Timi');
// Dele catches up with Harbor Lights; the household watches a film on New Year's Eve.
watch(local(2026, 11, 21, 21, 15), 'Dele', SNAFU2.episodes[3].playable_id, SNAFU2.episodes[3].runtime_seconds, {device: 'dev-dele-laptop'});
watch(local(2026, 11, 22, 21, 10), 'Dele', SNAFU2.episodes[4].playable_id, SNAFU2.episodes[4].runtime_seconds, {device: 'dev-dele-laptop'});
watch(local(2026, 12, 31, 19, 30), 'Sana', 'ttl-the-kid', T('ttl-the-kid').runtime_seconds, {device: 'dev-livingroom-tv'});
// Auntie Bisi visits over the holidays and finishes the part of Why We Fight she had started.
const sixth = derive.playables(T('ttl-why-we-fight'))[5];
watch(local(2026, 12, 23, 14, 40), 'Auntie Bisi', sixth.playable_id, sixth.runtime_seconds, {partial: Math.round(sixth.runtime_seconds * 0.95 / 60) * 60});
watch(local(2026, 12, 26, 15, 5), 'Auntie Bisi', sixth.playable_id, sixth.runtime_seconds);
// The December charge, a new series season released weekly, a film added, an end date set, and a new device on 25 December.
plan(local(2026, 12, 3, 4, 10), () => event(local(2026, 12, 3, 4, 10), 'billing.charged', {charge_id: 'chg-2026-12', period_start: data.account.paid_through, period_end: iso(local(2027, 1, 3)),
  amount_cents: derive.account(data, iso(local(2026, 12, 3, 4, 10))).next_charge.amount_cents, result: 'paid'}));
MUTUAL2.episodes.forEach((e, i) => { const when = local(2026, 12, 4 + 7 * i, 3);
  plan(when, () => event(when, 'catalog.episode_released', {title_id: 'ttl-chaplin-mutual', season: 2, season_label: MUTUAL2.label, episode: {playable_id: e.playable_id, number: e.number, name: e.name, year: e.year, runtime_seconds: e.runtime_seconds}})); });
{ const t = C(LATER), when = local(2026, 12, 18, 3);
  plan(when, () => event(when, 'catalog.title_added', {title: {...record(t), available_from: iso(when), runtime_seconds: t.runtime_seconds}})); }
plan(local(2026, 12, 8, 9), () => event(local(2026, 12, 8, 9), 'catalog.leaving_set', {title_id: 'ttl-meet-john-doe', available_until: iso(local(2027, 1, 31, 23, 59))}));
plan(local(2026, 12, 25, 10, 40), () => event(local(2026, 12, 25, 10, 40), 'device.signed_in', {device_id: 'dev-timi-tablet', name: 'Timi\'s new tablet', kind: 'tablet'}));
while (queue.length) { queue.sort((a, b) => a.ms - b.ms || a.order - b.order); const next = queue.shift();
  if (next.ms <= at(CLOCK) || next.ms > END) throw Error('A scheduled event falls outside 18 November to 31 December 2026: ' + iso(next.ms)); next.run(); }
const after = data; data = seed;
const laterEvents = schedule; schedule = null;
if (laterEvents.some(e => at(e.at) <= at(CLOCK) || at(e.at) > END)) throw Error('A scheduled event is dated outside 18 November to 31 December 2026.');
const summaryLater = {events: laterEvents.length, by_operation: count2(laterEvents.map(e => e.operation.slice(APP.length + 1))), first: laterEvents[0].at, last: laterEvents.at(-1).at,
  history_added: after.history.length - seed.history.length, notifications_added: after.notifications.length - seed.notifications.length, activity_added: after.activity.length - seed.activity.length};
function count2(rows) { return rows.reduce((m, r) => (m[r] = (m[r] || 0) + 1, m), {}); }

const count = (rows, key) => rows.reduce((m, r) => (m[r[key]] = (m[r[key]] || 0) + 1, m), {});
const summary = {plans: data.plans.length, profiles: data.profiles.map(p => p.profile_id + ':' + p.kind + ':' + p.maturity_ceiling), titles: count(data.titles, 'kind'), episodes: data.titles.flatMap(t => derive.playables(t)).filter(p => p.season !== null).length,
  ratings: count(data.titles, 'maturity'), with_end_date: data.titles.filter(t => t.available_until !== null).length, history: count(data.history, 'profile_id'), progress: count(data.progress, 'profile_id'), watchlist: count(data.watchlist, 'profile_id'),
  devices: data.devices.length, charges: data.charges.length, notifications: count(data.notifications, 'kind'), activity: data.activity.length, account: data.account,
  first_record: data.activity[0].at, last_record: data.activity.at(-1).at};
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
dataset.expected_counts = {records: plugin.records(data).length, assets: 0};
const files = {'fixtures/schedules/late-2026.json': JSON.stringify(laterEvents, null, 1) + '\n', 'fixtures/minimal.json': JSON.stringify(data, null, 1) + '\n', 'contribution/dataset.json': JSON.stringify(dataset, null, 2) + '\n'};
let drift = false;
for (const [name, body] of Object.entries(files)) {
  const file = path.join(root, name); fs.mkdirSync(path.dirname(file), {recursive: true});
  if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { drift = true; console.error('Generated file drift: ' + name); } }
  else fs.writeFileSync(file, body);
}
if (drift) process.exitCode = 1; else console.log(JSON.stringify({...summary, scheduled_after_clock: summaryLater}, null, 1));
