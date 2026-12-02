'use strict';
// Game results for the evaluation dataset, as the events that report them: a start a few minutes after tip-off, live
// scores at the ends of the first three quarters and late in the fourth (current season only), and a final with the box
// score, its five starters marked, and the score by period (current season) or the score alone (earlier seasons).
// Scores come from team strengths with home advantage and overtime at about the league's usual rate. Box scores share 240 minutes (25 more per overtime) among the players
// available that day by role, then points, shooting, rebounds, assists, steals, blocks and turnovers by profile.
const {rng, clamp, allocate, plus} = require('./util.cjs');
const {tzOf} = require('./league.cjs');

const STAT_ORDER = ['minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fg_made', 'fg_attempted', 'three_made', 'three_attempted',
  'ft_made', 'ft_attempted'];

// Regulation and overtime scores. Each team's season strength moves its expected score; home teams get about 2.6 points.
function scoreGame(r, home, away, strength) {
  const edge = (strength[home] - strength[away]) / 2 + 1.3;
  let h = Math.round(r.normal(111 + edge, 10)), a = Math.round(r.normal(111 - edge, 10));
  // Close regulation finishes sometimes end level; overtime comes in about one game in seventeen.
  if (h !== a && Math.abs(h - a) <= 3 && r.chance(0.2)) a = h = Math.max(h, a);
  const regulation = {home: h, away: a}, ot = [];
  while (h === a && ot.length < 4) {
    const oh = Math.round(clamp(r.normal(10.5, 3), 2, 20)), oa = Math.round(clamp(r.normal(10.5, 3), 2, 20));
    ot.push({home: oh, away: oa}); h += oh; a += oa;
  }
  if (h === a) h++;
  return {regulation, ot, final: {home: h, away: a}};
}

// One side's box score.
function side(r, players, profiles, statusOf, total, otPeriods, margin) {
  const blowout = Math.abs(margin) >= 20;
  const playing = players.filter(p => {
    const s = statusOf(p.player_id);
    return s === 'out' ? false : s === 'doubtful' ? r.chance(0.25) : s === 'questionable' ? r.chance(0.75) : true;
  }).filter(p => {
    const pr = profiles.get(p.player_id);
    return !(pr.role === 'bench' && r.chance(blowout ? pr.dnp * 0.4 : pr.dnp));
  });
  // Minutes by role, trimmed for starters and raised for the bench in a blowout, summing to the game's minutes.
  const target = 240 + 25 * otPeriods, cap = 44 + 5 * otPeriods;
  const want = playing.map(p => {
    const pr = profiles.get(p.player_id), shift = blowout ? (pr.role === 'star' || pr.role === 'starter' ? -6 : pr.role === 'bench' ? 7 : 2) : 0;
    return Math.max(2, pr.minutes + shift + r.normal(0, 3)) * (1 + otPeriods * 0.1);
  });
  let minutes = allocate(target, want);
  for (let guard = 0; guard < 10 && minutes.some(m => m > cap); guard++) {
    const extra = minutes.reduce((s, m) => s + Math.max(0, m - cap), 0);
    minutes = minutes.map(m => Math.min(m, cap));
    const room = minutes.map(m => (m < cap ? cap - m : 0));
    const add = allocate(extra, room);
    minutes = minutes.map((m, i) => m + add[i]);
  }
  const lines = playing.map((p, i) => ({player_id: p.player_id, minutes: minutes[i]})).filter(l => l.minutes > 0);
  const pr = l => profiles.get(l.player_id);
  // Points by minutes and usage, with game-to-game swings.
  const points = allocate(total, lines.map(l => l.minutes * pr(l).usage * Math.exp(r.normal(0, 0.35))));
  lines.forEach((l, i) => {
    const p = pr(l), pts = points[i];
    let three = Math.min(Math.floor(pts / 3), Math.round(pts * p.three * (0.6 + 0.8 * r.next()) / 3));
    let ft = Math.min(pts - 3 * three, Math.round(pts * p.ft * (0.5 + r.next())));
    let rest = pts - 3 * three - ft;
    if (rest % 2) {if (ft > 0) {ft--; rest++;} else {ft++; rest--;}}
    const two = rest / 2;
    const threeAtt = three + Math.round(three * (1 / p.three_pct - 1) * (0.7 + 0.6 * r.next())) + (three === 0 && p.three > 0.15 && l.minutes > 10 ? r.int(0, 3) : 0);
    const twoPct = clamp(p.fg + 0.04 + r.normal(0, 0.06), 0.3, 0.8);
    const twoAtt = two + Math.round(two * (1 / twoPct - 1)) + (pts === 0 && l.minutes > 6 ? r.int(1, 3) : 0);
    const ftAtt = ft + Math.round(ft * (1 / p.ft_pct - 1) * (0.6 + 0.8 * r.next()));
    Object.assign(l, {points: pts, fg_made: two + three, fg_attempted: twoAtt + threeAtt, three_made: three, three_attempted: threeAtt, ft_made: ft, ft_attempted: ftAtt});
  });
  const fgm = lines.reduce((s, l) => s + l.fg_made, 0);
  const share = (key, teamTotal) => allocate(Math.max(0, Math.round(teamTotal)), lines.map(l => l.minutes * pr(l)[key] * Math.exp(r.normal(0, 0.3))));
  const reb = share('reb', r.normal(44 + 4 * otPeriods, 4.5)), ast = share('ast', fgm * clamp(r.normal(0.6, 0.06), 0.45, 0.75)),
    stl = share('stl', r.normal(7.5, 2.2)), blk = share('blk', r.normal(5, 2)), tov = share('tov', r.normal(13.5, 3));
  lines.forEach((l, i) => Object.assign(l, {rebounds: reb[i], assists: ast[i], steals: stl[i], blocks: blk[i], turnovers: tov[i]}));
  // The five starters: the star and the starters who play, then, for one who is out, the rotation players with the most
  // minutes. Chosen without a random draw, so the rest of the dataset is the same as without them.
  const rank = {star: 0, starter: 1, rotation: 2, bench: 3};
  const five = new Set([...lines].sort((a, b) => rank[pr(a).role] - rank[pr(b).role] || b.minutes - a.minutes || (a.player_id < b.player_id ? -1 : 1))
    .slice(0, 5).map(l => l.player_id));
  return lines.map(l => Object.fromEntries([['player_id', l.player_id], ...STAT_ORDER.map(k => [k, l[k]]), ['starter', five.has(l.player_id)]]));
}

// The events of one game. startsAt is its start time as it stands (after any reschedule); live adds quarter scores
// and the box score; until is the clock (events after it are not written).
function gameEvents(r, game, startsAt, ctx) {
  const tz = tzOf(game.home_team_id), id = game.game_id, out = [];
  const ev = (event_id, at, operation, payload) => out.push({event_id, at, operation, payload});
  const score = scoreGame(r, game.home_team_id, game.away_team_id, ctx.strength[game.season_id]);
  const start = plus(startsAt, r.int(2, 9) + r.next(), tz);
  ev('start-' + id, start, 'tallyhorn.game.start', {game_id: id});
  let clock = start, lineScore = null;
  if (ctx.live) {
    // Quarter scores: the regulation points split into four quarters.
    const q = s => {const w = [1, 2, 3, 4].map(() => clamp(r.normal(1, 0.12), 0.7, 1.3)); return allocate(s, w);};
    const qh = q(score.regulation.home), qa = q(score.regulation.away), sum = (list, n) => list.slice(0, n).reduce((a, b) => a + b, 0);
    // The final's line score: the four quarters, then each overtime (the last period takes the point that breaks a
    // tie after the fourth overtime).
    lineScore = {home: [...qh, ...score.ot.map(o => o.home)], away: [...qa, ...score.ot.map(o => o.away)]};
    for (const s of ['home', 'away']) lineScore[s][lineScore[s].length - 1] += score.final[s] - sum(lineScore[s], lineScore[s].length);
    const marks = [[r.int(27, 33), 1], [r.int(58, 66), 2], [r.int(98, 110), 3]];
    for (const [minutes, period] of marks) {
      ev(['q1', 'half', 'q3'][period - 1] + '-' + id, plus(start, minutes + r.next(), tz), 'tallyhorn.game.score',
        {game_id: id, score: {home: sum(qh, period), away: sum(qa, period)}, period, clock: '0:00'});
    }
    const left = r.int(55, 290), done = (720 - left) / 720;
    ev('q4-' + id, plus(start, r.int(128, 140) + r.next(), tz), 'tallyhorn.game.score', {game_id: id, period: 4,
      score: {home: sum(qh, 3) + Math.floor(qh[3] * done), away: sum(qa, 3) + Math.floor(qa[3] * done)}, clock: Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')});
    clock = out.at(-1).at;
  }
  const finalAt = plus(ctx.live ? clock : start, (ctx.live ? r.int(6, 14) : r.int(128, 152)) + score.ot.length * r.int(12, 17) + r.next(), tz);
  const box = ctx.live ? {home: side(r, ctx.roster(game.home_team_id), ctx.profiles, pid => ctx.statusOf(pid, startsAt), score.final.home, score.ot.length, score.final.home - score.final.away),
    away: side(r, ctx.roster(game.away_team_id), ctx.profiles, pid => ctx.statusOf(pid, startsAt), score.final.away, score.ot.length, score.final.away - score.final.home)} : null;
  ev('final-' + id, finalAt, 'tallyhorn.game.final', {game_id: id, score: score.final, periods: 4 + score.ot.length, box_score: box, ...(lineScore ? {line_score: lineScore} : {})});
  return out.filter(e => Date.parse(e.at) <= ctx.until);
}

module.exports = {scoreGame, side, gameEvents, STAT_ORDER};
