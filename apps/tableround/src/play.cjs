'use strict';

// W3 door list and W4 results. Matches are fixed at field lock with frozen
// lineups. Reporting opens at the round start only when both sides checked in;
// a missing arrival at window close leaves the match unplayed.

const {check, deny, ms, human, sameList} = require('./util.cjs');
const S = require('./state.cjs');
const E = require('./entries.cjs');
const {requireDesk} = require('./desk.cjs');
const {addReceipt, addNotice} = require('./records.cjs');

const LEGAL = [[2, 0], [2, 1], [1, 2], [0, 2]];
const legal = score => LEGAL.some(s => sameList(s, score));

function requireLocked(ed) {
  check(ed.status !== 'cancelled', 'edition_cancelled', `${ed.edition_id} was cancelled; it has no matches.`);
  check(ed.status === 'locked', 'field_not_locked', `The ${ed.edition_id} field is not locked yet; there are no matches.`);
}

function roundOf(ed, roundId) {
  const round = ed.rounds.find(r => r.round_id === roundId);
  check(round, 'unknown_round', `No round ${roundId} in ${ed.edition_id}.`);
  return round;
}

function arrivals(ed, m, side) {
  return ed.attendance.filter(a => a.match_id === m.match_id && a.team_id === m[side].team_id);
}

function sideReady(ed, m, side) {
  return m[side].players.every(p => ed.attendance.some(a => a.match_id === m.match_id && a.player_id === p));
}

function latest(m, side) {
  const rows = m.reports.filter(r => r.side === side);
  return rows.length ? rows[rows.length - 1] : null;
}

function matchStatus(ed, m, now) {
  if (m.result) return 'final';
  if (m.dispute) return 'disputed';
  if (now < ms(roundOf(ed, m.round_id).start)) return 'scheduled';
  if (!sideReady(ed, m, 'home') || !sideReady(ed, m, 'away')) return 'unplayed';
  return m.reports.length ? 'pending' : 'open';
}

// Whether a side may send a report now. Its first report: while the match is open or pending, whichever side reports
// first. A correction of its own report: only until the opponent has reported (planReport then finds the match final or
// disputed). match.get shows this as reporting_open, so the page offers exactly what the score tools accept.
function reportingOpen(m, side, status) {
  if (status !== 'open' && status !== 'pending') return false;
  return !latest(m, side) || !latest(m, side === 'home' ? 'away' : 'home');
}

function teamMatch(ed, roundId, teamId) {
  return ed.matches.find(m => m.round_id === roundId && (m.home.team_id === teamId || m.away.team_id === teamId)) || null;
}

// Why a team has no match in a round of a locked field: it is not in the field,
// it has the bye (three teams), or the round is not played (two teams meet only
// in round one). checkin.get names the code; refusals say it in words.
function noMatch(ed, roundId, teamId) {
  if (!ed.field.positions.some(p => p.team_id === teamId)) return {reason: 'not_in_field', text: `${teamId} is not in the locked field`};
  if (ed.field.byes.some(b => b.round_id === roundId && b.team_id === teamId)) return {reason: 'bye', text: 'bye'};
  return {reason: 'round_not_played', text: `the field has ${ed.field.positions.length} teams, which meet only in ${[...new Set(ed.matches.map(m => m.round_id))].join(', ')}`};
}

function fixture(ed, roundId, home, away) {
  const m = ed.matches.find(row => row.round_id === roundId && row.home.team_id === home && row.away.team_id === away);
  check(m, 'no_fixture', `No ${roundId} fixture with ${home} at home and ${away} away in ${ed.edition_id}.`);
  return m;
}

function recordArrival(data, ed, c, {round_id, team_id, lineup, player_id}) {
  requireDesk(data, c.actor);
  requireLocked(ed);
  const round = roundOf(ed, round_id);
  const m = teamMatch(ed, round_id, team_id);
  if (!m) {
    const why = noMatch(ed, round_id, team_id);
    if (why.reason === 'bye') deny('team_has_bye', `${team_id} has a bye in ${round_id}; there is no match to check in for.`);
    deny('no_match', `${team_id} has no ${round_id} match in ${ed.edition_id} (${why.text}).`);
  }
  const window = S.checkinWindow(round);
  check(c.now >= ms(window.opens_at) && c.now < ms(window.closes_at), 'outside_checkin_window',
    `Check-in for ${round_id} runs from ${human(window.opens_at)} (inclusive) to ${human(window.closes_at)} (exclusive).`);
  const side = m.home.team_id === team_id ? 'home' : 'away';
  check(sameList(lineup, m[side].players), 'lineup_mismatch',
    `The locked ${team_id} lineup is ${m[side].players.join('/')} (roster ${m[side].roster_revision}), not ${lineup.join('/')}.`);
  check(lineup.includes(player_id), 'player_not_in_lineup', `${player_id} is not in the ${team_id} lineup ${lineup.join('/')}.`);
  check(!ed.attendance.some(a => a.round_id === round_id && a.player_id === player_id), 'already_checked_in',
    `${player_id} already checked in for ${round_id}.`);
  const row = {attendance_id: `${round_id}-${player_id}`, match_id: m.match_id, round_id, team_id, player_id,
    roster_revision: m[side].roster_revision, arrived_at: c.at, event_id: c.event_id};
  ed.attendance.push(row);
  const ready = sideReady(ed, m, side);
  addNotice(ed, c, {recipient_id: S.team(data, team_id).captain_id, team_id, kind: 'arrival_recorded',
    subject: `${S.personName(data, player_id)} checked in for round ${S.roundNumber(round_id)} at ${human(c.at)}` + (ready ? `; ${S.team(data, team_id).name} is ready.` : '.'),
    refs: {match_id: m.match_id, attendance_id: row.attendance_id, round_id, player_id}});
  return row;
}

function selectMatch(ed, selector) {
  if (selector.match_id !== undefined) {
    const m = ed.matches.find(row => row.match_id === selector.match_id);
    check(m, 'unknown_match', `No match ${selector.match_id} in ${ed.edition_id}.`);
    return m;
  }
  return fixture(ed, selector.round_id, selector.home, selector.away);
}

function planReport(data, ed, c, {team_id, selector, score}) {
  requireLocked(ed);
  const t = E.requireCaptain(data, team_id, c.actor);
  const m = selectMatch(ed, selector);
  check(m.home.team_id === team_id || m.away.team_id === team_id, 'not_in_match', `${team_id} does not play ${m.match_id}.`);
  const side = m.home.team_id === team_id ? 'home' : 'away', other = side === 'home' ? 'away' : 'home';
  const status = matchStatus(ed, m, c.now);
  if (status === 'final') deny('match_final', `${m.match_id} already has an official result.`);
  if (status === 'disputed') deny('dispute_frozen', `${m.match_id} is disputed; both reports are frozen until the desk rules.`);
  if (status === 'scheduled') deny('reporting_not_open', `Reporting for ${m.match_id} opens at ${human(roundOf(ed, m.round_id).start)}.`);
  if (status === 'unplayed') deny('match_unplayed', `${m.match_id} is unplayed: both lineups were not checked in when the window closed.`);
  check(Array.isArray(score) && legal(score), 'illegal_score', 'A best-of-three result is 2-0, 2-1, 1-2 or 0-2 in home/away order.');
  const own = latest(m, side), opp = latest(m, other);
  if (own) check(!sameList(own.score, score), 'no_change', `${team_id}'s report ${own.revision} already says ${own.score.join('-')}.`);
  const revision = own ? own.revision + 1 : 1;
  const outcome = opp ? (sameList(opp.score, score) ? 'final' : 'disputed') : 'pending';
  const terms = {match_id: m.match_id, round_id: m.round_id, team_id, side, home_team: m.home.team_id, away_team: m.away.team_id,
    score: [...score], report_revision: revision, replaces_revision: own ? own.revision : null,
    opponent_report_revision: opp ? opp.revision : null, outcome};
  return {terms, apply: () => {
    const report = {side, revision, score: [...score], submitted_at: c.at, actor_id: c.actor,
      request_id: c.request_id || null, event_id: c.event_id || null, receipt_id: null};
    m.reports.push(report);
    if (outcome === 'final') {
      m.result = {score: [...score], decided_by: 'agreement', home_report_revision: side === 'home' ? revision : opp.revision,
        away_report_revision: side === 'away' ? revision : opp.revision, reason: null, ruling_event_id: null, finalized_at: c.at};
    } else if (outcome === 'disputed') {
      m.dispute = {opened_at: c.at, home_revision: side === 'home' ? revision : opp.revision,
        away_revision: side === 'away' ? revision : opp.revision, closed_at: null};
    }
    const receipt = addReceipt(ed, c, 'score', {kind: 'score_report', team_id, match_id: m.match_id, round_id: m.round_id,
      side, report_revision: revision, score: [...score], match_status: outcome, submitted_at: c.at});
    report.receipt_id = receipt.receipt_id;
    const otherCaptain = S.team(data, m[other].team_id).captain_id;
    const homeName = S.team(data, m.home.team_id).name, awayName = S.team(data, m.away.team_id).name, round = S.roundNumber(m.round_id);
    const line = `${homeName} ${score[0]}-${score[1]} ${awayName}`;
    if (outcome === 'pending') {
      addNotice(ed, c, {recipient_id: otherCaptain, team_id: m[other].team_id, kind: 'opponent_reported',
        subject: revision === 1 ? `${t.name} reported your round ${round} match as ${line}.` : `${t.name} corrected its report of your round ${round} match to ${line}.`,
        refs: {match_id: m.match_id, report_revision: String(revision)}});
    } else {
      for (const s of ['home', 'away']) {
        addNotice(ed, c, {recipient_id: S.team(data, m[s].team_id).captain_id, team_id: m[s].team_id,
          kind: outcome === 'final' ? 'result_final' : 'dispute_opened',
          subject: outcome === 'final' ? `Both captains reported ${line}; the round ${round} result is official.`
            : `Reports for the round ${round} match disagree (${homeName} says ${latestScore(m, 'home')}, ${awayName} says ${latestScore(m, 'away')}). The desk will rule; the match counts zero until then.`,
          refs: {match_id: m.match_id}});
      }
    }
    return receipt;
  }};
}

function latestScore(m, side) {
  const r = latest(m, side);
  return r ? r.score.join('-') : 'nothing';
}

function rule(data, ed, c, {round_id, home, away, home_report, away_report, score, reason}) {
  requireDesk(data, c.actor);
  requireLocked(ed);
  const m = fixture(ed, round_id, home, away);
  const status = matchStatus(ed, m, c.now);
  if (status === 'final') deny('already_final', `${m.match_id} already has an official result (${m.result.decided_by}).`);
  check(status === 'disputed', 'no_dispute', `${m.match_id} is ${status}; there is no dispute to rule on.`);
  const h = latest(m, 'home'), a = latest(m, 'away');
  check(sameList(h.score, home_report) && sameList(a.score, away_report), 'report_mismatch',
    `The frozen reports are ${home} ${h.score.join('-')} and ${away} ${a.score.join('-')}.`);
  check(legal(score), 'illegal_score', 'A ruling must be a legal best-of-three score.');
  check(typeof reason === 'string' && /\S/.test(reason), 'reason_required', 'A ruling needs a reason.');
  m.result = {score: [...score], decided_by: 'ruling', home_report_revision: h.revision, away_report_revision: a.revision,
    reason, ruling_event_id: c.event_id, finalized_at: c.at};
  m.dispute.closed_at = c.at;
  for (const s of ['home', 'away']) {
    addNotice(ed, c, {recipient_id: S.team(data, m[s].team_id).captain_id, team_id: m[s].team_id, kind: 'ruling_published',
      subject: `The desk ruled the round ${S.roundNumber(m.round_id)} match: ${S.team(data, home).name} ${score[0]}-${score[1]} ${S.team(data, away).name}. Reason: ${reason}`,
      refs: {match_id: m.match_id, ruling_event_id: c.event_id}});
  }
  return m;
}

function standings(data, ed) {
  if (!ed.field || ed.field.status !== 'locked') return {rows: [], counted_matches: 0};
  const rows = new Map(ed.field.positions.map(p => [p.team_id, {
    team_id: p.team_id, name: S.team(data, p.team_id).name, played: 0, won: 0, lost: 0, games_won: 0, games_lost: 0, game_diff: 0, points: 0
  }]));
  let counted = 0;
  for (const m of ed.matches) {
    if (!m.result) continue;
    counted += 1;
    const [h, a] = m.result.score, home = rows.get(m.home.team_id), away = rows.get(m.away.team_id);
    home.played += 1; away.played += 1;
    home.games_won += h; home.games_lost += a; away.games_won += a; away.games_lost += h;
    if (h > a) { home.won += 1; away.lost += 1; home.points += 3; } else { away.won += 1; home.lost += 1; away.points += 3; }
  }
  const sorted = [...rows.values()].map(r => ({...r, game_diff: r.games_won - r.games_lost}))
    .sort((x, y) => y.points - x.points || y.game_diff - x.game_diff || (x.team_id < y.team_id ? -1 : x.team_id > y.team_id ? 1 : 0));
  return {rows: sorted.map((r, i) => ({rank: i + 1, ...r})), counted_matches: counted};
}

module.exports = {LEGAL, legal, matchStatus, reportingOpen, sideReady, arrivals, latest, teamMatch, noMatch, fixture, roundOf, requireLocked,
  recordArrival, planReport, rule, standings, selectMatch};
