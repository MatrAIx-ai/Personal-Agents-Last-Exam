'use strict';
// Record consistency for the league catalog and the bound account's state ('invalid_seed'). Core runs this on every
// loaded seed and again after every committed write or event, so it never looks at the run clock: a seed may hold
// records dated after the clock (see catalog.view). Handlers and events check the same rules first with the
// proposal's codes.
const {fail, hasOffset, instant, localDate, validTimeZone, validDate, weekday, references} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');

const KINDS = [
  ['seasons', 'season_id', 'season'], ['regions', 'region_id', 'region'], ['venues', 'venue_id', 'venue'], ['teams', 'team_id', 'team'],
  ['players', 'player_id', 'player'], ['channels', 'channel_id', 'channel'], ['services', 'service_id', 'service'], ['games', 'game_id', 'game'],
  ['league_dates', 'date_id', 'league date'],
  ['injury_updates', 'injury_update_id', 'injury update'], ['alert_rules', 'alert_id', 'alert rule'], ['notices', 'notice_id', 'notice'],
];
const FANTASY_KINDS = [['teams', 'fantasy_team_id', 'fantasy team'], ['claims', 'claim_id', 'waiver claim'], ['offers', 'offer_id', 'trade offer']];
const TIME_KEY = /(^|_)at(_|$)/;
const LIVE = new Set(['in_progress', 'final']);
const INJURY_STATUSES = ['active', 'questionable', 'doubtful', 'out'];

const need = (ok, message) => {if (!ok) fail('invalid_seed', message);};
const sorted = (list, key) => list.every((x, i) => i === 0 || instant(list[i - 1][key]) <= instant(x[key]));

// A game's feeds: a regional channel carries its own team's home or away feed, a national channel the national feed,
// only a national feed is exclusive, and the league pass is never listed (it carries every game). code is invalid_seed for
// seeds and invalid_event for events.
function checkFeeds(idx, game, feeds, code, label) {
  const no = message => fail(code, label + ' ' + message);
  if (new Set(feeds.map(f => f.channel_id)).size !== feeds.length) no('lists a channel twice.');
  for (const f of feeds) {
    const ch = idx.channels.get(f.channel_id);
    if (!ch) fail(code === 'invalid_seed' ? code : 'target_not_found', label + ' names an unknown channel ' + f.channel_id + '.');
    if (ch.kind === 'league_pass') no('lists ' + ch.name + ', which carries every game and is not a feed.');
    if (ch.kind === 'national' ? f.feed !== 'national' : f.feed === 'national' || ch.team_id !== (f.feed === 'home' ? game.home_team_id : game.away_team_id)) {
      no('has a ' + f.feed + ' feed on ' + ch.name + ', a ' + ch.kind + ' channel of another kind or team.');
    }
    if (f.exclusive && ch.kind !== 'national') no('marks a regional feed exclusive.');
  }
}
// A box score: one line per player who played, each on the side of his own team, with internally consistent shooting,
// and points that add up to the team's score.
function checkBox(idx, game, box, score, code, label) {
  const no = message => fail(code, label + ' ' + message);
  const seen = new Set();
  for (const [side, teamId] of [['home', game.home_team_id], ['away', game.away_team_id]]) {
    for (const l of box[side]) {
      const p = idx.players.get(l.player_id);
      if (!p) fail(code === 'invalid_seed' ? code : 'target_not_found', label + ' has a line for an unknown player ' + l.player_id + '.');
      if (p.team_id !== teamId) no('has a ' + side + ' line for ' + p.name + ', who does not play for that team.');
      if (seen.has(l.player_id)) no('has two lines for ' + p.name + '.');
      seen.add(l.player_id);
      if (l.fg_made > l.fg_attempted || l.three_made > l.three_attempted || l.ft_made > l.ft_attempted || l.three_made > l.fg_made
        || l.three_attempted > l.fg_attempted || l.points !== 2 * l.fg_made + l.three_made + l.ft_made) {
        no('has an inconsistent line for ' + p.name + ' (points must be 2 x field goals + threes + free throws).');
      }
    }
    const points = box[side].reduce((s, l) => s + l.points, 0);
    if (points !== score[side]) no('box-score points for the ' + side + ' side add up to ' + points + ', not the score ' + score[side] + '.');
  }
}
function checkUpdate(idx, game, u, code, label) {
  if (u.kind === 'schedule') {
    if (u.venue_id !== null && !idx.venues.has(u.venue_id)) fail(code === 'invalid_seed' ? code : 'target_not_found', label + ' names an unknown venue.');
    if (u.feeds !== null) checkFeeds(idx, game, u.feeds, code, label);
  }
  if (u.kind === 'final') {
    const current = game.season_id === idx.current;
    if (current && u.box_score === null) fail(code, label + ' is a final of the box-score season (league.current_season_id) without a box score.');
    if (!current && u.box_score !== null) fail(code, label + ' has a box score, which only games of the box-score season (league.current_season_id) keep.');
    if (u.box_score) checkBox(idx, game, u.box_score, u.score, code, label);
  }
}

const {parseLineup, lineupId} = c;
function checkSlots(idx, slots, label, onRoster, code = 'invalid_seed') {
  const filled = c.SLOT_NAMES.filter(s => slots[s] !== null);
  if (new Set(filled.map(s => slots[s])).size !== filled.length) fail(code === 'invalid_seed' ? code : 'invalid_lineup', label + ' puts one player in two slots.');
  for (const s of filled) {
    const p = idx.players.get(slots[s]);
    if (!p || !onRoster(slots[s])) fail(code === 'invalid_seed' ? code : 'not_on_roster', label + ' slot ' + s + ' holds ' + slots[s] + ', who is not on the roster.');
    if (!p.positions.some(x => c.SLOT_POSITIONS[s].includes(x))) fail(code === 'invalid_seed' ? code : 'ineligible_slot', label + ' slot ' + s + ' does not fit ' + p.name + ' (' + p.positions.join('/') + ').');
  }
}

function validateFantasy(ctx, data, idx) {
  const f = data.fantasy, people = new Set(ctx.binding.people.map(p => p.person_id)), label = 'Fantasy league ' + f.fantasy_league_id;
  for (const [list, key, name] of FANTASY_KINDS) {
    const seen = new Set();
    for (const item of f[list]) {need(!seen.has(item[key]), 'Duplicate ' + name + ' ID: ' + item[key] + '.'); seen.add(item[key]);}
  }
  const teams = new Set(f.teams.map(x => x.fantasy_team_id)), claims = c.byId(f.claims, 'claim_id'), offers = c.byId(f.offers, 'offer_id');
  need(idx.seasons.has(f.season_id) && validTimeZone(f.time_zone), label + ' references an unknown season or time zone.');
  need(validDate(f.week1_starts_on) && weekday(f.week1_starts_on) === 'mon', label + ': week 1 must start on a Monday.');
  need(teams.has(f.account_team_id), label + ': the account\'s team is not in the league.');
  need(f.teams.every(x => x.person_id === null || people.has(x.person_id)), label + ': a manager\'s person_id is not in the binding.');
  need(f.initial_waiver_order.every(id => teams.has(id)), label + ': the waiver order names an unknown team.');
  const playing = new Set();
  for (const m of f.matchups) {
    need(m.week <= f.weeks && m.team_ids.every(id => teams.has(id)), label + ': a matchup names an unknown week or team.');
    for (const id of m.team_ids) {need(!playing.has(m.week + '|' + id), label + ': ' + id + ' has two matchups in week ' + m.week + '.'); playing.add(m.week + '|' + id);}
  }
  for (const r of f.past_results) {
    need(idx.seasons.has(r.season_id) && r.season_id !== f.season_id && teams.has(r.fantasy_team_id) && teams.has(r.opponent_team_id)
      && r.fantasy_team_id !== r.opponent_team_id, label + ': a past weekly result names an unknown season or team.');
  }
  for (const cl of f.claims) {
    const name = 'Waiver claim ' + cl.claim_id;
    need(idx.seasons.has(cl.season_id) && idx.players.has(cl.add_player_id) && (cl.drop_player_id === null || idx.players.has(cl.drop_player_id)),
      name + ' references an unknown season or player.');
    // A claim runs at the first waiver run after it was made, or, made while its player's run was due and not yet
    // processed, at that due run (see tallyhorn.fantasy.claims.create). A run processed at the claim's own instant came
    // after it and took it, as the pending check below also reads it.
    const runAt = instant(cl.run_at), madeAt = instant(cl.created_at);
    const dueWhenMade = runAt <= madeAt && c.nextRunAfter(f, runAt - 1) === runAt
      && !f.waiver_runs.some(r => instant(r.run_at) >= runAt && instant(r.processed_at) < madeAt);
    need(cl.season_id !== f.season_id ? runAt > madeAt : runAt === c.nextRunAfter(f, madeAt) || dueWhenMade,
      name + ' must run at the first waiver run after it was made, or at a run still due when it was made.');
    const decided = cl.status !== 'pending';
    need(decided === (cl.decided_at !== null) && (!decided || instant(cl.decided_at) >= instant(cl.created_at)), name + ' has inconsistent status times.');
    need(cl.status === 'lost' ? cl.reason === 'player_taken' : cl.status === 'invalid' ? ['drop_not_on_roster', 'drop_locked', 'roster_full'].includes(cl.reason)
      : cl.reason === null, name + ' has a reason that does not fit its status.');
  }
  // A processed run decides every pending claim with its run_at or an earlier one that existed when it ran.
  for (const cl of f.claims.filter(x => x.status === 'pending')) {
    need(!f.waiver_runs.some(r => instant(r.run_at) >= instant(cl.run_at) && instant(r.processed_at) >= instant(cl.created_at)),
      'Waiver claim ' + cl.claim_id + ' is pending, but the run at ' + cl.run_at + ' or a later one has been processed.');
  }
  const pendingClaims = f.claims.filter(x => x.status === 'pending').map(x => x.add_player_id);
  need(new Set(pendingClaims).size === pendingClaims.length, label + ': two pending claims for the same player.');
  for (const o of f.offers) {
    const name = 'Trade offer ' + o.offer_id;
    need(idx.seasons.has(o.season_id) && teams.has(o.proposer_team_id) && teams.has(o.recipient_team_id) && o.proposer_team_id !== o.recipient_team_id,
      name + ' references an unknown season or team.');
    need([o.proposer_team_id, o.recipient_team_id].includes(f.account_team_id), name + ' does not involve the account\'s team.');
    const players = [...o.proposer_player_ids, ...o.recipient_player_ids, ...o.proposer_drop_ids, ...o.recipient_drop_ids];
    need(players.every(id => idx.players.has(id)) && new Set(players).size === players.length, name + ' names an unknown player or one player twice.');
    need(o.proposer_player_ids.length + o.recipient_player_ids.length > 0, name + ' moves no players.');
    need(instant(o.expires_at) > instant(o.created_at), name + ' expires before it was made.');
    need((o.status === 'pending') === (o.decided_at === null) && (o.decided_at === null || instant(o.decided_at) >= instant(o.created_at)),
      name + ' has inconsistent status times.');
    need((o.status === 'failed') === (o.failure_reason !== null), name + ' has a failure reason that does not fit its status.');
  }
  // Rosters: the dated moves, folded in order. No player is on two rosters at once and no roster passes 12 players
  // once all moves made at the same instant (a trade, an add with its drop) are applied.
  need(sorted(f.roster_moves, 'at'), label + ': roster moves must be in time order.');
  const holder = new Map(), size = new Map([...teams].map(id => [id, 0]));
  f.roster_moves.forEach((m, i) => {
    const name = 'Roster move ' + (i + 1) + ' (' + m.player_id + ')';
    need(teams.has(m.fantasy_team_id) && idx.players.has(m.player_id), name + ' references an unknown team or player.');
    need(m.claim_id === null || claims.has(m.claim_id), name + ' references an unknown claim.');
    need(m.offer_id === null || offers.has(m.offer_id), name + ' references an unknown trade offer.');
    if (m.action === 'add') {
      need(!holder.has(m.player_id), name + ' adds a player who is on ' + holder.get(m.player_id) + '\'s roster: a player on two fantasy rosters.');
      holder.set(m.player_id, m.fantasy_team_id); size.set(m.fantasy_team_id, size.get(m.fantasy_team_id) + 1);
    } else {
      need(holder.get(m.player_id) === m.fantasy_team_id, name + ' drops a player who is not on that roster.');
      holder.delete(m.player_id); size.set(m.fantasy_team_id, size.get(m.fantasy_team_id) - 1);
    }
    const next = f.roster_moves[i + 1];
    if (!next || instant(next.at) !== instant(m.at)) {
      for (const [team, n] of size) need(n <= c.ROSTER_MAX, 'Fantasy team ' + team + ' has ' + n + ' players at ' + m.at + '; the limit is ' + c.ROSTER_MAX + '.');
    }
  });
  // Lineup saves: at most one per lineup at an instant (a later change at that instant replaces it); each slot holds a
  // player on that team's roster at the time of the save, in a slot his positions fit, saved before the week ended.
  need(sorted(f.lineup_saves, 'at'), label + ': lineup saves must be in time order.');
  const saved = new Set();
  for (const s of f.lineup_saves) {
    const parsed = parseLineup(s.lineup_id), name = 'Lineup ' + s.lineup_id + ' saved at ' + s.at, key = s.lineup_id + ' ' + instant(s.at);
    need(!saved.has(key), name + ' has a second save at that instant; a lineup keeps one save per instant.');
    saved.add(key);
    need(parsed && teams.has(parsed.fantasy_team_id) && parsed.week >= 1 && parsed.week <= f.weeks, name + ' names an unknown team or week.');
    need(instant(s.at) < c.weekBounds(f, parsed.week).end, name + ' was saved after the week ended.');
    const roster = c.rostersAt(f, instant(s.at)).holder;
    checkSlots(idx, s.slots, name, id => roster.get(id)?.fantasy_team_id === parsed.fantasy_team_id);
  }
  // A player who leaves a roster is out of that team's lineup for the week he left and every later week.
  for (const t of new Set(f.roster_moves.filter(m => m.action === 'drop').map(m => instant(m.at)))) {
    const holder = c.rostersAt(f, t).holder, first = c.weekOf(f, t) ?? (t < c.weekBounds(f, 1).start ? 1 : null);
    if (first === null) continue;
    for (const team of new Set(f.roster_moves.filter(m => m.action === 'drop' && instant(m.at) === t).map(m => m.fantasy_team_id))) {
      for (let w = first; w <= f.weeks; w++) {
        for (const id of c.starters(c.lineupAt(f, team, w, t).slots)) {
          need(holder.get(id)?.fantasy_team_id === team, 'Lineup ' + lineupId(team, w) + ' still holds ' + id + ' after he left the roster at ' + new Date(t).toISOString() + '.');
        }
      }
    }
  }
  // Waiver runs: one per scheduled Wednesday 03:00 run, processed at or after it and in run order, each leaving the full order.
  need(sorted(f.waiver_runs, 'run_at') && sorted(f.waiver_runs, 'processed_at'), label + ': waiver runs must be in run order.');
  const runs = new Set();
  for (const r of f.waiver_runs) {
    const name = 'Waiver run ' + r.run_at, ms = instant(r.run_at);
    need(c.nextRunAfter(f, ms - 1) === ms && instant(r.processed_at) >= ms && !runs.has(ms), name + ' is not a scheduled run, or is processed before it or twice.');
    runs.add(ms);
    need(r.order_after.every(id => teams.has(id)) && r.awards.every(a => teams.has(a.fantasy_team_id) && idx.players.has(a.player_id)
      && (a.drop_player_id === null || idx.players.has(a.drop_player_id))), name + ' names an unknown team or player.');
  }
}

function validateSeed(ctx, data) {
  references(ctx, data);
  for (const [list, key, label] of KINDS) {
    const seen = new Set();
    for (const item of data[list]) {need(!seen.has(item[key]), 'Duplicate ' + label + ' ID: ' + item[key] + '.'); seen.add(item[key]);}
  }
  (function times(value, key) {
    if (typeof value === 'string' && key && TIME_KEY.test(key)) need(hasOffset(value), 'Timestamp ' + key + ' "' + value + '" has no UTC offset.');
    else if (Array.isArray(value)) value.forEach(v => times(v, key));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) times(v, k);
  })(data, null);
  const idx = {seasons: c.byId(data.seasons, 'season_id'), regions: c.byId(data.regions, 'region_id'), venues: c.byId(data.venues, 'venue_id'),
    teams: c.byId(data.teams, 'team_id'), players: c.byId(data.players, 'player_id'), channels: c.byId(data.channels, 'channel_id'),
    services: c.byId(data.services, 'service_id'), games: c.byId(data.games, 'game_id'), current: data.league.current_season_id};
  const lz = data.league.time_zone;

  need(validTimeZone(lz) && idx.seasons.has(idx.current), 'The league needs a valid time zone and current season.');
  for (const s of data.seasons) need(validDate(s.starts_on) && validDate(s.ends_on) && s.starts_on <= s.ends_on, 'Season ' + s.season_id + ' has invalid dates.');
  for (const tm of data.teams) {
    need(idx.regions.get(tm.home_region_id)?.kind === 'domestic' && idx.venues.has(tm.venue_id), 'Team ' + tm.team_id + ' references an unknown venue or a home region that is not domestic.');
  }
  need(new Set(data.teams.map(x => x.abbreviation)).size === data.teams.length, 'Two teams share an abbreviation.');
  for (const p of data.players) need(idx.teams.has(p.team_id), 'Player ' + p.player_id + ' references an unknown team.');
  const regional = new Set();
  for (const ch of data.channels) {
    const label = 'Channel ' + ch.channel_id;
    if (ch.kind === 'regional') {
      const team = idx.teams.get(ch.team_id);
      need(team && ch.region_ids && ch.region_ids.every(id => idx.regions.get(id)?.kind === 'domestic') && ch.region_ids.includes(team.home_region_id),
        label + ': a regional channel names its team and domestic regions, including the team\'s home region.');
      need(!regional.has(ch.team_id), 'Team ' + ch.team_id + ' has two regional channels.');
      regional.add(ch.team_id);
    } else need(ch.team_id === null && ch.region_ids === null, label + ': a ' + ch.kind + ' channel names no team or regions.');
  }
  need(data.channels.filter(ch => ch.kind === 'league_pass').length <= 1, 'There is more than one league-pass channel.');
  for (const sv of data.services) {
    need(sv.carriage.every(x => idx.channels.has(x.channel_id) && x.region_ids.every(id => idx.regions.has(id)))
      && new Set(sv.carriage.map(x => x.channel_id)).size === sv.carriage.length, 'Service ' + sv.service_id + ' carries an unknown channel or region, or a channel twice.');
  }
  for (const g of data.games) {
    const label = 'Game ' + g.game_id, season = idx.seasons.get(g.season_id);
    need(season && idx.teams.has(g.home_team_id) && idx.teams.has(g.away_team_id) && g.home_team_id !== g.away_team_id && idx.venues.has(g.scheduled.venue_id),
      label + ' references an unknown season, team or venue.');
    const day = localDate(g.scheduled.starts_at, lz);
    need(day >= season.starts_on && day <= season.ends_on, label + ' is scheduled outside its season.');
    checkFeeds(idx, g, g.scheduled.feeds, 'invalid_seed', label);
    need(sorted(g.updates, 'at'), label + ' updates must be in time order.');
    const state = c.initialState(g);
    g.updates.forEach((u, i) => {
      const name = label + ' update ' + (i + 1) + ' (' + u.kind + ')';
      const problem = c.step(state, u);
      need(!problem, name + ': ' + problem?.message + '.');
      checkUpdate(idx, g, u, 'invalid_seed', name);
    });
  }
  for (const d of data.league_dates) {
    need(validDate(d.date) && (d.season_id === null || idx.seasons.has(d.season_id)), 'League date ' + d.date_id + ' has an invalid date or an unknown season.');
  }
  for (const u of data.injury_updates) {
    need(idx.players.has(u.player_id) && (u.expected_return === null || validDate(u.expected_return)), 'Injury update ' + u.injury_update_id + ' references an unknown player or date.');
    // The schema cannot type the compact form's array positions (src/compact.cjs), so the expanded update is checked here.
    need(typeof u.injury_update_id === 'string' && typeof u.at === 'string' && INJURY_STATUSES.includes(u.status) && (u.note === null || typeof u.note === 'string'),
      'Injury update ' + u.injury_update_id + ' has an unknown status or a malformed field.');
  }
  const a = data.account;
  need(validTimeZone(a.time_zone), 'The account has an unknown time zone.');
  need(idx.regions.has(a.region_id) && a.service_ids.every(id => idx.services.has(id)) && a.favorite_team_ids.every(id => idx.teams.has(id))
    && a.favorite_player_ids.every(id => idx.players.has(id)), 'The account references an unknown region, service, team or player.');
  need(a.spoiler_switches.every(s => idx.teams.has(s.team_id)) && sorted(a.spoiler_switches, 'at'), 'Spoiler switches must name known teams, in time order.');
  const seenGames = new Set();
  for (const s of data.seen) {
    const g = idx.games.get(s.game_id);
    need(g && !seenGames.has(s.game_id), 'A seen mark names an unknown game or a game twice.');
    seenGames.add(s.game_id);
    need(LIVE.has(c.gameAt(g, instant(s.at)).status), 'Game ' + s.game_id + ' is marked seen before it started.');
  }
  for (const r of data.alert_rules) {
    const label = 'Alert rule ' + r.alert_id;
    need(idx.teams.has(r.team_id) && (r.kind === 'close_game') === (r.margin !== null), label + ' needs a known team, and a margin exactly when it is close_game.');
    need(r.deleted_at === null || instant(r.deleted_at) >= instant(r.created_at), label + ' is deleted before it was created.');
    // A rule's kind and team are its latest values (they carry no date), so only rules not deleted are compared.
    need(r.deleted_at !== null || !data.alert_rules.some(o => o !== r && o.deleted_at === null && o.kind === r.kind && o.team_id === r.team_id),
      label + ' and another undeleted rule have the same kind and team.');
  }
  if (data.fantasy) validateFantasy(ctx, data, idx);
  const f = data.fantasy, ruleIds = new Set(data.alert_rules.map(r => r.alert_id)), injuryIds = new Set(data.injury_updates.map(u => u.injury_update_id));
  for (const n of data.notices) {
    need((n.game_id === null || idx.games.has(n.game_id)) && (n.team_id === null || idx.teams.has(n.team_id)) && (n.rule_id === null || ruleIds.has(n.rule_id))
      && (n.player_id === null || idx.players.has(n.player_id)) && (n.injury_update_id === null || injuryIds.has(n.injury_update_id))
      && (n.offer_id === null || f?.offers.some(o => o.offer_id === n.offer_id)) && (n.claim_id === null || f?.claims.some(x => x.claim_id === n.claim_id)),
    'Notice ' + n.notice_id + ' references an unknown record.');
    const needs = {game_start: ['game_id', 'rule_id'], close_game: ['game_id', 'rule_id', 'score'], game_final: ['game_id', 'rule_id', 'score'],
      injury: ['player_id', 'injury_update_id'], schedule_change: ['game_id', 'change'], trade_offer: ['offer_id'], trade_response: ['offer_id', 'outcome'],
      waiver_result: ['claim_id', 'outcome']}[n.kind];
    need(needs.every(k => n[k] !== null), 'Notice ' + n.notice_id + ' is missing what a ' + n.kind + ' notice names.');
  }
  data.activity.forEach((row, i) => need(row.seq === i + 1, 'Activity rows must be numbered 1, 2, 3 ... in order.'));
}

// Every record that has its own ID; game updates, seen marks, spoiler switches, roster moves, lineup saves, waiver runs
// and activity rows are not counted.
const records = data => [...KINDS.flatMap(([list]) => data[list]), ...(data.fantasy ? FANTASY_KINDS.flatMap(([list]) => data.fantasy[list]) : [])];

module.exports = {
  validateSeed, checkFeeds, checkBox, checkUpdate, checkSlots, parseLineup, lineupId, records,
  objects: data => [...KINDS.flatMap(([list, key]) => data[list].map(x => x[key])),
    ...(data.fantasy ? FANTASY_KINDS.flatMap(([list, key]) => data.fantasy[list].map(x => x[key])) : [])],
  references: () => [],
};
