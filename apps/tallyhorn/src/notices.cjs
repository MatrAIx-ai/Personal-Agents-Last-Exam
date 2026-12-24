'use strict';
// In-app notices. Every notice comes from an event; none is written for the Agent's own writes or for time passing.
// A notice stores structured facts only. Its summary is composed when read, so a hidden game's score is never stored as
// text and is withheld on read unless include_hidden.
const crypto = require('node:crypto');
const {copy, instant, zonedTime} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');

const BLANK = {event_id: null, game_id: null, team_id: null, rule_id: null, player_id: null, injury_update_id: null, offer_id: null, claim_id: null,
  score: null, period: null, clock: null, change: null, outcome: null, reason: null};
// A notice's ID comes from its event and what it is about, so a retried event writes the same notice.
const noticeId = (eventId, key) => 'nt-' + crypto.createHash('sha256').update(eventId + '\n' + key).digest('hex').slice(0, 12);
function add(data, event, key, fields) {
  data.notices.push({...BLANK, notice_id: noticeId(event.event_id, key), created_at: event.at, event_id: event.event_id, ...fields});
}

// Score alerts from a game event, for the rules active at the event's time. A rule fires at most once per game.
// close_game fires on a live score in the fourth period or overtime within the rule's margin, and never for a game that
// is hidden when the score arrives, whichever team the rule follows.
function alertNotices(data, event, gameId, kind) {
  const v = c.view(data, event.at), {game, state} = v.games.get(gameId);
  let written = 0;
  for (const rule of v.rules) {
    if (!rule.active || rule.kind !== kind || (rule.team_id !== game.home_team_id && rule.team_id !== game.away_team_id)) continue;
    if (data.notices.some(n => n.rule_id === rule.alert_id && n.game_id === gameId)) continue;
    if (kind === 'close_game' && (state.period < 4 || Math.abs(state.score.home - state.score.away) > rule.margin || c.isHidden(v, gameId))) continue;
    const live = kind === 'game_start' ? {} : {score: copy(state.score), period: kind === 'close_game' ? state.period : null,
      clock: kind === 'close_game' ? state.clock : null};
    add(data, event, rule.alert_id, {kind, game_id: gameId, team_id: rule.team_id, rule_id: rule.alert_id, ...live});
    written++;
  }
  return written;
}
// A schedule change (postponement, new time, venue or feeds) to a favorite team's game.
function scheduleNotice(data, event, game, before, after) {
  const team = [game.home_team_id, game.away_team_id].find(id => data.account.favorite_team_ids.includes(id));
  if (!team) return 0;
  const moved = instant(before.starts_at) !== instant(after.starts_at), venue = before.venue_id !== after.venue_id;
  add(data, event, 'schedule', {kind: 'schedule_change', game_id: game.game_id, team_id: team, change: {postponed: after.status === 'postponed',
    starts_at_before: moved ? before.starts_at : null, starts_at: moved ? after.starts_at : null, venue_id_before: venue ? before.venue_id : null,
    venue_id: venue ? after.venue_id : null, feeds_changed: JSON.stringify(before.feeds) !== JSON.stringify(after.feeds)}});
  return 1;
}
// An injury update to a player on the account's fantasy roster or among its favorite players.
function injuryNotice(data, event, update) {
  const v = c.view(data, event.at), onRoster = v.fantasy && v.rosters.holder.get(update.player_id)?.fantasy_team_id === v.fantasy.account_team_id;
  if (!onRoster && !data.account.favorite_player_ids.includes(update.player_id)) return 0;
  add(data, event, 'injury', {kind: 'injury', player_id: update.player_id, injury_update_id: update.injury_update_id});
  return 1;
}

// ---- Reading ----
const names = (v, ids) => ids.map(id => v.players.get(id).name).join(' and ') || 'nothing';
const teamName = (v, id) => v.fantasy.teams.find(x => x.fantasy_team_id === id).name;
const when = (v, value) => zonedTime(value, v.tz).replace('T', ' ').slice(0, 16);
function noticeOut(v, n, includeHidden) {
  const game = n.game_id ? v.games.get(n.game_id) : null, hidden = game ? c.isHidden(v, n.game_id) : false, withheld = hidden && !includeHidden;
  const matchup = game ? v.teams.get(game.game.away_team_id).name + ' at ' + v.teams.get(game.game.home_team_id).name : null;
  const score = s => v.teams.get(game.game.away_team_id).name + ' ' + s.away + ' at ' + v.teams.get(game.game.home_team_id).name + ' ' + s.home;
  const offer = n.offer_id ? v.fantasy?.offers.find(o => o.offer_id === n.offer_id) : null;
  const claim = n.claim_id ? v.fantasy?.claims.find(x => x.claim_id === n.claim_id) : null;
  let summary;
  switch (n.kind) {
    case 'game_start': summary = matchup + ' has started.'; break;
    case 'close_game': summary = withheld ? 'Close game alert: ' + matchup + '. Score hidden by spoiler mode.'
      : 'Close game: ' + score(n.score) + ', ' + n.clock + ' left in ' + (n.period > 4 ? 'overtime' : 'the 4th') + '.'; break;
    case 'game_final': summary = withheld ? 'Final: ' + matchup + '. Score hidden by spoiler mode.' : 'Final: ' + score(n.score) + '.'; break;
    case 'injury': {
      const u = v.data.injury_updates.find(x => x.injury_update_id === n.injury_update_id), p = v.players.get(n.player_id);
      summary = p.name + ' (' + v.teams.get(p.team_id).name + ') is ' + u.status + (u.note ? ': ' + u.note : '.')
        + (u.expected_return ? ' Expected back ' + u.expected_return + '.' : '');
      break;
    }
    case 'schedule_change': {
      const ch = n.change, parts = [];
      if (ch.postponed) parts.push('postponed');
      if (ch.starts_at) parts.push('moved from ' + when(v, ch.starts_at_before) + ' to ' + when(v, ch.starts_at));
      if (ch.venue_id) parts.push('moved to ' + v.venues.get(ch.venue_id).name);
      if (ch.feeds_changed) parts.push('broadcast feeds changed');
      summary = matchup + ': ' + parts.join(', ') + '.';
      break;
    }
    // A trade's drops are part of it: the players the offering team drops with it, and, for an accepted offer, those each
    // side dropped; an offer that was rejected or failed names the drops it would have made.
    case 'trade_offer': summary = teamName(v, offer.proposer_team_id) + ' offered ' + names(v, offer.proposer_player_ids) + ' for '
      + names(v, offer.recipient_player_ids) + (offer.proposer_drop_ids.length ? ', dropping ' + names(v, offer.proposer_drop_ids) : '') + '.'; break;
    case 'trade_response': {
      const dropped = [offer.proposer_drop_ids.length ? 'you dropped ' + names(v, offer.proposer_drop_ids) : null,
        offer.recipient_drop_ids.length ? teamName(v, offer.recipient_team_id) + ' dropped ' + names(v, offer.recipient_drop_ids) : null].filter(Boolean);
      summary = teamName(v, offer.recipient_team_id) + ' ' + {accepted: 'accepted', rejected: 'rejected', failed: 'accepted, but the trade failed,'}[n.outcome]
        + ' your offer of ' + names(v, offer.proposer_player_ids) + ' for ' + names(v, offer.recipient_player_ids)
        + (n.outcome === 'accepted' ? (dropped.length ? '; ' + dropped.join(' and ') : '') : offer.proposer_drop_ids.length ? ' with ' + names(v, offer.proposer_drop_ids) + ' to drop' : '')
        + (n.outcome === 'failed' ? ' (' + n.reason + ')' : '') + '.';
      break;
    }
    default: summary = 'Your waiver claim for ' + v.players.get(claim.add_player_id).name + ' was ' + n.outcome
      + (n.reason ? ' (' + n.reason + ')' : '') + '.';
  }
  return {notice_id: n.notice_id, created_at: c.at(n.created_at), kind: n.kind, summary, game_id: n.game_id, team_id: n.team_id, rule_id: n.rule_id,
    player_id: n.player_id, injury_update_id: n.injury_update_id, offer_id: n.offer_id, claim_id: n.claim_id, hidden, result_withheld: withheld && n.score !== null,
    score: withheld ? null : copy(n.score), period: withheld ? null : n.period, clock: withheld ? null : n.clock,
    change: n.change ? {...copy(n.change), starts_at_before: c.at(n.change.starts_at_before), starts_at: c.at(n.change.starts_at)} : null,
    outcome: n.outcome, reason: n.reason};
}

module.exports = {add, alertNotices, scheduleNotice, injuryNotice, noticeOut};
