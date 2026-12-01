'use strict';
// Record-by-record realism checks for a Tallyhorn evaluation seed, written apart from dev/build-dataset.cjs: its own
// basketball calendar, tip-off windows, score and shooting ranges, minutes and roles, injury-note wording, manager
// habits and date rules. realism(seed, {clock}) returns problems as {rule, detail}. tests/dataset.test.cjs runs it on
// both delivered accounts (no problems) and on a deliberately bad copy for each rule (each rule fires). The smoke
// fixture is hand-made test data and is not held to these rules.
const ms = Date.parse;
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const addDays = (d, n) => new Date(ms(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekdayOf = d => WEEKDAY[new Date(d + 'T12:00:00Z').getUTCDay()];
// An instant's own wall-clock date and time (the offset written in it is the local one: the venue's or the team's).
const wall = iso => ({date: iso.slice(0, 10), minutes: Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)), seconds: iso.slice(17, 19)});
const share = (n, of) => (of ? n / of : 0);
const mean = list => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const sd = list => {const m = mean(list); return Math.sqrt(mean(list.map(x => (x - m) ** 2)));};
const fourthThursday = year => {let d = year + '-11-01', n = 0; for (;; d = addDays(d, 1)) if (weekdayOf(d) === 'Thursday' && ++n === 4) return d;};

// Limits. Scores, shooting and team totals follow the professional game; overtime comes in 3% to 9% of games and the
// home side wins 52% to 64%. A tip-off is between 18:00 and 21:00 local on weeknights and between 12:00 and 21:00 at
// weekends and on Christmas; no single tip-off time holds more than 45% of games.
const LIMITS = {score_mean: [105, 118], score_sd: [7, 14], home_wins: [0.52, 0.64], overtime: [0.03, 0.09], fg: [0.43, 0.50], three: [0.33, 0.39], ft: [0.72, 0.84],
  rebounds: [40, 48], assists: [20, 30], weekday_tip: [18 * 60, 21 * 60], weekend_tip: [12 * 60, 21 * 60], tip_share: 0.45, note_clause_share: 0.02, batch_share: 0.03,
  note_jaccard: 0.5, note_pair_share: 0.01, report_hours: [8, 21]};
const RESULT_WORDS = /\b(won|win|wins|lost|loss|losses|beat|beats|defeated|victory|score|scored|points|final|overtime|blowout|\d{2,3}\s*-\s*\d{2,3})\b/i;
const REAL_NAMES = /\b(NBA|WNBA|ESPN|Lakers|Celtics|Warriors|Knicks|Bulls|Heat|Spurs|Nets|Suns)\b/;
// Real players' names are checked by hash (dev/dataset/util.cjs keeps no names in clear).
const {REAL_PEOPLE_SHA256, personHash} = require('../dev/dataset/util.cjs');

function shingles(text) {
  const w = text.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean), out = new Set();
  for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' '));
  return out;
}
// Note wording: how often each normalized clause (split at ; . ! ?, numbers read as #) appears, counted once per note,
// how often each opening (first three words) starts a note, and how many note pairs share half their word 5-grams.
function noteStats(seed) {
  const notes = seed.injury_updates.map(u => u.note).filter(Boolean), counts = new Map();
  for (const n of notes) for (const c of new Set(n.replace(/\d[\d,.]*/g, '#').toLowerCase().split(/[;.!?]+/).map(x => x.trim()).filter(Boolean))) counts.set(c, (counts.get(c) ?? 0) + 1);
  const sets = notes.map(shingles);
  let close = 0, pairs = 0;
  for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
    pairs++;
    const a = sets[i], b = sets[j];
    if (!a.size || !b.size) continue;
    let both = 0;
    for (const g of a) if (b.has(g)) both++;
    if (both / (a.size + b.size - both) >= LIMITS.note_jaccard) close++;
  }
  const top = [...counts].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 10).map(([clause, n]) => ({clause, notes: n}));
  // Openings: the first three words of each note.
  const opens = new Map();
  for (const n of notes) {const o = n.toLowerCase().replace(/[^a-z' -]+/g, ' ').split(/\s+/).filter(Boolean).slice(0, 3).join(' '); opens.set(o, (opens.get(o) ?? 0) + 1);}
  const topOpenings = [...opens].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 10).map(([opening, n]) => ({opening, notes: n}));
  return {notes: notes.length, clause_limit: Math.max(2, Math.floor(notes.length * LIMITS.note_clause_share)), top_clauses: top, top_openings: topOpenings,
    pairs, close_pairs: close, close_pair_share: share(close, pairs)};
}

function realism(seed, {clock, realPeople = REAL_PEOPLE_SHA256}) {
  const problems = [], flag = (rule, detail) => problems.push({rule, detail});
  const T = ms(clock), players = new Map(seed.players.map(p => [p.player_id, p]));
  const games = seed.games.map(g => {
    const start = g.updates.find(u => u.kind === 'start'), final = g.updates.find(u => u.kind === 'final');
    const resched = g.updates.filter(u => u.kind === 'schedule' && u.starts_at).at(-1);
    return {g, start, final, startsAt: resched ? resched.starts_at : g.scheduled.starts_at};
  });
  // 1. Tip-off times vary by day and venue, inside real windows.
  const tips = new Map(), byVenue = new Map();
  for (const {g, startsAt} of games) {
    const w = wall(startsAt), day = weekdayOf(w.date), christmas = w.date.slice(5) === '12-25', weekend = day === 'Saturday' || day === 'Sunday' || christmas;
    const [lo, hi] = weekend ? LIMITS.weekend_tip : LIMITS.weekday_tip;
    if (w.minutes < lo || w.minutes > hi) flag('tip-off times', g.game_id + ' tips off at ' + startsAt.slice(11, 16) + ' local on a ' + day);
    tips.set(startsAt.slice(11, 16), (tips.get(startsAt.slice(11, 16)) ?? 0) + 1);
    (byVenue.get(g.scheduled.venue_id) || byVenue.set(g.scheduled.venue_id, new Set()).get(g.scheduled.venue_id)).add(startsAt.slice(11, 16));
  }
  for (const [time, n] of tips) if (share(n, games.length) > LIMITS.tip_share) flag('tip-off times', n + ' of ' + games.length + ' games tip off at ' + time);
  for (const [venue, set] of byVenue) if (set.size < 3) flag('tip-off times', venue + ' uses only ' + [...set].join(', '));
  // 2. The basketball calendar: no games on Thanksgiving, on Christmas Eve, in the All-Star break or in the off-season.
  for (const {g, startsAt} of games) {
    const d = wall(startsAt).date, season = seed.seasons.find(s => s.season_id === g.season_id), y = Number(d.slice(0, 4));
    if (d === fourthThursday(y) || d.slice(5) === '12-24') flag('calendar', g.game_id + ' is on a holiday the league does not play (' + d + ')');
    if (d < season.starts_on || d > season.ends_on) flag('calendar', g.game_id + ' is outside its season, in the off-season (' + d + ')');
    if (breakDays(g.season_id).has(d)) flag('calendar', g.game_id + ' is in the All-Star break');
  }
  // Every season that starts in the window has a Christmas slate.
  for (const s of seed.seasons.filter(x => x.starts_on >= '2025-01-01')) {
    const xmas = s.starts_on.slice(0, 4) + '-12-25';
    if (!games.some(x => wall(x.startsAt).date === xmas && x.g.season_id === s.season_id)) flag('calendar', s.season_id + ' has no Christmas games');
  }
  const played = games.filter(x => x.final);
  // 3. Scores: the professional range, home advantage and overtime at a plausible rate.
  const scores = played.flatMap(x => [x.final.score.home, x.final.score.away]);
  if (mean(scores) < LIMITS.score_mean[0] || mean(scores) > LIMITS.score_mean[1]) flag('scores', 'mean team score ' + mean(scores).toFixed(1));
  if (sd(scores) < LIMITS.score_sd[0] || sd(scores) > LIMITS.score_sd[1]) flag('scores', 'team score spread (sd) ' + sd(scores).toFixed(1));
  const home = share(played.filter(x => x.final.score.home > x.final.score.away).length, played.length);
  if (home < LIMITS.home_wins[0] || home > LIMITS.home_wins[1]) flag('scores', 'home teams win ' + (home * 100).toFixed(1) + '% of games');
  const ot = share(played.filter(x => x.final.period > 4).length, played.length);
  if (ot < LIMITS.overtime[0] || ot > LIMITS.overtime[1]) flag('scores', (ot * 100).toFixed(1) + '% of games go to overtime');
  for (const x of played) if (Math.min(x.final.score.home, x.final.score.away) < 70 || Math.max(x.final.score.home, x.final.score.away) > 165) flag('scores', x.g.game_id + ' scores ' + JSON.stringify(x.final.score));
  // 4. Stat lines: possible, and in the usual ranges.
  const boxed = played.filter(x => x.final.box_score), lines = [];
  for (const x of boxed) {
    const otp = x.final.period - 4;
    for (const side of ['home', 'away']) {
      const list = x.final.box_score[side];
      lines.push(...list.map(l => ({...l, game: x.g.game_id, otp})));
      const reb = list.reduce((a, l) => a + l.rebounds, 0), ast = list.reduce((a, l) => a + l.assists, 0);
      if (reb < 25 || reb > 70 || ast < 8 || ast > 45) flag('stat lines', x.g.game_id + ' ' + side + ' has ' + reb + ' rebounds and ' + ast + ' assists');
    }
  }
  for (const l of lines) {
    if (l.minutes > 48 + 5 * l.otp || l.points > 70 || l.points !== 2 * l.fg_made + l.three_made + l.ft_made || l.fg_made > l.fg_attempted || l.three_attempted > l.fg_attempted
      || l.ft_made > l.ft_attempted || l.rebounds > 30 || l.assists > 25) flag('stat lines', l.game + ': ' + l.player_id + ' has an impossible line');
  }
  if (lines.length) {
    const sum = k => lines.reduce((a, l) => a + l[k], 0);
    for (const [label, made, att, [lo, hi]] of [['field goals', 'fg_made', 'fg_attempted', LIMITS.fg], ['threes', 'three_made', 'three_attempted', LIMITS.three],
      ['free throws', 'ft_made', 'ft_attempted', LIMITS.ft]]) {
      const pct = sum(made) / sum(att);
      if (pct < lo || pct > hi) flag('stat lines', label + ' go in at ' + (pct * 100).toFixed(1) + '%');
    }
    const teamReb = mean(boxed.flatMap(x => ['home', 'away'].map(s => x.final.box_score[s].reduce((a, l) => a + l.rebounds, 0))));
    if (teamReb < LIMITS.rebounds[0] || teamReb > LIMITS.rebounds[1]) flag('stat lines', 'teams average ' + teamReb.toFixed(1) + ' rebounds');
  }
  // 5. Minutes and roles stay consistent: regulars play steady minutes, each team has four to seven players averaging 24 minutes or more.
  const byPlayer = new Map();
  for (const l of lines) (byPlayer.get(l.player_id) || byPlayer.set(l.player_id, []).get(l.player_id)).push(l.minutes);
  const avg = new Map([...byPlayer].filter(([, m]) => m.length >= 6).map(([id, m]) => [id, mean(m)]));
  for (const [id, m] of byPlayer) {
    if (m.length < 6 || mean(m) < 22) continue;
    if (sd(m) / mean(m) > 0.35) flag('minutes and roles', id + ' plays ' + m.join(', ') + ' minutes');
  }
  for (const t of seed.teams) {
    const regulars = [...avg].filter(([id, m]) => players.get(id).team_id === t.team_id && m >= 24).length;
    if (avg.size && (regulars < 4 || regulars > 7)) flag('minutes and roles', t.team_id + ' has ' + regulars + ' players averaging 24 minutes or more');
  }
  // 6. Game timing: a start a few minutes after tip-off and a two-to-three-hour game, never a constant.
  const delays = new Set(), lengths = new Set();
  for (const x of played) {
    const d = (ms(x.start.at) - ms(x.startsAt)) / 60000, len = (ms(x.final.at) - ms(x.start.at)) / 60000;
    if (d < 0 || d > 15) flag('game timing', x.g.game_id + ' starts ' + d.toFixed(0) + ' minutes after tip-off time');
    if (len < 115 || len > 210) flag('game timing', x.g.game_id + ' lasts ' + len.toFixed(0) + ' minutes');
    delays.add(Math.round(d)); lengths.add(Math.round(len));
  }
  if (played.length >= 50 && (delays.size < 5 || lengths.size < 20)) flag('game timing', 'start delays or game lengths barely vary');
  // 7. Injury notes: varied, about the body (never a game or its result), and agreeing with their date.
  const st = noteStats(seed);
  if (st.notes >= 50) {
    for (const t of st.top_clauses) if (t.notes > st.clause_limit) flag('injury notes', '"' + t.clause + '" is in ' + t.notes + ' of ' + st.notes + ' notes');
    for (const t of st.top_openings) if (t.notes > st.clause_limit) flag('injury notes', 'the opening "' + t.opening + '" starts ' + t.notes + ' of ' + st.notes + ' notes');
    if (st.close_pair_share > LIMITS.note_pair_share) flag('injury notes', st.close_pairs + ' note pairs share half their word 5-grams');
  }
  for (const u of seed.injury_updates) {
    const w = wall(u.at), text = u.note ?? '';
    if (RESULT_WORDS.test(text)) flag('injury notes', u.injury_update_id + ' mentions a game or result: "' + text + '"');
    for (const m of text.matchAll(/\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/g)) {
      const ahead = /(re-evaluated on|imaging on|look on) $/.test(text.slice(0, m.index));
      // A day ahead (a re-evaluation) is one to six days after the update; a day behind (a practice, a game) is the same day or
      // up to three days before.
      const ok = ahead ? [1, 2, 3, 4, 5, 6].some(k => weekdayOf(addDays(w.date, k)) === m[1]) : [0, 1, 2, 3].some(k => weekdayOf(addDays(w.date, -k)) === m[1]);
      if (!ok) flag('injury notes', u.injury_update_id + ' on ' + weekdayOf(w.date) + ' ' + w.date + ' names ' + m[1]);
    }
    if (u.status === 'active' ? /\b(ruled out|will sit|shut down|out while)\b/i.test(text) : /(?<!not yet )\bcleared\b|\b(good to go|no restrictions|off the injury report|no longer on the injury report)\b/i.test(text)) {
      flag('injury notes', u.injury_update_id + ' (' + u.status + ') says "' + text + '"');
    }
    if (u.expected_return && u.expected_return <= w.date) flag('injury notes', u.injury_update_id + ' expects a return before the update');
    if (w.minutes < LIMITS.report_hours[0] * 60 || w.minutes > LIMITS.report_hours[1] * 60) flag('injury notes', u.injury_update_id + ' is posted at ' + u.at.slice(11, 16) + ' local');
  }
  // 8. Fantasy managers behave differently: how often and when they set lineups, how much they use waivers and trade.
  const f = seed.fantasy;
  if (f) {
    const saves = new Map(f.teams.map(t => [t.fantasy_team_id, []]));
    for (const s of f.lineup_saves) saves.get('ft-' + s.lineup_id.slice(3, -4)).push(s);
    const counts = [...saves.values()].map(l => l.length), hours = [...saves.values()].filter(l => l.length).map(l => mode(l.map(s => Number(s.at.slice(11, 13)))));
    if (new Set(counts).size < 4) flag('manager habits', 'lineup saves per manager barely differ: ' + counts.join(', '));
    if (new Set(hours).size < 3) flag('manager habits', 'managers set lineups at the same hour: ' + hours.join(', '));
    const winners = f.waiver_runs.flatMap(r => r.awards.map(a => a.fantasy_team_id)), top = Math.max(0, ...[...new Set(winners)].map(t => winners.filter(x => x === t).length));
    if (winners.length >= 5 && (new Set(winners).size < 4 || share(top, winners.length) > 0.4)) flag('manager habits', 'waiver awards go to too few managers: ' + winners.join(', '));
    const moves = f.teams.map(t => f.roster_moves.filter(m => m.fantasy_team_id === t.fantasy_team_id && m.via !== 'draft').length);
    if (new Set(moves).size < 4) flag('manager habits', 'roster moves per manager barely differ: ' + moves.join(', '));
    // A save never moves a player whose game this week has already started, except to clear a player who just left the
    // roster.
    const left = new Set(f.roster_moves.filter(m => m.action === 'drop').map(m => m.player_id + '|' + ms(m.at)));
    for (const [team, list] of saves) {
      for (const s of list) {
        const week = Number(s.lineup_id.slice(-2)), prev = [...f.lineup_saves].filter(x => x.lineup_id.startsWith('lu-' + team.slice(3) + '-w') && ms(x.at) < ms(s.at)
          && Number(x.lineup_id.slice(-2)) <= week).sort((a, b) => Number(b.lineup_id.slice(-2)) - Number(a.lineup_id.slice(-2)) || ms(b.at) - ms(a.at))[0];
        if (!prev) continue;
        for (const slot of Object.keys(s.slots)) {
          const before = prev.slots[slot], after = s.slots[slot];
          if (before === after || (after === null && left.has(before + '|' + ms(s.at)))) continue;
          for (const id of [before, after]) if (id && lockedAt(seed, id, week, ms(s.at))) flag('manager habits', s.lineup_id + ' at ' + s.at + ' moves ' + id + ', whose week had started');
        }
      }
    }
  }
  // 9. Nothing contradicts its date: claims and runs, weekly results, notices from their events, seen marks after games.
  if (f) {
    for (const r of f.waiver_runs) if (weekdayOf(wall(r.run_at).date) !== 'Wednesday' || !r.run_at.includes('T03:00')) flag('dates', 'waiver run at ' + r.run_at + ' is not a Wednesday 03:00 run');
    for (const x of f.claims) if (weekdayOf(wall(x.run_at).date) !== 'Wednesday') flag('dates', x.claim_id + ' runs on a ' + weekdayOf(wall(x.run_at).date));
    for (const x of f.past_results) if (weekdayOf(wall(x.decided_at).date) !== 'Monday' || !x.decided_at.includes('T00:00')) flag('dates', 'week ' + x.week + ' result decided at ' + x.decided_at);
  }
  for (const n of seed.notices.filter(x => x.kind === 'game_final')) {
    const fin = games.find(x => x.g.game_id === n.game_id)?.final;
    if (!fin || ms(fin.at) !== ms(n.created_at) || JSON.stringify(fin.score) !== JSON.stringify(n.score)) flag('dates', n.notice_id + ' does not match its game\'s final');
  }
  // 10. Record times vary in minute and second within each source: each team's injury updates, each manager's lineup
  // saves, the account's seen marks and its claims.
  const sources = [];
  const byKey = (label, list, key, at) => {const m = new Map(); for (const x of list) (m.get(key(x)) || m.set(key(x), []).get(key(x))).push(at(x)); for (const [k, l] of m) sources.push([label + ' of ' + k, l]);};
  byKey('injury updates', seed.injury_updates, u => players.get(u.player_id)?.team_id, u => u.at);
  if (f) byKey('lineup saves', f.lineup_saves, s => s.lineup_id.slice(3, -4), s => s.at);
  sources.push(['seen marks', seed.seen.map(s => s.at)], ['claims', (f?.claims ?? []).map(x => x.created_at)]);
  for (const [label, list] of sources) {
    if (list.length < 5) continue;
    if (new Set(list.map(x => x.slice(11, 16))).size < list.length / 2 || new Set(list.map(x => x.slice(17, 19))).size < Math.min(10, list.length / 2)) {
      flag('fixed times', label + ' cluster at a few clock times');
    }
  }
  // 11. Names are invented and varied: no given name or surname used by more than two players, no run of three names with
  // one given name at the top of the alphabetical list, and no real team, league or player name.
  const nameUses = new Map();
  for (const p of seed.players) {const [given, ...rest] = p.name.split(' '); for (const k of ['given name ' + given, 'surname ' + rest.join(' ')]) nameUses.set(k, (nameUses.get(k) ?? 0) + 1);}
  for (const [k, n] of nameUses) if (n > 2) flag('names', 'the ' + k + ' is used by ' + n + ' players');
  const alphabetical = seed.players.map(p => p.name).sort((a, b) => a.localeCompare(b)).slice(0, 30), given = n => n.split(' ')[0];
  for (let i = 2; i < alphabetical.length; i++) {
    if (given(alphabetical[i]) === given(alphabetical[i - 1]) && given(alphabetical[i]) === given(alphabetical[i - 2])) flag('names', 'three names in a row start with ' + given(alphabetical[i]));
  }
  for (const p of seed.players) if (REAL_NAMES.test(p.name) || realPeople.includes(personHash(p.name))) flag('names', p.player_id + ' is named ' + p.name);
  for (const t of seed.teams) if (REAL_NAMES.test(t.name)) flag('names', t.team_id + ' is named ' + t.name);
  // 12. Nothing arrives in batches. For kinds of 25 records or more, no local day (Pacific) holds more than 3% of the kind
  // (at least 2). The fantasy league's own calendar explains its clusters, and only those are allowed: the draft (one
  // day), waiver runs and trades (several moves at one instant), and lineup saves on the weekend before a fantasy week
  // starts (Saturday to Monday, league time). Weekly results are decided together each Monday (rule 9).
  const pacificDay = iso => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(new Date(ms(iso)));
  const days = list => {const m = new Map(); for (const x of list) m.set(pacificDay(x), (m.get(pacificDay(x)) ?? 0) + 1); return m;};
  const limit = n => Math.max(2, Math.floor(n * LIMITS.batch_share));
  for (const [label, list] of [['injury updates', seed.injury_updates.map(u => u.at)], ['notices', seed.notices.map(n => n.created_at)], ['seen marks', seed.seen.map(s => s.at)],
    ['game finals', played.map(x => x.final.at)], ['claims', (f?.claims ?? []).map(x => x.created_at)]]) {
    if (list.length < 25) continue;
    for (const [day, n] of days(list)) if (n > limit(list.length)) flag('batches', n + ' of ' + list.length + ' ' + label + ' fall on ' + day);
  }
  if (f) {
    const draft = f.roster_moves.filter(m => m.via === 'draft'), moves = f.roster_moves.filter(m => m.via !== 'draft');
    if (new Set(draft.map(m => pacificDay(m.at))).size > 1) flag('batches', 'the draft spans more than one day');
    const explained = new Set([...f.waiver_runs.map(r => pacificDay(r.processed_at)), ...moves.filter(m => m.via === 'trade').map(m => pacificDay(m.at))]);
    for (const [day, n] of days(moves.map(m => m.at))) if (n > limit(moves.length) && !explained.has(day)) flag('batches', n + ' roster moves fall on ' + day + ', with no waiver run or trade');
    const leagueDay = iso => new Intl.DateTimeFormat('en-US', {timeZone: f.time_zone, weekday: 'long'}).format(new Date(ms(iso)));
    const saveDays = new Map();
    for (const s of f.lineup_saves) {const d = pacificDay(s.at); saveDays.set(d, [...(saveDays.get(d) ?? []), leagueDay(s.at)]);}
    for (const [day, list] of saveDays) {
      if (list.length > limit(f.lineup_saves.length) && !list.every(w => ['Saturday', 'Sunday', 'Monday'].includes(w))) flag('batches', list.length + ' lineup saves fall on ' + day + ', a ' + list[0]);
    }
  }
  return problems;
}
function mode(list) {const c = new Map(); for (const x of list) c.set(x, (c.get(x) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];}
// The All-Star break: the six days around the third Sunday of February.
function breakDays(seasonId) {
  const y = Number(seasonId.slice(3, 7)) + 1;
  let d = y + '-02-01', n = 0;
  for (;; d = addDays(d, 1)) if (weekdayOf(d) === 'Sunday' && ++n === 3) break;
  return new Set([-2, -1, 0, 1, 2, 3].map(k => addDays(d, k)));
}
// A player's week has started once his team's first game of the fantasy week (Monday to Sunday, Chicago time) began.
function lockedAt(seed, playerId, week, t) {
  const team = seed.players.find(p => p.player_id === playerId).team_id, start = ms(seed.fantasy.week1_starts_on + 'T12:00:00Z') + (week - 1) * 7 * 86400000;
  return seed.games.some(g => {
    if (g.home_team_id !== team && g.away_team_id !== team) return false;
    const st = g.updates.find(u => u.kind === 'start'), when = ms(g.updates.filter(u => u.kind === 'schedule' && u.starts_at).at(-1)?.starts_at ?? g.scheduled.starts_at);
    const day = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago'}).format(new Date(when));
    const inWeek = ms(day + 'T12:00:00Z') >= start && ms(day + 'T12:00:00Z') < start + 7 * 86400000;
    return inWeek && !g.updates.some(u => u.kind === 'postpone' && !g.updates.some(v => v.kind === 'schedule' && ms(v.at) > ms(u.at))) && (when <= t || (st && ms(st.at) <= t));
  });
}

const RULES = ['tip-off times', 'calendar', 'scores', 'stat lines', 'minutes and roles', 'game timing', 'injury notes', 'manager habits', 'dates', 'fixed times', 'names', 'batches'];
module.exports = {realism, RULES, LIMITS, noteStats};
