'use strict';
// Consistency checks for an evaluation seed, written apart from dev/build-dataset.cjs and, except where it compares the
// App's own answers, apart from src/. consistency(seed, {clock, events}) returns problems as strings; an empty list
// passes. tests/dataset.test.cjs runs it on both delivered accounts and on a broken copy for each check.
const plugin = require('../plugin.cjs');

const ms = Date.parse;
const fmt = new Map();
function local(iso, tz) {
  if (!fmt.has(tz)) fmt.set(tz, new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}));
  const p = Object.fromEntries(fmt.get(tz).formatToParts(new Date(ms(iso))).map(x => [x.type, x.value]));
  return {date: p.year + '-' + p.month + '-' + p.day, minutes: Number(p.hour) * 60 + Number(p.minute)};
}
// The offset written in an instant is the venue's: its wall-clock date and time.
const wall = iso => ({date: iso.slice(0, 10), minutes: Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16))});
const addDays = (d, n) => new Date(ms(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const SLOTS = ['G1', 'G2', 'F1', 'F2', 'C', 'UTIL1', 'UTIL2'], FITS = {G1: 'G', G2: 'G', F1: 'F', F2: 'F', C: 'C'};

// Each game as it ends: status, start time, score, periods and box score, from its updates.
function fold(game) {
  let status = 'scheduled', startsAt = game.scheduled.starts_at, started = null, final = null, score = null;
  const problems = [];
  for (const u of game.updates) {
    const order = {start: ['scheduled', 'rescheduled'], score: ['in_progress'], final: ['in_progress'], postpone: ['scheduled', 'rescheduled'],
      schedule: ['scheduled', 'rescheduled', 'postponed']}[u.kind];
    if (!order.includes(status)) problems.push(game.game_id + ': ' + u.kind + ' while ' + status);
    if (u.kind === 'start') {status = 'in_progress'; started = u.at; score = {home: 0, away: 0};}
    if (u.kind === 'score') {if (u.score.home < score.home || u.score.away < score.away) problems.push(game.game_id + ': live score goes backwards'); score = u.score;}
    if (u.kind === 'final') {status = 'final'; final = u;}
    if (u.kind === 'postpone') status = 'postponed';
    if (u.kind === 'schedule' && u.starts_at && ms(u.starts_at) !== ms(startsAt)) {startsAt = u.starts_at; status = 'rescheduled';}
  }
  return {status, startsAt, started, final, problems};
}

function consistency(seed, {clock, events = [], binding} = {}) {
  const out = [], say = text => out.push(text), T = ms(clock);
  const by = (list, key) => new Map(list.map(x => [x[key], x]));
  const teams = by(seed.teams, 'team_id'), players = by(seed.players, 'player_id'), games = by(seed.games, 'game_id'), channels = by(seed.channels, 'channel_id');
  const seasons = by(seed.seasons, 'season_id');
  // 1. IDs are unique and every reference resolves.
  for (const [list, key] of [['teams', 'team_id'], ['players', 'player_id'], ['games', 'game_id'], ['injury_updates', 'injury_update_id'], ['notices', 'notice_id'],
    ['alert_rules', 'alert_id']]) {
    if (new Set(seed[list].map(x => x[key])).size !== seed[list].length) say('duplicate IDs in ' + list);
  }
  for (const p of seed.players) if (!teams.has(p.team_id)) say(p.player_id + ' names an unknown team');
  // Every feed's channel kind matches the feed: a home or away feed is that team's regional channel, a national feed is
  // a national channel.
  const feedOk = (g, f) => {
    const ch = channels.get(f.channel_id);
    if (!ch) return false;
    return f.feed === 'national' ? ch.kind === 'national' : ch.kind === 'regional' && ch.team_id === (f.feed === 'home' ? g.home_team_id : g.away_team_id);
  };
  for (const g of seed.games) {
    if (!teams.has(g.home_team_id) || !teams.has(g.away_team_id) || !seasons.has(g.season_id)) say(g.game_id + ' names an unknown team or season');
    for (const f of [...g.scheduled.feeds, ...g.updates.flatMap(u => u.feeds ?? [])]) if (!feedOk(g, f)) say(g.game_id + ' has a ' + f.feed + ' feed on ' + f.channel_id);
  }
  const ruleIds = new Set(seed.alert_rules.map(x => x.alert_id)), injuryIds = new Set(seed.injury_updates.map(x => x.injury_update_id));
  const claimIds = new Set((seed.fantasy?.claims ?? []).map(x => x.claim_id)), offerIds = new Set((seed.fantasy?.offers ?? []).map(x => x.offer_id));
  for (const n of seed.notices) {
    if ((n.game_id && !games.has(n.game_id)) || (n.rule_id && !ruleIds.has(n.rule_id)) || (n.injury_update_id && !injuryIds.has(n.injury_update_id))
      || (n.claim_id && !claimIds.has(n.claim_id)) || (n.offer_id && !offerIds.has(n.offer_id)) || (n.player_id && !players.has(n.player_id))) say(n.notice_id + ' names an unknown record');
  }
  // 2. Games: transitions in order, finals with scores, box scores that add up, nobody playing while listed out.
  const folded = new Map(seed.games.map(g => [g.game_id, fold(g)]));
  const statusAt = (pid, when) => {let s = 'active'; for (const u of seed.injury_updates) if (u.player_id === pid && ms(u.at) <= ms(when)) s = u.status; return s;};
  for (const g of seed.games) {
    const f = folded.get(g.game_id);
    for (const p of f.problems) say(p);
    if (!f.final) continue;
    const s = f.final.score;
    if (s.home === s.away) say(g.game_id + ' ends level');
    if (f.final.box_score) {
      const ot = f.final.period - 4;
      for (const [side, team] of [['home', g.home_team_id], ['away', g.away_team_id]]) {
        const lines = f.final.box_score[side];
        if (lines.reduce((a, l) => a + l.points, 0) !== s[side]) say(g.game_id + ' ' + side + ' box score does not add up to ' + s[side]);
        if (lines.reduce((a, l) => a + l.minutes, 0) !== 240 + 25 * ot) say(g.game_id + ' ' + side + ' minutes do not add up to ' + (240 + 25 * ot));
        for (const l of lines) {
          if (players.get(l.player_id)?.team_id !== team) say(g.game_id + ' has a ' + side + ' line for ' + l.player_id + ', who is not on that team');
          if (l.points !== 2 * l.fg_made + l.three_made + l.ft_made || l.fg_made > l.fg_attempted || l.three_made > l.three_attempted || l.ft_made > l.ft_attempted
            || l.three_made > l.fg_made) say(g.game_id + ' has an impossible line for ' + l.player_id);
          if (statusAt(l.player_id, f.started) === 'out') say(g.game_id + ': ' + l.player_id + ' played while listed out');
        }
      }
    }
  }
  // 3. The schedule: a complete regular season (one whose last day the seed's games reach) has 1,230 games and 82 for each
  // team, 40 to 42 of them at home (NBA Cup knockout games move one or two teams off 41), as the NBA's does; the current season is still being played, and a play-in and playoffs season
  // has no fixed count. Nobody plays twice on a local day.
  const lastDay = seed.games.map(g => g.scheduled.starts_at.slice(0, 10)).sort().at(-1);
  for (const s of seed.seasons.filter(x => !/-post$/.test(x.season_id) && x.ends_on <= lastDay)) {
    const list = seed.games.filter(g => g.season_id === s.season_id);
    if (list.length !== 15 * 82) say(s.season_id + ' has ' + list.length + ' games, not 1,230');
    for (const t of seed.teams) {
      const home = list.filter(g => g.home_team_id === t.team_id).length, away = list.filter(g => g.away_team_id === t.team_id).length;
      if (home + away !== 82 || home < 40 || home > 42) say(s.season_id + ': ' + t.team_id + ' plays ' + home + ' at home and ' + away + ' away');
    }
  }
  const days = new Map();
  for (const g of seed.games) {
    const d = wall(folded.get(g.game_id).startsAt).date;
    for (const t of [g.home_team_id, g.away_team_id]) {
      const key = t + '|' + d;
      if (days.has(key) && folded.get(g.game_id).status !== 'postponed') say(t + ' plays twice on ' + d);
      days.set(key, true);
    }
  }
  // 4. Standings equal the game results (the App's own standings, at the clock, for each season).
  const ctx = {app_id: 'tallyhorn', binding: binding ?? {people: [{person_id: seed.owner_person_id}], accounts: [{app_id: 'tallyhorn', account_id: seed.account_id,
    owner_person_id: seed.owner_person_id}], objects: {}}, virtual_now: clock};
  for (const s of seed.seasons) {
    const read = plugin.handleTool(ctx, seed, 'tallyhorn.league.get', {season_id: s.season_id, include_hidden: true}).result.standings.teams;
    for (const row of read) {
      let w = 0, l = 0;
      for (const g of seed.games) {
        const f = folded.get(g.game_id);
        if (g.season_id !== s.season_id || !f.final || ms(f.final.at) > T || (g.home_team_id !== row.team.team_id && g.away_team_id !== row.team.team_id)) continue;
        const home = g.home_team_id === row.team.team_id, won = home ? f.final.score.home > f.final.score.away : f.final.score.away > f.final.score.home;
        won ? w++ : l++;
      }
      if (w !== row.wins || l !== row.losses) say(s.season_id + ' standings for ' + row.team.team_id + ' are ' + row.wins + '-' + row.losses + ' but the games give ' + w + '-' + l);
    }
  }
  // 5. Nothing is dated after the clock except the schedule.
  const late = (label, list, key) => {for (const x of list) if (ms(x[key]) > T) say(label + ' dated after the clock: ' + (x[Object.keys(x)[0]]));};
  for (const g of seed.games) for (const u of g.updates) if (ms(u.at) > T) say(g.game_id + ' has an update after the clock');
  late('injury update', seed.injury_updates, 'at'); late('notice', seed.notices, 'created_at'); late('seen mark', seed.seen, 'at'); late('alert rule', seed.alert_rules, 'created_at');
  late('spoiler switch', seed.account.spoiler_switches, 'at');
  for (const s of seed.seen) {const f = folded.get(s.game_id); if (!f.started || ms(s.at) < ms(f.started)) say('seen mark before ' + s.game_id + ' started');}
  // 6. Every followed team's game since spoiler mode came on is marked seen by the clock.
  for (const team of new Set(seed.account.spoiler_switches.map(x => x.team_id))) {
    const on = seed.account.spoiler_switches.filter(x => x.team_id === team).at(-1);
    if (!on.enabled) continue;
    for (const g of seed.games) {
      const f = folded.get(g.game_id);
      if ((g.home_team_id === team || g.away_team_id === team) && f.final && ms(f.started) >= ms(on.at) && !seed.seen.some(s => s.game_id === g.game_id)) say(g.game_id + ' is not marked seen');
    }
  }
  // 7. The fantasy league: rosters and lineups valid at every instant, and the waiver order rotating.
  const f = seed.fantasy;
  if (f) {
    late('roster move', f.roster_moves, 'at'); late('lineup save', f.lineup_saves, 'at'); late('claim', f.claims, 'created_at'); late('offer', f.offers, 'created_at');
    const holder = new Map(), size = new Map(f.teams.map(t => [t.fantasy_team_id, 0]));
    const saves = [...f.lineup_saves];
    for (const m of f.roster_moves) {
      if (m.action === 'add') {if (holder.has(m.player_id)) say(m.player_id + ' is on two rosters at ' + m.at); holder.set(m.player_id, m.fantasy_team_id); size.set(m.fantasy_team_id, size.get(m.fantasy_team_id) + 1);}
      else {if (holder.get(m.player_id) !== m.fantasy_team_id) say(m.player_id + ' is dropped by a team that does not hold him'); holder.delete(m.player_id); size.set(m.fantasy_team_id, size.get(m.fantasy_team_id) - 1);}
      for (const [t, n] of size) if (n > 13) say(t + ' holds ' + n + ' players');
    }
    for (const t of f.teams) {
      const n = [...holder.values()].filter(x => x === t.fantasy_team_id).length;
      if (n > 12) say(t.fantasy_team_id + ' ends with ' + n + ' players');
    }
    const rosterAt = (team, when) => {const h = new Map(); for (const m of f.roster_moves) {if (ms(m.at) > ms(when)) break; if (m.action === 'add') h.set(m.player_id, m.fantasy_team_id); else h.delete(m.player_id);}
      return new Set([...h].filter(([, t]) => t === team).map(([id]) => id));};
    const savedAt = new Set();
    for (const s of saves) {
      const team = 'ft-' + s.lineup_id.slice(3, -4), roster = rosterAt(team, s.at), used = new Set();
      if (savedAt.has(s.lineup_id + ' ' + ms(s.at))) say(s.lineup_id + ' has two saves at ' + s.at);
      savedAt.add(s.lineup_id + ' ' + ms(s.at));
      for (const slot of SLOTS) {
        const id = s.slots[slot];
        if (!id) continue;
        if (used.has(id)) say(s.lineup_id + ' at ' + s.at + ' has a player twice');
        used.add(id);
        if (!roster.has(id)) say(s.lineup_id + ' at ' + s.at + ' starts ' + id + ', who is not on the roster');
        if (FITS[slot] && !players.get(id).positions.includes(FITS[slot])) say(s.lineup_id + ' at ' + s.at + ' puts ' + id + ' in ' + slot);
      }
    }
    // After each drop, the team's lineup for that week no longer holds the player.
    for (const m of f.roster_moves.filter(x => x.action === 'drop')) {
      const day = local(m.at, f.time_zone).date, w = Math.floor((ms(day + 'T12:00:00Z') - ms(f.week1_starts_on + 'T12:00:00Z')) / (7 * 86400000)) + 1;
      if (w < 1) continue;
      const lineup = saves.filter(s => s.lineup_id === 'lu-' + m.fantasy_team_id.slice(3) + '-w' + String(w).padStart(2, '0') && ms(s.at) <= ms(m.at)).at(-1)
        ?? [...saves].reverse().find(s => s.lineup_id.startsWith('lu-' + m.fantasy_team_id.slice(3) + '-w') && Number(s.lineup_id.slice(-2)) < w && ms(s.at) <= ms(m.at));
      if (lineup && Object.values(lineup.slots).includes(m.player_id)) say(m.player_id + ' stays in ' + m.fantasy_team_id + '\'s week ' + w + ' lineup after leaving at ' + m.at);
    }
    let order = [...f.initial_waiver_order];
    for (const r of f.waiver_runs) {
      for (const a of r.awards) order = [...order.filter(t => t !== a.fantasy_team_id), a.fantasy_team_id];
      if (JSON.stringify(order) !== JSON.stringify(r.order_after)) say('the waiver order after the ' + r.run_at + ' run does not rotate its winners to the end');
      order = [...r.order_after];
      for (const a of r.awards) {
        const add = f.roster_moves.find(m => m.action === 'add' && m.player_id === a.player_id && m.via === 'waivers' && ms(m.at) === ms(r.processed_at));
        if (!add || add.fantasy_team_id !== a.fantasy_team_id) say('the ' + r.run_at + ' award of ' + a.player_id + ' has no roster move');
      }
    }
    // A claim runs after it was made, or at a run still due when it was made (none at or after it processed before it; a
    // run processed at the claim's own instant took it).
    for (const x of f.claims) {
      if (ms(x.run_at) <= ms(x.created_at) && f.waiver_runs.some(r => ms(r.run_at) >= ms(x.run_at) && ms(r.processed_at) < ms(x.created_at))) say(x.claim_id + ' runs before it was made');
    }
    // A claim's rank is its place among the claims of its waiver run: the run's pending and decided claims (a cancelled
    // one has left it) are ranked 1 to n with no gap.
    const runs = new Map();
    for (const x of f.claims) if (x.status !== 'cancelled') runs.set(x.run_at, [...(runs.get(x.run_at) ?? []), x.rank]);
    for (const [runAt, ranks] of runs) if (ranks.sort((a, b) => a - b).some((r, i) => r !== i + 1)) say('the claims of the ' + runAt + ' run are ranked ' + ranks.join(', ') + ', not 1 to ' + ranks.length);
  }
  // 8. The example events of examples/events.json apply to the dataset at its clock.
  if (events.length) {
    let data = structuredClone(seed);
    for (const e of events) {
      try {data = plugin.applyEvent({...ctx, virtual_now: e.at}, data, structuredClone(e)); plugin.validateSeed(ctx, data);}
      catch (error) {say('example event ' + e.event_id + ' does not apply: ' + error.message); break;}
    }
  }
  // 9. No two records of a kind are the same apart from their ID.
  for (const list of ['injury_updates', 'notices']) {
    const bodies = seed[list].map(x => JSON.stringify({...x, [Object.keys(x)[0]]: null, event_id: null}));
    if (new Set(bodies).size !== bodies.length) say('duplicate ' + list + ' apart from their IDs');
  }
  return out;
}

// The waiver runs' reference file (data/evaluation/waiver-runs.json): each run's event, replayed on the seed as it stood
// just before the run, gives the awards and order the seed stores for that run; every claim's outcome is listed, each
// won claim is an award, and the claim totals add up.
function waiverRuns(seed, file, {binding} = {}) {
  const {slice} = require('../dev/slice-dataset.cjs'), out = [], say = text => out.push(text);
  const ctx = {app_id: 'tallyhorn', binding: binding ?? {people: [{person_id: seed.owner_person_id}], accounts: [{app_id: 'tallyhorn', account_id: seed.account_id,
    owner_person_id: seed.owner_person_id}], objects: {}}};
  for (const r of file.runs) {
    const stored = seed.fantasy.waiver_runs.find(x => ms(x.run_at) === ms(r.run_at));
    if (!stored) {say('the seed has no run at ' + r.run_at); continue;}
    const before = slice(seed, {from: '2025-01-01', to: new Date(ms(r.event.at) - 1000).toISOString()}).seed;
    let after;
    try {after = plugin.applyEvent({...ctx, virtual_now: r.event.at}, before, structuredClone(r.event));}
    catch (error) {say('the run at ' + r.run_at + ' does not replay: ' + error.message); continue;}
    const got = after.fantasy.waiver_runs.find(x => ms(x.run_at) === ms(r.run_at));
    if (JSON.stringify(got.awards) !== JSON.stringify(stored.awards) || JSON.stringify(got.order_after) !== JSON.stringify(stored.order_after)) {
      say('replaying the run at ' + r.run_at + ' does not give the stored awards and order');
    }
    if (JSON.stringify(r.event.payload.other_claims) !== JSON.stringify(r.other_claim_outcomes.map(({status, reason, ...x}) => x))) say('the outcomes at ' + r.run_at + ' do not list the payload\'s claims');
    for (const w of r.other_claim_outcomes.filter(x => x.status === 'won')) {
      if (!stored.awards.some(a => a.fantasy_team_id === w.team_id && a.player_id === w.add_player_id)) say('a won claim at ' + r.run_at + ' is not an award');
    }
  }
  if (file.runs.length !== seed.fantasy.waiver_runs.length) say('the file has ' + file.runs.length + ' runs and the seed ' + seed.fantasy.waiver_runs.length);
  if (file.runs.reduce((n, r) => n + r.other_claim_outcomes.length, 0) !== file.other_claims || seed.fantasy.claims.length !== file.account_claims) say('the claim totals do not add up');
  return out;
}

module.exports = {consistency, waiverRuns, fold, local};
