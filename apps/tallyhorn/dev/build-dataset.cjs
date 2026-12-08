'use strict';
// Maintainer script (not run by tests or the verifier). Writes the 2025-2026 evaluation dataset in data/evaluation/:
// Ines Albarran's account (seed, binding, policies, clock, dataset declaration) and, in data/evaluation/noa/, the second
// account's. Every record is synthetic. The league catalog (teams, venues, regions, channels, services), the fixture's
// 56 players and its games from 30 November 2026 on are copied from fixtures/minimal.json; everything else comes from
// a fixed-seed generator (dev/dataset/), and the account's history is replayed in time order through the App's own
// tools and events, so notices, claim ranks, lineup saves and the waiver order are what the App itself writes. The
// replay's activity rows are not kept. A rebuild is byte-identical.
// Usage, from the package directory: node dev/build-dataset.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {records} = require('../src/model.cjs');
const c = require('../src/catalog.cjs');
const fx = require('../src/fantasy.cjs');
const {rng, at, plus, addDays, localDate, zonedInstant, zonedTime, dayName} = require('./dataset/util.cjs');
const L = require('./dataset/league.cjs');
const G = require('./dataset/games.cjs');
const I = require('./dataset/injuries.cjs');
const F = require('./dataset/fantasy.cjs');
const {outline2026} = require('./dataset/outline.cjs');

const out = path.resolve(__dirname, '..'), dir = path.join(out, 'data/evaluation');
const SEED = 20261130, CLOCK = '2026-11-30T12:00:00-08:00', CLOCK_MS = Date.parse(CLOCK), WINDOW = ['2025-01-01', '2026-12-31'];
const PT = 'America/Los_Angeles', LISBON = 'Europe/Lisbon';
const read = file => JSON.parse(fs.readFileSync(path.join(out, file), 'utf8'));
const fixture = read('fixtures/minimal.json'), binding = read('fixtures/binding.json'), noaFixture = read('examples/task-data/seed.json');
const noaBinding = read('examples/task-data/binding.json');

// ---- Players and schedule ----
const {players, profiles} = L.buildPlayers(fixture, rng(SEED + 1));
const roster = new Map(fixture.teams.map(t => [t.team_id, players.filter(p => p.team_id === t.team_id)]));
// The fixture's games from 30 November on, with their start times written in the venue's own zone.
const fixed = fixture.games.filter(g => g.season_id === 'cl-2026-27' && g.scheduled.starts_at >= '2026-11-30').map(g => ({game_id: g.game_id, home: g.home_team_id,
  away: g.away_team_id, starts_at: zonedTime(Date.parse(g.scheduled.starts_at), L.tzOf(g.home_team_id)), venue: g.scheduled.venue_id, feeds: g.scheduled.feeds}));
const seasons = {
  'cl-2024-25': L.buildSeason('cl-2024-25', fixture.teams, fixture.channels, SEED + 11).filter(g => localDate(g.scheduled.starts_at, PT) >= WINDOW[0]),
  'cl-2025-26': L.buildSeason('cl-2025-26', fixture.teams, fixture.channels, SEED + 12),
  'cl-2026-27': L.buildSeason('cl-2026-27', fixture.teams, fixture.channels, SEED + 13, fixed),
};
const games = Object.values(seasons).flat();
const gameById = new Map(games.map(g => [g.game_id, g]));

// ---- Postponements and reschedules ----
// Plans: [season, approximate date, postponed?, days to the new date (null: no new date yet), reason]. The game is the
// first unfixed game on or after the date. Six changes in 2026-27 before the clock (two played after a reschedule, two
// moved past the clock, one moved earlier the same day, one still postponed), three in 2025-26 (one a Herons game) and
// one in early 2025, plus one change of broadcast feeds.
const REASONS = ['An ice storm closed the airport overnight.', 'A power outage at the arena.', 'A roof leak over the court.', 'A water main break under the arena floor.',
  'A blizzard warning for the metro area.', 'The visiting team\'s flight was grounded by fog.', 'A burst pipe flooded the locker rooms.', 'The arena\'s ice plant failed and the court sits on the rink.'];
const PLANS = [
  ['cl-2024-25', '2025-02-03', true, 23, null], ['cl-2025-26', '2025-12-08', true, 31, null], ['cl-2025-26', '2026-01-26', true, 19, 'tm-herons'],
  ['cl-2025-26', '2026-03-02', true, 16, null], ['cl-2026-27', '2026-10-28', true, 20, null], ['cl-2026-27', '2026-11-06', true, 67, null],
  ['cl-2026-27', '2026-11-10', true, 14, null], ['cl-2026-27', '2026-11-14', true, 37, null], ['cl-2026-27', '2026-11-21', false, 0, null],
  ['cl-2026-27', '2026-11-27', true, null, null],
];
const r = rng(SEED + 2), changeEvents = [], startOf = new Map(games.map(g => [g.game_id, g.scheduled.starts_at]));
const fixedIds = new Set(fixed.map(g => g.game_id));
const daysOf = teamId => new Set(games.filter(g => g.home_team_id === teamId || g.away_team_id === teamId).map(g => localDate(startOf.get(g.game_id), L.tzOf(g.home_team_id))));
PLANS.forEach(([season, date, postponed, shift, team], i) => {
  const g = seasons[season].find(x => !fixedIds.has(x.game_id) && localDate(x.scheduled.starts_at, L.tzOf(x.home_team_id)) >= date
    && (!team || x.home_team_id === team || x.away_team_id === team) && !changeEvents.some(e => e.payload.game_id === x.game_id));
  const tz = L.tzOf(g.home_team_id), start = g.scheduled.starts_at, day = localDate(start, tz);
  if (postponed) {
    const when = at(day, String(r.int(9, 15)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), tz, r.int(0, 59));
    changeEvents.push({event_id: 'postpone-' + g.game_id, at: Date.parse(when) < Date.parse(start) ? when : plus(start, -150, tz), operation: 'tallyhorn.game.postpone',
      payload: {game_id: g.game_id, reason: REASONS[i % REASONS.length]}});
  }
  if (shift === null) return;
  // The new date is a league game day (not a holiday, the All-Star break or the off-season) when neither team plays,
  // and that gives neither team three games in three days.
  let newDay = addDays(day, shift);
  if (shift) {
    const a = daysOf(g.home_team_id), b = daysOf(g.away_team_id), valid = new Set(L.gameDays(season).days);
    const clash = set => set.has(newDay) || (set.has(addDays(newDay, -1)) && set.has(addDays(newDay, 1))) || (set.has(addDays(newDay, -1)) && set.has(addDays(newDay, -2)))
      || (set.has(addDays(newDay, 1)) && set.has(addDays(newDay, 2)));
    while (!valid.has(newDay) || clash(a) || clash(b)) {
      newDay = addDays(newDay, 1);
      if (newDay > L.SEASONS[season].ends) throw Error('No reschedule date for ' + g.game_id + ' after ' + day);
    }
  }
  const newStart = shift ? L.slotFor(r, newDay, g.home_team_id, 'local') : plus(start, -150, tz);
  const announced = shift ? at(addDays(day, r.int(1, 3)), String(r.int(10, 17)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), tz, r.int(0, 59))
    : plus(start, -(60 * 24 * 3 + r.int(0, 600)), tz);
  changeEvents.push({event_id: 'reschedule-' + g.game_id, at: announced, operation: 'tallyhorn.game.schedule_update',
    payload: {game_id: g.game_id, starts_at: newStart, reason: shift ? 'Rescheduled for ' + dayName(newDay) + ', ' + newDay + '.' : 'Tip-off moved earlier for the national window.'}});
  startOf.set(g.game_id, newStart);
});
// A December game becomes a national exclusive (announced before the clock).
{
  const g = seasons['cl-2026-27'].find(x => !fixedIds.has(x.game_id) && x.scheduled.starts_at >= '2026-12-15' && !x.scheduled.feeds.some(f => f.feed === 'national'));
  changeEvents.push({event_id: 'feeds-' + g.game_id, at: at('2026-11-20', '10:30', L.tzOf(g.home_team_id), 17), operation: 'tallyhorn.game.schedule_update',
    payload: {game_id: g.game_id, feeds: [{channel_id: 'ch-arcline', feed: 'national', exclusive: true}, ...g.scheduled.feeds], reason: 'Picked up for Arcline Sports.'}});
}

// ---- Injuries ----
const gameDayStart = new Map();
for (const g of games) for (const t of [g.home_team_id, g.away_team_id]) gameDayStart.set(t + '|' + localDate(startOf.get(g.game_id), L.tzOf(t)), startOf.get(g.game_id));
const fixtureNames = new Set(fixture.players.map(p => p.player_id));
const injuries = I.buildInjuries({seed: SEED + 3, players,
  windows: [['2025-01-02', '2025-04-08', 14], ['2025-10-22', '2026-04-08', 24], ['2026-10-21', '2026-11-22', 6]],
  offSeason: [['2025-05-05', '2025-09-29', 2], ['2026-05-04', '2026-09-28', 2]],
  gameOn: (teamId, date) => gameDayStart.get(teamId + '|' + date) ?? null,
  protect: (pid, date) => fixtureNames.has(pid) && date >= '2026-11-06', fixed: fixture.injury_updates});
const statusOf = I.statusFn(injuries);

// ---- Results ----
const strength = Object.fromEntries(Object.keys(seasons).map((s, i) => {const sr = rng(SEED + 20 + i); return [s, Object.fromEntries(fixture.teams.map(t => [t.team_id, sr.normal(0, 4)]))];}));
const gameEvents = [];
for (const g of games) {
  const start = startOf.get(g.game_id), postponedOnly = changeEvents.some(e => e.payload.game_id === g.game_id && e.operation === 'tallyhorn.game.postpone')
    && !changeEvents.some(e => e.payload.game_id === g.game_id && e.payload.starts_at);
  if (Date.parse(start) >= CLOCK_MS || postponedOnly) continue;
  gameEvents.push(...G.gameEvents(rng(SEED + 1000 + games.indexOf(g)), g, start, {strength, live: g.season_id === 'cl-2026-27', until: CLOCK_MS,
    roster: t => roster.get(t), profiles, statusOf}));
}
const finals = new Map(gameEvents.filter(e => e.operation === 'tallyhorn.game.final').map(e => [e.payload.game_id, e]));

// ---- The replay ----
let otherClaims = 0;
function replay(seed, items, bindingFor) {
  const data = structuredClone(seed), ctx = {app_id: 'tallyhorn', binding: bindingFor, virtual_now: null};
  let n = 0, current = data;
  const sorted = items.map((x, i) => ({...x, order: x.order ?? i, i})).sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.group - b.group || a.order - b.order || a.i - b.i);
  for (const it of sorted) {
    ctx.virtual_now = it.at;
    try {
      if (it.type === 'event') {
        const e = typeof it.event === 'function' ? it.event(current) : it.event;
        if (e.operation === 'tallyhorn.fantasy.waivers.process') otherClaims += e.payload.other_claims.length;
        current = plugin.applyEvent(ctx, current, e);
      }
      else if (it.type === 'tool') {
        const args = typeof it.args === 'function' ? it.args(current) : it.args;
        const res = plugin.handleTool(ctx, current, it.name, {...args, request_id: 'replay-' + (++n), expected_version: {epoch: 1, revision: 0}});
        current = res.data;
        if (it.after) it.after(res.result, current);
      } else it.fn(current, it.at);
    } catch (error) {throw Error('Replay failed at ' + it.at + ' (' + (it.name || it.event?.operation || it.type) + '): ' + error.message);}
  }
  current.activity = [];
  return current;
}
const eventItems = list => list.map(e => ({at: e.at, type: 'event', event: e, group: 1}));
const leagueItems = [...eventItems(changeEvents), ...eventItems(gameEvents), ...eventItems(injuries.map(u => ({event_id: u.event_id, at: u.at,
  operation: 'tallyhorn.player.injury_update', payload: {player_id: u.player_id, status: u.status, ...(u.note ? {note: u.note} : {}),
    ...(u.expected_return ? {expected_return: u.expected_return} : {})}})))];

// ---- Ines's account ----
// Spoiler mode for the Herons in each season since January 2025, a game_final rule (a new one each autumn) and, from
// October 2026, a game_start rule. She marks each Herons game seen after watching it: most the same night, some the
// next morning, a few the next evening.
const ines = (time, name, args, after) => ({at: time, type: 'tool', name, args, after, group: 2});
const inesItems = [
  ines(at('2025-01-06', '19:12', PT, 41), 'tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-herons'}, (res, data) => {inesRule2025 = res.receipt.object_id;}),
  ines(at('2025-01-06', '19:15', PT, 3), 'tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: true}}),
  ines(at('2025-04-21', '08:30', PT, 26), 'tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: false}}),
  ines(at('2025-10-16', '21:02', PT, 55), 'tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: true}}),
  ines(at('2026-04-15', '09:40', PT, 12), 'tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: false}}),
  ines(at('2026-04-20', '10:05', PT, 37), 'tallyhorn.alerts.delete', () => ({id: inesRule2025})),
  ines(fixture.account.spoiler_switches[0].at, 'tallyhorn.spoilers.set', {id: 'tm-herons', patch: {enabled: true}}),
  ines(fixture.alert_rules[0].created_at, 'tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-herons'}, (res) => {inesRuleFinal = res.receipt.object_id;}),
  ines(at('2026-10-19', '18:45', PT, 50), 'tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-herons'}),
];
let inesRule2025, inesRuleFinal;
const spoilerOn = [['2025-01-06T19:15:03-08:00', '2025-04-21T08:30:26-07:00'], ['2025-10-16T21:02:55-07:00', '2026-04-15T09:40:12-07:00'], [fixture.account.spoiler_switches[0].at, CLOCK]];
const sr = rng(SEED + 4);
for (const g of games.filter(x => x.home_team_id === 'tm-herons' || x.away_team_id === 'tm-herons')) {
  const fin = finals.get(g.game_id);
  if (!fin) continue;
  const started = Date.parse(gameEvents.find(e => e.event_id === 'start-' + g.game_id).at);
  if (!spoilerOn.some(([a, b]) => started >= Date.parse(a) && started < Date.parse(b))) continue;
  const f = Date.parse(fin.at), day = localDate(f, PT), next = addDays(day, 1), late = f > CLOCK_MS - 2 * 86400000;
  const kind = late ? 'night' : sr.weighted([['night', 55], ['morning', 35], ['evening', 10]]);
  const seenAt = kind === 'night' ? plus(fin.at, sr.int(4, 80) + sr.next(), PT) : kind === 'morning'
    ? at(next, String(sr.int(6, 9)).padStart(2, '0') + ':' + String(sr.int(0, 59)).padStart(2, '0'), PT, sr.int(0, 59))
    : at(next, String(sr.int(18, 21)).padStart(2, '0') + ':' + String(sr.int(0, 59)).padStart(2, '0'), PT, sr.int(0, 59));
  if (Date.parse(seenAt) < CLOCK_MS) inesItems.push(ines(seenAt, 'tallyhorn.games.mark_seen', {id: g.game_id}));
}

// ---- The fantasy league ----
const past = F.pastSeason({seed: SEED + 5, players, profiles});
const outline = outline2026({seed: SEED + 6, players, profiles, fixture, statusOf});
const fantasyItems = outline.items.map(x => ({...x, group: x.type === 'event' ? 1 : 3}));

// ---- Seeds ----
const catalog = {league: fixture.league, seasons: fixture.seasons, regions: fixture.regions, venues: fixture.venues, teams: fixture.teams, players,
  channels: fixture.channels, services: fixture.services, games: games.sort((a, b) => Date.parse(a.scheduled.starts_at) - Date.parse(b.scheduled.starts_at) || a.game_id.localeCompare(b.game_id)),
  injury_updates: []};
const ff = fixture.fantasy;
const inesStart = {account_id: fixture.account_id, owner_person_id: fixture.owner_person_id, ...catalog, account: {...fixture.account, spoiler_switches: []}, seen: [],
  alert_rules: [], notices: past.notices.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)),
  fantasy: {fantasy_league_id: ff.fantasy_league_id, name: ff.name, season_id: ff.season_id, time_zone: ff.time_zone, week1_starts_on: ff.week1_starts_on, weeks: ff.weeks,
    points_table: ff.points_table, account_team_id: ff.account_team_id, teams: ff.teams, initial_waiver_order: ff.initial_waiver_order, matchups: F.matchups(ff.matchups),
    past_results: past.results, roster_moves: [], lineup_saves: [], waiver_runs: [], claims: past.claims, offers: past.offers},
  activity: []};
const t0 = Date.now();
const inesSeed = replay(inesStart, [...leagueItems, ...inesItems, ...fantasyItems], binding);
// The fixture's IDs for the records it names: its game_final rule and its two claims.
function rename(data) {
  const ruleId = inesRuleFinal, claim0141 = data.fantasy.claims.find(x => x.add_player_id === 'pl-0141' && x.season_id === 'cl-2026-27').claim_id;
  const claim0418 = data.fantasy.claims.find(x => x.add_player_id === 'pl-0418' && x.status === 'pending').claim_id;
  const text = JSON.stringify(data).split('"' + ruleId + '"').join('"ar-herons-final"').split('"' + claim0141 + '"').join('"cl-alder-0141"')
    .split('"' + claim0418 + '"').join('"cl-alder-0418"');
  return JSON.parse(text);
}
const ines2 = rename(inesSeed);
const replaySeconds = (Date.now() - t0) / 1000;

const noaItems = [
  {at: at('2025-03-02', '11:20', LISBON, 9), type: 'tool', name: 'tallyhorn.alerts.create', args: {kind: 'game_final', team_id: 'tm-lanterns'}, group: 2},
  {at: at('2026-10-21', '22:05', LISBON, 44), type: 'tool', name: 'tallyhorn.alerts.create', args: {kind: 'close_game', team_id: 'tm-lanterns', margin: 5}, group: 2,
    after: res => {noaClose = res.receipt.object_id;}},
  {at: at('2026-11-10', '20:40', LISBON, 18), type: 'tool', name: 'tallyhorn.alerts.update', args: () => ({id: noaClose, patch: {margin: 4}}), group: 2},
];
let noaClose;
const noaSeed = replay({account_id: noaFixture.account_id, owner_person_id: noaFixture.owner_person_id, ...catalog, account: noaFixture.account, seen: [], alert_rules: [],
  notices: [], fantasy: null, activity: []}, [...leagueItems, ...noaItems], noaBinding);

// ---- Checks: validity and the example requests' premises at the clock ----
const seedValid = compile(read('schemas/seed.schema.json'), path.join(out, 'schemas'));
for (const [name, data, b] of [['Ines', ines2, binding], ['Noa', noaSeed, noaBinding]]) {
  if (!seedValid(data)) throw Error(name + '\'s seed does not match the seed schema');
  try {plugin.validateSeed({app_id: 'tallyhorn', binding: b}, data);} catch (error) {
    const id = (error.message.match(/pl-[a-z0-9-]+/) || [])[0];
    if (process.env.DEBUG && id) console.error(JSON.stringify(data.fantasy.roster_moves.filter(m => m.player_id === id)), JSON.stringify(data.fantasy.lineup_saves.filter(s => Object.values(s.slots).includes(id)).map(s => s.lineup_id + '@' + s.at)));
    throw error;
  }
}
{
  const v = c.view(ines2, CLOCK), rosterAt = team => fx.roster(v, team).sort();
  const want = team => c.rostersAt(fixture.fantasy, CLOCK_MS).holder;
  const fixtureRoster = team => [...want(team)].filter(([, h]) => h.fantasy_team_id === team).map(([id]) => id).sort();
  const same = (a, b, label) => {if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(label + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b));};
  same(rosterAt('ft-alder-street'), fixtureRoster('ft-alder-street'), 'Ines\'s roster at the clock');
  if (!fixtureRoster('ft-glass-cleaners').every(id => rosterAt('ft-glass-cleaners').includes(id))) throw Error('Bram\'s roster lacks a fixture player');
  if (process.env.DEBUG) for (const run of ines2.fantasy.waiver_runs) console.error(run.run_at, JSON.stringify(run.awards.map(a => a.fantasy_team_id.slice(3))), run.order_after.map(x => x.slice(3)).join(','));
  same(fx.waiverOrder(v), fixture.fantasy.waiver_runs.at(-1).order_after, 'Waiver order at the clock');
  same(c.playerFantasy(v, 'pl-0418').status, 'waivers', 'pl-0418 at the clock');
  const avg = id => c.averages(v, id, false).fantasy_points;
  for (const other of ['pl-rafe-castellan', 'pl-casimir-lund', 'pl-hollis-brandvold']) if (!(avg('pl-ezra-kallio') > avg(other))) throw Error('Ezra is not the best bench forward: ' + other);
  if (!(avg('pl-amari-lindqvist') > avg('pl-ezra-kallio'))) throw Error('Amari\'s average does not beat Ezra\'s');
  for (const id of ['pl-dario-venn', 'pl-odell-fairweather', 'pl-tobias-oyelaran', 'pl-marek-sallis', 'pl-gunnar-ilves', 'pl-silas-renner', 'pl-niall-sorensen']) {
    same(c.injuryStatus(v, id), 'active', id + ' at the clock');
  }
  same(c.injuryStatus(v, 'pl-hollis-brandvold'), 'out', 'Hollis Brandvold at the clock');
  same(c.lineupAt(ines2.fantasy, 'ft-alder-street', 7, CLOCK_MS).slots, fixture.fantasy.lineup_saves.find(s => s.lineup_id === 'lu-alder-street-w07').slots, 'Ines\'s week 7 lineup');
  for (const g of ines2.games.filter(x => (x.home_team_id === 'tm-herons' || x.away_team_id === 'tm-herons') && v.games.get(x.game_id).state.status === 'final'
    && Date.parse(v.games.get(x.game_id).state.started_at) >= Date.parse(fixture.account.spoiler_switches[0].at))) {
    if (!v.seen.has(g.game_id)) throw Error('Herons game not seen at the clock: ' + g.game_id);
  }
}

// ---- Consistency and realism (tests/consistency.cjs, tests/realism.cjs): nothing is written if either finds a problem ----
{
  const {consistency} = require('../tests/consistency.cjs'), {realism} = require('../tests/realism.cjs'), events = read('examples/events.json');
  for (const [name, data, b, list] of [['Ines', ines2, binding, events], ['Noa', noaSeed, noaBinding, events.filter(e => !e.operation.startsWith('tallyhorn.fantasy.'))]]) {
    const problems = [...consistency(data, {clock: CLOCK, binding: b, events: list}), ...realism(data, {clock: CLOCK}).map(p => p.rule + ': ' + p.detail)];
    if (problems.length) throw Error(name + '\'s seed fails ' + problems.length + ' checks:\n' + problems.slice(0, 20).join('\n'));
  }
}

const PHOTOS_COLLECTED = (() => { const file = path.join(__dirname, '..', 'gui/public/img/CREDITS.json'); return JSON.parse(fs.readFileSync(file, 'utf8')).pictures[Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')).pictures)[0]].collected + 'T00:00:00Z'; })();
// ---- Files ----
function declaration(id, description, seedText, seed, account, extraOutputs = {}) {
  return {schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0', description, record_source_ids: ['authored', 'generated'],
    sources: [
      {source_id: 'authored', kind: 'synthetic', description: 'Fully synthetic. Records copied verbatim from the hand-written smoke fixture (dev/build-fixtures.cjs) by @byshail: the league catalog, the 56 named players, the games from 30 November 2026 on, three injury updates, the account settings and the week 5 and week 7 lineups. All leagues, teams, players, venues, channels, services and managers are invented.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}},
      {source_id: 'generated', kind: 'synthetic', description: 'Fully synthetic. Written by dev/build-dataset.cjs from hand-written outlines (dev/dataset/) and a fixed-seed generator: 100 more players, three seasons of schedule, scores and box scores from player profiles, injuries, postponements, the fantasy league, and ' + account + '\'s history replayed through the App\'s own tools and events. Nothing was collected from real leagues, broadcasters or fantasy platforms, and the generator rejects real league, team and player names.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: {method: 'template', tool: 'dev/build-dataset.cjs', tool_version: '1.0.0', seed: SEED,
          parameters: {window: WINDOW, time_zone: PT, clock: CLOCK, outputs: {'seed.json': {bytes: Buffer.byteLength(seedText), sha256: crypto.createHash('sha256').update(seedText).digest('hex')}, ...extraOutputs}}}},
      // The page's club photographs are the only collected material; no record comes from it (record_source_ids names the two above).
      {source_id: 'commons-club-photos', kind: 'collected', description: 'Twelve photographs from Wikimedia Commons, one of what each invented club is named after (a heron, a kestrel, a lantern ...), resized and stored in gui/public/img/clubs/ for the web page. gui/public/img/CREDITS.json gives each file\'s Commons page, author, licence and collection date. No record in the dataset is taken from them; real club marks and player photographs are not used.',
        uri: 'https://commons.wikimedia.org/', license: 'CC0, public domain, CC BY or CC BY-SA, per file (CREDITS.json)', usage: 'permitted', collection: {method: 'dev/collect-pictures.cjs: Wikimedia Commons API search, licence check and download', collected_at: PHOTOS_COLLECTED}, generation: null},
    ],
    transformations: ['The account\'s history from 2025-01-01 to the dataset clock is replayed in time order through the App\'s tools (spoiler mode, seen marks, alert rules, the account\'s fantasy moves) and events (games, injuries, waiver runs, other managers\' offers and answers); the replay\'s activity rows are not kept.',
      'Games after 2026-12-31 (to 2027-04-11) are part of the 2026-27 schedule but outside the coverage window.'],
    expected_counts: {records: records(seed).length, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Fully synthetic: there is no real league data to anchor to. Automated consistency and realism checks (tests/consistency.cjs, tests/realism.cjs) do not replace human review.'}};
}
const write = (file, text) => {fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text);};
const json = value => JSON.stringify(value, null, 1) + '\n';
for (const [sub, seed, b, policies, account, label] of [['', ines2, binding, 'fixtures/policies.json', 'Ines Albarran', 'ines'], ['noa', noaSeed, noaBinding, 'examples/task-data/policies.json', 'Noa Petrakis', 'noa']]) {
  const base = path.join(dir, sub), text = json(seed);
  write(path.join(base, 'seed.json'), text);
  // Reference data beside Ines's seed: the six waiver runs' events exactly as replayed, with every other manager's claim
  // and its outcome. Core never loads it (env.load_seed takes seed.json); tests/consistency.cjs replays it.
  let extra = {};
  if (seed.fantasy) {
    const runsText = json({schema: 'tallyhorn.waiver-runs.v1', description: 'Reference data for task authors and reviewers: the ' + outline.runLog.length
      + ' Mossgate waiver runs of 2026-27 up to the dataset clock, each with its tallyhorn.fantasy.waivers.process event exactly as dev/build-dataset.cjs replayed it, and every other'
      + ' manager\'s claim with its outcome. Other managers\' claims are private to them, so Tallyhorn stores only the runs\' awards and order; this file is not loaded by env.load_seed.'
      + ' The account\'s own claims are in seed.json (fantasy.claims).', account_claims: seed.fantasy.claims.length,
      other_claims: outline.runLog.reduce((n, r) => n + r.other_claim_outcomes.length, 0), runs: outline.runLog});
    write(path.join(base, 'waiver-runs.json'), runsText);
    extra = {'waiver-runs.json': {bytes: Buffer.byteLength(runsText), sha256: crypto.createHash('sha256').update(runsText).digest('hex')}};
  }
  write(path.join(base, 'binding.json'), json(b));
  write(path.join(base, 'policies.json'), fs.readFileSync(path.join(out, policies), 'utf8'));
  write(path.join(base, 'clock.json'), json({initial_time: CLOCK}));
  const played = seed.games.filter(g => g.updates.some(u => u.kind === 'final')).length;
  write(path.join(base, 'dataset.json'), json(declaration('tallyhorn-evaluation-2025-2026' + (sub ? '-' + sub : ''),
    'Fully synthetic evaluation dataset for Tallyhorn, 2025-01-01 through 2026-12-31 (America/Los_Angeles): the invented Corvane League\'s 12 teams and ' + seed.players.length
    + ' players, ' + seed.games.length + ' games (' + played + ' played by the dataset clock, the rest scheduled), ' + seed.injury_updates.length + ' injury updates, and the account of '
    + account + (seed.fantasy ? ' with the Mossgate fantasy league' : ' (no fantasy team)') + '. The dataset clock is ' + CLOCK + '; scheduled games after it are part of the schedule. Not a benchmark task.',
    text, seed, account, extra)));
}
const tally = list => Object.fromEntries([...list.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map())].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
console.log(JSON.stringify({replay_seconds: replaySeconds, ines: {bytes: Buffer.byteLength(json(ines2)), records: records(ines2).length, games: ines2.games.length,
  injuries: ines2.injury_updates.length, notices: ines2.notices.length, seen: ines2.seen.length, claims: ines2.fantasy.claims.length, offers: ines2.fantasy.offers.length,
  roster_moves: ines2.fantasy.roster_moves.length, lineup_saves: ines2.fantasy.lineup_saves.length, waiver_runs: ines2.fantasy.waiver_runs.length,
  other_claims_in_runs: otherClaims, completed_trades: ines2.fantasy.offers.filter(o => o.status === 'completed').length,
  claims_in_all: ines2.fantasy.claims.length + otherClaims, account_claims_by_outcome: tally(ines2.fantasy.claims.map(x => x.status)),
  other_claims_by_outcome: tally(outline.claimLog.map(x => x.status + (x.reason ? ' (' + x.reason + ')' : ''))),
  other_claims_by_manager: tally(outline.claimLog.map(x => x.team.slice(3) + ': ' + x.status))},
noa: {bytes: Buffer.byteLength(json(noaSeed)), records: records(noaSeed).length, notices: noaSeed.notices.length}}));
