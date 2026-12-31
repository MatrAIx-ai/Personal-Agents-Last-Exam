'use strict';
// A smaller seed for a task's own dates, cut from an evaluation seed with every reference intact.
//
// --from DATE keeps the seasons that end on or after DATE (their whole schedule and results, so standings and
//   averages stay right) and the history from DATE on; earlier seasons are left out with their games. What defines the state at DATE is kept even if it is older:
//   each player's latest injury update, each team's latest spoiler switch, alert rules not deleted before DATE, and
//   the fantasy league's current season (rosters, lineups and waiver runs are state). Claims, offers, weekly results
//   and notices decided or dated before DATE are dropped, with anything that names them.
// --to DATE cuts every dated record after the end of DATE (Pacific), or after TIME if given a full time: game updates, injury updates, notices, seen marks,
//   switches, rules, fantasy moves, saves, runs, claims and offers. Decisions after it return to pending and
//   deletions after it are undone, so the seed is as it stood then. Schedules stay, as they do in the App.
// --clock TIME sets the slice's clock (default: the dataset clock if it falls inside the slice, else the end of --to
//   or noon Pacific on --from).
// Usage, from the package directory:
//   node dev/slice-dataset.cjs --from 2026-01-01 --out <directory> [--to 2026-12-31] [--clock <time>] [--account noa]
// The directory gets seed.json (in the compact form, src/compact.cjs), binding.json, policies.json, clock.json and dataset.json.
const fs = require('node:fs'), path = require('node:path');
const {zonedInstant, zonedTime, addDays} = require('../src/domain-utils.cjs');
const {expand, compact} = require('../src/compact.cjs');

const PT = 'America/Los_Angeles', ms = Date.parse;
function slice(seed, {from = '2025-01-01', to = null, clock = null, datasetClock = null} = {}) {
  const lo = zonedInstant(from, '00:00', PT), hi = !to ? Infinity : to.includes('T') ? ms(to) : zonedInstant(addDays(to, 1), '00:00', PT) - 1;
  const inWindow = when => ms(when) <= hi, after = when => ms(when) > hi;
  const s = expand(structuredClone(seed));
  const seasons = new Set(s.seasons.filter(x => x.ends_on >= from).map(x => x.season_id));
  s.seasons = s.seasons.filter(x => seasons.has(x.season_id));
  // League dates of the kept seasons, and those of no season from --from on.
  s.league_dates = s.league_dates.filter(d => (d.season_id === null ? d.date >= from : seasons.has(d.season_id)));
  s.games = s.games.filter(g => seasons.has(g.season_id)).map(g => ({...g, updates: g.updates.filter(u => inWindow(u.at))}));
  const games = new Set(s.games.map(g => g.game_id));
  // Each player's status at the start: his latest injury update before --from, then the updates in the window.
  const latest = new Map();
  for (const u of s.injury_updates) if (ms(u.at) < lo && (!latest.has(u.player_id) || ms(u.at) >= ms(latest.get(u.player_id).at))) latest.set(u.player_id, u);
  s.injury_updates = s.injury_updates.filter(u => (ms(u.at) >= lo && inWindow(u.at)) || latest.get(u.player_id) === u);
  const switches = new Map();
  for (const x of s.account.spoiler_switches) if (ms(x.at) < lo) switches.set(x.team_id, x);
  s.account.spoiler_switches = s.account.spoiler_switches.filter(x => (ms(x.at) >= lo && inWindow(x.at)) || switches.get(x.team_id) === x);
  s.seen = s.seen.filter(x => games.has(x.game_id) && inWindow(x.at));
  s.alert_rules = s.alert_rules.filter(x => (x.deleted_at === null || ms(x.deleted_at) >= lo) && inWindow(x.created_at))
    .map(x => (x.deleted_at && after(x.deleted_at) ? {...x, deleted_at: null} : x));
  const f = s.fantasy;
  if (f) {
    f.roster_moves = f.roster_moves.filter(x => inWindow(x.at));
    f.lineup_saves = f.lineup_saves.filter(x => inWindow(x.at));
    f.waiver_runs = f.waiver_runs.filter(x => inWindow(x.processed_at));
    f.past_results = f.past_results.filter(x => ms(x.decided_at) >= lo && inWindow(x.decided_at));
    const keep = x => inWindow(x.created_at) && seasons.has(x.season_id) && (x.decided_at === null || ms(x.decided_at) >= lo || x.season_id === f.season_id);
    f.claims = f.claims.filter(keep).map(x => (x.decided_at && after(x.decided_at) ? {...x, status: 'pending', decided_at: null, reason: null} : x));
    f.offers = f.offers.filter(keep).map(x => (x.decided_at && after(x.decided_at)
      ? {...x, status: 'pending', decided_at: null, failure_reason: null, response_note: null, recipient_drop_ids: []} : x));
  }
  const rules = new Set(s.alert_rules.map(x => x.alert_id)), injuries = new Set(s.injury_updates.map(x => x.injury_update_id));
  const claims = new Set((f?.claims ?? []).map(x => x.claim_id)), offers = new Set((f?.offers ?? []).map(x => x.offer_id));
  s.notices = s.notices.filter(n => ms(n.created_at) >= lo && inWindow(n.created_at) && (!n.game_id || games.has(n.game_id)) && (!n.rule_id || rules.has(n.rule_id))
    && (!n.injury_update_id || injuries.has(n.injury_update_id)) && (!n.claim_id || claims.has(n.claim_id)) && (!n.offer_id || offers.has(n.offer_id)));
  s.activity = [];
  const at = clock ?? (datasetClock && ms(datasetClock) >= lo && inWindow(datasetClock) ? datasetClock : to?.includes('T') ? to
    : to ? zonedTime(hi - 59000, PT) : zonedTime(zonedInstant(from, '12:00', PT), PT));
  return {seed: s, clock: at};
}

if (require.main === module) {
  const arg = name => (process.argv.includes('--' + name) ? process.argv[process.argv.indexOf('--' + name) + 1] : null);
  const pkg = path.resolve(__dirname, '..'), account = arg('account') === 'noa' ? 'noa' : '', dir = path.join(pkg, 'data/evaluation', account), outDir = arg('out');
  if (!arg('from') || !outDir) throw Error('Usage: node dev/slice-dataset.cjs --from DATE --out DIRECTORY [--to DATE] [--clock TIME] [--account noa]');
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const {seed, clock} = slice(read('seed.json'), {from: arg('from'), to: arg('to'), clock: arg('clock'), datasetClock: read('clock.json').initial_time});
  const plugin = require('../plugin.cjs'), {records} = require('../src/model.cjs'), binding = read('binding.json');
  plugin.validateSeed({app_id: 'tallyhorn', binding}, seed);
  const dataset = read('dataset.json');
  dataset.dataset_id += '-slice';
  dataset.description = 'A slice of ' + dataset.description;
  dataset.transformations.push('Sliced by dev/slice-dataset.cjs with --from ' + arg('from') + (arg('to') ? ' --to ' + arg('to') : '') + ': ' + records(seed).length + ' records.');
  dataset.expected_counts.records = records(seed).length;
  fs.mkdirSync(outDir, {recursive: true});
  const write = (file, value) => fs.writeFileSync(path.join(outDir, file), JSON.stringify(value, null, 1) + '\n');
  write('seed.json', compact(seed)); write('binding.json', binding); write('policies.json', read('policies.json')); write('clock.json', {initial_time: clock}); write('dataset.json', dataset);
  console.log(JSON.stringify({out: outDir, clock, records: records(seed).length, bytes: Buffer.byteLength(JSON.stringify(seed))}));
}

module.exports = {slice};
