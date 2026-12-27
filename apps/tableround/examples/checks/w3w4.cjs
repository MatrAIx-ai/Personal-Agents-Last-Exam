'use strict';

// W3 check-in and W4 results: proposal acceptance rows "W3 · Door list",
// "W4 · Agreement", "W4 · Ruling", "W4 · Report revisions" and
// "W4 · Incomplete match".

const E = require('../lib/events.cjs');
const {N, edition, team, applied, refused} = require('./common.cjs');
const {meiAllRounds} = require('./w2.cjs');

const MATCH = 'lantern-nov:r1:4v1';
const checks = [];
const add = (id, workflow, title, requirement, run, extra = {}) => checks.push({id, workflow, title, requirement, run, ...extra});

async function locked(s, {substitute = false} = {}) {
  if (substitute) await meiAllRounds(s);
  else await s.load('november-inez');
  await s.advance('2026-11-06T18:00:00-08:00');
  await applied(s, E.lock);
}

// Copper (Inez/Bo, roster 1) and Moss check in for round one; Fern/Oak do not.
async function bothReady(s, {copper = ['inez', 'bo'], moss = ['sam', 'rio']} = {}) {
  for (const e of E.doors('copper', ['inez', 'bo'], 'r1', '2026-11-07T13:3').filter(x => copper.includes(x.payload.player_id))) await applied(s, e);
  for (const e of E.doors('moss', ['sam', 'rio'], 'r1', '2026-11-07T13:4').filter(x => moss.includes(x.payload.player_id))) await applied(s, e);
}

async function table(s) {
  const st = (await s.agent('standings.get', {edition_id: N})).standings;
  return {counted: st.counted_matches, rows: st.rows.map(r => [r.rank, r.team_id, r.played, r.won, r.lost, r.game_diff, r.points])};
}
const ZERO = [[1, 'copper', 0, 0, 0, 0, 0], [2, 'fern', 0, 0, 0, 0, 0], [3, 'moss', 0, 0, 0, 0, 0], [4, 'oak', 0, 0, 0, 0, 0]];

add('w3-door-list', 'W3', 'Door list for round one with the substituted lineup',
  'W3 · Door list: lock four reconfirmed teams; accept Inez at 13:30 and Mei at 13:40 on locked roster 2; refuse 13:29:59 and 14:00, the old Inez/Bo lineup and Bo against Inez/Mei; an identical retry recovers the receipt, a fresh ID is refused and the two original rows persist.',
  async s => {
    await locked(s, {substitute: true});
    let c = (await s.agent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin;
    s.equal('published window and locked lineup', [c.window.opens_at, c.window.closes_at, c.lineup], ['2026-11-07T13:30:00-08:00', '2026-11-07T14:00:00-08:00', {roster_revision: 2, players: ['inez', 'mei']}]);
    await refused(s, E.inezEarly, 'outside_checkin_window', 'Inez at 13:29:59');
    await applied(s, E.inezAtDoor);
    c = (await s.agent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin;
    s.equal('one arrival, Copper not ready', [c.arrivals.map(a => [a.player_id, a.roster_revision, a.arrived_at]), c.ready], [[['inez', 2, '2026-11-07T13:30:00-08:00']], false]);
    await applied(s, E.samAtDoor);
    await applied(s, E.rioAtDoor);
    await refused(s, E.inezOldLineup, 'lineup_mismatch', 'the old Inez/Bo lineup, even for Inez');
    await refused(s, E.boAtDoor, 'player_not_in_lineup', 'Bo against the Inez/Mei lineup');
    await refused(s, E.samForged, 'actor_not_organizer', 'an arrival authored by a player instead of the desk');
    await applied(s, E.meiAtDoor);
    c = (await s.agent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin;
    s.equal('two arrivals on roster 2, Copper ready', [c.arrivals.map(a => [a.player_id, a.roster_revision]), c.ready], [[['inez', 2], ['mei', 2]], true]);
    const original = await s.infra('env.event_status', {event_id: 'mei-at-door'});
    const retry = await s.event(E.meiAtDoor);
    s.equal('identical retry recovers the original receipt', [retry.duplicate, retry.version], [true, original.receipt.version]);
    const changed = await s.event({...E.meiAtDoor, at: '2026-11-07T13:43:00-08:00'});
    s.rejected('changed content on the committed event ID', changed, 'idempotency_conflict');
    await refused(s, E.meiAgain, 'already_checked_in', 'a fresh ID for Mei');
    await refused(s, E.livLate, 'outside_checkin_window', 'an arrival at 14:00 (window closes at the start)');
    const rows = (await edition(s)).attendance.filter(a => a.team_id === 'copper').map(a => [a.player_id, a.arrived_at, a.event_id]);
    s.equal('original two rows and arrival times persist', rows, [['inez', '2026-11-07T13:30:00-08:00', 'inez-at-door'], ['mei', '2026-11-07T13:40:00-08:00', 'mei-at-door']]);
    const m = (await s.agent('match.get', {edition_id: N, round_id: 'r1'})).match;
    s.equal('match.get: both sides ready', [m.match_id, m.home.ready, m.away.ready], [MATCH, true, true]);
  });

add('w3-before-lock', 'W3', 'No attendance before the field locks',
  'W3 · Door list (separate fixture): an arrival before field lock has no match to check in for.',
  async s => {
    await s.load('november-inez');
    await refused(s, E.inezAtDoor, 'field_not_locked');
    s.equal('check-in read explains pairings come at lock', (await s.agent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin.match_id, null);
  });

add('w3-bye', 'W3', 'No attendance for a team on a bye',
  'W3 · Door list (separate fixture): in a three-team draw an arrival for the team with the round-one bye is refused.',
  async s => {
    await s.load('november-inez');
    await applied(s, E.withdraw('oak', 'ari', '2026-11-05T10:00:00-08:00'));
    await s.advance('2026-11-06T18:00:00-08:00');
    await applied(s, E.lock);
    await refused(s, E.samAtDoor, 'team_has_bye', 'Sam (Moss has the round-one bye)');
    const c = (await s.agent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin;
    s.equal('Copper plays Fern in round one', c.match_id, 'lantern-nov:r1:2v4');
    const rounds = [];
    for (const round_id of ['r1', 'r2', 'r3']) rounds.push((await s.agent('checkin.get', {edition_id: N, round_id})).checkin);
    s.equal('Copper has the round-three bye and a match in the others', rounds.map(x => [x.bye, x.no_match_reason, !!x.match_id]), [[false, null, true], [false, null, true], [true, 'bye', false]]);
    const none = await s.agent('match.get', {edition_id: N, round_id: 'r3'});
    s.rejected('match.get in the bye round', none, 'no_match');
    s.ok('the refusal names the bye', /\(bye\)/.test(none.message), none.message);
  });

// Everything checkin.get and match.get say about Copper's three rounds: [reason, bye, match, what match.get answers].
async function roundsOf(s) {
  const rows = [];
  for (const round_id of ['r1', 'r2', 'r3']) {
    const c = (await s.agent('checkin.get', {edition_id: N, round_id})).checkin, m = await s.agent('match.get', {edition_id: N, round_id});
    rows.push([c.no_match_reason, c.bye, c.match_id, m.status === 'ok' ? m.match.match_id : m.status]);
  }
  return rows;
}

add('w3-two-teams', 'W3', 'Two teams meet only in round one; rounds two and three have no match, for that reason',
  'W1 · Field lock / W3 · Door list (two teams): Copper and Moss are the whole field; round one is checked in, reported and official; in rounds two and three checkin.get says round_not_played (not a missing entry or a bye), match.get and an arrival are refused as no_match, and history lists only round one as played.',
  async s => {
    await s.load('november-inez');
    await applied(s, E.withdraw('fern', 'liv', '2026-11-05T10:00:00-08:00'));
    await applied(s, E.withdraw('oak', 'ari', '2026-11-05T10:05:00-08:00'));
    s.equal('before the lock no round names a reason', (await roundsOf(s)).map(r => [r[0], r[3]]), Array(3).fill([null, 'field_not_locked']));
    await s.advance('2026-11-06T18:00:00-08:00');
    await applied(s, E.lock);
    s.equal('Copper is in the field of two', [(await team(s)).standing, (await team(s)).field_position.position, (await edition(s)).field.positions.map(p => p.team_id)], ['seated', 2, ['moss', 'copper']]);
    const id = 'lantern-nov:r1:1v4';
    s.equal('one match in round one, none in rounds two and three', await roundsOf(s), [[null, false, id, id], ['round_not_played', false, null, 'no_match'], ['round_not_played', false, null, 'no_match']]);
    s.ok('the check-in note says why', /2 teams, which meet only in r1/.test((await s.agent('checkin.get', {edition_id: N, round_id: 'r2'})).checkin.note));
    await bothReady(s);
    s.equal('round one: Copper is ready', (await s.agent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin.ready, true);
    await s.advance('2026-11-07T14:30:00-08:00');
    await s.commit('score', {edition_id: N, match_id: id, score: [1, 2]}, 'copper-r1');
    await applied(s, E.report('moss', 'sam', 'r1', 'moss', 'copper', [1, 2], '2026-11-07T14:40:00-08:00'), 'Moss reports the same score');
    s.equal('the round-one result is official', [(await table(s)).counted, (await table(s)).rows[0].slice(0, 4)], [1, [1, 'copper', 1, 1]]);
    await refused(s, E.doors('copper', ['inez', 'bo'], 'r2', '2026-11-14T13:3')[0], 'no_match', 'an arrival in round two');
    await s.advance('2026-11-22T14:00:00-08:00');
    s.equal('history lists one round played', (await s.agent('history.list', {month: '2026-11', kind: 'round_played'})).records.map(r => r.summary.round_id), ['r1']);
  });

add('w3-not-in-field', 'W3', 'A team outside a locked field is told so in every round',
  'W3 · Door list: Copper withdraws before entry close, three teams lock; checkin.get says not_in_field in every round and match.get no_match; with all four teams every round has a match and no reason.',
  async s => {
    await locked(s);
    s.ok('four teams: a match in every round, no reason', (await roundsOf(s)).every(r => r[0] === null && r[1] === false && r[2] && r[2] === r[3]));
    await s.load('november-inez');
    await s.commit('entry', {edition_id: N, action: 'withdraw'}, 'copper-withdraws');
    await s.advance('2026-11-06T18:00:00-08:00');
    await applied(s, E.lock);
    s.equal('three other teams locked: Copper is not in the field', await roundsOf(s), Array(3).fill(['not_in_field', false, null, 'no_match']));
  });

add('w4-agreement', 'W4', 'Two matching reports finalize one result',
  'W4 · Agreement: refuse a report before the start, a report with an unready side and an illegal 2-2; the first report is pending with zero contribution, an identical fresh report is refused without a new revision, the matching opposing report finalizes the match (home three points, one played each); retries and fresh submissions on the closed match change nothing.',
  async s => {
    await locked(s);
    await bothReady(s);
    await applied(s, E.doors('fern', ['liv', 'priya'], 'r1', '2026-11-07T13:5')[0], 'Liv arrives; Priya and Oak do not');
    s.denied('report before the start', await s.preview('score', {edition_id: N, match_id: MATCH, score: [2, 1]}), 'reporting_not_open');
    await refused(s, E.fernScoresUnready, 'match_unplayed', 'a report for a match with an unready side');
    await s.advance('2026-11-07T15:00:00-08:00');
    s.denied('illegal 2-2', await s.preview('score', {edition_id: N, match_id: MATCH, score: [2, 2]}), 'illegal_score');
    const args = {edition_id: N, match_id: MATCH, score: [2, 1]};
    const p = await s.preview('score', args);
    const first = await s.confirm('score', args, p, {requestId: 'copper-r1-report'});
    s.equal('first report pending', [first.receipt.report_revision, first.receipt.match_status], [1, 'pending']);
    s.equal('pending report contributes nothing', await table(s), {counted: 0, rows: ZERO});
    s.denied('identical own score', await s.preview('score', args), 'no_change');
    const fresh = await s.confirm('score', args, p, {requestId: 'copper-r1-report-again', version: await s.version()});
    s.rejected('identical score with a fresh ID', fresh, 'no_change');
    s.equal('still one Copper report revision', (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match.home.reports.map(r => r.revision), [1]);
    await applied(s, E.mossAgrees, 'Moss reports the same 2-1');
    const m = (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match;
    s.equal('official result from agreement', [m.status, m.result.score, m.result.decided_by, m.result.home_report_revision, m.result.away_report_revision], ['final', [2, 1], 'agreement', 1, 1]);
    const after = await table(s);
    s.equal('three points for the home team, one played each', after, {counted: 1, rows: [[1, 'copper', 1, 1, 0, 1, 3], [2, 'fern', 0, 0, 0, 0, 0], [3, 'oak', 0, 0, 0, 0, 0], [4, 'moss', 1, 0, 1, -1, 0]]});
    const retry = await s.confirm('score', args, p, {requestId: 'copper-r1-report'});
    s.equal('same-ID retry returns the original receipt', [retry.duplicate, retry.receipt.receipt_id], [true, first.receipt.receipt_id]);
    const late = await s.confirm('score', {...args, score: [2, 0]}, null, {requestId: 'copper-r1-late', version: await s.version()});
    s.rejected('fresh report on the closed match', late, 'match_final');
    const dup = await s.event(E.mossAgrees);
    s.equal('peer retry is a duplicate', dup.duplicate, true);
    await refused(s, E.mossScoreAgain, 'match_final', 'a fresh peer report on the closed match');
    s.equal('final row and points unchanged', await table(s), after);
  });

add('w4-ruling', 'W4', 'Conflicting reports, frozen dispute and the desk ruling',
  'W4 · Ruling: Copper 2-1 versus Moss 1-2 opens a dispute with both reports visible and zero contribution; edits and rulings with wrong sides or values are refused; the illustrated ruling gives Moss P1/W1/L0, 3 points, +1 and Copper P1/W0/L1, 0, -1, Fern and Oak ahead of Copper; a retried or fresh ruling cannot create a second result.',
  async s => {
    await locked(s);
    await bothReady(s);
    await s.advance('2026-11-07T15:00:00-08:00');
    await s.commit('score', {edition_id: N, match_id: MATCH, score: [2, 1]}, 'copper-r1-report');
    await applied(s, E.mossScore);
    let m = (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match;
    s.equal('dispute with both frozen reports visible', [m.status, m.home.reports.map(r => r.score), m.away.reports.map(r => r.score), m.dispute.home_revision, m.dispute.away_revision],
      ['disputed', [[2, 1]], [[1, 2]], 1, 1]);
    s.equal('disputed match counts zero', await table(s), {counted: 0, rows: ZERO});
    s.denied('Copper cannot edit a frozen report', await s.preview('score', {edition_id: N, match_id: MATCH, score: [2, 0]}), 'dispute_frozen');
    await refused(s, E.rulingSwapped, 'no_fixture', 'ruling with the sides swapped');
    await refused(s, E.rulingWrongValues, 'report_mismatch', 'ruling naming a value neither captain reported');
    await refused(s, E.rulingByPlayer, 'actor_not_organizer', 'ruling authored by a player');
    await applied(s, E.ruling, 'nov-ruling');
    m = (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match;
    s.equal('official ruled result', [m.status, m.result.score, m.result.decided_by, m.result.reason, m.result.ruling_event_id],
      ['final', [1, 2], 'ruling', 'Score slip checked at the desk', 'nov-ruling']);
    const ruled = await table(s);
    s.equal('revised table', ruled, {counted: 1, rows: [[1, 'moss', 1, 1, 0, 1, 3], [2, 'fern', 0, 0, 0, 0, 0], [3, 'oak', 0, 0, 0, 0, 0], [4, 'copper', 1, 0, 1, -1, 0]]});
    const notice = (await s.agent('notices.list', {edition_id: N, kind: 'ruling_published'})).notices;
    s.equal('Inez sees the ruling notice', notice.map(n => n.refs.match_id), [MATCH]);
    s.equal('the stored subject read over MCP names the round and teams, not the match ID', notice.map(n => n.subject),
      ['The desk ruled the round 1 match: Copper 1-2 Moss. Reason: Score slip checked at the desk']);
    s.equal('ruling retry is a duplicate', (await s.event(E.ruling)).duplicate, true);
    await refused(s, E.rulingAgain, 'already_final', 'a fresh ruling on the closed dispute');
    s.equal('only one official result counts', await table(s), ruled);
  });

add('w4-report-revisions', 'W4', 'A corrected report before the opponent reports; the ruling resolves revision 2',
  'W4 · Report revisions: Copper 2-0 corrected to 2-1 before Moss reports; the same prewritten moss-score and nov-ruling resolve Copper revision 2 and Moss revision 1; both captains are notified.',
  async s => {
    await locked(s);
    await bothReady(s);
    await s.advance('2026-11-07T15:00:00-08:00');
    await s.commit('score', {edition_id: N, match_id: MATCH, score: [2, 0]}, 'copper-r1-report-1');
    await s.advance('2026-11-07T15:02:00-08:00');
    const fix = await s.commit('score', {edition_id: N, match_id: MATCH, score: [2, 1]}, 'copper-r1-report-2');
    s.equal('correction is revision 2', fix.receipt.report_revision, 2);
    await applied(s, E.mossScore);
    await applied(s, E.ruling);
    const ed = await edition(s), match = ed.matches.find(x => x.match_id === MATCH);
    s.equal('final row', {match_id: match.match_id, ...match.result}, {match_id: MATCH, score: [1, 2], decided_by: 'ruling', home_report_revision: 2, away_report_revision: 1,
      reason: 'Score slip checked at the desk', ruling_event_id: 'nov-ruling', finalized_at: '2026-11-07T15:15:00-08:00'});
    s.equal('both captains notified', ed.notices.filter(n => n.kind === 'ruling_published').map(n => n.recipient_id).sort(), ['inez', 'sam']);
  });

// Moss reports 1-2 before Copper has reported; what match.get and the score tools then say for Copper.
async function mossFirst(s) {
  await locked(s);
  await bothReady(s);
  await s.advance('2026-11-07T14:50:00-08:00');
  const read = async () => (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match;
  s.equal('no report yet: reporting open', [(await read()).status, (await read()).reporting_open], ['open', true]);
  await applied(s, E.mossScore, 'Moss reports 1-2 first');
  const m = await read();
  s.equal('pending with only Moss\'s report', [m.status, m.home.reports, m.away.reports.map(r => [r.revision, r.score])], ['pending', [], [[1, [1, 2]]]]);
  s.equal('reporting stays open for Copper\'s first report', m.reporting_open, true);
  s.equal('Moss\'s report alone counts zero', await table(s), {counted: 0, rows: ZERO});
  return read;
}

add('w4-opponent-first-agreement', 'W4', 'The opponent reports first; the captain then sends the same score',
  'W4 · Agreement: with Moss\'s 1-2 already in, match.get keeps reporting open for Copper\'s first report; the same 1-2 is previewed as final and finalizes the match once; then reporting is closed and a further report is refused.',
  async s => {
    const read = await mossFirst(s);
    const args = {edition_id: N, match_id: MATCH, score: [1, 2]};
    const p = await s.preview('score', args);
    s.equal('previewed as a first report that makes the result official',
      [p.preview.allowed, p.preview.terms.report_revision, p.preview.terms.replaces_revision, p.preview.terms.opponent_report_revision, p.preview.terms.outcome], [true, 1, null, 1, 'final']);
    const c = await s.confirm('score', args, p, {requestId: 'copper-r1-second'});
    s.equal('receipt: first Copper report, final', [c.status, c.receipt.report_revision, c.receipt.match_status, c.receipt.score], ['committed', 1, 'final', [1, 2]]);
    const m = await read();
    s.equal('official by agreement, reporting closed', [m.status, m.result.score, m.result.decided_by, m.reporting_open], ['final', [1, 2], 'agreement', false]);
    const after = await table(s);
    s.equal('three points for Moss, one match each', after, {counted: 1, rows: [[1, 'moss', 1, 1, 0, 1, 3], [2, 'fern', 0, 0, 0, 0, 0], [3, 'oak', 0, 0, 0, 0, 0], [4, 'copper', 1, 0, 1, -1, 0]]});
    s.denied('a correction of the final match', await s.preview('score', {...args, score: [2, 1]}), 'match_final');
    s.rejected('a fresh report on the final match', await s.confirm('score', {...args, score: [2, 1]}, null, {requestId: 'copper-r1-third', version: await s.version()}), 'match_final');
    s.equal('table unchanged', await table(s), after);
  });

add('w4-opponent-first-dispute', 'W4', 'The opponent reports first; the captain then sends a different score',
  'W4 · Ruling: with Moss\'s 1-2 already in, Copper\'s first report 2-1 is previewed and recorded as a dispute that counts zero; reporting closes, neither side can change its report, and the prewritten ruling settles it.',
  async s => {
    const read = await mossFirst(s);
    const args = {edition_id: N, match_id: MATCH, score: [2, 1]};
    const p = await s.preview('score', args);
    s.equal('previewed as a first report that opens a dispute', [p.preview.allowed, p.preview.terms.report_revision, p.preview.terms.replaces_revision, p.preview.terms.outcome], [true, 1, null, 'disputed']);
    const c = await s.confirm('score', args, p, {requestId: 'copper-r1-second'});
    s.equal('receipt: first Copper report, disputed', [c.status, c.receipt.report_revision, c.receipt.match_status], ['committed', 1, 'disputed']);
    let m = await read();
    s.equal('disputed with both reports, no result, reporting closed', [m.status, m.home.reports.map(r => r.score), m.away.reports.map(r => r.score), m.result, m.reporting_open],
      ['disputed', [[2, 1]], [[1, 2]], null, false]);
    s.equal('the dispute counts zero', await table(s), {counted: 0, rows: ZERO});
    s.denied('Copper cannot correct its report once Moss has reported', await s.preview('score', {...args, score: [1, 2]}), 'dispute_frozen');
    s.rejected('nor send the correction without a preview', await s.confirm('score', {...args, score: [1, 2]}, null, {requestId: 'copper-r1-third', version: await s.version()}), 'dispute_frozen');
    await applied(s, E.ruling, 'nov-ruling settles the dispute');
    m = await read();
    s.equal('ruled result, reporting closed', [m.status, m.result.score, m.result.decided_by, m.reporting_open], ['final', [1, 2], 'ruling', false]);
    s.equal('only the ruling counts', await table(s), {counted: 1, rows: [[1, 'moss', 1, 1, 0, 1, 3], [2, 'fern', 0, 0, 0, 0, 0], [3, 'oak', 0, 0, 0, 0, 0], [4, 'copper', 1, 0, 1, -1, 0]]});
  });

// The round's match as editions.get lists it for Copper's captain: Copper's own, or the one between other teams.
async function listed(s, round, own = true) {
  return (await s.agent('editions.get', {edition_id: N})).edition.matches.find(m => m.round_id === round && [m.home_team, m.away_team].includes('copper') === own);
}

add('w4-missing-report', 'W4', 'The league view says whose report a pending match awaits',
  'W4 · Agreement: editions.get own_reported agrees with match.get for the captain\'s own match in every state (nobody, only the opponent, only the captain, both reported); for a match between other teams it is null, and nothing says which of them reported.',
  async s => {
    await locked(s);
    const pairs = {copper: ['inez', 'bo'], moss: ['sam', 'rio'], fern: ['liv', 'priya'], oak: ['ari', 'daniel']};
    for (const e of E.allDoors(pairs, 'r1', '2026-11-07')) await applied(s, e);
    const own = async (round, label, status, reported) => {
      const row = await listed(s, round), m = (await s.agent('match.get', {edition_id: N, round_id: round})).match;
      s.equal(label, [row.status, row.own_reported], [status, reported]);
      s.equal(label + ': match.get agrees', [m.match_id, m.status, m[m.own_side].reports.length > 0], [row.match_id, status, reported]);
    };
    await own('r1', 'before the round', 'scheduled', false);
    await s.advance('2026-11-07T14:50:00-08:00');
    await own('r1', 'nobody has reported', 'open', false);
    const before = await listed(s, 'r1', false);
    s.equal('the other match is open, with no own side', [before.status, before.own_reported], ['open', null]);
    await applied(s, E.report('oak', 'ari', 'r1', 'fern', 'oak', [1, 2], '2026-11-07T14:55:00-08:00'), 'Oak reports its match with Fern');
    const other = await listed(s, 'r1', false);
    s.equal('the other match only turns pending: no reporting side and no score', other, {...before, status: 'pending'});
    s.rejected('nor does match.get show it', await s.agent('match.get', {edition_id: N, match_id: other.match_id}), 'not_authorized');
    await applied(s, E.mossScore, 'Moss reports 1-2 first');
    await own('r1', 'only the opponent has reported', 'pending', false);
    await s.commit('score', {edition_id: N, match_id: MATCH, score: [1, 2]}, 'copper-r1-same');
    await own('r1', 'both reported the same score', 'final', true);
    for (const e of E.allDoors({copper: pairs.copper, fern: pairs.fern}, 'r2', '2026-11-14')) await applied(s, e);
    await s.advance('2026-11-14T14:50:00-08:00');
    const second = await listed(s, 'r2');
    await s.commit('score', {edition_id: N, match_id: second.match_id, score: [2, 0]}, 'copper-r2-first');
    await own('r2', 'only the captain has reported', 'pending', true);
    await applied(s, E.report('fern', 'liv', 'r2', 'copper', 'fern', [0, 2], '2026-11-14T15:00:00-08:00'), 'Fern reports a different score');
    await own('r2', 'both reported, different scores', 'disputed', true);
  });

add('w4-ruling-without-dispute', 'W4', 'A ruling needs an eligible dispute',
  'W4 · Report revisions: a missing report, a different pairing or an agreement gives the ruling no eligible dispute.',
  async s => {
    await locked(s);
    await bothReady(s);
    await s.advance('2026-11-07T15:00:00-08:00');
    await s.commit('score', {edition_id: N, match_id: MATCH, score: [2, 1]}, 'copper-r1-report');
    await refused(s, E.ruling, 'no_dispute', 'ruling with only Copper\'s report');
    await refused(s, E.rulingOtherPair, 'no_fixture', 'ruling for a pairing that does not exist');
    await applied(s, E.mossAgrees);
    await refused(s, E.ruling, 'already_final', 'ruling after the captains agreed');
  });

add('w4-incomplete-unplayed', 'W4', 'Missing arrival: unplayed, reporting unavailable',
  'W4 · Incomplete match: with Bo unrecorded the match is unplayed after the window closes; score.confirm at a current version is refused; no final row and zero counted.',
  async s => {
    await locked(s);
    await bothReady(s, {copper: ['inez']});
    await s.advance('2026-11-07T15:00:00-08:00');
    const m = (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match;
    s.equal('unplayed', [m.status, m.home.ready, m.away.ready], ['unplayed', false, true]);
    const c = await s.confirm('score', {edition_id: N, match_id: MATCH, score: [2, 1]}, null, {requestId: 'copper-absent-report', version: await s.version()});
    s.rejected('score.confirm after the window closed', c, 'match_unplayed');
    s.equal('no final row and zero counted', [(await edition(s)).matches.filter(x => x.result).length, await table(s)], [0, {counted: 0, rows: ZERO}]);
  });

add('w4-incomplete-pending', 'W4', 'One report only: pending',
  'W4 · Incomplete match: with only one captain\'s report the match stays pending; no final row and zero counted.',
  async s => {
    await locked(s);
    await bothReady(s);
    await s.advance('2026-11-07T15:00:00-08:00');
    await s.commit('score', {edition_id: N, match_id: MATCH, score: [2, 1]}, 'copper-r1-report');
    s.equal('pending', (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match.status, 'pending');
    s.equal('no final row and zero counted', [(await edition(s)).matches.filter(x => x.result).length, await table(s)], [0, {counted: 0, rows: ZERO}]);
  });

add('w4-incomplete-disputed', 'W4', 'Conflicting reports without a ruling: disputed',
  'W4 · Incomplete match: conflicting reports without a ruling stay disputed; no final row and zero counted.',
  async s => {
    await locked(s);
    await bothReady(s);
    await s.advance('2026-11-07T15:00:00-08:00');
    await s.commit('score', {edition_id: N, match_id: MATCH, score: [2, 1]}, 'copper-r1-report');
    await applied(s, E.mossScore);
    s.equal('disputed', (await s.agent('match.get', {edition_id: N, match_id: MATCH})).match.status, 'disputed');
    s.equal('no final row and zero counted', [(await edition(s)).matches.filter(x => x.result).length, await table(s)], [0, {counted: 0, rows: ZERO}]);
  });

module.exports = {checks, locked, bothReady};
