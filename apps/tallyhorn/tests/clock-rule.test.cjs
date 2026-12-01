'use strict';
// The lesson-1 clock-rule matrices, kept apart from tests/business.test.cjs (which the public verifier runs) because
// each case runs every read tool four times on two seeds. npm test runs both files.
const test = require('node:test');
const assert = require('node:assert/strict');
const {ACCEPT, HIDDEN_GAME, LEAGUE_EVENTS, MONDAY_LATE, WAIVERS, WEDNESDAY_8AM, at, benched, binding, byId, byTime, claim, event, events, everyRead, fixture, seedValid, flipped, game, ids, inLineup, laterRun, laterSeed, lineup, minimal, move, noaBinding, noaSeed, notice, notices, offerOf, order, plugin, rosterIds, scenario, seededOffer, slotOf, through, toolReads, tools, unchanged, SAWBILLS_GAME, SATURDAY_GAME, MONDAY_EARLY, THURSDAY_LANTERNS, OFFER, W07, WEDNESDAY_NOON} = require('./scenario.cjs');

// ---- Lesson 1: a write or event at an earlier clock replaces a seeded later record with the same key ----
// Each case runs the same calls on two seeds that differ only in one later record (or one later run or decision).
// Before the call every read is identical; the calls return identical results; afterwards the stored data is identical
// (the later record was replaced) or differs only by that record where nothing collides. Only the diagnostics log
// counts what was replaced.
const laterOf = (fn, keep = null, log = null) => ({later: fn, keep, log});
const seen = (seed, game_id, time) => {seed.seen.push({game_id, at: time, request_id: null}); return seed;};
const OWN_OFFER = 'of-seeded';
const ownOffer = (seed, decided) => seededOffer(seed, OWN_OFFER, 'ft-alder-street', 'ft-glass-cleaners', ['pl-ezra-kallio'], ['pl-amari-lindqvist'], '2026-11-30T11:00:00-08:00', decided);
const LESSON1 = {
  'tallyhorn.account.update': {steps: f => [f.call('tallyhorn.account.update', {id: 'tallyhorn-ines', patch: {service_ids: ['sv-cordline']}})],
    ...laterOf(s => {s.account.spoiler_switches.push({team_id: 'tm-lanterns', enabled: true, at: '2026-12-02T10:00:00-08:00', request_id: null}); return s;},
      d => {d.account.spoiler_switches = d.account.spoiler_switches.filter(x => x.team_id !== 'tm-lanterns'); return d;})},
  'tallyhorn.spoilers.set': {steps: f => [f.call('tallyhorn.spoilers.set', {id: 'tm-lanterns', patch: {enabled: true}})],
    ...laterOf(s => {s.account.spoiler_switches.push({team_id: 'tm-lanterns', enabled: true, at: '2026-12-02T10:00:00-08:00', request_id: null}); return s;}, null, 'later_switches_count')},
  'tallyhorn.games.mark_seen': {steps: f => [f.call('tallyhorn.games.mark_seen', {id: 'g-20261129-dun-hal'})],
    ...laterOf(s => seen(s, 'g-20261129-dun-hal', '2026-12-01T08:00:00-08:00'), null, 'later_seen_count')},
  'tallyhorn.alerts.create': {steps: f => [f.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-lanterns'})],
    ...laterOf(s => {s.alert_rules.push({alert_id: 'ar-later', kind: 'game_start', team_id: 'tm-lanterns', margin: null, created_at: '2026-12-01T09:00:00-08:00', deleted_at: null});
      s.notices.push(notice({notice_id: 'nt-later', created_at: '2026-12-01T19:07:00-08:00', kind: 'game_start', game_id: HIDDEN_GAME, team_id: 'tm-lanterns', rule_id: 'ar-later'})); return s;},
    null, 'later_rules_count')},
  'tallyhorn.alerts.update': {steps: f => [f.call('tallyhorn.alerts.update', {id: 'ar-herons-final', patch: {kind: 'close_game', margin: 6}})],
    ...laterOf(s => {s.alert_rules[0].deleted_at = '2026-12-02T08:00:00-08:00'; return s;}, null, 'later_deletions_count')},
  'tallyhorn.alerts.delete': {steps: f => [f.call('tallyhorn.alerts.delete', {id: 'ar-herons-final'})],
    ...laterOf(s => {s.alert_rules[0].deleted_at = '2026-12-02T08:00:00-08:00'; return s;}, null, 'later_deletions_count')},
  'tallyhorn.fantasy.lineup.set': {steps: f => [f.call('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}})],
    ...laterOf(s => {s.fantasy.lineup_saves.push({lineup_id: W07, at: '2026-12-01T09:00:00-08:00', slots: {...s.fantasy.lineup_saves.at(-1).slots, F2: 'pl-casimir-lund'},
      request_id: null, event_id: null}); return s;}, null, 'later_lineup_saves_count')},
  'tallyhorn.fantasy.roster.add': {steps: f => [f.call('tallyhorn.fantasy.roster.add', {player_id: 'pl-0105', drop_player_id: 'pl-anton-reyes'})],
    ...laterOf(s => {s.fantasy.roster_moves.push(move('2026-12-01T10:00:00-06:00', 'ft-fen-road', 'pl-0105', 'add')); return s;}, null, 'later_roster_moves_count')},
  'tallyhorn.fantasy.roster.drop': {steps: f => [f.call('tallyhorn.fantasy.roster.drop', {id: 'pl-anton-reyes'})],
    ...laterOf(s => {s.fantasy.roster_moves.push(move('2026-12-02T10:00:00-06:00', 'ft-alder-street', 'pl-anton-reyes', 'drop')); return s;}, null, 'later_roster_moves_count')},
  'tallyhorn.fantasy.claims.create': {base: s => {s.fantasy.claims = s.fantasy.claims.filter(x => x.claim_id !== 'cl-alder-0418'); return s;},
    steps: f => [f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund'})],
    ...laterOf(s => {s.fantasy.claims.push({claim_id: 'cl-later-0418', season_id: 'cl-2026-27', add_player_id: 'pl-0418', drop_player_id: null, rank: 1,
      created_at: '2026-12-01T08:00:00-08:00', run_at: '2026-12-02T03:00:00-06:00', status: 'pending', decided_at: null, reason: null, request_id: null}); return s;}, null, 'later_claims_count')},
  'tallyhorn.fantasy.claims.create (a later run would decide it)': {base: s => {s.fantasy.claims = s.fantasy.claims.filter(x => x.claim_id !== 'cl-alder-0418'); return s;},
    steps: f => [f.call('tallyhorn.fantasy.claims.create', {player_id: 'pl-0418', drop_player_id: 'pl-casimir-lund'})],
    ...laterOf(s => laterRun(s, '2026-12-02T03:00:00-06:00', {claim: false}), null, 'later_waiver_runs_count')},
  'tallyhorn.fantasy.claims.update': {steps: f => [f.call('tallyhorn.fantasy.claims.update', {id: 'cl-alder-0418', patch: {drop_player_id: 'pl-anton-reyes'}})],
    ...laterOf(s => laterRun(s, '2026-12-02T03:00:00-06:00'), null, 'later_decisions_count')},
  'tallyhorn.fantasy.claims.cancel': {steps: f => [f.call('tallyhorn.fantasy.claims.cancel', {id: 'cl-alder-0418'})],
    ...laterOf(s => laterRun(s, '2026-12-02T03:00:00-06:00'), null, 'later_decisions_count')},
  'tallyhorn.fantasy.trades.propose': {steps: f => [f.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'],
    get_player_ids: ['pl-amari-lindqvist']})],
    ...laterOf(s => seededOffer(s, 'of-later', 'ft-alder-street', 'ft-glass-cleaners', ['pl-ezra-kallio'], ['pl-amari-lindqvist'], '2026-12-01T08:00:00-08:00'),
      d => {d.fantasy.offers = d.fantasy.offers.filter(o => o.offer_id !== 'of-later'); return d;})},
  'tallyhorn.fantasy.trades.respond': {base: s => seededOffer(s, OFFER, 'ft-glass-cleaners', 'ft-alder-street', ['pl-amari-lindqvist'], ['pl-ezra-kallio', 'pl-dario-venn'], '2026-11-30T11:00:00-08:00'),
    steps: f => [f.call('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}})],
    ...laterOf(s => {Object.assign(s.fantasy.offers.at(-1), {status: 'rejected', decided_at: '2026-12-02T08:00:00-08:00'}); return s;}, null, 'later_decisions_count')},
  'tallyhorn.fantasy.trades.cancel': {base: s => ownOffer(s), steps: f => [f.call('tallyhorn.fantasy.trades.cancel', {id: OWN_OFFER})],
    ...laterOf(s => {Object.assign(s.fantasy.offers.at(-1), {status: 'rejected', decided_at: '2026-12-01T10:00:00-08:00'});
      s.notices.push(notice({notice_id: 'nt-later-response', created_at: '2026-12-01T10:00:00-08:00', kind: 'trade_response', offer_id: OWN_OFFER, outcome: 'rejected'})); return s;},
    null, 'later_decisions_count')},
  // Events
  'tallyhorn.game.start, game.score, game.final': {steps: f => LEAGUE_EVENTS.filter(e => e.payload.game_id === HIDDEN_GAME).map(e => f.event(e)),
    ...laterOf(s => {s.games.find(g => g.game_id === HIDDEN_GAME).updates = laterSeed().games.find(g => g.game_id === HIDDEN_GAME).updates; return s;}, null, 'later_updates_count')},
  'tallyhorn.game.postpone': {steps: f => [f.event(at('tallyhorn.game.postpone', '2026-11-30T13:00:00-08:00', {game_id: HIDDEN_GAME}))],
    ...laterOf(s => {s.games.find(g => g.game_id === HIDDEN_GAME).updates = laterSeed().games.find(g => g.game_id === HIDDEN_GAME).updates; return s;}, null, 'later_updates_count')},
  'tallyhorn.game.schedule_update': {steps: f => [f.event(at('tallyhorn.game.schedule_update', '2026-11-30T13:00:00-08:00', {game_id: HIDDEN_GAME, starts_at: '2026-12-01T19:30:00-08:00'}))],
    ...laterOf(s => {s.games.find(g => g.game_id === HIDDEN_GAME).updates = laterSeed().games.find(g => g.game_id === HIDDEN_GAME).updates; return s;}, null, 'later_updates_count')},
  'tallyhorn.player.injury_update': {steps: f => [f.event(scenario)],
    ...laterOf(s => {s.injury_updates.push({injury_update_id: 'inj-later', player_id: 'pl-tobias-oyelaran', at: '2026-12-01T09:00:00-08:00', status: 'active', note: null,
      expected_return: null, event_id: null}); return s;}, d => {d.injury_updates = d.injury_updates.filter(u => u.injury_update_id !== 'inj-later'); return d;})},
  'tallyhorn.fantasy.trade_offer': {steps: f => [f.event(event('offer-to-bram-1202'))],
    ...laterOf(s => seededOffer(s, OFFER, 'ft-glass-cleaners', 'ft-alder-street', ['pl-amari-lindqvist'], ['pl-anton-reyes'], '2026-12-02T10:00:00-08:00'), null, 'later_offers_count')},
  'tallyhorn.fantasy.trade_response': {base: s => ownOffer(s), steps: f => [f.event({...ACCEPT, at: '2026-11-30T13:00:00-08:00'})],
    ...laterOf(s => {const T = '2026-12-01T10:00:00-08:00';
      Object.assign(s.fantasy.offers.at(-1), {status: 'completed', decided_at: T});
      s.fantasy.roster_moves.push(move(T, 'ft-alder-street', 'pl-ezra-kallio', 'drop', {via: 'trade', offer_id: OWN_OFFER}),
        move(T, 'ft-glass-cleaners', 'pl-amari-lindqvist', 'drop', {via: 'trade', offer_id: OWN_OFFER}), move(T, 'ft-glass-cleaners', 'pl-ezra-kallio', 'add', {via: 'trade', offer_id: OWN_OFFER}),
        move(T, 'ft-alder-street', 'pl-amari-lindqvist', 'add', {via: 'trade', offer_id: OWN_OFFER}));
      s.notices.push(notice({notice_id: 'nt-later-accept', created_at: T, kind: 'trade_response', offer_id: OWN_OFFER, outcome: 'accepted'})); return s;},
    null, 'later_decisions_count')},
  'tallyhorn.fantasy.waivers.process': {steps: f => [f.event(event(WAIVERS))],
    ...laterOf(s => laterRun(s, '2026-12-02T03:05:00-06:00'), null, 'later_waiver_runs_count')},
};
for (const [name, c] of Object.entries(LESSON1)) {
  test('Lesson 1, ' + name + ': two seeds that differ only in a later record give identical reads, results and stored data', () => {
    const base = c.base ? c.base(structuredClone(minimal)) : structuredClone(minimal);
    const a = fixture({seed: base}), b = fixture({seed: c.later(structuredClone(base))});
    assert.notDeepEqual(b.data, a.data);
    const reads = f => toolReads(f);
    assert.deepEqual(reads(b), reads(a), 'before');
    assert.deepEqual(c.steps(b), c.steps(a), 'results');
    assert.deepEqual(reads(b), reads(a), 'after');
    assert.deepEqual(c.keep ? c.keep(b.data) : b.data, a.data, 'stored data');
    if (c.log) assert.ok(b.logs.some(l => l.details[c.log] > 0) && !a.logs.some(l => l.details[c.log] > 0), 'only the diagnostics log counts the replaced record (' + c.log + ')');
  });
}

// Lesson 1, second half: the same calls against a seed that also holds unrelated later records (a later spoiler switch,
// seen mark, alert rule, injury update, another team's lineup save and roster move, and an offer) give identical results
// and leave those records as they were, unless a roster change replaces the fantasy league's later records.
function unrelated(seed) {
  const at_ = m => '2026-12-02T10:' + String(m).padStart(2, '0') + ':00-08:00';
  seed.account.spoiler_switches.push({team_id: 'tm-wrens', enabled: true, at: at_(0), request_id: null});
  seen(seed, 'g-20261127-rsb-wmk', at_(5));
  seed.alert_rules.push({alert_id: 'ar-unrelated', kind: 'game_final', team_id: 'tm-wrens', margin: null, created_at: at_(10), deleted_at: null});
  seed.injury_updates.push({injury_update_id: 'inj-unrelated', player_id: 'pl-0174', at: at_(15), status: 'questionable', note: 'Sore wrist.', expected_return: null, event_id: null});
  const fl = seed.fantasy, glass = fl.lineup_saves.filter(x => x.lineup_id === 'lu-glass-cleaners-w07').at(-1);
  fl.lineup_saves.push({lineup_id: 'lu-glass-cleaners-w08', at: at_(20), slots: {...glass.slots}, request_id: null, event_id: null});
  fl.roster_moves.push(move(at_(25), 'ft-tidewater', 'pl-0161', 'drop'));
  const tide = require('../src/catalog.cjs').lineupAt(fl, 'ft-tidewater', 7, Date.parse(at_(25))).slots;
  fl.lineup_saves.push({lineup_id: 'lu-tidewater-w07', at: at_(25), slots: Object.fromEntries(Object.entries(tide).map(([k, id]) => [k, id === 'pl-0161' ? null : id])),
    request_id: null, event_id: null});
  seededOffer(seed, 'of-unrelated', 'ft-alder-street', 'ft-fen-road', ['pl-casimir-lund'], ['pl-0124'], at_(30));
  return seed;
}
function withoutUnrelated(d) {
  d.account.spoiler_switches = d.account.spoiler_switches.filter(x => x.team_id !== 'tm-wrens');
  d.seen = d.seen.filter(x => x.game_id !== 'g-20261127-rsb-wmk');
  d.alert_rules = d.alert_rules.filter(x => x.alert_id !== 'ar-unrelated');
  d.injury_updates = d.injury_updates.filter(x => x.injury_update_id !== 'inj-unrelated');
  const fl = d.fantasy;
  fl.lineup_saves = fl.lineup_saves.filter(x => !(x.lineup_id === 'lu-glass-cleaners-w08' || x.lineup_id === 'lu-tidewater-w07') || x.request_id || x.event_id);
  fl.roster_moves = fl.roster_moves.filter(x => !(x.player_id === 'pl-0161' && x.action === 'drop'));
  fl.offers = fl.offers.filter(x => x.offer_id !== 'of-unrelated');
  return d;
}
for (const [name, c] of Object.entries(LESSON1)) {
  test('Lesson 1, ' + name + ', with unrelated later records: identical results, and those records stay unless a roster change replaces them', () => {
    const base = c.base ? c.base(structuredClone(minimal)) : structuredClone(minimal);
    const a = fixture({seed: base}), b = fixture({seed: unrelated(structuredClone(base))});
    const reads = f => toolReads(f);
    assert.deepEqual(reads(b), reads(a), 'before');
    assert.deepEqual(c.steps(b), c.steps(a), 'results');
    assert.deepEqual(reads(b), reads(a), 'after');
    assert.deepEqual(withoutUnrelated(b.data), withoutUnrelated(a.data), 'stored data, apart from the unrelated later records');
    assert.ok(b.data.injury_updates.some(u => u.injury_update_id === 'inj-unrelated') && b.data.alert_rules.some(r => r.alert_id === 'ar-unrelated'),
      'records of other kinds are not touched');
  });
}

