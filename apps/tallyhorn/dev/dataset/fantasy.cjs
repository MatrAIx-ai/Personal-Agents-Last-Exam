'use strict';
// The Mossgate fantasy league for the evaluation dataset.
//
// 2025-26 is history only, as the proposal plans it: weekly results, and Ines's waiver claims and trade offers with
// their outcomes and notices (the league keeps no rosters for past seasons).
//
// 2026-27 is an outline replayed through the App's own tools and events (dev/build-dataset.cjs): the draft, Ines's
// adds, claims, trades and weekly lineups, other managers' drops, adds, trades and lineups (written directly, since
// their tools are not the account's), and six waiver runs whose claims leave the waiver order the smoke fixture has at
// the clock. Ines's and Bram's rosters at the clock are the fixture's. Managers differ: how often they set lineups and
// when, how busy they are on waivers, and how often they trade.
const {rng, clamp, at, plus, addDays, localDate, zonedInstant, zonedTime} = require('./util.cjs');

const CT = 'America/Chicago', PT = 'America/Los_Angeles';
const T = s => 'ft-' + s;
const TEAMS = ['alder-street', 'glass-cleaners', 'mudlarks', 'fen-road', 'backboard', 'third-quarter', 'tidewater', 'zone-defense'];
const DRAFT_ORDER = ['mudlarks', 'fen-road', 'backboard', 'alder-street', 'third-quarter', 'glass-cleaners', 'zone-defense', 'tidewater'];
const SLOTS = ['G1', 'G2', 'F1', 'F2', 'C', 'UTIL1', 'UTIL2'];
const FITS = {G1: ['G'], G2: ['G'], F1: ['F'], F2: ['F'], C: ['C'], UTIL1: ['G', 'F', 'C'], UTIL2: ['G', 'F', 'C']};
// Lineup habits: which weeks a manager saves, on which day and at what hour (league time), and how many extra saves.
// waivers: how keen the manager is on the waiver wire (the weight of his claims in a run).
const HABITS = {
  'glass-cleaners': {every: 1, day: -1, hours: [17, 21], tz: PT, waivers: 1},
  'mudlarks': {weeks: [1, 4], day: -1, hours: [9, 12], tz: CT, waivers: 2},
  'fen-road': {every: 1, day: -1, hours: [20, 23], tz: CT, extra: 0.6, waivers: 3},
  'backboard': {every: 2, day: -1, hours: [13, 16], tz: CT, waivers: 2},
  'third-quarter': {every: 1, day: -2, hours: [21, 23], tz: CT, waivers: 2},
  'tidewater': {every: 1, day: 0, hours: [6, 9], tz: CT, waivers: 3},
  'zone-defense': {weeks: [1], day: -1, hours: [18, 20], tz: CT, waivers: 0.5},
};
const value = p => p.minutes * (p.usage * 0.52 + p.reb * 1.2 + p.ast * 1.5 + (p.stl + p.blk) * 3 - p.tov) + 0;

// The best lineup from a roster: slots filled in order by the most valuable player who fits, skipping players listed
// out (and, for careful managers, doubtful).
function bestLineup(roster, players, profiles, statusOf, careful) {
  const byValue = [...roster].sort((a, b) => value(profiles.get(b)) - value(profiles.get(a)) || a.localeCompare(b));
  const usable = byValue.filter(id => {const s = statusOf(id); return s !== 'out' && !(careful && (s === 'doubtful' || s === 'questionable'));});
  const slots = Object.fromEntries(SLOTS.map(s => [s, null])), used = new Set();
  for (const slot of SLOTS) {
    const id = usable.find(x => !used.has(x) && players.get(x).positions.some(pos => FITS[slot].includes(pos)));
    if (id) {slots[slot] = id; used.add(id);}
  }
  return slots;
}

// ---- 2025-26: weekly results, Ines's claims and offers ----
function pastSeason({seed, players, profiles}) {
  const r = rng(seed), week1 = '2025-10-20', results = [], claims = [], offers = [], notices = [];
  const strength = Object.fromEntries(TEAMS.map(t => [t, r.normal(780, 35)]));
  strength['alder-street'] += 25;
  const rounds = roundRobin(TEAMS);
  for (let w = 1; w <= 25; w++) {
    const decided = zonedTime(zonedInstant(addDays(week1, w * 7), '00:00', CT), CT);
    for (const [a, b] of rounds[(w - 1) % rounds.length]) {
      const pa = Math.round(r.normal(strength[a], 70) * 10) / 10, pb = Math.round(r.normal(strength[b], 70) * 10) / 10;
      results.push({season_id: 'nba-2025-26', week: w, fantasy_team_id: T(a), opponent_team_id: T(b), points_for: pa, points_against: pb, decided_at: decided},
        {season_id: 'nba-2025-26', week: w, fantasy_team_id: T(b), opponent_team_id: T(a), points_for: pb, points_against: pa, decided_at: decided});
    }
  }
  const role = id => profiles.get(id).role, pool = players.filter(p => ['rotation', 'bench', 'starter'].includes(role(p.player_id))).map(p => p.player_id);
  const runAfter = ms => {let d = localDate(ms, CT); for (;; d = addDays(d, 1)) {const run = zonedInstant(d, '03:00', CT); if (run > ms && new Date(run).getUTCDay() === 3) return run;}};
  // Ines's 2025-26 waiver claims: usually made on Monday or Tuesday evenings, now and then on a weekend morning.
  const outcomes = ['won', 'lost', 'won', 'invalid', 'won', 'lost', 'cancelled', 'won', 'lost', 'won', 'won', 'invalid', 'lost', 'cancelled', 'won', 'lost',
    'won', 'won', 'lost', 'won', 'invalid', 'lost', 'won', 'cancelled'];
  outcomes.forEach((status, i) => {
    const week = 1 + i, monday = addDays(week1, (week - 1) * 7), day = r.weighted([[monday, 4], [addDays(monday, 1), 4], [addDays(monday, -2), 1], [addDays(monday, -1), 1]]);
    const hour = new Date(day + 'T12:00:00Z').getUTCDay() % 6 === 0 ? r.int(8, 11) : r.int(18, 22);
    const created = at(day, String(hour).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), PT, r.int(0, 59));
    const run = runAfter(Date.parse(created)), add = r.pick(pool), drop = r.chance(0.8) ? r.pick(pool.filter(x => x !== add)) : null;
    const decided = status === 'cancelled' ? plus(created, r.int(300, 1900), PT) : zonedTime(run + r.int(0, 240) * 1000, CT);
    const reason = status === 'lost' ? 'player_taken' : status === 'invalid' ? (drop ? 'drop_not_on_roster' : 'roster_full') : null;
    const id = 'cl-alder-' + day.replace(/-/g, '').slice(2) + '-' + (i + 1), runAt = zonedTime(run, CT);
    // A claim's rank is its place among the claims for the same waiver run, in the order they were made. The draw that
    // once chose a rank here is kept (and discarded) so that every later record stays as it was.
    r.chance(0.8);
    const rank = 1 + claims.filter(x => x.season_id === 'nba-2025-26' && x.run_at === runAt).length;
    claims.push({claim_id: id, season_id: 'nba-2025-26', add_player_id: add, drop_player_id: drop, rank, created_at: created,
      run_at: runAt, status, decided_at: decided, reason, request_id: null});
    if (status !== 'cancelled') notices.push(notice({notice_id: 'nt-' + id, created_at: decided, kind: 'waiver_result', claim_id: id, player_id: add, outcome: status, reason}));
  });
  // Ines's 2025-26 trade offers: three completed, the rest rejected, failed, cancelled or left to expire.
  const plan = [
    {from: 'tidewater', to: 'alder-street', week: 3, status: 'rejected'}, {from: 'alder-street', to: 'fen-road', week: 5, status: 'completed'},
    {from: 'mudlarks', to: 'alder-street', week: 7, status: 'pending'}, {from: 'alder-street', to: 'backboard', week: 9, status: 'rejected'},
    {from: 'glass-cleaners', to: 'alder-street', week: 11, status: 'completed'}, {from: 'alder-street', to: 'third-quarter', week: 13, status: 'failed'},
    {from: 'alder-street', to: 'zone-defense', week: 15, status: 'cancelled'}, {from: 'alder-street', to: 'tidewater', week: 18, status: 'completed'},
    {from: 'fen-road', to: 'alder-street', week: 20, status: 'rejected'},
  ];
  const notes = ['Need help at center. Interested?', null, 'Looking to shake things up before the deadline.', 'Two for one so you can open a roster spot.', null,
    'Happy to talk if you want a different piece.', null, 'Fair value both ways, I think.', 'Last offer before the trade deadline.'];
  plan.forEach((o, i) => {
    const monday = addDays(week1, (o.week - 1) * 7), day = addDays(monday, r.int(0, 4));
    const created = at(day, String(r.int(9, 21)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), o.from === 'alder-street' ? PT : CT, r.int(0, 59));
    const expires = plus(created, 48 * 60, PT), decidedAt = plus(created, r.int(90, 1900), PT);
    const give = [r.pick(pool)], get = [r.pick(pool.filter(x => x !== give[0]))];
    if (o.week === 9 || o.week === 20) get.push(r.pick(pool.filter(x => !give.includes(x) && !get.includes(x))));
    const id = (o.from === 'alder-street' ? 'of-alder-' : 'to-' + o.from.split('-')[0] + '-') + day.replace(/-/g, '').slice(2);
    const decided = o.status !== 'pending';
    offers.push({offer_id: id, season_id: 'nba-2025-26', proposer_team_id: T(o.from), recipient_team_id: T(o.to), proposer_player_ids: give, recipient_player_ids: get,
      proposer_drop_ids: [], recipient_drop_ids: [], note: notes[i], created_at: created, expires_at: expires, status: o.status,
      decided_at: decided ? decidedAt : null, failure_reason: o.status === 'failed' ? 'player_locked' : null,
      response_note: o.status === 'completed' && o.from === 'alder-street' ? r.pick(['Deal.', 'Works for me.', 'Done.']) : null, request_id: null, event_id: null});
    if (o.to === 'alder-street') notices.push(notice({notice_id: 'nt-' + id, created_at: created, kind: 'trade_offer', offer_id: id}));
    if (o.from === 'alder-street' && ['completed', 'rejected', 'failed'].includes(o.status)) {
      notices.push(notice({notice_id: 'nt-' + id + '-response', created_at: decidedAt, kind: 'trade_response', offer_id: id,
        outcome: {completed: 'accepted', rejected: 'rejected', failed: 'failed'}[o.status], reason: o.status === 'failed' ? 'player_locked' : null}));
    }
  });
  return {results, claims, offers, notices};
}
function notice(fields) {
  return {event_id: null, game_id: null, team_id: null, rule_id: null, player_id: null, injury_update_id: null, offer_id: null, claim_id: null, score: null,
    period: null, clock: null, change: null, outcome: null, reason: null, ...fields};
}
// The circle method: seven rounds in which every team meets every other once.
function roundRobin(teams) {
  const n = teams.length, rounds = [], list = [...teams];
  for (let k = 0; k < n - 1; k++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) round.push([list[i], list[n - 1 - i]]);
    rounds.push(round);
    list.splice(1, 0, list.pop());
  }
  return rounds;
}
// 2026-27 matchups: 25 weeks of a one-round-robin cycle whose weeks 6 to 8 are the smoke fixture's.
function matchups(fixtureMatchups) {
  const fixed = [6, 7, 8].map(w => fixtureMatchups.filter(m => m.week === w).map(m => m.team_ids.map(x => x.slice(3))));
  const key = (a, b) => [a, b].sort().join('|'), taken = new Set(fixed.flat().map(([a, b]) => key(a, b)));
  // The other four rounds: a search over the pairs not yet played.
  const rest = [];
  (function search(rounds, used) {
    if (rounds.length === 4) {rest.push(...rounds); return true;}
    const round = [];
    const fill = (free, inRound) => {
      if (!free.length) {rounds.push([...inRound]); if (search(rounds, new Set([...used, ...inRound.map(([a, b]) => key(a, b))]))) return true; rounds.pop(); return false;}
      const [a, ...others] = free;
      for (const b of others) {
        if (used.has(key(a, b))) continue;
        inRound.push([a, b]);
        if (fill(others.filter(x => x !== b), inRound)) return true;
        inRound.pop();
      }
      return false;
    };
    return fill(TEAMS, round);
  })([], taken);
  const cycle = [rest[0], rest[1], rest[2], rest[3], fixed[0], fixed[1], fixed[2]];
  const out = [];
  for (let w = 1; w <= 25; w++) for (const [a, b] of cycle[(w + 5) % 7]) out.push({week: w, team_ids: [T(a), T(b)]});
  return out;
}

module.exports = {TEAMS, DRAFT_ORDER, SLOTS, HABITS, value, bestLineup, pastSeason, matchups, roundRobin, notice, T, CT, PT};
