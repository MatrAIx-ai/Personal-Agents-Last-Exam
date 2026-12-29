'use strict';
// Record consistency checked on every load, write and event. Full chess replay of
// every stored game is too slow for each call; dev/check-dataset.cjs replays every
// game of a delivered seed, and per-game replays happen when a game is used.
const {fail, RULES, indexBy} = require('./common.cjs');
const chess = require('./chesslib.cjs');

const bad = message => fail('invalid_seed', message);

function unique(items, label, key = 'id') {
  const seen = new Set();
  for (const item of items) { if (seen.has(item[key])) bad('Duplicate ' + label + ' ID ' + item[key] + '.'); seen.add(item[key]); }
}

function validateSeed(ctx, data) {
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!account || !ctx.binding.people.some(p => p.person_id === data.owner_person_id)) bad('Account and owner must exist in the supplied binding.');
  for (const [items, label] of [[data.players, 'player'], [data.games, 'game'], [data.challenges, 'challenge'], [data.teams, 'team'], [data.swiss, 'Swiss'],
    [data.puzzles, 'puzzle'], [data.puzzle_attempts, 'attempt'], [data.studies, 'study'], [data.notifications, 'notification'], [data.previews, 'preview']]) unique(items, label);
  try { new Intl.DateTimeFormat('en', {timeZone: data.timezone}); } catch { bad('Unknown time zone ' + data.timezone + '.'); }
  const players = indexBy(data.players), games = indexBy(data.games), puzzles = indexBy(data.puzzles);
  const me = players.get(data.player_id);
  if (!me) bad('The bound player is missing.');
  if (me.person_id !== data.owner_person_id) bad('The bound player must carry the owner person_id.');
  const known = id => { if (!players.has(id)) bad('Unknown player ' + id + '.'); };
  for (const f of data.follows) { known(f.follower_id); known(f.followed_id); if (f.follower_id === f.followed_id) bad('A player cannot follow itself.'); }
  const pairs = new Set();
  for (const f of data.follows) { const k = f.follower_id + '>' + f.followed_id; if (pairs.has(k)) bad('Duplicate follow ' + k + '.'); pairs.add(k); }
  for (const g of data.games) {
    known(g.white_id); known(g.black_id);
    if (g.white_id === g.black_id) bad('Game ' + g.id + ' has the same player on both sides.');
    if (g.kind === 'correspondence') {
      if (!RULES.DAYS_PER_MOVE.includes(g.days_per_move)) bad('Game ' + g.id + ' has invalid days per move.');
      if (g.white_id !== data.player_id && g.black_id !== data.player_id) bad('Correspondence game ' + g.id + ' must involve the bound player.');
      if (g.rated && g.assistance === 'allowed') bad('Rated game ' + g.id + ' cannot allow assistance.');
      let previous = Date.parse(g.started_at);
      if (g.move_times.length !== g.moves.length) bad('Game ' + g.id + ' needs one move time per move.');
      for (const t of g.move_times) {
        const at = Date.parse(t);
        if (at < previous) bad('Moves of ' + g.id + ' must have non-decreasing times.');
        previous = at;
      }
    } else if (!g.swiss_id) bad('Swiss game ' + g.id + ' needs its tournament.');
    if (['started', 'playing', 'created'].includes(g.status) ? g.ended_at !== null : g.ended_at === null) bad('Game ' + g.id + ' status and ended_at disagree.');
  }
  for (const c of data.challenges) {
    known(c.from_id); known(c.to_id);
    if (c.from_id !== data.player_id && c.to_id !== data.player_id) bad('Challenge ' + c.id + ' must involve the bound player.');
    if (c.rated && c.assistance === 'allowed') bad('Rated challenge ' + c.id + ' cannot allow assistance.');
    if (c.status === 'accepted' && !games.has(c.game_id)) bad('Accepted challenge ' + c.id + ' must name its game.');
  }
  const openOut = new Set();
  for (const c of data.challenges.filter(x => x.status === 'open' && x.from_id === data.player_id)) {
    if (openOut.has(c.to_id)) bad('Only one open outgoing challenge per opponent.');
    openOut.add(c.to_id);
  }
  const teams = indexBy(data.teams);
  for (const t of data.teams) { t.leaders.forEach(known); t.members.forEach(m => known(m.player_id)); unique(t.members, 'team member', 'player_id'); }
  for (const s of data.swiss) {
    if (!teams.has(s.team_id)) bad('Swiss ' + s.id + ' names an unknown team.');
    s.players.forEach(p => known(p.player_id)); unique(s.players, 'Swiss player', 'player_id');
    if (s.rounds.length > s.nb_rounds) bad('Swiss ' + s.id + ' has more rounds than planned.');
    s.rounds.forEach((r, i) => {
      if (r.n !== i + 1) bad('Swiss ' + s.id + ' rounds must be numbered 1..n.');
      const seen = new Set();
      for (const p of r.pairings) {
        for (const id of [p.white, p.black]) { known(id); if (seen.has(id)) bad('Player ' + id + ' paired twice in round ' + r.n + ' of ' + s.id + '.'); seen.add(id); }
        if (!s.final_standings && !games.has(p.game_id)) bad('Pairing game ' + p.game_id + ' is missing.');
      }
      for (const id of r.byes) { known(id); if (seen.has(id)) bad('Player ' + id + ' both paired and given a bye.'); seen.add(id); }
    });
  }
  for (const a of data.puzzle_attempts) if (!puzzles.has(a.puzzle_id)) bad('Attempt ' + a.id + ' names an unknown puzzle.');
  for (const s of data.studies) {
    if (s.chapters.length > RULES.STUDY_MAX_CHAPTERS) bad('Study ' + s.id + ' exceeds ' + RULES.STUDY_MAX_CHAPTERS + ' chapters.');
    unique(s.chapters, 'chapter');
  }
}

const COLLECTIONS = ['players', 'games', 'challenges', 'teams', 'swiss', 'puzzles', 'puzzle_attempts', 'studies', 'notifications'];
module.exports = {
  validateSeed,
  records: data => COLLECTIONS.flatMap(k => data[k]),
  objects: data => COLLECTIONS.flatMap(k => data[k].map(x => x.id)),
  references: () => []
};
