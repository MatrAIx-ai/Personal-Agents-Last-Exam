'use strict';
// The evaluation dataset (data/evaluation/): validity and validation time, consistency and realism (each check and
// rule also fires on a broken copy), the example requests' premises at the dataset clock, slices for a task's own dates,
// and the clock cut on the real data. Kept apart from tests/business.test.cjs, which the public verifier runs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {fixture, seedValid} = require('./harness.cjs');
const {consistency, waiverRuns} = require('./consistency.cjs');
const {realism, RULES, LIMITS, noteStats} = require('./realism.cjs');
const {slice} = require('../dev/slice-dataset.cjs');
const c = require('../src/catalog.cjs');
const fx = require('../src/fantasy.cjs');
const events = require('../examples/events.json');
const minimal = require('../fixtures/minimal.json');
const {expand} = require('../src/compact.cjs');

// The seeds are stored in the compact form (src/compact.cjs); the checks read the full form.
const load = dir => ({seed: expand(require(path.join('../data/evaluation', dir, 'seed.json'))), binding: require(path.join('../data/evaluation', dir, 'binding.json')),
  clock: require(path.join('../data/evaluation', dir, 'clock.json')).initial_time});
const INES = load(''), NOA = load('noa');
const leagueEvents = events.filter(e => !e.operation.startsWith('tallyhorn.fantasy.'));

test('dataset: both seeds match the seed schema and pass seed validation; validating Ines\'s seed takes under 1 s', () => {
  for (const {seed, binding} of [INES, NOA]) {
    assert.ok(seedValid(seed));
    plugin.validateSeed({app_id: 'tallyhorn', binding}, seed);
  }
  const times = [0, 1, 2].map(() => {const t = process.hrtime.bigint(); plugin.validateSeed({app_id: 'tallyhorn', binding: INES.binding}, INES.seed); return Number(process.hrtime.bigint() - t) / 1e6;});
  times.sort((a, b) => a - b);
  assert.ok(times[1] < 1000, 'median validation ' + times[1].toFixed(1) + ' ms');
});

// Core reads a seed in one env.load_seed request line of at most 2 MiB (runtime/core/mcp.cjs); each stored seed stays under
// 1,950,000 bytes compact, which leaves room for the request around it.
test('dataset: each seed is under 1,950,000 bytes in the compact form', () => {
  for (const dir of ['', 'noa']) {
    const bytes = Buffer.byteLength(JSON.stringify(require(path.join('../data/evaluation', dir, 'seed.json'))));
    assert.ok(bytes < 1950000, (dir || 'ines') + ': ' + bytes + ' bytes');
  }
});

test('dataset: consistency passes for both accounts, and each check fires on a broken copy', () => {
  assert.deepEqual(consistency(INES.seed, {clock: INES.clock, binding: INES.binding, events}), []);
  assert.deepEqual(consistency(NOA.seed, {clock: NOA.clock, binding: NOA.binding, events: leagueEvents}), []);
  const broken = (mutate, pattern) => {
    const s = structuredClone(INES.seed); mutate(s);
    const problems = consistency(s, {clock: INES.clock, binding: INES.binding, events});
    assert.ok(problems.some(p => pattern.test(p)), pattern + ' not reported; got ' + problems.slice(0, 3).join(' | '));
  };
  const boxed = s => s.games.find(g => g.updates.some(u => u.kind === 'final' && u.box_score)).updates.find(u => u.kind === 'final');
  broken(s => {s.notices[0].game_id = 'g-nowhere';}, /names an unknown record/);
  broken(s => {boxed(s).box_score.home[0].points += 2;}, /box score does not add up|impossible line/);
  broken(s => {boxed(s).box_score.home[0].minutes += 3;}, /minutes do not add up/);
  broken(s => {s.games = s.games.filter(g => g.game_id !== s.games.find(x => x.season_id === 'nba-2025-26').game_id);}, /has 1229 games, not 1,230/);
  broken(s => {s.injury_updates.push({...s.injury_updates[0], injury_update_id: 'inj-late', at: '2026-12-05T10:00:00-08:00'});}, /dated after the clock/);
  broken(s => {const g = s.seen.at(-1).game_id; s.seen = s.seen.filter(x => x.game_id !== g);}, /is not marked seen/);
  broken(s => {s.fantasy.roster_moves.push({...s.fantasy.roster_moves.find(m => m.player_id === 'pl-dario-venn'), at: '2026-11-29T00:00:00-06:00', fantasy_team_id: 'ft-mudlarks'});},
    /on two rosters/);
  broken(s => {s.fantasy.waiver_runs[2].order_after.reverse();}, /does not rotate/);
  broken(s => {s.fantasy.roster_moves = s.fantasy.roster_moves.filter(m => !(m.player_id === 'pl-amari-lindqvist'));}, /example event .* does not apply|on two rosters|does not hold/);
  broken(s => {s.injury_updates.push({...s.injury_updates[5], injury_update_id: 'inj-copy', event_id: 'inj-copy'});}, /duplicate injury_updates/);
  broken(s => {s.seen[0].at = '2025-01-01T00:00:00-08:00';}, /seen mark before/);
  broken(s => {s.fantasy.claims.find(x => x.claim_id === 'cl-alder-260301-20').rank = 2;}, /claims of the .* run are ranked 2, not 1 to 1/);
});

// The games played away from the home team's arena, written out here so that a mistake in the table that builds the seeds
// (data/real/other-venues.json) shows: the arena, its city and the tip-off there.
const PLAYED_ELSEWHERE = {
  'g-20241102-mia-was': ['Mexico City Arena', 'Mexico City', 'America/Mexico_City', '2024-11-02 19:30'],
  'g-20241214-atl-mil': ['T-Mobile Arena', 'Las Vegas', 'America/Los_Angeles', '2024-12-14 13:30'],
  'g-20241214-hou-okc': ['T-Mobile Arena', 'Las Vegas', 'America/Los_Angeles', '2024-12-14 17:30'],
  'g-20250123-sas-ind': ['Accor Arena', 'Paris', 'Europe/Paris', '2025-01-23 20:00'],
  'g-20250125-ind-sas': ['Accor Arena', 'Paris', 'Europe/Paris', '2025-01-25 18:00'],
  'g-20250220-phx-sas': ['Moody Center', 'Austin', 'America/Chicago', '2025-02-20 20:30'],
  'g-20250221-det-sas': ['Moody Center', 'Austin', 'America/Chicago', '2025-02-21 19:30'],
  'g-20251101-dal-det': ['Mexico City Arena', 'Mexico City', 'America/Mexico_City', '2025-11-01 20:00'],
  'g-20251213-nyk-orl': ['T-Mobile Arena', 'Las Vegas', 'America/Los_Angeles', '2025-12-13 14:30'],
  'g-20251213-sas-okc': ['T-Mobile Arena', 'Las Vegas', 'America/Los_Angeles', '2025-12-13 18:00'],
  'g-20260115-mem-orl': ['Uber Arena', 'Berlin', 'Europe/Berlin', '2026-01-15 20:00'],
  'g-20260118-orl-mem': ['The O2 Arena', 'London', 'Europe/London', '2026-01-18 17:00'],
  'g-20260219-phx-sas': ['Moody Center', 'Austin', 'America/Chicago', '2026-02-19 19:30'],
  'g-20260221-sac-sas': ['Moody Center', 'Austin', 'America/Chicago', '2026-02-21 19:00'],
  'g-20261023-hou-sas': ['Moody Center', 'Austin', 'America/Chicago', '2026-10-23 20:30'],
  'g-20261107-den-ind': ['Mexico City Arena', 'Mexico City', 'America/Mexico_City', '2026-11-07 16:00'],
};
test('dataset: the 16 games played away from the home team\'s arena name their real arena, at the right time there; every other game is at the home team\'s', () => {
  const there = (iso, timeZone) => new Intl.DateTimeFormat('sv-SE', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}).format(new Date(iso));
  for (const {seed, binding, clock} of [INES, NOA]) {
    const ctx = {app_id: 'tallyhorn', binding, virtual_now: clock}, read = (name, args) => plugin.handleTool(ctx, seed, name, args).result;
    const home = new Map(seed.teams.map(t => [t.team_id, t.venue_id]));
    assert.deepEqual(seed.games.filter(g => g.scheduled.venue_id !== home.get(g.home_team_id)).map(g => g.game_id).sort(), Object.keys(PLAYED_ELSEWHERE).sort());
    for (const [id, [name, city, zone, local]] of Object.entries(PLAYED_ELSEWHERE)) {
      const {game} = read('tallyhorn.games.get', {game_id: id});
      assert.deepEqual([game.venue.name, game.venue.city, there(game.starts_at, zone)], [name, city, local], id);
      // The day in a game's ID is the home team's; at the arena it is the same day.
      assert.equal(local.slice(0, 10).replace(/-/g, ''), id.slice(2, 10));
      const listed = read('tallyhorn.games.list', {team_id: game.home_team.team_id, season_id: game.season_id, limit: 400}).games.find(g => g.game_id === id);
      assert.deepEqual(listed.venue, game.venue);
    }
  }
});

test('dataset: games.list has no NBA Cup championship, and the league calendar has it on its day', () => {
  const ctx = {app_id: 'tallyhorn', binding: INES.binding, virtual_now: INES.clock}, read = (name, args) => plugin.handleTool(ctx, INES.seed, name, args).result;
  for (const [date, place] of [['2024-12-17', 'Las Vegas, Nevada'], ['2025-12-16', 'Las Vegas, Nevada'], ['2026-12-11', 'Indianapolis, Indiana']]) {
    assert.equal(read('tallyhorn.games.list', {date}).total, 0);
    assert.deepEqual(read('tallyhorn.league.calendar', {from_date: date, to_date: date, kind: 'cup'}).dates.map(d => [d.name, d.place]), [['NBA Cup championship game', place]]);
  }
});

test('dataset: realism passes for both accounts, and each rule fires on a deliberately bad copy', () => {
  assert.deepEqual(realism(INES.seed, {clock: INES.clock}), []);
  assert.deepEqual(realism(NOA.seed, {clock: NOA.clock}), []);
  const finals = s => s.games.filter(g => g.updates.some(u => u.kind === 'final'));
  const mutations = {
    // A real game's final one point off the snapshot's.
    'real data': s => {const f = finals(s)[0].updates.find(u => u.kind === 'final'); f.score = {home: f.score.home + 1, away: f.score.away};},
    'stat lines': s => {const f = finals(s).find(g => g.updates.some(u => u.box_score)).updates.find(u => u.kind === 'final'); f.box_score.home[0].fg_made += 20;},
    'minutes and roles': s => {
      const lines = finals(s).flatMap(g => g.updates.filter(u => u.box_score).flatMap(u => [...u.box_score.home, ...u.box_score.away]));
      lines.filter(l => l.player_id === 'pl-dario-venn').forEach((l, i) => {l.minutes = i % 2 ? 44 : 6;});
    },
    'game timing': s => {const g = finals(s)[3], st = g.updates.find(u => u.kind === 'start'); st.at = new Date(Date.parse(g.scheduled.starts_at) + 40 * 60000).toISOString();},
    'injury notes': s => {s.injury_updates[3].note = 'Rested after the Timberwolves won 112-104 on Tuesday.';},
    'manager habits': s => {for (const x of s.fantasy.lineup_saves) x.at = x.at.slice(0, 11) + '20' + x.at.slice(13);},
    'dates': s => {s.fantasy.waiver_runs[0].run_at = s.fantasy.waiver_runs[0].run_at.replace('T03:00', 'T05:00');},
    'fixed times': s => {for (const u of s.injury_updates) u.at = u.at.slice(0, 11) + '12:00:00' + u.at.slice(19);},
    'names': s => {s.players[3].name = s.players[3].name.split(' ')[0] + ' Lakers';},
    // Team rebounds in the (synthetic) box scores spread flat over 30 to 69, with no peak at the mean.
    'central tendency': s => {finals(s).filter(g => g.updates.some(u => u.box_score)).forEach((g, i) => {const f = g.updates.find(u => u.kind === 'final');
      ['home', 'away'].forEach((k, side) => {const lines = f.box_score[k], want = 30 + ((i * 2 + side) * 7) % 40, have = lines.reduce((a, l) => a + l.rebounds, 0);
        lines[0].rebounds = Math.max(0, lines[0].rebounds + want - have);});});},
    // Five finals notices about one game: five identical summaries.
    'notice text': s => {const list = s.notices.filter(n => n.kind === 'game_final').slice(0, 5); list.forEach(n => {n.game_id = list[0].game_id; n.score = list[0].score;});},
    // More injury updates on one day than the rule allows (3% of the kind), at varied times.
    'batches': s => {s.injury_updates.slice(0, Math.floor(s.injury_updates.length * LIMITS.batch_share) + 5).forEach((u, i) => {
      u.at = '2025-02-10T' + String(10 + (i % 8)).padStart(2, '0') + ':' + String((i * 7) % 60).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0') + '-08:00';});},
  };
  assert.deepEqual(Object.keys(mutations).sort(), [...RULES].sort());
  for (const [rule, mutate] of Object.entries(mutations)) {
    const s = structuredClone(INES.seed); mutate(s);
    const fired = realism(s, {clock: INES.clock}).map(p => p.rule);
    assert.ok(fired.includes(rule), rule + ' did not fire; fired: ' + [...new Set(fired)].join(', '));
  }
  // The real-data rule holds each game to its real arena, in both directions, and each arena to its city.
  for (const [mutate, what] of [
    [x => {x.games.find(g => g.game_id === 'g-20251213-sas-okc').scheduled.venue_id = 'v-okc';}, 'g-20251213-sas-okc differs'],
    [x => {x.games.find(g => g.game_id === 'g-20251021-hou-okc').scheduled.venue_id = 'v-t-mobile-arena';}, 'g-20251021-hou-okc differs'],
    [x => {x.venues.find(v => v.venue_id === 'v-uber-arena').city = 'Munich';}, 'v-uber-arena is not the real arena'],
  ]) {
    const s = structuredClone(INES.seed); mutate(s);
    assert.ok(realism(s, {clock: INES.clock}).some(p => p.rule === 'real data' && p.detail.startsWith(what)), what);
  }
  // The names rule also checks players against the hashed list of real players' names: here a list holding one of ours.
  const {personHash} = require('../dev/dataset/util.cjs');
  assert.ok(realism(INES.seed, {clock: INES.clock, realPeople: [personHash(INES.seed.players[60].name)]}).some(p => p.rule === 'names'));
  // The names rule fires on a given name used by three players, and the note rule on an opening shared by one note more
  // than the rule allows (2% of the notes), whose clauses all differ.
  const named = structuredClone(INES.seed);
  named.players.slice(100, 103).forEach((p, i) => {p.name = 'Zoran ' + ['Abbot', 'Bexley', 'Corbin'][i];});
  assert.ok(realism(named, {clock: INES.clock}).some(p => p.rule === 'names' && /given name Zoran is used by \d+/.test(p.detail)));
  const opened = structuredClone(INES.seed), overLimit = noteStats(INES.seed).clause_limit + 1;
  const cross = (a, b) => a.flatMap(x => b.map(y => x + ' ' + y));
  const firsts = cross(['in', 'after', 'during', 'from'], ['a hard landing', 'lifting', 'a pickup run', 'a scrimmage', 'a sprint', 'warmups', 'a drill', 'a jog', 'a stretch',
    'a walkthrough', 'a film session', 'a collision', 'a fall', 'a cut', 'a closeout']);
  const seconds = cross(['trainers will', 'the staff will', 'doctors will', 'he will'], ['look again', 'decide later', 'check it twice', 'tape it', 'ice it', 'rest it', 'test it',
    'scan it', 'watch it', 'treat it', 'wrap it', 'brace it', 'stretch it', 'massage it', 'judge it']);
  assert.ok(overLimit <= firsts.length);
  opened.injury_updates.filter(x => x.status === 'questionable').slice(0, overLimit).forEach((u, i) => {u.note = 'Sore left knee ' + firsts[i] + '; ' + seconds[i] + '.';});
  assert.ok(realism(opened, {clock: INES.clock}).some(p => p.rule === 'injury notes' && /the opening "sore left knee" starts \d+/.test(p.detail)));
  // The notice rule also fires on a phrase of its own repeated across notices (the injury notes the notices show): one
  // more injury notice than the rule allows (2% of the notices) shows the same note. Final-score notices are turned into
  // injury notices for other updates when the dataset has too few.
  const noted = structuredClone(INES.seed), noticeLimit = Math.max(2, Math.floor(noted.notices.length * LIMITS.note_clause_share));
  const injuryNotices = noted.notices.filter(x => x.kind === 'injury');
  const others = noted.injury_updates.filter(u => u.note && !injuryNotices.some(n => n.injury_update_id === u.injury_update_id)).slice(0, Math.max(0, noticeLimit + 1 - injuryNotices.length));
  noted.notices.filter(x => x.kind === 'game_final').slice(0, others.length).forEach((n, i) => Object.assign(n, {kind: 'injury', game_id: null, rule_id: null, score: null,
    period: null, clock: null, player_id: others[i].player_id, injury_update_id: others[i].injury_update_id}));
  for (const n of noted.notices.filter(x => x.kind === 'injury')) noted.injury_updates.find(u => u.injury_update_id === n.injury_update_id).note = 'Sore left knee in a scrimmage; trainers will decide.';
  assert.ok(realism(noted, {clock: INES.clock}).some(p => p.rule === 'notice text' && /" is in \d+ notices/.test(p.detail)));
  // The names rule fires on an authored stem in three channel names, on a cross-product of fantasy team names, and on two
  // managers sharing a surname.
  const stems = structuredClone(INES.seed);
  stems.channels.filter(ch => ch.kind === 'regional').slice(0, 3).forEach((ch, i) => {ch.name = ['Quarrowfield Sports', 'Quarrowdale Network', 'Quarrowmere Live'][i];});
  assert.ok(realism(stems, {clock: INES.clock}).some(p => p.rule === 'names' && /stem "quarr" starts words in 3 names/.test(p.detail)));
  const grid = structuredClone(INES.seed);
  grid.fantasy.teams.slice(2, 6).forEach((t, i) => {t.name = ['Velvet Hoopers', 'Velvet Bandits', 'Copper Hoopers', 'Copper Bandits'][i];});
  grid.fantasy.teams[7].manager_name = grid.fantasy.teams[7].manager_name.split(' ')[0] + ' ' + grid.fantasy.teams[6].manager_name.split(' ').slice(1).join(' ');
  const gridFired = realism(grid, {clock: INES.clock}).filter(p => p.rule === 'names').map(p => p.detail);
  assert.ok(gridFired.some(d => /fantasy teams look like a word-list cross-product/.test(d)) && gridFired.some(d => /share a given name or surname/.test(d)), gridFired.join(' | '));
  // The fixed-times rule fires on game starts at a constant delay at one venue, on waiver runs processed at a fixed
  // offset, and on trade offers all made at noon.
  const timed = structuredClone(INES.seed);
  for (const g of timed.games.filter(x => x.scheduled.venue_id === 'v-por')) {
    const st = g.updates.find(u => u.kind === 'start'), at = (g.updates.filter(u => u.kind === 'schedule' && u.starts_at).at(-1) ?? g.scheduled).starts_at;
    if (st) st.at = new Date(Date.parse(at) + 5 * 60000).toISOString();
  }
  for (const r of timed.fantasy.waiver_runs) r.processed_at = new Date(Date.parse(r.run_at) + 60000).toISOString();
  for (const o of timed.fantasy.offers) o.created_at = o.created_at.slice(0, 11) + '12:00:00' + o.created_at.slice(19);
  const timedFired = realism(timed, {clock: INES.clock}).filter(p => p.rule === 'fixed times').map(p => p.detail);
  for (const pattern of [/game starts at v-por/, /waiver runs are processed at fixed offsets/, /trade offers cluster/]) assert.ok(timedFired.some(d => pattern.test(d)), pattern + ': ' + timedFired.join(' | '));
  // The real-data rule also fires on a game moved off its real tip-off, and on a real game left out.
  const moved = structuredClone(INES.seed), later = moved.games.find(g => !g.updates.length);
  later.scheduled.starts_at = later.scheduled.starts_at.slice(0, 14) + '15' + later.scheduled.starts_at.slice(16);
  assert.ok(realism(moved, {clock: INES.clock}).some(p => p.rule === 'real data' && /differs from the real game/.test(p.detail)));
  const dropped = structuredClone(INES.seed);
  dropped.games = dropped.games.filter(g => g.game_id !== later.game_id);
  assert.ok(realism(dropped, {clock: INES.clock}).some(p => p.rule === 'real data' && /is missing/.test(p.detail)));
  // The note rule also fires on repetition: one wording in one note more than the rule allows, each clause then over it.
  const s = structuredClone(INES.seed);
  for (const u of s.injury_updates.filter(x => x.status === 'questionable').slice(0, overLimit)) u.note = 'Sore left knee in a scrimmage; he will try it in the pregame workout.';
  assert.ok(realism(s, {clock: INES.clock}).some(p => p.rule === 'injury notes' && / is in \d+ of /.test(p.detail)));
});

test('dataset: waiver-runs.json replays to the stored awards and order; 34 other managers\' claims, 62 in all; a broken copy is caught', () => {
  const file = require('../data/evaluation/waiver-runs.json');
  assert.deepEqual(waiverRuns(INES.seed, file, {binding: INES.binding}), []);
  const outcomes = file.runs.flatMap(r => r.other_claim_outcomes);
  assert.deepEqual([file.other_claims, file.account_claims, file.other_claims + file.account_claims], [34, 28, 62]);
  assert.deepEqual(['won', 'lost', 'invalid'].map(s => outcomes.filter(x => x.status === s).length), [7, 16, 11]);
  const broken = structuredClone(file);
  broken.runs[0].event.payload.other_claims.shift(); broken.runs[0].other_claim_outcomes.shift();
  assert.ok(waiverRuns(INES.seed, broken, {binding: INES.binding}).some(p => /does not give the stored awards/.test(p)));
});

test('dataset: the example requests\' premises hold at the dataset clock', () => {
  const v = c.view(INES.seed, INES.clock), roster = team => fx.roster(v, team).sort();
  const fixtureRoster = team => [...c.rostersAt(minimal.fantasy, Date.parse(INES.clock)).holder].filter(([, h]) => h.fantasy_team_id === team).map(([id]) => id).sort();
  assert.equal(INES.clock, require('../fixtures/clock.json').initial_time);
  assert.deepEqual(roster('ft-alder-street'), fixtureRoster('ft-alder-street'));
  assert.ok(fixtureRoster('ft-glass-cleaners').every(id => roster('ft-glass-cleaners').includes(id)));
  assert.deepEqual(fx.waiverOrder(v), minimal.fantasy.waiver_runs.at(-1).order_after);
  assert.deepEqual(c.lineupAt(INES.seed.fantasy, 'ft-alder-street', 7, Date.parse(INES.clock)).slots, minimal.fantasy.lineup_saves.find(s => s.lineup_id === 'lu-alder-street-w07').slots);
  const avg = id => c.averages(v, id, false).fantasy_points;
  for (const other of ['pl-rafe-castellan', 'pl-casimir-lund', 'pl-hollis-brandvold']) assert.ok(avg('pl-ezra-kallio') > avg(other), other);
  assert.ok(avg('pl-amari-lindqvist') > avg('pl-ezra-kallio'));
  assert.deepEqual(['pl-tobias-oyelaran', 'pl-hollis-brandvold'].map(id => c.injuryStatus(v, id)), ['active', 'out']);
  assert.equal(INES.seed.fantasy.claims.find(x => x.claim_id === 'cl-alder-0418').status, 'pending');
  assert.equal(c.playerFantasy(v, 'pl-0418').status, 'waivers');
});

// Reads at a clock equal the reads of the seed cut at that clock: nothing dated after the clock reaches the Agent.
function reads(f) {
  const calls = [['tallyhorn.league.get', {}], ['tallyhorn.league.get', {season_id: 'nba-2024-25'}], ['tallyhorn.league.get', {season_id: 'nba-2025-26'}],
    ['tallyhorn.teams.get', {team_id: 'tm-por'}], ['tallyhorn.teams.get', {team_id: 'tm-min', season_id: 'nba-2024-25'}],
    ['tallyhorn.teams.get', {team_id: 'tm-hou', season_id: 'nba-2025-26', include_hidden: true}],
    ['tallyhorn.players.search', {limit: 500}], ['tallyhorn.players.get', {player_id: 'pl-dario-venn', include_hidden: true}], ['tallyhorn.games.list', {limit: 400}],
    ['tallyhorn.games.list', {team_id: 'tm-por', status: ['final', 'in_progress', 'postponed', 'rescheduled']}], ['tallyhorn.account.get', {}],
    ['tallyhorn.alerts.list', {}], ['tallyhorn.notices.list', {limit: 500}], ['tallyhorn.watch.options', {team_id: 'tm-por'}]];
  if (f.data.fantasy) {
    calls.push(['tallyhorn.fantasy.league.get', {}], ['tallyhorn.fantasy.claims.list', {status: ['pending', 'won', 'lost', 'invalid', 'cancelled']}],
      ['tallyhorn.fantasy.trades.list', {status: ['pending', 'expired', 'completed', 'rejected', 'cancelled', 'failed'], include_hidden: true}],
      ['tallyhorn.fantasy.roster.get', {}], ['tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'}], ['tallyhorn.fantasy.lineup.get', {}],
      ['tallyhorn.fantasy.lineup.get', {fantasy_team_id: 'ft-fen-road', week: 3}], ['tallyhorn.fantasy.matchup.get', {}], ['tallyhorn.fantasy.matchup.get', {week: 2}],
      ['tallyhorn.players.search', {fantasy_status: 'waivers'}], ['tallyhorn.players.search', {fantasy_team_id: 'ft-alder-street'}],
      ['tallyhorn.players.get', {player_id: 'pl-ezra-kallio'}]);
  }
  return calls.map(([name, args]) => [name, args, f.call(name, args)]);
}
// The clocks: early 2025, the 2025 off-season, mid 2025-26 (the past fantasy season half decided), two in 2026-27 with
// rosters, lineups and runs on both sides of the clock (one with Ines's claim pending until the next run, one with her
// offer pending until Fen Road answers) and the dataset clock.
const CUTS = ['2025-03-15T12:00:00-07:00', '2025-07-20T12:00:00-07:00', '2025-12-20T12:00:00-08:00', '2026-11-03T12:00:00-08:00', '2026-11-10T22:00:00-08:00', INES.clock];
test('dataset: at six clocks from early 2025 to the dataset clock, every read equals the read of the seed cut at that clock', () => {
  const reverted = {claims: 0, offers: 0};
  for (const {seed, binding} of [INES, NOA]) {
    for (const clock of CUTS) {
      const cut = slice(seed, {from: '2025-01-01', to: clock}).seed;
      if (cut.fantasy) {
        reverted.claims += cut.fantasy.claims.filter(x => x.status === 'pending' && seed.fantasy.claims.find(y => y.claim_id === x.claim_id).status !== 'pending').length;
        reverted.offers += cut.fantasy.offers.filter(x => x.status === 'pending' && seed.fantasy.offers.find(y => y.offer_id === x.offer_id).status !== 'pending').length;
      }
      const a = reads(fixture({seed, binding, virtual_now: clock})), b = reads(fixture({seed: cut, binding, virtual_now: clock}));
      for (let i = 0; i < a.length; i++) assert.deepEqual(a[i][2], b[i][2], a[i][0] + ' ' + JSON.stringify(a[i][1]) + ' at ' + clock);
    }
  }
  // The cuts include decisions made after their clock, which read as pending at it.
  assert.ok(reverted.claims >= 1 && reverted.offers >= 1, JSON.stringify(reverted));
  // In the off-season there are no games (the Finals end in June and the season opens in October); the league calendar
  // has its dated events: the Summer League, the schedule release, the Hall of Fame, media day and training camps.
  const f = fixture({seed: INES.seed, binding: INES.binding, virtual_now: '2025-07-20T12:00:00-07:00'});
  assert.equal(f.call('tallyhorn.games.list', {from_date: '2025-07-01', to_date: '2025-09-30', limit: 400}).total, 0);
  assert.deepEqual(f.call('tallyhorn.league.calendar', {from_date: '2025-07-01', to_date: '2025-09-30'}).dates.map(d => d.date.slice(0, 7)),
    [...Array(6).fill('2025-07'), '2025-08', ...Array(2).fill('2025-09')]);
  // Advancing the clock writes nothing.
  const data = f.data;
  f.advance(INES.clock);
  assert.deepEqual(f.data, data);
});

// A full-dataset read as a slice should give it: the league lists only the seasons the slice keeps, and a player's injury
// history only the updates it keeps (from its start date, and the latest before it).
const withoutLeftOut = (result, part) => {
  if (result.league) return {...result, league: {...result.league, seasons: result.league.seasons.filter(x => part.seasons.some(y => y.season_id === x.season_id))}};
  if (result.player) return {...result, player: {...result.player, injury_history: result.player.injury_history.filter(u => part.injury_updates.some(x => x.injury_update_id === u.injury_update_id))}};
  return result;
};
test('dataset: a slice from 2026-11-01 drops the earlier seasons and is valid and consistent', () => {
  for (const {seed, binding, clock} of [INES, NOA]) {
    const {seed: part} = slice(seed, {from: '2026-11-01', datasetClock: clock});
    assert.ok(seedValid(part));
    plugin.validateSeed({app_id: 'tallyhorn', binding}, part);
    assert.deepEqual(part.seasons.map(x => x.season_id), ['nba-2026-27']);
    assert.deepEqual(consistency(part, {clock, binding}), []);
  }
});

test('dataset: a slice from 2026-01-01 keeps every reference intact and reads the same as the full seed for its dates', () => {
  for (const {seed, binding, clock} of [INES, NOA]) {
    const {seed: part, clock: partClock} = slice(seed, {from: '2026-01-01', datasetClock: clock});
    assert.ok(seedValid(part));
    plugin.validateSeed({app_id: 'tallyhorn', binding}, part);
    assert.equal(partClock, clock);
    assert.ok(JSON.stringify(part).length < JSON.stringify(seed).length);
    assert.ok(!part.games.some(g => g.season_id === 'nba-2024-25') && !part.notices.some(n => n.created_at < '2026-01-01'));
    assert.deepEqual(consistency(part, {clock, binding}), []);
    const a = fixture({seed, binding, virtual_now: clock}), b = fixture({seed: part, binding, virtual_now: clock});
    const since = {since: '2026-01-01T08:00:00Z', limit: 500};
    for (const [name, args] of [['tallyhorn.league.get', {}], ['tallyhorn.league.get', {season_id: 'nba-2025-26'}], ['tallyhorn.teams.get', {team_id: 'tm-min'}],
      ['tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}], ['tallyhorn.notices.list', since], ['tallyhorn.watch.options', {team_id: 'tm-min'}],
      ...(seed.fantasy ? [['tallyhorn.fantasy.league.get', {}], ['tallyhorn.fantasy.roster.get', {}], ['tallyhorn.fantasy.claims.list', {from: '2026-01-01T08:00:00Z'}]] : [])]) {
      assert.deepEqual(b.call(name, args), withoutLeftOut(a.call(name, args), part), name);
    }
    // The account reads the same, less the seen marks of the 2024-25 season the slice leaves out.
    const full = a.call('tallyhorn.account.get', {}).account, kept = new Set(part.games.map(g => g.game_id));
    assert.deepEqual(b.call('tallyhorn.account.get', {}).account, {...full, seen_game_ids: full.seen_game_ids.filter(id => kept.has(id))});
  }
});

test('dataset: the example events, and Bram\'s acceptance of the Agent\'s offer, run on the dataset at its clock as on the fixture', () => {
  const f = fixture({seed: INES.seed, binding: INES.binding, virtual_now: INES.clock});
  for (const e of events.filter(x => Date.parse(x.at) <= Date.parse('2026-12-02T12:00:00-08:00'))) f.event(e);
  f.advance('2026-12-02T12:00:00-08:00');
  f.call('tallyhorn.fantasy.trades.respond', {id: 'to-bram-1202', patch: {response: 'reject'}});
  const offer = f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']});
  f.event({event_id: 'bram-accepts', at: '2026-12-03T10:00:00-08:00', operation: 'tallyhorn.fantasy.trade_response',
    payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: ['pl-amari-lindqvist']}, response: 'accept'}});
  assert.equal(f.call('tallyhorn.fantasy.trades.list', {}).offers.find(o => o.offer_id === offer.receipt.object_id).status, 'completed');
  assert.equal(f.call('tallyhorn.games.get', {game_id: 'g-20261201-min-por'}).game.result_withheld, true);
});
