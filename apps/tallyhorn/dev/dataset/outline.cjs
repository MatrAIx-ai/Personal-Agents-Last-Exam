'use strict';
// The 2026-27 fantasy outline: what each manager does from the draft on 14 October to the dataset clock, as timeline
// items for the replay in dev/build-dataset.cjs. Ines's actions go through the App's tools, other managers' answers
// and the waiver runs through its events, and what other managers do on their own (drops, adds, trades among
// themselves, lineups) is written directly with the App's roster helper, which also clears departing players from
// their lineups. Choices that depend on the state at the time (the weakest player to drop, the best free agent, the
// best lineup) are made when the item runs.
const {rng, at, addDays, zonedInstant, zonedTime, localDate} = require('./util.cjs');
const F = require('./fantasy.cjs');
const c = require('../../src/catalog.cjs');
const fx = require('../../src/fantasy.cjs');

const {T, CT, PT, value} = F;

function outline2026({seed, players, profiles, fixture, statusOf}) {
  const r = rng(seed), byId = new Map(players.map(p => [p.player_id, p])), items = [], picked = {};
  const fixtureRosters = new Map(F.TEAMS.map(t => [t, []]));
  for (const [id, h] of c.rostersAt(fixture.fantasy, Date.parse('2026-11-30T12:00:00-08:00')).holder) fixtureRosters.get(h.fantasy_team_id.slice(3)).push(id);
  // Players the outline moves itself, and players no generic move may touch.
  const SCRIPTED = {rafe: 'pl-rafe-castellan', anton: 'pl-anton-reyes', casimir: 'pl-casimir-lund', p0141: 'pl-0141', p0418: 'pl-0418'};
  const keepFree = new Set(['pl-rafe-castellan', 'pl-0105', 'pl-0174']);
  const protectedIds = new Set([...[...fixtureRosters.values()].flat(), ...Object.values(SCRIPTED), ...keepFree]);
  const val = id => value(profiles.get(id));
  const fixtureNames = new Set(fixture.players.map(p => p.player_id));
  // Ines's three draft picks who leave her roster: generated players, a bench piece and two rotation players.
  const generated = players.filter(p => !fixtureNames.has(p.player_id));
  const byRole = role => generated.filter(p => profiles.get(p.player_id).role === role).map(p => p.player_id).sort((a, b) => val(b) - val(a));
  const D1 = byRole('bench')[0], D2 = byRole('rotation')[1], D3 = byRole('rotation')[0];
  const E1 = byRole('rotation')[2], E2 = byRole('bench')[1];
  const draftTargets = {
    'alder-street': [...fixtureRosters.get('alder-street').filter(id => ![SCRIPTED.rafe, SCRIPTED.anton, SCRIPTED.casimir].includes(id)), D1, D2, D3],
    'glass-cleaners': [...fixtureRosters.get('glass-cleaners'), E1, E2],
    'mudlarks': [...fixtureRosters.get('mudlarks'), SCRIPTED.p0418, SCRIPTED.anton], 'fen-road': [...fixtureRosters.get('fen-road'), SCRIPTED.casimir],
    'backboard': [...fixtureRosters.get('backboard'), SCRIPTED.p0141], 'third-quarter': fixtureRosters.get('third-quarter'),
    'tidewater': fixtureRosters.get('tidewater').filter(id => id !== SCRIPTED.p0141), 'zone-defense': fixtureRosters.get('zone-defense'),
  };
  for (const t of Object.keys(draftTargets)) draftTargets[t] = [...new Set(draftTargets[t])];
  const reserved = new Set([...Object.values(draftTargets).flat(), ...keepFree]);
  const noTouch = new Set([...protectedIds, D1, D2, D3, E1, E2]);
  const item = (time, type, extra) => items.push({at: time, type, order: items.length, ...extra});

  // ---- The draft: a twelve-round snake, about a minute and a half per pick ----
  item(at('2026-10-14', '19:00', CT), 'inject', {fn: data => {
    const pool = players.map(p => p.player_id).filter(id => !reserved.has(id)).sort((a, b) => val(b) - val(a));
    const taken = new Set(), have = new Map(F.TEAMS.map(t => [t, []]));
    let ms = zonedInstant('2026-10-14', '19:00', CT);
    for (let round = 0; round < 12; round++) {
      const order = round % 2 ? [...F.DRAFT_ORDER].reverse() : F.DRAFT_ORDER;
      for (const team of order) {
        const left = draftTargets[team].filter(id => !taken.has(id)), picksLeft = 12 - have.get(team).length;
        const bestPool = pool.find(id => !taken.has(id));
        const id = left.length >= picksLeft || !bestPool || (left.length && val(left.sort((a, b) => val(b) - val(a))[0]) >= val(bestPool)) ? left[0] : bestPool;
        taken.add(id); have.get(team).push(id);
        ms += (40 + Math.floor(r.next() * 70)) * 1000;
        data.fantasy.roster_moves.push({at: zonedTime(ms, CT), fantasy_team_id: T(team), player_id: id, action: 'add', via: 'draft', claim_id: null, offer_id: null,
          request_id: null, event_id: null});
      }
    }
  }});

  // ---- Helpers for moves made when the item runs ----
  const view = (data, time) => c.view(data, time);
  const rosterOf = (data, time, team) => fx.roster(view(data, time), T(team));
  const weakest = (data, time, team, avoid = []) => rosterOf(data, time, team).filter(id => !noTouch.has(id) && !avoid.includes(id)).sort((a, b) => val(a) - val(b))[0];
  const freeAgents = (data, time) => {
    const v = view(data, time);
    return players.map(p => p.player_id).filter(id => c.playerFantasy(v, id).status === 'free_agent' && !keepFree.has(id) && !protectedIds.has(id)).sort((a, b) => val(b) - val(a));
  };
  const move = (data, time, moves) => fx.moveRoster(data, Date.parse(time), time, moves, {});
  const drop = (time, team, key, choose) => item(time, 'inject', {fn: data => {
    const id = choose ? choose(data, time) : weakest(data, time, team);
    picked[key] = id;
    move(data, time, [{fantasy_team_id: T(team), player_id: id, action: 'drop', via: 'free_agent'}]);
  }});
  const addFree = (time, team) => item(time, 'inject', {fn: data => {
    const id = freeAgents(data, time).find(x => byId.get(x)) ;
    if (rosterOf(data, time, team).length < 12 && id) move(data, time, [{fantasy_team_id: T(team), player_id: id, action: 'add', via: 'free_agent'}]);
  }});
  const trade = (time, a, b, count) => item(time, 'inject', {fn: data => {
    const pick = team => rosterOf(data, time, team).filter(id => !noTouch.has(id)).sort((x, y) => val(x) - val(y)).slice(2, 2 + count);
    const ga = pick(a), gb = pick(b), via = 'trade';
    picked['gave-' + a] = ga; picked['gave-' + b] = gb;
    move(data, time, [...ga.map(id => ({fantasy_team_id: T(a), player_id: id, action: 'drop', via})), ...gb.map(id => ({fantasy_team_id: T(b), player_id: id, action: 'drop', via})),
      ...ga.map(id => ({fantasy_team_id: T(b), player_id: id, action: 'add', via})), ...gb.map(id => ({fantasy_team_id: T(a), player_id: id, action: 'add', via}))]);
  }});
  // A waiver run with the other managers' claims, worked out when it runs. The scripted claims decide the run; the other
  // managers add claims that do not win, drawn from their waiver habits (F.HABITS[team].waivers): a claim for a player a
  // team higher in the order takes, a claim naming a drop player the team has since traded away, or a claim with no drop
  // from a full roster. Each is simulated with Tallyhorn's own run (fx.runWaivers) and kept only if the run's awards stay
  // the same. claimLog records every other manager's claim with its outcome, for the build summary.
  const claimLog = [];
  const simulate = (v, list, runMs) => {
    const own = v.fantasy.account_team_id;
    const mine = v.claims.filter(x => x.status === 'pending' && Date.parse(x.run_at) <= runMs)
      .map(x => ({team: own, claim_id: x.claim_id, rank: x.rank, order: Date.parse(x.created_at), add_player_id: x.add_player_id, drop_player_id: x.drop_player_id}));
    const others = list.map((x, i) => ({team: x.team_id, claim_id: null, rank: x.rank, order: i, add_player_id: x.add_player_id, drop_player_id: x.drop_player_id}));
    const res = fx.runWaivers(v, [...mine, ...others], runMs);
    return {awards: JSON.stringify(res.awards), outcomes: others.map(x => res.decided.get(x))};
  };
  const otherClaims = (data, time, date, scripted) => {
    const rr = rng(Number(date.replace(/-/g, '')) * 7 + 11), v = view(data, time), runMs = zonedInstant(date, '03:00', CT), base = simulate(v, scripted, runMs).awards;
    const onWaivers = players.map(p => p.player_id).filter(id => {const f = c.playerFantasy(v, id); return f.status === 'waivers' && Date.parse(f.waiver_run_at) <= runMs;});
    const targets = [...new Set([...scripted.map(x => x.add_player_id), ...onWaivers])], keen = Object.keys(F.HABITS).map(t => [t, F.HABITS[t].waivers]);
    const accepted = [...scripted], want = rr.int(3, 4);
    for (let tries = 0, added = 0; tries < 80 && added < want; tries++) {
      // Most claims chase the players other teams want too; a few go after anyone on waivers.
      const team = rr.weighted(keen), add = scripted.length && rr.chance(0.75) ? rr.pick(scripted).add_player_id : rr.pick(targets), roster = rosterOf(data, time, team);
      if (roster.includes(add) || accepted.some(x => x.team_id === T(team) && x.add_player_id === add)) continue;
      const kind = rr.weighted([['usual', 8], ['gone', 2], ['nodrop', 1]]), gone = (picked['gave-' + team] || []).filter(id => !roster.includes(id));
      if (kind === 'gone' && !gone.length) continue;
      const drop = kind === 'gone' ? rr.pick(gone) : kind === 'nodrop' ? null : (roster.length >= 12 ? weakest(data, time, team) : null);
      const claim = {team_id: T(team), rank: 1 + accepted.filter(x => x.team_id === T(team)).length, add_player_id: add, drop_player_id: drop};
      if (simulate(v, [...accepted, claim], runMs).awards !== base) continue;
      accepted.push(claim); added++;
    }
    const outcomes = simulate(v, accepted, runMs).outcomes;
    outcomes.forEach((o, i) => claimLog.push({run: date, team: accepted[i].team_id, scripted: i < scripted.length, status: o.status, reason: o.reason}));
    return {accepted, outcomes};
  };
  // Each run's event exactly as replayed, with every other manager's claim and its outcome (written to
  // data/evaluation/waiver-runs.json by dev/build-dataset.cjs).
  const runLog = [];
  const run = (date, minute, claims) => {
    const runAt = zonedTime(zonedInstant(date, '03:00', CT), CT), time = at(date, '03:0' + minute, CT, r.int(0, 59));
    item(time, 'event', {event: data => {
      // A manager names as drop his weakest player whose week has not started (a locked starter cannot be dropped).
      const lockedAtRun = team => {const v = view(data, time); return rosterOf(data, time, team).filter(id => fx.lockedStarter(v, T(team), id));};
      const {accepted, outcomes} = otherClaims(data, time, date, claims(data, time).map(([team, add, dropId]) => ({team_id: T(team), rank: 1, add_player_id: add,
        drop_player_id: dropId === undefined ? (rosterOf(data, time, team).length >= 12 ? weakest(data, time, team, lockedAtRun(team)) : null) : dropId})));
      const event = {event_id: 'mossgate-waivers-' + date, at: time, operation: 'tallyhorn.fantasy.waivers.process',
        payload: {fantasy_league_id: 'fl-mossgate', run_at: runAt, other_claims: accepted}};
      runLog.push({run_at: runAt, event: structuredClone(event), other_claim_outcomes: accepted.map((x, i) => ({...x, status: outcomes[i].status, reason: outcomes[i].reason}))});
      return event;
    }});
  };
  const ines = (time, name, args, after) => item(time, 'tool', {name, args, after});

  // ---- Lineups ----
  const lineupFor = (data, time, team, exclude) => {
    const roster = rosterOf(data, time, team).filter(id => !exclude.includes(id));
    // Ines never starts anyone listed questionable or worse; the others skip only players listed out.
    return F.bestLineup(roster, byId, profiles, id => statusOf(id, time), team === 'alder-street');
  };
  const weekStart = w => addDays('2026-10-19', (w - 1) * 7);
  for (const [team, habit] of Object.entries(F.HABITS)) {
    for (let w = 1; w <= 7; w++) {
      if (habit.weeks ? !habit.weeks.includes(w) : (w - 1) % habit.every) continue;
      const day = addDays(weekStart(w), habit.day), hour = r.int(habit.hours[0], habit.hours[1]);
      const time = at(day, String(hour).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), habit.tz, r.int(0, 59));
      if (Date.parse(time) >= Date.parse('2026-11-30T12:00:00-08:00')) continue;
      const fixed = team === 'glass-cleaners' && w === 7 ? fixture.fantasy.lineup_saves.find(s => s.lineup_id === 'lu-glass-cleaners-w07') : null;
      const saveAt = fixed ? fixed.at : time;
      item(saveAt, 'inject', {fn: data => {
        const slots = fixed ? {...fixed.slots} : lineupFor(data, saveAt, team, team === 'fen-road' && w === 4 ? [SCRIPTED.casimir] : []);
        require('../../src/domain-utils.cjs').insertByTime(data.fantasy.lineup_saves, {lineup_id: c.lineupId(T(team), w), at: saveAt, slots, request_id: null, event_id: null}, 'at');
      }});
      if (habit.extra && r.chance(habit.extra)) {
        const again = at(addDays(weekStart(w), r.int(1, 3)), String(r.int(9, 15)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), habit.tz, r.int(0, 59));
        if (Date.parse(again) < Date.parse('2026-11-30T12:00:00-08:00')) item(again, 'inject', {fn: data => {
          // A midweek tweak: only players whose week has not started can move, so the save keeps locked starters in place.
          const v = view(data, again), current = c.lineupAt(data.fantasy, T(team), w, Date.parse(again)).slots;
          const best = lineupFor(data, again, team, team === 'fen-road' && w === 4 ? [SCRIPTED.casimir] : []);
          const slots = Object.fromEntries(F.SLOTS.map(s => {
            const a = current[s], b = best[s], free = id => !id || !fx.lockOf(v, id, w).locked;
            return [s, free(a) && free(b) && !Object.values(current).includes(b) ? b : a];
          }));
          if (new Set(Object.values(slots).filter(Boolean)).size === Object.values(slots).filter(Boolean).length) {
            require('../../src/domain-utils.cjs').insertByTime(data.fantasy.lineup_saves, {lineup_id: c.lineupId(T(team), w), at: again, slots, request_id: null, event_id: null}, 'at');
          }
        }});
      }
    }
  }
  // Ines sets each week's lineup on Sunday evening, except week 6, which she leaves as week 5's. Weeks 5 and 7 are the
  // fixture's lineups; her three draft picks who leave stay on the bench.
  const inesLineup = (time, w, fixed) => ines(time, 'tallyhorn.fantasy.lineup.set', data => ({id: c.lineupId(T('alder-street'), w),
    patch: fixed ? {...fixed} : lineupFor(data, time, 'alder-street', [D1, D2, D3])}));
  const fixtureW07 = fixture.fantasy.lineup_saves.find(s => s.lineup_id === 'lu-alder-street-w07'), fixtureW05 = fixture.fantasy.lineup_saves.find(s => s.lineup_id === 'lu-alder-street-w05');
  inesLineup(at('2026-10-18', '20:31', PT, 14), 1);
  inesLineup(at('2026-10-25', '21:12', PT, 40), 2);
  inesLineup(at('2026-11-01', '19:56', PT, 8), 3);
  inesLineup(at('2026-11-08', '20:24', PT, 51), 4);
  inesLineup(fixtureW05.at, 5, fixtureW05.slots);
  inesLineup(fixtureW07.at, 7, fixtureW07.slots);

  // ---- Week 1: early drops, the first run ----
  drop(at('2026-10-18', '15:12', CT, 22), 'backboard', 'Y1');
  drop(at('2026-10-19', '08:40', CT, 5), 'fen-road', 'Y2');
  run('2026-10-21', 0, data => [['tidewater', picked.Y1], ['glass-cleaners', picked.Y1, null], ['third-quarter', picked.Y2, null], ['mudlarks', picked.Y2]]);
  addFree(at('2026-10-22', '11:05', CT, 31), 'backboard');
  addFree(at('2026-10-22', '18:47', CT, 3), 'fen-road');
  // ---- Week 2: Ines adds Rafe Castellan; Fen Road's claim wins ----
  drop(at('2026-10-25', '19:20', CT, 44), 'third-quarter', 'Y3');
  ines(at('2026-10-27', '21:14', PT, 2), 'tallyhorn.fantasy.roster.add', {player_id: SCRIPTED.rafe, drop_player_id: D1});
  run('2026-10-28', 1, () => [['fen-road', picked.Y3], ['glass-cleaners', picked.Y3, null]]);
  addFree(at('2026-10-29', '09:30', CT, 12), 'third-quarter');
  trade(at('2026-10-30', '14:22', CT, 40), 'backboard', 'third-quarter', 2);
  // ---- Week 3: Mudlarks drop Anton Reyes; Ines claims him and wins; Backboard wins too ----
  drop(at('2026-11-01', '10:22', CT, 18), 'mudlarks', 'anton', () => SCRIPTED.anton);
  ines(at('2026-11-02', '08:47', PT, 33), 'tallyhorn.fantasy.claims.create', {player_id: SCRIPTED.anton, drop_player_id: D2});
  drop(at('2026-11-02', '12:10', CT, 9), 'tidewater', 'Y4');
  trade(at('2026-11-03', '16:48', CT, 27), 'fen-road', 'tidewater', 1);
  run('2026-11-04', 0, () => [['glass-cleaners', SCRIPTED.anton, null], ['backboard', picked.Y4]]);
  addFree(at('2026-11-05', '10:15', CT, 46), 'mudlarks');
  addFree(at('2026-11-05', '20:02', CT, 25), 'tidewater');
  // ---- Week 4: Ines trades for Casimir Lund; Fen Road wins; Third Quarter's claim names a player it traded ----
  drop(at('2026-11-08', '16:05', CT, 37), 'zone-defense', 'Y5');
  drop(at('2026-11-09', '09:15', CT, 50), 'fen-road', 'Y6');
  ines(at('2026-11-09', '19:50', PT, 21), 'tallyhorn.fantasy.claims.create', data => ({player_id: picked.Y6, drop_player_id: D3}), (result, data) => {picked.cancel = result.receipt.object_id;});
  ines(at('2026-11-10', '07:31', PT, 4), 'tallyhorn.fantasy.claims.cancel', () => ({id: picked.cancel}));
  ines(at('2026-11-10', '20:31', PT, 48), 'tallyhorn.fantasy.trades.propose', {recipient_team_id: T('fen-road'), give_player_ids: [D3], get_player_ids: [SCRIPTED.casimir],
    note: 'Need a big who can play the four. Fair?'});
  run('2026-11-11', 1, () => [['third-quarter', picked.Y5, picked['gave-third-quarter'][0]], ['fen-road', picked.Y5]]);
  item(at('2026-11-11', '09:12', CT, 37), 'event', {event: {event_id: 'fen-road-accepts-1111', at: at('2026-11-11', '09:12', CT, 37), operation: 'tallyhorn.fantasy.trade_response',
    payload: {trade_ref: {proposer_team_id: T('alder-street'), recipient_team_id: T('fen-road'), player_ids: [SCRIPTED.casimir]}, response: 'accept', note: 'Done, good luck with him.'}}});
  trade(at('2026-11-12', '13:40', CT, 6), 'mudlarks', 'zone-defense', 1);
  addFree(at('2026-11-12', '17:25', CT, 55), 'fen-road');
  addFree(at('2026-11-13', '22:10', CT, 13), 'zone-defense');
  // ---- Week 5: Tidewater's offer, rejected; Mudlarks win ----
  drop(at('2026-11-15', '18:44', CT, 2), 'third-quarter', 'Y7');
  drop(at('2026-11-16', '07:55', CT, 28), 'glass-cleaners', 'E2', () => E2);
  item(at('2026-11-16', '14:05', CT, 11), 'event', {event: data => ({event_id: 'offer-to-tide-1116', at: at('2026-11-16', '14:05', CT, 11), operation: 'tallyhorn.fantasy.trade_offer',
    payload: {offer_id: 'to-tide-1116', proposer_team_id: T('tidewater'), recipient_team_id: T('alder-street'),
      proposer_player_ids: [rosterOf(data, at('2026-11-16', '14:05', CT, 11), 'tidewater').filter(id => !noTouch.has(id)).sort((a, b) => val(b) - val(a))[1]],
      recipient_player_ids: ['pl-niall-sorensen'], expires_at: at('2026-11-18', '14:05', CT, 11), note: 'Your Blazers forward for my wing?'}})});
  ines(at('2026-11-16', '19:40', PT, 9), 'tallyhorn.fantasy.trades.respond', {id: 'to-tide-1116', patch: {response: 'reject'}});
  run('2026-11-18', 0, () => [['mudlarks', picked.Y7]]);
  addFree(at('2026-11-19', '12:34', CT, 41), 'third-quarter');
  // ---- Week 6: Backboard drops Jory Pell; Ines's claim loses to Tidewater ----
  drop(at('2026-11-20', '08:12', CT, 0), 'backboard', 'p0141', () => SCRIPTED.p0141);
  ines(at('2026-11-21', '10:31', PT, 0), 'tallyhorn.fantasy.claims.create', {player_id: SCRIPTED.p0141, drop_player_id: SCRIPTED.casimir});
  trade(at('2026-11-22', '11:18', CT, 52), 'third-quarter', 'mudlarks', 1);
  run('2026-11-25', 0, data => [['tidewater', SCRIPTED.p0141]]);
  addFree(at('2026-11-27', '15:06', CT, 20), 'backboard');
  drop(at('2026-11-28', '11:42', CT, 0), 'mudlarks', 'p0418', () => SCRIPTED.p0418);
  ines(at('2026-11-29', '20:14', PT, 0), 'tallyhorn.fantasy.claims.create', {player_id: SCRIPTED.p0418, drop_player_id: SCRIPTED.casimir});
  return {items, D: [D1, D2, D3], E: [E1, E2], fixtureRosters, claimLog, runLog};
}

module.exports = {outline2026};
