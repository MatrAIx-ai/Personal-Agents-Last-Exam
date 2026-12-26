'use strict';

// Trusted Infra events. Payloads carry only values known when a task is
// written (edition, team, round, change/review event IDs, lineups, expected
// scores); offer, invitation and match IDs, the seat won and report revisions
// are resolved here against stored history. A rejected event raises
// invalid_event with "<reason>: <explanation>"; Core then preserves data,
// version and clock and records no event receipt.

const {ms} = require('./util.cjs');
const S = require('./state.cjs');
const E = require('./entries.cjs');
const D = require('./desk.cjs');
const R = require('./roster.cjs');
const P = require('./play.cjs');
const {logWrite} = require('./records.cjs');

function need(payload, keys, action) {
  for (const key of keys) {
    if (payload[key] === undefined) throw Object.assign(new Error(`${action} needs ${key}`), {reason: 'invalid_payload'});
  }
}

function peer(data, ed, c, p) {
  const team = p.team_id;
  switch (p.action) {
    case 'register':
      need(p, ['lineup', 'schedule_revision'], 'register');
      return E.planRegister(data, ed, c, {team_id: team, lineup: p.lineup, schedule_revision: p.schedule_revision}).apply();
    case 'join':
      need(p, ['lineup', 'schedule_revision'], 'join');
      return E.planJoin(data, ed, c, {team_id: team, lineup: p.lineup, schedule_revision: p.schedule_revision}).apply();
    case 'accept':
      need(p, ['review_event_id'], 'accept');
      return E.planAccept(data, ed, c, {team_id: team, selector: {review_event_id: p.review_event_id}}).apply();
    case 'withdraw': {
      const keys = ['seed_entry_id', 'entry_event_id'].filter(k => p[k] !== undefined);
      if (keys.length !== 1) throw Object.assign(new Error('Supply exactly one of seed_entry_id and entry_event_id.'), {reason: 'ambiguous_selector'});
      return E.planWithdraw(data, ed, c, {team_id: team, selector: {[keys[0]]: p[keys[0]]}}).apply();
    }
    case 'reconfirm':
      need(p, ['change_event_id'], 'reconfirm');
      return R.planReconfirm(data, ed, c, {team_id: team, change_event_id: p.change_event_id}).apply();
    case 'score':
      need(p, ['round_id', 'home', 'away', 'score'], 'score');
      if (team !== p.home && team !== p.away) {
        throw Object.assign(new Error(`${team} is neither side of ${p.home} v ${p.away}.`), {reason: 'not_in_match'});
      }
      return P.planReport(data, ed, c, {team_id: team, selector: {round_id: p.round_id, home: p.home, away: p.away}, score: p.score}).apply();
    default:
      throw Object.assign(new Error('Unknown peer action ' + p.action), {reason: 'invalid_payload'});
  }
}

function applyEvent(ctx, data, event) {
  const p = event.payload;
  const c = {now: ms(ctx.virtual_now), at: ctx.virtual_now, actor: p.actor_id, request_id: null, event_id: event.event_id};
  try {
    const ed = S.edition(data, p.edition_id);
    S.settle(ed, c.now);
    switch (event.operation) {
      case 'tableround.round_rescheduled': D.reschedule(data, ed, c, p); break;
      case 'tableround.queue_reviewed': D.review(data, ed, c); break;
      case 'tableround.field_locked': D.lock(data, ed, c); break;
      case 'tableround.invite_answered': R.answer(data, ed, c, p); break;
      case 'tableround.peer_action': peer(data, ed, c, p); break;
      case 'tableround.arrival_recorded': P.recordArrival(data, ed, c, p); break;
      case 'tableround.match_ruled': P.rule(data, ed, c, p); break;
      default: throw Object.assign(new Error('Undeclared event ' + event.operation), {reason: 'invalid_payload'});
    }
    logWrite(data, c);
    return data;
  } catch (error) {
    if (!error.reason) throw error;
    throw Object.assign(new Error(`${error.reason}: ${error.message}`), {code: 'invalid_event', reason: error.reason});
  }
}

module.exports = {applyEvent, peer};
