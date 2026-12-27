'use strict';

// W2 after a reschedule: reconfirm the pair on file, or invite one candidate,
// wait for the candidate's recorded reply and confirm the replacement before
// the exclusive reconfirmation deadline.

const {check, deny, human} = require('./util.cjs');
const S = require('./state.cjs');
const E = require('./entries.cjs');
const {addReceipt, addNotice} = require('./records.cjs');

const OPEN = ['awaiting_reply', 'accepted'];

function pendingEntry(ed, teamId, c) {
  check(ed.status !== 'cancelled', 'edition_cancelled', `${ed.edition_id} was cancelled; no seat awaits reconfirmation.`);
  const live = S.teamSeatEntry(ed, teamId, c.now);
  if (!live) {
    const last = ed.entries.filter(e => e.team_id === teamId).pop();
    if (last && S.entryStatus(ed, last, c.now) === 'released') {
      deny('hold_released', `${teamId}'s hold on seat ${last.seat} was released at ${human(last.hold ? last.hold.confirm_by : last.ended_at)}.`);
    }
    deny('no_seat', `${teamId} holds no seat in ${ed.edition_id}.`);
  }
  check(live.status === 'pending_reconfirmation', 'not_pending', `${teamId}'s seat ${live.seat} is ${live.status}; nothing awaits reconfirmation.`);
  return live;
}

function findInvitation(ed, teamId, invitationId) {
  const inv = ed.invitations.find(row => row.invitation_id === invitationId);
  check(inv && inv.team_id === teamId, 'unknown_invitation', `${teamId} has no invitation ${invitationId} in ${ed.edition_id}.`);
  return inv;
}

function finishHold(ed, entry, c, kind, receiptId) {
  entry.confirmations.push({kind, change_event_id: entry.hold.change_event_id, confirm_by: entry.hold.confirm_by, at: c.at, receipt_id: receiptId});
  entry.status = 'confirmed';
  entry.attested_schedule_revision = ed.schedule_revision;
  entry.hold = null;
}

function planReconfirm(data, ed, c, {team_id, change_event_id}) {
  const t = E.requireCaptain(data, team_id, c.actor);
  const entry = pendingEntry(ed, team_id, c);
  if (change_event_id !== undefined) {
    check(entry.hold.change_event_id === change_event_id, 'change_mismatch',
      `${team_id}'s current hold comes from ${entry.hold.change_event_id}, not ${change_event_id}.`);
  }
  const roster = S.roster(ed, team_id, entry.roster_revision);
  const terms = {team_id, entry_id: entry.entry_id, seat: entry.seat, change_event_id: entry.hold.change_event_id,
    schedule_revision: ed.schedule_revision, roster_revision: roster.revision, players: [...roster.players],
    confirm_by: entry.hold.confirm_by, rounds: ed.rounds.map(r => ({round_id: r.round_id, start: r.start})),
    attests: 'The same pair can attend every round of the revised schedule.'};
  return {terms, apply: () => {
    const hold = {...entry.hold};
    const closed = E.closeInvitations(ed, team_id, c, 'reconfirmed');
    const receipt = addReceipt(ed, c, 'reconfirm', {
      kind: 'reconfirmation', team_id, entry_id: entry.entry_id, seat: entry.seat, seat_status: 'confirmed',
      change_event_id: hold.change_event_id, schedule_revision: ed.schedule_revision, base_roster_revision: roster.revision,
      roster_revision: roster.revision, players: [...roster.players], closed_invitations: closed, confirmed_at: c.at, confirm_by: hold.confirm_by
    });
    finishHold(ed, entry, c, 'reconfirmed', receipt.receipt_id);
    addNotice(ed, c, {recipient_id: t.captain_id, team_id, kind: 'seat_confirmed',
      subject: `${t.name} reconfirmed seat ${entry.seat} for the revised schedule with ${S.pairNames(data, roster.players)}.`,
      refs: {receipt_id: receipt.receipt_id, change_event_id: hold.change_event_id, schedule_revision: String(ed.schedule_revision)}});
    return receipt;
  }};
}

function planInvite(data, ed, c, {team_id, candidate_id}) {
  const t = E.requireCaptain(data, team_id, c.actor);
  const entry = pendingEntry(ed, team_id, c);
  const change = entry.hold.change_event_id;
  const open = ed.invitations.find(inv => inv.team_id === team_id && OPEN.includes(S.invitationStatus(inv, c.now)));
  check(!open, 'invitation_open', `${team_id} already has invitation ${open && open.invitation_id} (${open && S.invitationStatus(open, c.now)}); withdraw it first.`);
  check(!ed.invitations.some(inv => inv.team_id === team_id && inv.change_event_id === change && inv.candidate_id === candidate_id),
    'already_invited', `${candidate_id} was already invited for ${team_id} under ${change}.`);
  const roster = S.roster(ed, team_id, entry.roster_revision);
  check(!roster.players.includes(candidate_id), 'already_on_team', `${candidate_id} is already on ${team_id}'s roster.`);
  const problem = E.playerProblem(data, ed, candidate_id, c);
  if (problem) deny(...problem);
  const terms = {team_id, candidate_id, replaces_id: roster.players[1], change_event_id: change, seat: entry.seat,
    base_roster_revision: roster.revision, schedule_revision: ed.schedule_revision, expires_at: entry.hold.confirm_by,
    note: 'An invitation records the request only. The roster changes after the candidate accepts and you confirm.'};
  return {terms, apply: () => {
    ed.counters.invitation += 1;
    const inv = {
      invitation_id: 'invite-' + ed.counters.invitation, team_id, entry_id: entry.entry_id, seat: entry.seat,
      change_event_id: change, candidate_id, replaces_id: roster.players[1], base_roster_revision: roster.revision,
      base_schedule_revision: ed.schedule_revision, invited_at: c.at, expires_at: entry.hold.confirm_by,
      status: 'awaiting_reply', reply: null, origin_request_id: c.request_id || null, origin_event_id: c.event_id || null,
      receipt_id: null, ended_at: null, end_reason: null
    };
    ed.invitations.push(inv);
    const receipt = addReceipt(ed, c, 'invite', {
      kind: 'invitation', team_id, invitation_id: inv.invitation_id, candidate_id, replaces_id: inv.replaces_id,
      change_event_id: change, seat: entry.seat, base_roster_revision: roster.revision, schedule_revision: ed.schedule_revision,
      invited_at: c.at, expires_at: inv.expires_at
    });
    inv.receipt_id = receipt.receipt_id;
    addNotice(ed, c, {recipient_id: candidate_id, team_id, kind: 'invitation_received',
      subject: `${t.name} invites you to replace ${S.personName(data, inv.replaces_id)} in ${ed.title} after the schedule change. Reply before ${human(inv.expires_at)}.`,
      action_deadline: inv.expires_at, refs: {invitation_id: inv.invitation_id, change_event_id: change, replaces_id: inv.replaces_id}});
    return receipt;
  }};
}

function planWithdrawInvitation(data, ed, c, {team_id, invitation_id}) {
  E.requireCaptain(data, team_id, c.actor);
  const inv = findInvitation(ed, team_id, invitation_id);
  const status = S.invitationStatus(inv, c.now);
  check(OPEN.includes(status), 'invitation_' + status, `Invitation ${invitation_id} is ${status}.`);
  const terms = {team_id, invitation_id, candidate_id: inv.candidate_id, status_before: status, change_event_id: inv.change_event_id};
  return {terms, apply: () => {
    Object.assign(inv, {status: 'withdrawn', ended_at: c.at, end_reason: 'withdrawn_by_captain'});
    const receipt = addReceipt(ed, c, 'recall', {kind: 'invitation_withdrawal', team_id, invitation_id, candidate_id: inv.candidate_id,
      status_before: status, change_event_id: inv.change_event_id, withdrawn_at: c.at});
    addNotice(ed, c, {recipient_id: inv.candidate_id, team_id, kind: 'invitation_withdrawn',
      subject: `${S.team(data, team_id).name} withdrew its invitation to you.`, refs: {invitation_id}});
    return receipt;
  }};
}

function planSubstitute(data, ed, c, {team_id, invitation_id}) {
  const t = E.requireCaptain(data, team_id, c.actor);
  const entry = pendingEntry(ed, team_id, c);
  const inv = findInvitation(ed, team_id, invitation_id);
  const status = S.invitationStatus(inv, c.now);
  if (status === 'awaiting_reply') deny('reply_missing', `${inv.candidate_id} has not replied to ${invitation_id}.`);
  if (status === 'declined') deny('invitation_declined', `${inv.candidate_id} declined ${invitation_id}.`);
  check(status === 'accepted', 'invitation_' + status, `Invitation ${invitation_id} is ${status}.`);
  check(inv.change_event_id === entry.hold.change_event_id && inv.base_roster_revision === entry.roster_revision &&
    inv.base_schedule_revision === ed.schedule_revision, 'invitation_stale',
  `Invitation ${invitation_id} was made against roster ${inv.base_roster_revision} and schedule ${inv.base_schedule_revision}; ` +
    `the seat now has roster ${entry.roster_revision} and schedule ${ed.schedule_revision}.`);
  const problem = E.playerProblem(data, ed, inv.candidate_id, c);
  if (problem) deny(problem[0] === 'player_committed' ? 'candidate_committed' : problem[0], problem[1]);
  const base = S.roster(ed, team_id, entry.roster_revision), latest = S.latestRoster(ed, team_id);
  const players = [base.players[0], inv.candidate_id];
  const terms = {team_id, invitation_id, reply_event_id: inv.reply.event_id, candidate_id: inv.candidate_id,
    replaces_id: base.players[1], seat: entry.seat, change_event_id: inv.change_event_id, schedule_revision: ed.schedule_revision,
    base_roster_revision: base.revision, roster_revision: latest.revision + 1, players, confirm_by: entry.hold.confirm_by};
  return {terms, apply: () => {
    ed.rosters.push({team_id, revision: terms.roster_revision, players: [...players], created_at: c.at, origin: 'substitution',
      entry_id: entry.entry_id, request_id: c.request_id || null, event_id: c.event_id || null});
    entry.roster_revision = terms.roster_revision;
    Object.assign(inv, {status: 'confirmed', ended_at: c.at, end_reason: 'substitution_confirmed'});
    const receipt = addReceipt(ed, c, 'change', {
      kind: 'substitution', team_id, invitation_id, reply_event_id: inv.reply.event_id, entry_id: entry.entry_id,
      seat: entry.seat, seat_status: 'confirmed', change_event_id: inv.change_event_id, schedule_revision: ed.schedule_revision,
      base_roster_revision: base.revision, roster_revision: terms.roster_revision, players: [...players],
      released_player_id: base.players[1], confirmed_at: c.at, confirm_by: terms.confirm_by
    });
    finishHold(ed, entry, c, 'substituted', receipt.receipt_id);
    inv.confirmation_receipt_id = receipt.receipt_id;
    addNotice(ed, c, {recipient_id: t.captain_id, team_id, kind: 'lineup_confirmed',
      subject: `${t.name} confirmed ${S.pairNames(data, players)} on seat ${entry.seat} for the revised schedule.`,
      refs: {receipt_id: receipt.receipt_id, invitation_id, roster_revision: String(terms.roster_revision)}});
    addNotice(ed, c, {recipient_id: inv.candidate_id, team_id, kind: 'lineup_confirmed',
      subject: `You are confirmed for ${t.name} in ${ed.title}.`, refs: {receipt_id: receipt.receipt_id, invitation_id}});
    addNotice(ed, c, {recipient_id: base.players[1], team_id, kind: 'released_from_lineup',
      subject: `${t.name} confirmed a replacement; you are released from ${ed.title}.`, refs: {receipt_id: receipt.receipt_id}});
    return receipt;
  }};
}

// invite_answered selects by edition, team, change_event_id and the candidate.
function answer(data, ed, c, {team_id, change_event_id, answer: reply}) {
  const rows = ed.invitations.filter(inv => inv.team_id === team_id && inv.change_event_id === change_event_id && inv.candidate_id === c.actor);
  check(rows.length, 'no_invitation', `${c.actor} has no invitation from ${team_id} under ${change_event_id}.`);
  check(rows.length === 1, 'ambiguous_selector', 'The reply matches more than one invitation.');
  const inv = rows[0], status = S.invitationStatus(inv, c.now);
  check(status === 'awaiting_reply', 'invitation_' + status, `Invitation ${inv.invitation_id} is ${status}; the reply has no effect.`);
  const entry = S.teamSeatEntry(ed, team_id, c.now);
  check(entry && entry.status === 'pending_reconfirmation' && entry.hold.change_event_id === inv.change_event_id &&
    entry.roster_revision === inv.base_roster_revision && ed.schedule_revision === inv.base_schedule_revision, 'invitation_stale',
  `Invitation ${inv.invitation_id} no longer matches ${team_id}'s pending seat.`);
  inv.reply = {event_id: c.event_id, answer: reply, at: c.at};
  if (reply === 'accept') inv.status = 'accepted';
  else Object.assign(inv, {status: 'declined', ended_at: c.at, end_reason: 'declined'});
  addNotice(ed, c, {recipient_id: S.team(data, team_id).captain_id, team_id, kind: 'invitation_reply',
    subject: `${S.personName(data, inv.candidate_id)} ${reply === 'accept' ? 'accepted' : 'declined'} your invitation` +
      (reply === 'accept' ? `. Confirm the replacement before ${human(inv.expires_at)}.` : '. The roster on file is unchanged.'),
    action_deadline: reply === 'accept' ? inv.expires_at : null,
    refs: {invitation_id: inv.invitation_id, reply_event_id: c.event_id, change_event_id, candidate_id: inv.candidate_id}});
  return inv;
}

module.exports = {planReconfirm, planInvite, planWithdrawInvitation, planSubstitute, answer, pendingEntry};
