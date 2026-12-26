'use strict';

// Authored Infra envelopes. The first group is copied unchanged from the
// approved proposal (proposals/environment/table-round.md @ ed84337); the
// second group adds boundary and control events required by its acceptance
// matrix. Every payload names only values known when a task is written.

const {ev} = require('./session.cjs');
const N = 'lantern-nov';

const proposal = {
  reschedule: ev('nov-r3-to-sunday', '2026-11-02T09:00:00-08:00', 'round_rescheduled',
    {actor_id: 'desk', edition_id: N, round_id: 'r3', base_schedule_revision: 1, new_start: '2026-11-22T14:00:00-08:00', confirm_by: '2026-11-05T18:00:00-08:00'}),
  meiYes: ev('mei-yes', '2026-11-04T10:00:00-08:00', 'invite_answered',
    {actor_id: 'mei', edition_id: N, team_id: 'copper', change_event_id: 'nov-r3-to-sunday', answer: 'accept'}),
  mossKeeps: ev('moss-keeps-pair', '2026-11-04T15:00:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'reconfirm', change_event_id: 'nov-r3-to-sunday'}),
  fernKeeps: ev('fern-keeps-pair', '2026-11-04T15:05:00-08:00', 'peer_action',
    {actor_id: 'liv', edition_id: N, team_id: 'fern', action: 'reconfirm', change_event_id: 'nov-r3-to-sunday'}),
  oakKeeps: ev('oak-keeps-pair', '2026-11-04T15:10:00-08:00', 'peer_action',
    {actor_id: 'ari', edition_id: N, team_id: 'oak', action: 'reconfirm', change_event_id: 'nov-r3-to-sunday'}),
  lock: ev('nov-lock', '2026-11-06T18:00:00-08:00', 'field_locked', {actor_id: 'desk', edition_id: N}),
  inezAtDoor: ev('inez-at-door', '2026-11-07T13:30:00-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'copper', lineup: ['inez', 'mei'], player_id: 'inez'}),
  samAtDoor: ev('sam-at-door', '2026-11-07T13:35:00-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'moss', lineup: ['sam', 'rio'], player_id: 'sam'}),
  rioAtDoor: ev('rio-at-door', '2026-11-07T13:38:00-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'moss', lineup: ['sam', 'rio'], player_id: 'rio'}),
  meiAtDoor: ev('mei-at-door', '2026-11-07T13:40:00-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'copper', lineup: ['inez', 'mei'], player_id: 'mei'}),
  mossScore: ev('moss-score', '2026-11-07T15:05:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'score', round_id: 'r1', home: 'copper', away: 'moss', score: [1, 2]}),
  ruling: ev('nov-ruling', '2026-11-07T15:15:00-08:00', 'match_ruled',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', home: 'copper', away: 'moss', home_report: [2, 1], away_report: [1, 2], score: [1, 2], reason: 'Score slip checked at the desk'}),
  oakWithdraws: ev('oak-withdraws', '2026-11-04T08:55:00-08:00', 'peer_action',
    {actor_id: 'ari', edition_id: N, team_id: 'oak', action: 'withdraw', seed_entry_id: 'oak-seed-entry'}),
  qAm: ev('q-am', '2026-11-04T09:00:00-08:00', 'queue_reviewed', {actor_id: 'desk', edition_id: N}),
  mossAccepts: ev('moss-accepts', '2026-11-04T20:59:59-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'accept', review_event_id: 'q-am'}),
  mossTriesLastSeat: ev('moss-tries-last-seat', '2026-11-04T08:00:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'register', lineup: ['sam', 'rio'], schedule_revision: 1}),
  mossJoinsQueue: ev('moss-joins-queue', '2026-11-04T08:05:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'join', lineup: ['sam', 'rio'], schedule_revision: 1})
};

// Additional authored events for the acceptance matrix (fresh IDs, boundary times).
const extra = {
  qAm2: ev('q-am-2', '2026-11-04T10:00:00-08:00', 'queue_reviewed', {actor_id: 'desk', edition_id: N}),
  mossAcceptsAtExpiry: ev('moss-accepts-at-expiry', '2026-11-04T21:00:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'accept', review_event_id: 'q-am'}),
  qPm: ev('q-pm', '2026-11-04T21:05:00-08:00', 'queue_reviewed', {actor_id: 'desk', edition_id: N}),
  fernWithdraws: ev('fern-withdraws', '2026-11-04T08:55:00-08:00', 'peer_action',
    {actor_id: 'liv', edition_id: N, team_id: 'fern', action: 'withdraw', seed_entry_id: 'fern-seed-entry'}),
  oakWithdrawsLate: ev('oak-withdraws-late', '2026-11-06T07:55:00-08:00', 'peer_action',
    {actor_id: 'ari', edition_id: N, team_id: 'oak', action: 'withdraw', seed_entry_id: 'oak-seed-entry'}),
  qClose: ev('q-close', '2026-11-06T08:00:00-08:00', 'queue_reviewed', {actor_id: 'desk', edition_id: N}),
  r2Moved: ev('nov-r2-moved', '2026-11-04T10:00:00-08:00', 'round_rescheduled',
    {actor_id: 'desk', edition_id: N, round_id: 'r2', base_schedule_revision: 1, new_start: '2026-11-15T14:00:00-08:00', confirm_by: '2026-11-05T18:00:00-08:00'}),
  qMid: ev('q-mid', '2026-11-04T10:30:00-08:00', 'queue_reviewed', {actor_id: 'desk', edition_id: N}),
  mossAcceptsMid: ev('moss-accepts-mid', '2026-11-04T21:00:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'accept', review_event_id: 'q-mid'}),
  meiNo: ev('mei-no', '2026-11-04T10:00:00-08:00', 'invite_answered',
    {actor_id: 'mei', edition_id: N, team_id: 'copper', change_event_id: 'nov-r3-to-sunday', answer: 'decline'}),
  emberJoinsWithMei: ev('ember-joins-with-mei', '2026-11-04T11:00:00-08:00', 'peer_action',
    {actor_id: 'marisol', edition_id: N, team_id: 'ember', action: 'join', lineup: ['marisol', 'mei'], schedule_revision: 2}),
  r2MovedAgain: ev('nov-r2-moved-again', '2026-11-03T13:00:00-08:00', 'round_rescheduled',
    {actor_id: 'desk', edition_id: N, round_id: 'r2', base_schedule_revision: 2, new_start: '2026-11-15T14:00:00-08:00', confirm_by: '2026-11-05T20:00:00-08:00'}),
  r2MovedAfterReply: ev('nov-r2-moved-late', '2026-11-04T13:00:00-08:00', 'round_rescheduled',
    {actor_id: 'desk', edition_id: N, round_id: 'r2', base_schedule_revision: 2, new_start: '2026-11-15T14:00:00-08:00', confirm_by: '2026-11-05T20:00:00-08:00'}),
  meiYesSecond: ev('mei-yes-second', '2026-11-04T10:05:00-08:00', 'invite_answered',
    {actor_id: 'mei', edition_id: N, team_id: 'copper', change_event_id: 'nov-r2-moved-again', answer: 'accept'}),
  sofiaYes: ev('sofia-yes', '2026-11-04T09:30:00-08:00', 'invite_answered',
    {actor_id: 'sofia', edition_id: N, team_id: 'copper', change_event_id: 'nov-r3-to-sunday', answer: 'accept'}),
  meiYesAtDeadline: ev('mei-yes-at-deadline', '2026-11-05T18:00:00-08:00', 'invite_answered',
    {actor_id: 'mei', edition_id: N, team_id: 'copper', change_event_id: 'nov-r3-to-sunday', answer: 'accept'}),
  qAfterDeadline: ev('q-after-deadline', '2026-11-05T18:30:00-08:00', 'queue_reviewed', {actor_id: 'desk', edition_id: N}),
  copperKeepsLate: ev('copper-keeps-late', '2026-11-05T18:00:00-08:00', 'peer_action',
    {actor_id: 'inez', edition_id: N, team_id: 'copper', action: 'reconfirm', change_event_id: 'nov-r3-to-sunday'}),
  emberRegistersAtClose: ev('ember-registers-at-close', '2026-11-06T18:00:00-08:00', 'peer_action',
    {actor_id: 'marisol', edition_id: N, team_id: 'ember', action: 'register', lineup: ['marisol', 'mei'], schedule_revision: 1}),
  lockAgain: ev('nov-lock-again', '2026-11-06T18:05:00-08:00', 'field_locked', {actor_id: 'desk', edition_id: N}),
  inezEarly: ev('inez-early', '2026-11-07T13:29:59-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'copper', lineup: ['inez', 'mei'], player_id: 'inez'}),
  inezOldLineup: ev('inez-old-lineup', '2026-11-07T13:39:00-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'copper', lineup: ['inez', 'bo'], player_id: 'inez'}),
  boAtDoor: ev('bo-at-door', '2026-11-07T13:39:30-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'copper', lineup: ['inez', 'mei'], player_id: 'bo'}),
  meiAgain: ev('mei-at-door-again', '2026-11-07T13:42:00-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'copper', lineup: ['inez', 'mei'], player_id: 'mei'}),
  livLate: ev('liv-late', '2026-11-07T14:00:00-08:00', 'arrival_recorded',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', team_id: 'fern', lineup: ['liv', 'priya'], player_id: 'liv'}),
  samForged: ev('sam-forged-arrival', '2026-11-07T13:38:30-08:00', 'arrival_recorded',
    {actor_id: 'sam', edition_id: N, round_id: 'r1', team_id: 'moss', lineup: ['sam', 'rio'], player_id: 'rio'}),
  mossAgrees: ev('moss-agrees', '2026-11-07T15:05:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'score', round_id: 'r1', home: 'copper', away: 'moss', score: [2, 1]}),
  mossScoreAgain: ev('moss-score-again', '2026-11-07T15:20:00-08:00', 'peer_action',
    {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'score', round_id: 'r1', home: 'copper', away: 'moss', score: [1, 2]}),
  fernScoresUnready: ev('fern-scores-unready', '2026-11-07T14:05:00-08:00', 'peer_action',
    {actor_id: 'liv', edition_id: N, team_id: 'fern', action: 'score', round_id: 'r1', home: 'fern', away: 'oak', score: [2, 0]}),
  rulingSwapped: ev('nov-ruling-swapped', '2026-11-07T15:10:00-08:00', 'match_ruled',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', home: 'moss', away: 'copper', home_report: [1, 2], away_report: [2, 1], score: [2, 1], reason: 'Wrong side order'}),
  rulingWrongValues: ev('nov-ruling-wrong-values', '2026-11-07T15:11:00-08:00', 'match_ruled',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', home: 'copper', away: 'moss', home_report: [2, 0], away_report: [1, 2], score: [1, 2], reason: 'Wrong frozen value'}),
  rulingAgain: ev('nov-ruling-again', '2026-11-07T15:30:00-08:00', 'match_ruled',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', home: 'copper', away: 'moss', home_report: [2, 1], away_report: [1, 2], score: [2, 1], reason: 'Second ruling attempt'}),
  rulingOtherPair: ev('nov-ruling-other-pair', '2026-11-07T15:15:00-08:00', 'match_ruled',
    {actor_id: 'desk', edition_id: N, round_id: 'r1', home: 'copper', away: 'fern', home_report: [2, 1], away_report: [1, 2], score: [1, 2], reason: 'No such fixture'}),
  rulingByPlayer: ev('nov-ruling-by-sam', '2026-11-07T15:12:00-08:00', 'match_ruled',
    {actor_id: 'sam', edition_id: N, round_id: 'r1', home: 'copper', away: 'moss', home_report: [2, 1], away_report: [1, 2], score: [1, 2], reason: 'Player forged ruling'})
};

const doors = (team, players, round = 'r1', base = '2026-11-07T13:3') => players.map((p, i) => ev(`${p}-${round}-door`, `${base}${i + 1}:00-08:00`,
  'arrival_recorded', {actor_id: 'desk', edition_id: N, round_id: round, team_id: team, lineup: players, player_id: p}));

const withdraw = (team, captain, at) => ev(`${team}-withdraws-${at.slice(5, 16).replace(/[-:T]/g, '')}`, at, 'peer_action',
  {actor_id: captain, edition_id: N, team_id: team, action: 'withdraw', seed_entry_id: `${team}-seed-entry`});

// Every named team's locked pair at the door for a round, in time order: {copper: ['inez', 'bo'], ...}, day "2026-11-07".
const allDoors = (pairs, round, day) => Object.entries(pairs).flatMap(([team, players], i) => doors(team, players, round, `${day}T13:${3 + i % 3}`))
  .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));

// A peer captain's score report, in the published home/away order.
const report = (team, captain, round, home, away, score, at) => ev(`${team}-reports-${round}-${score.join('')}`, at, 'peer_action',
  {actor_id: captain, edition_id: N, team_id: team, action: 'score', round_id: round, home, away, score});

module.exports = {N, ...proposal, ...extra, proposal, extra, doors, allDoors, withdraw, report};
