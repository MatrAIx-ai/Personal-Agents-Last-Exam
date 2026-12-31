'use strict';
// Maintainer script (not run by tests or the verifier). Writes the 2025-2026 evaluation dataset in data/evaluation/:
// Ines Albarran's account (seed, binding, policies, clock, dataset declaration) and, in data/evaluation/noa/, the second
// account's. The league is the real NBA (dev/real-league.cjs, from the snapshot in data/real/): its 30 teams, arenas,
// seasons and national partners, and every game from 22 October 2024 to 31 December 2026 with its real date, tip-off and,
// for games played before the dataset clock, real final and end-of-quarter scores. Synthetic: the 390 authored players
// (the fixture's 80 and 310 generated) and their box scores (lines adding up to the real team score), injury updates,
// the regional channels, services and carriage, which games a national partner carries, the timing of each game's start
// and final events, the one late-fourth-quarter score per current-season game, and the accounts with the Mossgate
// fantasy league. The account's history is replayed in time order through the App's own tools and events, so notices,
// claim ranks, lineup saves and the waiver order are what the App itself writes. The replay's activity rows are not
// kept. A rebuild is byte-identical.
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
const R = require('./real-league.cjs');
const {expand, compact} = require('../src/compact.cjs');
const {SOURCES: SHARED_SOURCES, OTHER_VENUE_SOURCES} = require('./real-sources.cjs');
const SOURCES = [...SHARED_SOURCES, ...OTHER_VENUE_SOURCES];

const out = path.resolve(__dirname, '..'), dir = path.join(out, 'data/evaluation');
const SEED = 20261130, CLOCK = '2026-11-30T12:00:00-08:00', CLOCK_MS = Date.parse(CLOCK), WINDOW = ['2025-01-01', '2026-12-31'];
const PT = 'America/Los_Angeles', LISBON = 'Europe/Lisbon';
const read = file => JSON.parse(fs.readFileSync(path.join(out, file), 'utf8'));
const fixture = read('fixtures/minimal.json'), binding = read('fixtures/binding.json'), noaFixture = read('examples/task-data/seed.json');
const noaBinding = read('examples/task-data/binding.json');

// ---- Players and schedule ----
const {players, profiles} = L.buildPlayers(fixture, rng(SEED + 1));
const roster = new Map(fixture.teams.map(t => [t.team_id, players.filter(p => p.team_id === t.team_id)]));
// The real games, scheduled as they were played (the real schedule has no postponements); results come from R.
const games = R.games.map(x => structuredClone(x.game));
const resultOf = id => R.gameById.get(id).result;
const startOf = new Map(games.map(g => [g.game_id, g.scheduled.starts_at]));

// ---- A change of broadcast feeds (synthetic carriage) ----
// A December game is picked up as an NBC exclusive, announced before the clock.
const changeEvents = [];
{
  const fixtureIds = new Set(fixture.games.map(g => g.game_id));
  const g = games.find(x => x.season_id === R.league.current_season_id && x.scheduled.starts_at >= '2026-12-15' && !fixtureIds.has(x.game_id)
    && !x.scheduled.feeds.some(f => f.feed === 'national'));
  changeEvents.push({event_id: 'feeds-' + g.game_id, at: at('2026-11-20', '10:30', L.tzOf(g.home_team_id), 17), operation: 'tallyhorn.game.schedule_update',
    payload: {game_id: g.game_id, feeds: [{channel_id: R.NATIONAL.NBC, feed: 'national', exclusive: true}, ...g.scheduled.feeds], reason: 'Picked up for NBC.'}});
}

// ---- Injuries ----
const gameDayStart = new Map();
for (const g of games) for (const t of [g.home_team_id, g.away_team_id]) gameDayStart.set(t + '|' + localDate(startOf.get(g.game_id), L.tzOf(t)), startOf.get(g.game_id));
const fixtureNames = new Set(fixture.players.map(p => p.player_id));
// Each season from its training camp: every team's last game day (play-in and playoffs included) and the next camp.
const lastDay = seasonId => {
  const m = new Map();
  for (const g of games) if (g.season_id === seasonId || g.season_id === seasonId + '-post') for (const t of [g.home_team_id, g.away_team_id]) {
    const d = localDate(startOf.get(g.game_id), L.tzOf(t));
    if (!m.has(t) || d > m.get(t)) m.set(t, d);
  }
  return m;
};
const injurySeasons = [{from: '2024-10-01', end: lastDay('nba-2024-25'), camp: '2025-09-30'}, {from: '2025-09-30', end: lastDay('nba-2025-26'), camp: '2026-09-29'},
  {from: '2026-09-29', end: new Map(fixture.teams.map(t => [t.team_id, '2027-06-30'])), camp: null}];
// A league's injury report (the re-review of 2026-12-14 asked for a realistic one): about 0.051 new injuries a team a
// day in season (times the team's own factor), each one spell that records only its status changes (at most three
// updates), mostly multi-week and long absences, so the report stays full with few records. A team lists at most five
// players at once, and four in 2026-27, the season with box scores, so no team's minutes swing beyond the realism rules.
// The fixture's 80 named players stay healthy from 6 November 2026 (the scenario's premises), and Corin Vale (pl-0233)
// never has an injury update (the browser test reads a player with none).
const injuries = I.buildInjuries({seed: SEED + 3, players, seasons: injurySeasons,
  offSeason: [['2025-05-05', '2025-09-29', 5], ['2026-05-04', '2026-09-28', 5]],
  gameOn: (teamId, date) => gameDayStart.get(teamId + '|' + date) ?? null,
  protect: (pid, date) => pid === 'pl-0233' || (fixtureNames.has(pid) && date >= '2026-11-06'), fixed: fixture.injury_updates,
  warmup: '2024-10-01', start: WINDOW[0], until: CLOCK, rate: 0.051, maxListed: date => (date >= '2026-09-29' ? 4 : 5), limit: 16,
  mix: [['day', 18], ['ill', 4], ['short', 25], ['multi', 37], ['long', 16]], spell: {nearing: 0.5, shortOut: 0.6, dayOut: 0.1},
  followed: new Set([...fixture.account.favorite_player_ids, ...noaFixture.account.favorite_player_ids])});
const statusOf = I.statusFn(injuries);

// ---- Results (real scores) ----
const gameEvents = [];
for (const g of games) {
  const start = startOf.get(g.game_id), result = resultOf(g.game_id);
  if (Date.parse(start) >= CLOCK_MS || !result) continue;
  gameEvents.push(...G.realGameEvents(rng(SEED + 1000 + games.indexOf(g)), g, start, result, {live: g.season_id === R.league.current_season_id, until: CLOCK_MS,
    roster: t => roster.get(t), profiles, statusOf}));
}
const finals = new Map(gameEvents.filter(e => e.operation === 'tallyhorn.game.final').map(e => [e.payload.game_id, e]));

// ---- The league's results after the clock, as events (data/evaluation/league-events.json) ----
// Every real game from the dataset clock to 11 December 2026 (the last day with results when the data was collected)
// that the fixture's scenario does not cover: its start, end-of-quarter scores, late-fourth-quarter score and final with
// a box score, exactly as the evaluation history writes them. Infra applies them as a run's clock moves; without them
// those games would read scheduled after their start.
const FEED_END = Date.parse('2026-12-12T08:00:00Z'), fixtureGameIds = new Set(fixture.games.map(g => g.game_id));
const leagueFeed = [];
games.forEach((g, i) => {
  const start = startOf.get(g.game_id), result = resultOf(g.game_id);
  if (!result || fixtureGameIds.has(g.game_id) || Date.parse(start) < CLOCK_MS || Date.parse(start) > FEED_END) return;
  leagueFeed.push(...G.realGameEvents(rng(SEED + 7000 + i), g, start, result, {live: g.season_id === R.league.current_season_id, until: Infinity,
    roster: t => roster.get(t), profiles, statusOf}));
});
leagueFeed.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.event_id.localeCompare(b.event_id));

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
        current = expand(plugin.applyEvent(ctx, current, e));
      }
      else if (it.type === 'tool') {
        const args = typeof it.args === 'function' ? it.args(current) : it.args;
        const res = plugin.handleTool(ctx, current, it.name, {...args, request_id: 'replay-' + (++n), expected_version: {epoch: 1, revision: 0}});
        current = expand(res.data);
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
// Spoiler mode for the Trail Blazers in each season since January 2025, a game_final rule (a new one each autumn) and, from
// October 2026, a game_start rule. She marks each Trail Blazers game seen after watching it: most the same night, some the
// next morning, a few the next evening.
const ines = (time, name, args, after) => ({at: time, type: 'tool', name, args, after, group: 2});
const inesItems = [
  ines(at('2025-01-06', '19:12', PT, 41), 'tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-por'}, (res, data) => {inesRule2025 = res.receipt.object_id;}),
  ines(at('2025-01-06', '19:15', PT, 3), 'tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: true}}),
  ines(at('2025-04-21', '08:30', PT, 26), 'tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: false}}),
  ines(at('2025-10-16', '21:02', PT, 55), 'tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: true}}),
  ines(at('2026-04-15', '09:40', PT, 12), 'tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: false}}),
  ines(at('2026-04-20', '10:05', PT, 37), 'tallyhorn.alerts.delete', () => ({id: inesRule2025})),
  ines(fixture.account.spoiler_switches[0].at, 'tallyhorn.spoilers.set', {id: 'tm-por', patch: {enabled: true}}),
  ines(fixture.alert_rules[0].created_at, 'tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-por'}, (res) => {inesRuleFinal = res.receipt.object_id;}),
  ines(at('2026-10-19', '18:45', PT, 50), 'tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-por'}),
];
let inesRule2025, inesRuleFinal;
const spoilerOn = [['2025-01-06T19:15:03-08:00', '2025-04-21T08:30:26-07:00'], ['2025-10-16T21:02:55-07:00', '2026-04-15T09:40:12-07:00'], [fixture.account.spoiler_switches[0].at, CLOCK]];
const sr = rng(SEED + 4);
for (const g of games.filter(x => x.home_team_id === 'tm-por' || x.away_team_id === 'tm-por')) {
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
const catalog = {league: fixture.league, seasons: fixture.seasons, regions: fixture.regions, venues: [...fixture.venues, ...R.otherVenues], teams: fixture.teams, players,
  channels: fixture.channels, services: fixture.services, games: games.sort((a, b) => Date.parse(a.scheduled.starts_at) - Date.parse(b.scheduled.starts_at) || a.game_id.localeCompare(b.game_id)),
  league_dates: R.league_dates, injury_updates: []};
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
  const ruleId = inesRuleFinal, claim0141 = data.fantasy.claims.find(x => x.add_player_id === 'pl-0141' && x.season_id === R.league.current_season_id).claim_id;
  const claim0418 = data.fantasy.claims.find(x => x.add_player_id === 'pl-0418' && x.status === 'pending').claim_id;
  const text = JSON.stringify(data).split('"' + ruleId + '"').join('"ar-blazers-final"').split('"' + claim0141 + '"').join('"cl-alder-0141"')
    .split('"' + claim0418 + '"').join('"cl-alder-0418"');
  return JSON.parse(text);
}
const ines2 = expand(rename(inesSeed));
const replaySeconds = (Date.now() - t0) / 1000;

const noaItems = [
  {at: at('2025-03-02', '11:20', LISBON, 9), type: 'tool', name: 'tallyhorn.alerts.create', args: {kind: 'game_final', team_id: 'tm-min'}, group: 2},
  {at: at('2026-10-21', '22:05', LISBON, 44), type: 'tool', name: 'tallyhorn.alerts.create', args: {kind: 'close_game', team_id: 'tm-min', margin: 5}, group: 2,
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
  for (const g of ines2.games.filter(x => (x.home_team_id === 'tm-por' || x.away_team_id === 'tm-por') && v.games.get(x.game_id).state.status === 'final'
    && Date.parse(v.games.get(x.game_id).state.started_at) >= Date.parse(fixture.account.spoiler_switches[0].at))) {
    if (!v.seen.has(g.game_id)) throw Error('Trail Blazers game not seen at the clock: ' + g.game_id);
  }
}

// ---- Consistency and realism (tests/consistency.cjs, tests/realism.cjs): nothing is written if either finds a problem ----
{
  const {consistency} = require('../tests/consistency.cjs'), {realism} = require('../tests/realism.cjs');
  const events = [...read('examples/events.json'), ...leagueFeed].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  for (const [name, data, b, list] of [['Ines', ines2, binding, events], ['Noa', noaSeed, noaBinding, events.filter(e => !e.operation.startsWith('tallyhorn.fantasy.'))]]) {
    const problems = [...consistency(data, {clock: CLOCK, binding: b, events: list}), ...realism(data, {clock: CLOCK}).map(p => p.rule + ': ' + p.detail)];
    if (problems.length) throw Error(name + '\'s seed fails ' + problems.length + ' checks:\n' + problems.slice(0, 20).join('\n'));
  }
}

// The collection date of the fantasy team pictures and the default person picture (their credits in CREDITS.json).
const TWEMOJI_COLLECTED = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'gui/public/img/CREDITS.json'), 'utf8')).pictures['people/silhouette.png'].collected + 'T00:00:00Z';
const PHOTOS_COLLECTED = (() => { const file = path.join(__dirname, '..', 'gui/public/img/CREDITS.json'); return JSON.parse(fs.readFileSync(file, 'utf8')).pictures[Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')).pictures)[0]].collected + 'T00:00:00Z'; })();
// ---- Files ----
function declaration(id, description, seedText, seed, account, extraOutputs = {}) {
  return {schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0', description,
    record_source_ids: [...SOURCES.map(x => x.source_id), 'authored', 'generated'],
    sources: [
      ...SOURCES,
      {source_id: 'authored', kind: 'synthetic', description: 'Synthetic records copied verbatim from the hand-written smoke fixture (dev/build-fixtures.cjs) by @byshail: the 80 named players, three injury updates, the account settings and the week 5 and week 7 lineups; and the carriage authored in dev/real-league.cjs (the regions each channel reaches, the authored regional channels, league pass and services, and which games a national partner carries). All people are authored for Tallyhorn.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}},
      {source_id: 'generated', kind: 'synthetic', description: 'Synthetic records written by dev/build-dataset.cjs from hand-written outlines (dev/dataset/) and a fixed-seed generator: 310 more authored players (none sharing a real NBA player\'s name), box scores whose lines add up to each real team score, the minutes between tip-off and each game\'s start and final events and one late-fourth-quarter score per current-season game, injuries, one change of broadcast feeds, the fantasy league, and ' + account + '\'s history replayed through the App\'s own tools and events.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: {method: 'template', tool: 'dev/build-dataset.cjs', tool_version: '1.0.0', seed: SEED,
          parameters: {window: WINDOW, time_zone: PT, clock: CLOCK, outputs: {'seed.json': {bytes: Buffer.byteLength(seedText), sha256: crypto.createHash('sha256').update(seedText).digest('hex')}, ...extraOutputs}}}},
      // The page's arena photographs; no record comes from them.
      {source_id: 'commons-arena-photos', kind: 'collected', description: 'Thirty photographs from Wikimedia Commons, one of each team\'s home arena (the arena\'s Wikidata image), resized and stored in gui/public/img/clubs/ for the web page. gui/public/img/CREDITS.json gives each file\'s Commons page, author, licence and collection date. No record in the dataset is taken from them.',
        uri: 'https://commons.wikimedia.org/', license: 'CC0, public domain, CC BY or CC BY-SA, per file (CREDITS.json)', usage: 'permitted', collection: {method: 'dev/collect-pictures.cjs: the arena\'s Wikidata image, Commons licence check and download', collected_at: PHOTOS_COLLECTED}, generation: null},
      {source_id: 'commons-twemoji-pictures', kind: 'collected', description: 'Nine Twemoji drawings from Wikimedia Commons: one picture for each of the eight fantasy teams (gui/public/img/fantasy/) and the default picture shown for every player and person (gui/public/img/people/silhouette.png), stored unchanged for the web page. gui/public/img/CREDITS.json gives each file\'s Commons page, author, licence and collection date. No record in the dataset is taken from them.',
        uri: 'https://commons.wikimedia.org/', license: 'CC BY 4.0, per file (CREDITS.json)', usage: 'permitted', collection: {method: 'Chosen on Wikimedia Commons and stored unchanged as 330 x 330 PNG files; dev/check-pictures.cjs checks each file and its credit', collected_at: TWEMOJI_COLLECTED}, generation: null},
    ],
    transformations: ['Real games come from data/real/ through dev/real-league.cjs: each gets an ID, its season (regular season, or play-in and playoffs), its tip-off time in the zone of the home team\'s arena, its arena (the home team\'s, or the one in data/real/other-venues.json for the ' + R.REAL.other.games.length + ' games played elsewhere), authored carriage (or, for the games listed in data/real/national-tv.json, the real network), and, if played before the dataset clock, a start and a final event with its real score (and, in the current season, its real end-of-quarter scores and a box score for the authored players). Real games after the clock are scheduled. The three NBA Cup championships are left out.',
      'The account\'s history from 2025-01-01 to the dataset clock is replayed in time order through the App\'s tools (spoiler mode, seen marks, alert rules, the account\'s fantasy moves) and events (game results, injuries, waiver runs, trade offers); the replay\'s activity rows are dropped.',
      'Games from 22 October to 31 December 2024 are outside the coverage window; they are kept so the 2024-25 standings are complete.',
      'Each seed record and its source: teams (tm-<abbr>), seasons and games (g-<date>-<away>-<home>, the date in the zone of the home team\'s arena) correspond one to one to data/real/teams.json, seasons.json and games.json, whose records carry their balldontlie id; the teams\' home arenas (v-<abbr>) to data/real/venues.json and the other arenas, with the games played there, to data/real/other-venues.json, each arena with its Wikidata item and each game with its pages; the national channels and the networks of the games listed there to data/real/national-tv.json; each league date carries its page (source_url). Players, regions, regional channels, the league pass, services, the other per-game feeds, box scores, injuries and the account\'s records are authored or generated.'],
    expected_counts: {records: records(seed).length, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'The league, teams, arenas, seasons, national partners and games are real; the players and everything that follows from them are synthetic (the free data has no current rosters or box scores). Automated consistency and realism checks (tests/consistency.cjs, tests/realism.cjs) do not replace human review.'}};
}
const write = (file, text) => {fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text);};
const json = value => JSON.stringify(value, null, 1) + '\n';
for (const [sub, seed, b, policies, account, label] of [['', ines2, binding, 'fixtures/policies.json', 'Ines Albarran', 'ines'], ['noa', noaSeed, noaBinding, 'examples/task-data/policies.json', 'Noa Petrakis', 'noa']]) {
  // Stored in the compact form (src/compact.cjs) with no event IDs on game updates, so the seed fits in one env.load_seed
  // request (Core's 2 MiB MCP line limit).
  const stored = compact({...seed, games: seed.games.map(g => ({...g, updates: g.updates.map(u => ({...u, event_id: null}))}))});
  const base = path.join(dir, sub), text = json(stored);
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
  // The league's results after the clock, for Infra to apply as the run's clock moves (no account state in them).
  const feedText = json({schema: 'tallyhorn.league-events.v1', description: 'The real results of the ' + new Set(leagueFeed.map(e => e.payload.game_id)).size
    + ' games from the dataset clock to 11 December 2026 that examples/events.json does not cover, as tallyhorn.game.start, tallyhorn.game.score and tallyhorn.game.final events in time order. Final and end-of-quarter scores are real; event times, the late-fourth-quarter score and the box scores (authored players) are synthetic. Apply them with examples/events.json, merged by time, as the clock moves; env.load_seed does not read this file.',
    events: leagueFeed});
  write(path.join(base, 'league-events.json'), feedText);
  extra = {...extra, 'league-events.json': {bytes: Buffer.byteLength(feedText), sha256: crypto.createHash('sha256').update(feedText).digest('hex')}};
  write(path.join(base, 'binding.json'), json(b));
  write(path.join(base, 'policies.json'), fs.readFileSync(path.join(out, policies), 'utf8'));
  write(path.join(base, 'clock.json'), json({initial_time: CLOCK}));
  const played = seed.games.filter(g => g.updates.some(u => u.kind === 'final')).length;
  write(path.join(base, 'dataset.json'), json(declaration('tallyhorn-evaluation-2025-2026' + (sub ? '-' + sub : ''),
    'Evaluation dataset for Tallyhorn, 2025-01-01 through 2026-12-31 (America/Los_Angeles), on the real NBA: its 30 teams, arenas and seasons, '
    + seed.games.length + ' real games (' + played + ' played by the dataset clock, with their real scores; the rest scheduled), ' + seed.players.length
    + ' authored players with synthetic box scores, ' + seed.injury_updates.length + ' synthetic injury updates, and the account of '
    + account + (seed.fantasy ? ' with the Mossgate fantasy league' : ' (no fantasy team)') + '. The dataset clock is ' + CLOCK + '; real games after it are scheduled.',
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
