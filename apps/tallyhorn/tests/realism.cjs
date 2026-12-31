'use strict';
// Record-by-record realism checks for a Tallyhorn evaluation seed, written apart from dev/build-dataset.cjs. The league,
// its teams, arenas and games are real, so they are checked against the committed snapshot (data/real/, through
// dev/real-league.cjs): every game, its date, tip-off, season and score must be the real one ('real data'). Everything
// synthetic is held to realism rules: shooting ranges and stat lines, minutes and roles, the timing of game events,
// injury-note wording, manager habits, date rules and authored names. realism(seed, {clock}) returns problems as {rule, detail}. tests/dataset.test.cjs runs it on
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

// Limits for the synthetic records. Shooting and team totals in the box scores follow the professional game.
const LIMITS = {score_mean: [105, 118], score_sd: [7, 14], home_wins: [0.52, 0.64], overtime: [0.03, 0.09], fg: [0.43, 0.50], three: [0.33, 0.39], ft: [0.72, 0.84],
  rebounds: [40, 48], assists: [20, 30], weekday_tip: [18 * 60, 21 * 60], weekend_tip: [12 * 60, 21 * 60], tip_share: 0.45, note_clause_share: 0.02, batch_share: 0.03, within_sd: 0.62, within_half_sd: 0.30,
  note_jaccard: 0.5, note_pair_share: 0.01, report_hours: [8, 21]};
const RESULT_WORDS = /\b(won|win|wins|lost|loss|losses|beat|beats|defeated|victory|score|scored|points|final|overtime|blowout|\d{2,3}\s*-\s*\d{2,3})\b/i;
const REAL_NAMES = /\b(NBA|WNBA|ESPN|Lakers|Celtics|Warriors|Knicks|Bulls|Heat|Spurs|Nets|Suns)\b/;
// The committed snapshot of the real league, read here directly (not through dev/real-league.cjs, the builders' own
// mapping, so a mapping bug there shows up here).
const SNAPSHOT = (() => {
  const read = f => JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../data/real', f), 'utf8'));
  const teams = read('teams.json').teams, venues = read('venues.json').venues, games = read('games.json').games, other = read('other-venues.json');
  const abbr = new Map(teams.map(t => [t.bdl_id, t.abbreviation])), zone = new Map(venues.map(v => [v.abbreviation, v.time_zone]));
  const day = (iso, tz) => new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(Date.parse(iso)));
  const elsewhere = new Map(other.games.map(x => [x.game_id, x.venue_id]));
  const byId = new Map(games.map(g => {
    const home = abbr.get(g.home_team), away = abbr.get(g.away_team);
    const id = 'g-' + day(g.starts_at_utc, zone.get(home)).replace(/-/g, '') + '-' + away.toLowerCase() + '-' + home.toLowerCase();
    return [id, {g, home: 'tm-' + home.toLowerCase(), away: 'tm-' + away.toLowerCase(), venue: elsewhere.get(id) || 'v-' + home.toLowerCase(), season: 'nba-' + g.season + (g.stage === 'regular' ? '' : '-post')}];
  }));
  return {teams: new Map(teams.map(t => ['tm-' + t.abbreviation.toLowerCase(), t])), venues: new Map([...venues.map(v => ['v-' + v.abbreviation.toLowerCase(), v]), ...other.venues.map(v => [v.venue_id, v])]), byId};
})();
// Facts checked by hand against the public record, so the snapshot itself is held to something: the 2025 Finals' Game 7
// and the opening night of 2025-26.
const ANCHORS = [['g-20250622-ind-okc', {home: 103, away: 91}, 4], ['g-20251021-hou-okc', {home: 125, away: 124}, 6], ['g-20251021-gsw-lal', {home: 109, away: 119}, 4]];
// Real players' names are checked by hash (dev/dataset/util.cjs keeps no names in clear).
const {REAL_PEOPLE_SHA256, REAL_PLAYER_HASHES, personHash} = require('../dev/dataset/util.cjs');
const plugin = require('../plugin.cjs');
// Words that real venue, channel and service names share, which are not authored prefixes.
// 'baseline' is the authored regional network's brand, shared by its channels as a real regional network's name is.
const GENERIC_NAME_WORDS = new Set(['arena', 'center', 'fieldhouse', 'pavilion', 'hall', 'coliseum', 'sports', 'network', 'channel', 'live', 'plus', 'direct', 'cable', 'pass',
  'baseline']);
// The words of the App's own notice templates (src/notices.cjs) and its reason codes: fixed product wording.
const TEMPLATE_WORDS = new Set(('has started close game alert score hidden by spoiler mode left in overtime the 4th final is active questionable doubtful out expected back '
  + 'postponed moved from to broadcast feeds changed offered for and accepted rejected but trade failed your offer of waiver claim was won lost invalid cancelled at '
  + 'dropping you dropped with drop '
  + 'player_taken roster_full drop_not_on_roster player_locked not_on_roster').split(' '));
// Share of values within one and within half a standard deviation of their mean.
function spread(values) {
  const m = mean(values), s = sd(values);
  return {n: values.length, mean: +m.toFixed(2), sd: +s.toFixed(2), within_sd: +share(values.filter(x => Math.abs(x - m) <= s).length, values.length).toFixed(3),
    within_half_sd: +share(values.filter(x => Math.abs(x - m) <= s / 2).length, values.length).toFixed(3)};
}
// Each regular's values around his own mean, in his own standard deviations (players with 6 or more box-score lines).
function perPlayer(lines, key) {
  const by = new Map(), z = [];
  for (const l of lines) (by.get(l.player_id) || by.set(l.player_id, []).get(l.player_id)).push(l[key]);
  for (const list of by.values()) {
    if (list.length < 6) continue;
    const m = mean(list), s = sd(list);
    if (s > 0) for (const x of list) z.push((x - m) / s);
  }
  return z;
}
// The measures of the central-tendency, name and notice rules, for the coverage report.
function measures(seed, {clock}) {
  const finals = seed.games.map(g => g.updates.find(u => u.kind === 'final')).filter(Boolean), boxed = finals.filter(u => u.box_score);
  const lines = boxed.flatMap(u => [...u.box_score.home, ...u.box_score.away]);
  const central = {team_scores: spread(finals.flatMap(u => [u.score.home, u.score.away])), margins: spread(finals.map(u => u.score.home - u.score.away)),
    team_rebounds: spread(boxed.flatMap(u => ['home', 'away'].map(k => u.box_score[k].reduce((a, l) => a + l.rebounds, 0))))};
  for (const key of ['points', 'minutes', 'rebounds', 'assists']) central['player_' + key] = spread(perPlayer(lines, key));
  return {central, names: nameMeasures(seed), notices: noticeMeasures(seed, clock)};
}
function nameMeasures(seed) {
  const cityWords = new Set(seed.teams.flatMap(t => t.name.toLowerCase().split(' ').slice(0, -1))), nicknames = new Set(seed.teams.map(t => t.name.toLowerCase().split(' ').at(-1).replace(/s$/, '')));
  // Only authored names: the teams, arenas and national partners are real.
  const groups = {channels: seed.channels.filter(c => c.kind !== 'national').map(c => c.name), services: seed.services.map(c => c.name),
    fantasy_teams: (seed.fantasy?.teams ?? []).map(t => t.name)};
  const stems = new Map();
  for (const name of Object.values(groups).flat()) {
    for (const w of name.toLowerCase().split(/\s+/)) {
      if (w.length < 5 || cityWords.has(w) || nicknames.has(w.replace(/s$/, '')) || GENERIC_NAME_WORDS.has(w)) continue;
      stems.set(w.slice(0, 5), new Set([...(stems.get(w.slice(0, 5)) ?? []), name]));
    }
  }
  // A cross-product: names whose first and last words both recur within the category.
  const crossProducts = Object.fromEntries(Object.entries(groups).map(([k, list]) => {
    const firsts = new Map(), lasts = new Map(), w = n => n.split(' ');
    for (const n of list) {firsts.set(w(n)[0], (firsts.get(w(n)[0]) ?? 0) + 1); lasts.set(w(n).at(-1), (lasts.get(w(n).at(-1)) ?? 0) + 1);}
    return [k, list.filter(n => w(n).length > 1 && firsts.get(w(n)[0]) > 1 && lasts.get(w(n).at(-1)) > 1).length];
  }));
  const managers = (seed.fantasy?.teams ?? []).map(t => t.manager_name);
  const top = [...stems].map(([stem, set]) => ({stem, names: set.size})).sort((a, b) => b.names - a.names || (a.stem < b.stem ? -1 : 1));
  return {names: Object.values(groups).flat().length, most_shared_stem: top[0] ?? null, stems_in_more_than_2: top.filter(x => x.names > 2), cross_products: crossProducts,
    managers: managers.length, distinct_manager_given_names: new Set(managers.map(m => m.split(' ')[0])).size, distinct_manager_surnames: new Set(managers.map(m => m.split(' ').slice(1).join(' '))).size};
}
// Notices as the App renders them (every notice, hidden results shown): identical summaries, and phrases (word 5-grams)
// that hold at least one word outside the App's template words, names and numbers.
function noticeMeasures(seed, clock) {
  if (!seed.notices.length) return {notices: 0, distinct_summaries: 0, most_repeated_summary: 0, most_repeated_free_phrase: 0, limit: 2};
  const ctx = {app_id: 'tallyhorn', virtual_now: clock, binding: {people: [{person_id: seed.owner_person_id}], accounts: [{app_id: 'tallyhorn', account_id: seed.account_id,
    owner_person_id: seed.owner_person_id}], objects: {}}};
  let list;
  try {list = plugin.handleTool(ctx, seed, 'tallyhorn.notices.list', {limit: 500, include_hidden: true}).result.notices;}
  catch (error) {return {notices: seed.notices.length, error: error.message, distinct_summaries: 0, most_repeated_summary: 0, most_repeated_free_phrase: 0, limit: 2};}
  const nameWords = new Set([...seed.teams.map(t => t.name), ...seed.players.map(p => p.name), ...seed.venues.map(v => v.name), ...(seed.fantasy?.teams ?? []).map(t => t.name)]
    .flatMap(n => n.toLowerCase().split(/\s+/)));
  const same = new Map(), phrases = new Map(), any = new Map();
  for (const n of list) {
    same.set(n.summary, (same.get(n.summary) ?? 0) + 1);
    const words = n.summary.toLowerCase().replace(/[^a-z0-9_' -]+/g, ' ').split(/\s+/).filter(Boolean), grams = new Set();
    const all = new Set();
    for (let i = 0; i + 5 <= words.length; i++) all.add(words.slice(i, i + 5).join(' '));
    for (const g of all) any.set(g, (any.get(g) ?? 0) + 1);
    for (let i = 0; i + 5 <= words.length; i++) {
      const g = words.slice(i, i + 5);
      if (g.some(x => !TEMPLATE_WORDS.has(x) && !nameWords.has(x) && !/^[0-9-]+$/.test(x))) grams.add(g.join(' '));
    }
    for (const g of grams) phrases.set(g, (phrases.get(g) ?? 0) + 1);
  }
  const topPhrase = [...phrases].sort((a, b) => b[1] - a[1])[0];
  return {notices: list.length, distinct_summaries: same.size, most_repeated_summary: Math.max(...same.values()), most_repeated_free_phrase: topPhrase ? topPhrase[1] : 0,
    free_phrase: topPhrase ? topPhrase[0] : null, ...(() => {const t = [...any].sort((a, b) => b[1] - a[1])[0]; return {most_repeated_phrase_with_template_words: t ? t[1] : 0, phrase_with_template_words: t ? t[0] : null};})(), limit: Math.max(2, Math.floor(list.length * LIMITS.note_clause_share))};
}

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
  // 1. Real data: the teams, arenas, seasons and games are the snapshot's (data/real/). Each game has its real teams,
  // season, venue and tip-off; a game played by the clock has its real final score and number of periods (and real
  // end-of-quarter scores); every real game of the seed's seasons is there; and the hand-checked anchors hold.
  for (const t of seed.teams) {
    const r = SNAPSHOT.teams.get(t.team_id);
    if (!r || r.name !== t.name || r.abbreviation !== t.abbreviation) flag('real data', t.team_id + ' is not the real team ' + (r ? r.name : ''));
  }
  for (const v of seed.venues) if (SNAPSHOT.venues.get(v.venue_id)?.name !== v.name || SNAPSHOT.venues.get(v.venue_id).city !== v.city) flag('real data', v.venue_id + ' is not the real arena');
  const seenIds = new Set();
  for (const {g, final} of games) {
    const r = SNAPSHOT.byId.get(g.game_id);
    seenIds.add(g.game_id);
    if (!r) {flag('real data', g.game_id + ' is not a real game'); continue;}
    if (r.season !== g.season_id || r.home !== g.home_team_id || r.away !== g.away_team_id || ms(r.g.starts_at_utc) !== ms(g.scheduled.starts_at)
      || g.scheduled.venue_id !== r.venue) flag('real data', g.game_id + ' differs from the real game (teams, season, arena or tip-off)');
    const real = r.g.status === 'final' ? {home: r.g.home_score, away: r.g.away_score, periods: r.g.home_periods.length} : null;
    if (final && (!real || final.score.home !== real.home || final.score.away !== real.away || final.period !== real.periods)) {
      flag('real data', g.game_id + ' has a final of ' + JSON.stringify(final.score) + ', not the real one');
    }
    for (const u of g.updates.filter(x => x.kind === 'score' && x.clock === '0:00')) {
      const sum = side => r.g[side + '_periods'].slice(0, u.period).reduce((a, n) => a + n, 0);
      if (!real || u.score.home !== sum('home') || u.score.away !== sum('away')) flag('real data', g.game_id + ' has an end-of-period ' + u.period + ' score that is not the real one');
    }
  }
  const seasonIds = new Set(seed.seasons.map(x => x.season_id));
  for (const [id, r] of SNAPSHOT.byId) if (seasonIds.has(r.season) && !seenIds.has(id)) flag('real data', 'the real game ' + id + ' is missing');
  for (const [id, score, periods] of ANCHORS) {
    const fin = games.find(x => x.g.game_id === id)?.final;
    if (seasonIds.has(SNAPSHOT.byId.get(id)?.season) && (!fin || JSON.stringify(fin.score) !== JSON.stringify(score) || fin.period !== periods)) flag('real data', id + ' does not hold its known result');
  }
  const played = games.filter(x => x.final);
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
  sources.push(['seen marks', seed.seen.map(s => s.at)], ['claims', (f?.claims ?? []).map(x => x.created_at)], ['trade offers', (f?.offers ?? []).map(x => x.created_at)],
    ['trade decisions', (f?.offers ?? []).filter(x => x.decided_at).map(x => x.decided_at)]);
  // Game starts, per venue: a few minutes after the scheduled tip-off, never by a constant delay.
  const startsByVenue = new Map();
  for (const {g, start, startsAt} of games) if (start) (startsByVenue.get(g.scheduled.venue_id) || startsByVenue.set(g.scheduled.venue_id, []).get(g.scheduled.venue_id)).push([start.at, startsAt]);
  for (const [venue, list] of startsByVenue) {
    if (list.length < 10) continue;
    const delays = new Set(list.map(([a, b]) => Math.floor((ms(a) - ms(b)) / 60000))), seconds = new Set(list.map(([a]) => a.slice(17, 19)));
    if (delays.size < 5 || seconds.size < Math.min(10, list.length / 2)) flag('fixed times', 'game starts at ' + venue + ' come at a few fixed delays or seconds');
  }
  // Waiver runs: the run is at 03:00 (a league rule); processing finishes a few minutes later, at varying seconds.
  if (f && f.waiver_runs.length >= 3) {
    const late = f.waiver_runs.map(r => (ms(r.processed_at) - ms(r.run_at)) / 1000);
    if (late.some(x => x < 0 || x > 900) || new Set(late).size < f.waiver_runs.length / 2) flag('fixed times', 'waiver runs are processed at fixed offsets: ' + late.join(', ') + ' s');
  }
  for (const [label, list] of sources) {
    if (list.length < 5) continue;
    if (new Set(list.map(x => x.slice(11, 16))).size < list.length / 2 || new Set(list.map(x => x.slice(17, 19))).size < Math.min(10, list.length / 2)) {
      flag('fixed times', label + ' cluster at a few clock times');
    }
  }
  // 11. Player names are authored and varied: no given name or surname used by more than two players, no run of three names
  // with one given name at the top of the alphabetical list, and no real team, league or player name.
  const nameUses = new Map();
  for (const p of seed.players) {const [given, ...rest] = p.name.split(' '); for (const k of ['given name ' + given, 'surname ' + rest.join(' ')]) nameUses.set(k, (nameUses.get(k) ?? 0) + 1);}
  for (const [k, n] of nameUses) if (n > 2) flag('names', 'the ' + k + ' is used by ' + n + ' players');
  const alphabetical = seed.players.map(p => p.name).sort((a, b) => a.localeCompare(b)).slice(0, 30), given = n => n.split(' ')[0];
  for (let i = 2; i < alphabetical.length; i++) {
    if (given(alphabetical[i]) === given(alphabetical[i - 1]) && given(alphabetical[i]) === given(alphabetical[i - 2])) flag('names', 'three names in a row start with ' + given(alphabetical[i]));
  }
  // Players are authored: none has a real player's name (kept only as hashes) or a real team's or league's.
  for (const p of seed.players) if (REAL_NAMES.test(p.name) || realPeople.includes(personHash(p.name)) || REAL_PLAYER_HASHES.has(personHash(p.name))) flag('names', p.player_id + ' is named ' + p.name);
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
  // 13. Synthetic stats cluster around their means as real ones do. For team rebounds, and
  // for each regular's points, minutes, rebounds and assists around his own mean, at least 62% of values lie within one standard
  // deviation and at least 30% within half of one (a flat spread gives about 58% and 29%, a normal one 68% and 38%).
  const m = measures(seed, {clock});
  for (const [label, x] of Object.entries(m.central)) {
    // Team scores and margins are real; only the synthetic box-score measures are held to the rule.
    if (label === 'team_scores' || label === 'margins') continue;
    if (x.n >= 50 && (x.within_sd < LIMITS.within_sd || x.within_half_sd < LIMITS.within_half_sd)) {
      flag('central tendency', label.replace(/_/g, ' ') + ': ' + (x.within_sd * 100).toFixed(1) + '% within one sd and ' + (x.within_half_sd * 100).toFixed(1) + '% within half of one');
    }
  }
  // 14. Other names: no authored word stem starts words in more than two names (home cities, nicknames and generic words
  // aside), no category of names is a word-list cross-product, and the eight managers have their own given names and
  // surnames.
  for (const x of m.names.stems_in_more_than_2) flag('names', 'the stem "' + x.stem + '" starts words in ' + x.names + ' names');
  for (const [k, n] of Object.entries(m.names.cross_products)) if (n > 2) flag('names', n + ' ' + k.replace(/_/g, ' ') + ' look like a word-list cross-product');
  if (m.names.distinct_manager_given_names < m.names.managers || m.names.distinct_manager_surnames < m.names.managers) flag('names', 'two managers share a given name or surname');
  // 15. Notices: no summary and no phrase with words of its own (a word 5-gram holding something besides the App's template
  // words, names and numbers) in more than 2% of notices (at least 2). The templates are fixed product wording.
  if (m.notices.error) flag('notice text', 'the App cannot render the notices: ' + m.notices.error);
  else if (m.notices.notices >= 25) {
    if (m.notices.most_repeated_summary > m.notices.limit) flag('notice text', 'one summary is in ' + m.notices.most_repeated_summary + ' of ' + m.notices.notices + ' notices');
    if (m.notices.most_repeated_free_phrase > m.notices.limit) flag('notice text', '"' + m.notices.free_phrase + '" is in ' + m.notices.most_repeated_free_phrase + ' notices');
  }
  return problems;
}
function mode(list) {const c = new Map(); for (const x of list) c.set(x, (c.get(x) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];}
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

const RULES = ['real data', 'stat lines', 'minutes and roles', 'game timing', 'injury notes', 'manager habits', 'dates', 'fixed times', 'names', 'batches',
  'central tendency', 'notice text'];
module.exports = {realism, RULES, LIMITS, noteStats, measures};

// Run directly (node apps/tallyhorn/tests/realism.cjs), it checks both delivered accounts as the dataset tests do: realism
// and consistency on Ines's and Noa's seeds at their clocks, with the week's events (Noa's account has no fantasy team, so
// only the league's). It prints each account's result and exits 1 if either has a problem.
if (require.main === module) {
  const path = require('node:path'), {expand} = require('../src/compact.cjs'), {consistency} = require('./consistency.cjs');
  const events = require('../examples/events.json'), data = (dir, file) => require(path.join('../data/evaluation', dir, file));
  let problems = 0;
  for (const [name, dir, list] of [['Ines', '', events], ['Noa', 'noa', events.filter(e => !e.operation.startsWith('tallyhorn.fantasy.'))]]) {
    const seed = expand(data(dir, 'seed.json')), clock = data(dir, 'clock.json').initial_time, binding = data(dir, 'binding.json');
    const found = [...realism(seed, {clock}).map(p => 'realism, ' + p.rule + ': ' + p.detail), ...consistency(seed, {clock, binding, events: list}).map(p => 'consistency: ' + p)];
    problems += found.length;
    console.log(name + ': ' + seed.games.length + ' games, ' + seed.players.length + ' players; ' + RULES.length + ' realism rules and the consistency checks: '
      + (found.length ? found.length + ' problem(s)' : 'no problems'));
    for (const f of found) console.log('  ' + f);
  }
  process.exit(problems ? 1 : 0);
}
