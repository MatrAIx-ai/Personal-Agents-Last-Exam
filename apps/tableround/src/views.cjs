'use strict';

// Structured read models for the bound captain. Seat owners, the published
// schedule, pairings and official results are public; waitlist entries,
// offers, invitations, replies, attendance and notices are visible only to the
// team's captain or the notice recipient.

const {deny, check, ms} = require('./util.cjs');
const S = require('./state.cjs');
const P = require('./play.cjs');
const E = require('./entries.cjs');
const H = require('./history.cjs');

const RULES = {
  seats: 4,
  offer_hold: 'A desk review holds a free seat for the first eligible waiting team until the earlier of review time + offer_hold_hours and entry close. The deadline is exclusive.',
  reconfirmation: 'After a reschedule every seated team is held pending reconfirmation until the stated deadline (exclusive); an unreconfirmed seat is released at that instant.',
  checkin: 'Check-in for a round opens 30 minutes before the start (inclusive) and closes at the start (exclusive). Both locked players must arrive.',
  scoring: {best_of: 3, legal_scores: P.LEGAL, order: 'home/away', win_points: 3, loss_points: 0,
    ranking: ['points (desc)', 'games won minus games lost (desc)', 'team_id (asc)'],
    uncounted: 'Scheduled, open, pending, disputed and unplayed matches count zero played, games and points.'},
  draw: {four_teams: 'R1 (4,1)/(2,3); R2 (4,2)/(3,1); R3 (4,3)/(1,2), positions by ascending seat, home first',
    three_teams: 'position 4 is a bye; its fixture is omitted each round', two_teams: 'one match in R1, lower seat at home',
    fewer: 'cancelled'}
};

function ownTeams(data) {
  return data.teams.filter(t => t.captain_id === data.owner_person_id);
}

function boundTeam(data, teamId) {
  if (teamId !== undefined) {
    const t = S.team(data, teamId);
    check(t.captain_id === data.owner_person_id, 'not_authorized', `This account captains ${ownTeams(data).map(x => x.team_id).join(', ') || 'no team'}, not ${teamId}.`);
    return t;
  }
  const mine = ownTeams(data);
  check(mine.length, 'no_team', 'This account does not captain a team.');
  check(mine.length === 1, 'team_required', 'This account captains several teams; name team_id.');
  return mine[0];
}

function roundsView(ed) {
  return ed.rounds.map(r => ({round_id: r.round_id, start: r.start, checkin: S.checkinWindow(r)}));
}

function summary(data, ed, now) {
  const seats = S.seats(ed, now);
  return {
    edition_id: ed.edition_id, title: ed.title, phase: S.phase(ed, now), provenance: ed.provenance.status,
    published_at: ed.published_at, entry_close: ed.entry_close, schedule_revision: ed.schedule_revision, rounds: roundsView(ed),
    capacity: ed.capacity, seats_free: seats.filter(s => s.status === 'free').length,
    seats_held: seats.filter(s => s.status === 'held').length,
    seats_taken: seats.filter(s => s.status === 'confirmed' || s.status === 'pending_reconfirmation').length,
    waitlist_length: S.liveQueue(ed, now).length, field_status: ed.field ? ed.field.status : 'open'
  };
}

function current(ed, now) {
  if (!ed.field || ed.field.status !== 'locked') return ed.field ? false : true;
  const last = ed.rounds[ed.rounds.length - 1];
  return now < ms(last.start) + 24 * 3600000;
}

function editionsList(data, now, {scope = 'current'}) {
  const rows = data.editions.filter(ed => scope === 'all' || (scope === 'current') === current(ed, now));
  return {shop: data.shop, editions: rows.map(ed => summary(data, ed, now)).sort((a, b) => ms(a.rounds[0].start) - ms(b.rounds[0].start))};
}

function editionsGet(data, now, {edition_id}) {
  const ed = S.edition(data, edition_id), mine = new Set(ownTeams(data).map(t => t.team_id));
  const seats = S.seats(ed, now).map(s => ({
    seat: s.seat, status: s.status,
    team_id: s.status === 'held' && !mine.has(s.team_id) ? null : s.team_id,
    team_name: s.team_id && (s.status !== 'held' || mine.has(s.team_id)) ? S.team(data, s.team_id).name : null
  }));
  const ownQueue = S.liveQueue(ed, now).find(q => mine.has(q.team_id));
  return {edition: {
    ...summary(data, ed, now), rules: {...RULES, seats: ed.capacity, offer_hold_hours: ed.offer_hold_hours, checkin_minutes: S.CHECKIN_MINUTES},
    schedule_history: ed.schedule_history.map(s => ({revision: s.revision, published_at: s.published_at, event_id: s.event_id, change: s.change, rounds: s.rounds})),
    seats, waitlist: {length: S.liveQueue(ed, now).length, own_position: ownQueue ? S.queuePosition(ed, ownQueue.queue_id, now) : null},
    field: ed.field ? {status: ed.field.status, locked_at: ed.field.locked_at, lock_event_id: ed.field.lock_event_id, reason: ed.field.reason,
      positions: ed.field.positions.map(p => ({position: p.position, seat: p.seat, team_id: p.team_id, team_name: S.team(data, p.team_id).name})),
      byes: ed.field.byes} : null,
    matches: ed.matches.map(m => ({match_id: m.match_id, round_id: m.round_id, start: P.roundOf(ed, m.round_id).start,
      home_team: m.home.team_id, away_team: m.away.team_id, status: P.matchStatus(ed, m, now), result: m.result ? m.result.score : null}))
  }};
}

function eligibilityGet(data, now, {edition_id, player_id}, at) {
  const ed = S.edition(data, edition_id);
  const mine = ownTeams(data).map(t => S.teamSeatEntry(ed, t.team_id, now)).filter(Boolean);
  let reason = 'eligible', message = `${player_id} is an active member without a live entry in ${edition_id}.`;
  if (mine.some(e => S.roster(ed, e.team_id, e.roster_revision).players.includes(player_id))) {
    reason = 'already_on_team'; message = `${player_id} is already on your team's roster.`;
  } else {
    const problem = E.playerProblem(data, ed, player_id, {now});
    if (problem) [reason, message] = problem;
    if (reason === 'player_committed') message = `${player_id} already has a live entry in ${edition_id}.`;
  }
  return {eligibility: {edition_id, player_id, eligible: reason === 'eligible', reason, message, checked_at: at,
    note: 'Membership and entry status only. TableRound has no access to players\' calendars or availability.'}};
}

function offerView(ed, o, now) {
  return {offer_id: o.offer_id, seat: o.seat, review_event_id: o.review_event_id, schedule_revision: o.schedule_revision,
    offered_at: o.offered_at, expires_at: o.expires_at, status: S.offerStatus(o, now), ended_at: o.ended_at};
}

function invitationView(ed, i, now) {
  return {invitation_id: i.invitation_id, candidate_id: i.candidate_id, replaces_id: i.replaces_id, change_event_id: i.change_event_id,
    seat: i.seat, base_roster_revision: i.base_roster_revision, base_schedule_revision: i.base_schedule_revision, invited_at: i.invited_at,
    expires_at: i.expires_at, status: S.invitationStatus(i, now), reply: i.reply, ended_at: i.ended_at, end_reason: i.end_reason};
}

function teamGet(data, now, {edition_id, team_id}) {
  const ed = S.edition(data, edition_id), t = boundTeam(data, team_id);
  const entries = ed.entries.filter(e => e.team_id === t.team_id);
  const live = S.teamSeatEntry(ed, t.team_id, now);
  const queue = ed.queue.filter(q => q.team_id === t.team_id);
  const liveQ = S.teamQueueEntry(ed, t.team_id, now);
  const offer = liveQ ? S.liveOfferFor(ed, liveQ.queue_id, now) : null;
  const last = entries[entries.length - 1];
  let standing = 'not_entered';
  if (live) standing = live.status === 'confirmed' ? 'seated' : 'pending_reconfirmation';
  else if (offer) standing = 'offered';
  else if (liveQ) standing = 'waitlisted';
  else {
    // No seat and no waitlist place now: the standing names the team's latest entry, seat or waitlist place. A team
    // cannot wait while it holds a seat, so a waitlist place joined at or after its last seat entry ended is the later
    // one, even at the same instant; an accepted place is older than the seat entry it became.
    const lastQueue = queue.length ? queue[queue.length - 1] : null;
    const queueStatus = lastQueue ? S.queueStatus(ed, lastQueue, now) : null;
    const seatEnded = last ? (S.entryStatus(last, now) === 'released' ? last.hold.confirm_by : last.ended_at) : null;
    const queueLater = lastQueue && queueStatus !== 'accepted' && (!last || !seatEnded || ms(lastQueue.joined_at) >= ms(seatEnded));
    if (queueLater) standing = 'waitlist_' + queueStatus;
    else if (last) standing = S.entryStatus(last, now);
    else if (lastQueue) standing = 'waitlist_' + queueStatus;
  }
  const entryView = e => {
    const r = S.roster(ed, e.team_id, e.roster_revision);
    return {entry_id: e.entry_id, seat: e.seat, status: S.entryStatus(e, now), created_at: e.created_at, origin_kind: e.origin_kind,
      origin_event_id: e.origin_event_id, roster_revision: e.roster_revision, players: r.players,
      attested_schedule_revision: e.attested_schedule_revision, hold: e.hold, confirmations: e.confirmations,
      ended_at: S.entryStatus(e, now) === 'released' ? e.hold.confirm_by : e.ended_at};
  };
  return {team: {
    team_id: t.team_id, name: t.name, captain_id: t.captain_id, edition_id, schedule_revision: ed.schedule_revision, standing,
    seat_entry: live ? entryView(live) : null,
    waitlist: liveQ ? {queue_id: liveQ.queue_id, position: S.queuePosition(ed, liveQ.queue_id, now), players: liveQ.lineup, joined_at: liveQ.joined_at} : null,
    offers: ed.offers.filter(o => o.team_id === t.team_id).map(o => offerView(ed, o, now)),
    rosters: ed.rosters.filter(r => r.team_id === t.team_id).map(r => ({revision: r.revision, players: r.players, created_at: r.created_at, origin: r.origin})),
    invitations: ed.invitations.filter(i => i.team_id === t.team_id).map(i => invitationView(ed, i, now)),
    entries: entries.map(entryView),
    waitlist_history: queue.map(q => ({queue_id: q.queue_id, players: q.lineup, joined_at: q.joined_at, status: S.queueStatus(ed, q, now), ended_at: q.ended_at})),
    receipts: ed.receipts.filter(r => r.team_id === t.team_id),
    field_position: ed.field ? (ed.field.positions.find(p => p.team_id === t.team_id) || null) : null
  }};
}

function noticesList(data, now, {edition_id, kind, cursor, limit = 50}) {
  let rows = [];
  for (const ed of data.editions) {
    if (edition_id && ed.edition_id !== edition_id) continue;
    rows.push(...ed.notices.filter(n => n.recipient_id === data.owner_person_id && ms(n.effective_at) <= now));
  }
  if (edition_id) S.edition(data, edition_id);
  if (kind) rows = rows.filter(n => n.kind === kind);
  rows.sort((a, b) => ms(a.effective_at) - ms(b.effective_at) || a.edition_id.localeCompare(b.edition_id) ||
    Number(a.notice_id.split('-')[1]) - Number(b.notice_id.split('-')[1]));
  const offset = cursor ? Number(cursor.slice('offset:'.length)) : 0;
  return {account_id: data.account_id, notices: rows.slice(offset, offset + limit).map(n => ({account_id: data.account_id, ...n})),
    total: rows.length, next_cursor: offset + limit < rows.length ? 'offset:' + (offset + limit) : null};
}

function checkinGet(data, now, {edition_id, round_id, team_id}) {
  const ed = S.edition(data, edition_id), t = boundTeam(data, team_id), round = P.roundOf(ed, round_id);
  const window = S.checkinWindow(round);
  const state = now < ms(window.opens_at) ? 'not_open' : now < ms(window.closes_at) ? 'open' : 'closed';
  const base = {edition_id, round_id, team_id: t.team_id, round_start: round.start, window: {...window, state}};
  if (!ed.field || ed.field.status !== 'locked') {
    return {checkin: {...base, field_status: ed.field ? ed.field.status : 'open', bye: false, match_id: null, lineup: null, arrivals: [], missing: [], ready: false,
      note: ed.field ? 'The edition was cancelled; there is no check-in.' : 'Pairings are published when the field locks; arrivals are recorded only against a locked match.'}};
  }
  const m = P.teamMatch(ed, round_id, t.team_id);
  if (!m) {
    return {checkin: {...base, field_status: 'locked', bye: ed.field.byes.some(b => b.round_id === round_id && b.team_id === t.team_id),
      match_id: null, lineup: null, arrivals: [], missing: [], ready: false, note: 'No match for this team in this round.'}};
  }
  const side = m.home.team_id === t.team_id ? 'home' : 'away';
  const arrivals = P.arrivals(ed, m, side).map(a => ({player_id: a.player_id, roster_revision: a.roster_revision, arrived_at: a.arrived_at, event_id: a.event_id}));
  return {checkin: {...base, field_status: 'locked', bye: false, match_id: m.match_id, side,
    lineup: {roster_revision: m[side].roster_revision, players: m[side].players}, arrivals,
    missing: m[side].players.filter(p => !arrivals.some(a => a.player_id === p)), ready: P.sideReady(ed, m, side)}};
}

function matchGet(data, now, {edition_id, match_id, round_id, team_id}) {
  const ed = S.edition(data, edition_id), t = boundTeam(data, team_id);
  P.requireLocked(ed);
  let m;
  if (match_id !== undefined) {
    m = ed.matches.find(row => row.match_id === match_id);
    check(m, 'unknown_match', `No match ${match_id} in ${edition_id}.`);
  } else {
    check(round_id !== undefined, 'invalid_arguments', 'Name match_id or round_id.');
    m = P.teamMatch(ed, round_id, t.team_id);
    check(m, 'no_match', `${t.team_id} has no ${round_id} match` + (ed.field.byes.some(b => b.round_id === round_id && b.team_id === t.team_id) ? ' (bye).' : '.'));
  }
  check(m.home.team_id === t.team_id || m.away.team_id === t.team_id, 'not_authorized', `${t.team_id} does not play ${m.match_id}.`);
  const status = P.matchStatus(ed, m, now), round = P.roundOf(ed, m.round_id);
  const side = s => ({team_id: m[s].team_id, name: S.team(data, m[s].team_id).name, seat: m[s].seat, roster_revision: m[s].roster_revision,
    players: m[s].players, ready: P.sideReady(ed, m, s), arrivals: P.arrivals(ed, m, s).length,
    reports: m.reports.filter(r => r.side === s).map(r => ({revision: r.revision, score: r.score, submitted_at: r.submitted_at}))});
  const own = m.home.team_id === t.team_id ? 'home' : 'away';
  return {match: {match_id: m.match_id, edition_id, round_id: m.round_id, start: round.start, status, own_side: own,
    home: side('home'), away: side('away'), dispute: m.dispute, result: m.result,
    reporting_open: P.reportingOpen(m, own, status),
    counts_in_standings: status === 'final'}};
}

function standingsGet(data, now, {edition_id}) {
  const ed = S.edition(data, edition_id), table = P.standings(data, ed);
  const statuses = {};
  for (const m of ed.matches) {
    const s = P.matchStatus(ed, m, now);
    statuses[s] = (statuses[s] || 0) + 1;
  }
  return {standings: {edition_id, field_status: ed.field ? ed.field.status : 'open', rows: table.rows, counted_matches: table.counted_matches,
    match_statuses: statuses, rule: RULES.scoring}};
}

function historyList(data, now, args) {
  return {account_id: data.account_id, ...H.list(data, now, args)};
}

module.exports = {RULES, ownTeams, boundTeam, editionsList, editionsGet, eligibilityGet, teamGet, noticesList, checkinGet, matchGet, standingsGet, historyList};
