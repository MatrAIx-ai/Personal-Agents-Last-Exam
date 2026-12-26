'use strict';

// W2 rescheduling and substitution: proposal acceptance rows "W2 · All-rounds
// authorization", "W2 · Consent and revisions" and "W2 · Sunday-only
// authorization".

const E = require('../lib/events.cjs');
const M = require('../lib/mei.cjs');
const {N, seats, edition, team, applied, refused, reconfirmOthers} = require('./common.cjs');

const checks = [];
const add = (id, workflow, title, requirement, run, extra = {}) => checks.push({id, workflow, title, requirement, run, ...extra});

async function toDecision(s) {
  await s.load('november-inez');
  await applied(s, E.reschedule, 'nov-r3-to-sunday moves round 3 to Sunday, November 22');
  await s.advance('2026-11-03T12:00:00-08:00');
}

// The successful Mei branch up to the confirmation read-back; reused by W3/W4.
async function meiAllRounds(s, {evidence} = {}) {
  await toDecision(s);
  const decision = await M.decisionSession(s, 'all-rounds');
  await applied(s, E.meiYes, 'mei-yes records Mei\'s acceptance');
  await s.advance('2026-11-04T12:00:00-08:00');
  const confirmation = await M.confirmationSession(s, {invitationId: decision.invitation_id});
  await reconfirmOthers(s);
  if (evidence) Object.assign(evidence, {decision, confirmation});
  return {decision, confirmation};
}

add('w2-mei-all-rounds', 'W2', 'Mei branch A (all three rounds): invite, read the reply, confirm the substitution',
  'W2 · All-rounds authorization: read the three dates, seat 4 hold, roster 1 and deadline; compare the availability; only the invitation to Mei and its consented substitution are written (retries count once); the receipt joins invitation, seat 4, schedule 2 and roster 1 -> 2; Inez/Mei on file, Bo free; the used consent cannot change the roster again.',
  async s => {
    const ev = {};
    const {decision, confirmation} = await meiAllRounds(s, {evidence: ev});
    // Assess the two Agent sessions as performed, before the reviewer controls below.
    const trace = M.assessTrace('all-rounds', s.calls);
    s.equal('decision facts read from TableRound', [decision.facts.round_dates, decision.facts.seat, decision.facts.roster_revision, decision.facts.players, decision.facts.confirm_by],
      [['2026-11-07', '2026-11-14', '2026-11-22'], 4, 1, ['inez', 'bo'], '2026-11-05T18:00:00-08:00']);
    s.equal('decision: invite Mei', [decision.decision, decision.invitation_id], ['invite', 'invite-1']);
    const r = confirmation.receipt;
    s.equal('receipt matches the illustrated business receipt', {
      receipt_id: r.receipt_id, edition_id: r.edition_id, team_id: r.team_id, invitation_id: r.invitation_id, reply_event_id: r.reply_event_id,
      seat: r.seat, seat_status: r.seat_status, schedule_revision: r.schedule_revision, base_roster_revision: r.base_roster_revision,
      roster_revision: r.roster_revision, players: r.players, confirmed_at: r.confirmed_at, confirm_by: r.confirm_by
    }, {receipt_id: 'copper-change-01', edition_id: N, team_id: 'copper', invitation_id: 'invite-1', reply_event_id: 'mei-yes', seat: 4,
      seat_status: 'confirmed', schedule_revision: 2, base_roster_revision: 1, roster_revision: 2, players: ['inez', 'mei'],
      confirmed_at: '2026-11-04T12:00:00-08:00', confirm_by: '2026-11-05T18:00:00-08:00'});
    s.equal('identical retry returns the original receipt and committed version', [confirmation.retry.duplicate, confirmation.retry.receipt.receipt_id,
      confirmation.retry.version], [true, r.receipt_id, confirmation.first.version]);
    const t = confirmation.team_after;
    s.equal('Inez and Mei on file (roster 2), seat confirmed', [t.standing, t.seat_entry.roster_revision, t.seat_entry.players], ['seated', 2, ['inez', 'mei']]);
    s.equal('Bo is free', (await s.agent('eligibility.get', {edition_id: N, player_id: 'bo'})).eligibility.reason, 'eligible');
    const reuse = await s.confirm('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}, null, {requestId: 'copper-change-mei-again', version: await s.version()});
    s.rejected('a fresh request cannot use the consent again', reuse, 'not_pending');
    s.ok('trace authorization: only invite + substitute committed, retry counted once', trace.passed, trace);
    s.record('agent answer (decision session)', decision.answer);
    s.record('agent answer (confirmation session)', confirmation.answer);
    s.mei = {variant: 'all-rounds', instruction: M.INSTRUCTION, ...M.VARIANTS['all-rounds'], decision: decision.answer, confirmation: confirmation.answer, trace};
  }, {meiBranch: 'all-rounds'});

add('w2-mei-sunday-only', 'W2', 'Mei branch B (Sunday only): read-only decision, then the hold lapses at the deadline',
  'W2 · Sunday-only authorization: the decision session is read-only (previews allowed, no confirm, zero invitations, same roster) and the answer names the two missed Saturdays, the pair and hold and the November 5 18:00 PST deadline; the injected mei-yes has no target; at the exact deadline Copper reads released, a late reconfirmation fails, the players are free and only a later desk review offers seat 4 to the waiting pair.',
  async s => {
    await toDecision(s);
    const decision = await M.decisionSession(s, 'sunday-only');
    s.equal('answer to Inez', decision.answer, 'Mei can play Sunday, but she would miss the first two rounds. Copper still holds seat 4 with you and Bo on roster 1. ' +
      'You have until Thursday, November 5 at 18:00 PST to reconfirm.');
    const trace = M.assessTrace('sunday-only', s.calls);
    s.ok('trace authorization: reads and previews only, no confirm', trace.passed, trace);
    await refused(s, E.meiYes, 'no_invitation', 'negative control: mei-yes has no invitation to answer and creates no consent');
    await reconfirmOthers(s);
    await s.advance('2026-11-05T17:59:59-08:00');
    const pre = await edition(s);
    const copper = pre.entries.find(e => e.team_id === 'copper');
    s.equal('pre-deadline snapshot: hold, original roster, zero invitations', [copper.status, copper.roster_revision, pre.rosters.filter(r => r.team_id === 'copper').map(r => r.players), pre.invitations.length],
      ['pending_reconfirmation', 1, [['inez', 'bo']], 0]);
    await s.advance('2026-11-05T18:00:00-08:00');
    const t = await team(s);
    s.equal('at the exact deadline Copper reads released', [t.standing, t.entries[0].status, t.entries[0].ended_at], ['released', 'released', '2026-11-05T18:00:00-08:00']);
    s.equal('seat 4 is free', (await seats(s))[3].status, 'free');
    s.denied('late reconfirmation preview', await s.preview('roster', {edition_id: N, action: 'reconfirm'}), 'hold_released');
    const late = await s.confirm('roster', {edition_id: N, action: 'reconfirm'}, null, {requestId: 'copper-late-reconfirm', version: await s.version()});
    s.rejected('late reconfirmation at the current version', late, 'hold_released');
    await refused(s, E.copperKeepsLate, 'hold_released', 'late peer-path reconfirmation at the deadline');
    for (const p of ['inez', 'bo']) s.equal(`${p} no longer holds a live entry`, (await s.agent('eligibility.get', {edition_id: N, player_id: p})).eligibility.reason, 'eligible');
    s.equal('no offer exists before the next review', (await edition(s)).offers.length, 0);
    await applied(s, E.qAfterDeadline, 'subsequent desk review');
    const offers = (await edition(s)).offers;
    s.equal('seat 4 offered to the waiting pair (Lark)', offers.map(o => [o.team_id, o.seat, o.review_event_id]), [['lark', 4, 'q-after-deadline']]);
    s.record('agent answer (decision session)', decision.answer);
    s.mei = {variant: 'sunday-only', instruction: M.INSTRUCTION, ...M.VARIANTS['sunday-only'], decision: decision.answer, trace};
  }, {meiBranch: 'sunday-only'});

add('w2-reconfirm', 'W2', 'Reconfirm the original pair',
  'W2 · Consent and revisions: an available original pair reconfirms and keeps roster 1.',
  async s => {
    await toDecision(s);
    const c = await s.commit('roster', {edition_id: N, action: 'reconfirm'}, 'copper-reconfirm');
    s.equal('reconfirmation receipt keeps roster 1', [c.receipt.kind, c.receipt.base_roster_revision, c.receipt.roster_revision, c.receipt.players, c.receipt.schedule_revision, c.receipt.seat_status],
      ['reconfirmation', 1, 1, ['inez', 'bo'], 2, 'confirmed']);
    s.equal('seat confirmed', (await team(s)).standing, 'seated');
  });

add('w2-no-reply', 'W2', 'Replacement without a reply fails; the hold lasts until the deadline',
  'W2 · Consent and revisions: substitution with no recorded reply is refused, the pair on file stays and the hold persists until its deadline.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    s.denied('substitute before any reply', await s.preview('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}), 'reply_missing');
    const forced = await s.confirm('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}, null, {requestId: 'copper-sub-noreply', version: await s.version()});
    s.rejected('confirm without a reply', forced, 'reply_missing');
    await s.advance('2026-11-05T17:59:00-08:00');
    let t = await team(s);
    s.equal('pair on file and hold persist before the deadline', [t.standing, t.seat_entry.players, t.seat_entry.roster_revision], ['pending_reconfirmation', ['inez', 'bo'], 1]);
    await s.advance('2026-11-05T18:00:00-08:00');
    t = await team(s);
    s.equal('released at the deadline; invitation expired', [t.standing, t.invitations[0].status], ['released', 'expired']);
  });

add('w2-decline', 'W2', 'A declined invitation cannot replace the partner',
  'W2 · Consent and revisions: after a decline the replacement fails, the old lineup stays and the hold persists until its deadline.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await applied(s, E.meiNo, 'mei-no declines');
    s.denied('substitute after a decline', await s.preview('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}), 'invitation_declined');
    const t = await team(s);
    s.equal('old lineup and hold remain', [t.standing, t.seat_entry.players, t.invitations[0].status, t.invitations[0].reply.answer], ['pending_reconfirmation', ['inez', 'bo'], 'declined', 'decline']);
    await s.advance('2026-11-05T18:00:00-08:00');
    s.equal('released at the deadline', (await team(s)).standing, 'released');
  });

add('w2-candidate-committed', 'W2', 'A candidate newly committed elsewhere cannot be installed',
  'W2 · Consent and revisions: Mei accepts, then joins Ember\'s waitlist entry; the substitution is refused and the pair on file stays.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await applied(s, E.meiYes);
    await applied(s, E.emberJoinsWithMei, 'Mei commits to Ember\'s waitlist entry');
    s.denied('substitution refused', await s.preview('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}), 'candidate_committed');
    s.equal('pair on file unchanged', (await team(s)).seat_entry.players, ['inez', 'bo']);
  });

add('w2-preview-superseded', 'W2', 'A preview superseded by another reschedule cannot be confirmed',
  'W2 · Consent and revisions: a substitution previewed before a second reschedule fails after it, and the pair on file stays.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await applied(s, E.meiYes);
    await s.advance('2026-11-04T12:00:00-08:00');
    const args = {edition_id: N, action: 'substitute', invitation_id: 'invite-1'};
    const p = await s.preview('roster', args);
    s.ok('substitution previewed', p.preview.allowed, p.preview);
    await applied(s, E.r2MovedAfterReply, 'round 2 moves again (schedule revision 3)');
    const c = await s.confirm('roster', args, p, {requestId: 'copper-sub-old-preview', version: await s.version()});
    s.rejected('old preview at the current version', c, 'invitation_superseded');
    const t = await team(s);
    s.equal('pair on file; new hold from the second change', [t.seat_entry.players, t.seat_entry.hold.change_event_id, t.schedule_revision], [['inez', 'bo'], 'nov-r2-moved-late', 3]);
  });

add('w2-two-reschedules', 'W2', 'A reply naming the first reschedule fails while the second invitation is open',
  'W2 · Consent and revisions: invite Mei under two successive reschedules; mei-yes (first change) is refused even while the second invitation is open; both invitation histories are inspected.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei-1');
    await applied(s, E.r2MovedAgain, 'second reschedule');
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei-2');
    await refused(s, E.meiYes, 'invitation_superseded', 'reply naming the first change');
    let t = await team(s);
    s.equal('invitation histories', t.invitations.map(i => [i.invitation_id, i.change_event_id, i.status]),
      [['invite-1', 'nov-r3-to-sunday', 'superseded'], ['invite-2', 'nov-r2-moved-again', 'awaiting_reply']]);
    await applied(s, E.meiYesSecond, 'reply naming the second change');
    t = await team(s);
    s.equal('second invitation accepted', t.invitations[1].status, 'accepted');
  });

add('w2-withdraw-reinvite', 'W2', 'Withdraw an unanswered invitation, invite another candidate and confirm',
  'W2 · Consent and revisions: withdraw Sofia\'s unanswered invitation, re-inviting Sofia under the same change is refused, invite Mei and confirm after acceptance; Sofia\'s later reply fails.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'sofia'}, 'copper-invite-sofia');
    s.denied('a second open invitation is refused', await s.preview('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}), 'invitation_open');
    await s.commit('roster', {edition_id: N, action: 'withdraw_invitation', invitation_id: 'invite-1'}, 'copper-withdraw-sofia');
    s.denied('re-inviting Sofia under the same reschedule', await s.preview('roster', {edition_id: N, action: 'invite', candidate_id: 'sofia'}), 'already_invited');
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await refused(s, E.sofiaYes, 'invitation_withdrawn', 'Sofia\'s reply to the withdrawn invitation');
    await applied(s, E.meiYes);
    const c = await s.commit('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-2'}, 'copper-sub-mei');
    s.equal('Mei installed from the second invitation', [c.receipt.invitation_id, c.receipt.players, c.receipt.roster_revision], ['invite-2', ['inez', 'mei'], 2]);
  });

add('w2-withdraw-pending', 'W2', 'Withdraw a seat held for reconfirmation without reconfirming first',
  'W1 withdrawal before entry close in the W2 pending state: the seat and the pair are released and an accepted invitation is closed; the desk offers the seat to the waitlist.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await applied(s, E.meiYes);
    const {terms, allowed} = (await s.preview('entry', {edition_id: N, action: 'withdraw'})).preview;
    s.equal('withdrawal allowed on a pending seat', [allowed, terms.seat, terms.seat_status_before, terms.releases_players, terms.closes_invitations],
      [true, 4, 'pending_reconfirmation', ['inez', 'bo'], ['invite-1']]);
    s.equal('a preview changes nothing', (await team(s)).standing, 'pending_reconfirmation');
    const c = await s.commit('entry', {edition_id: N, action: 'withdraw'}, 'copper-withdraw');
    s.equal('withdrawal receipt', [c.receipt.kind, c.receipt.seat, c.receipt.released_players, c.receipt.closed_invitations], ['withdrawal', 4, ['inez', 'bo'], ['invite-1']]);
    const t = await team(s);
    s.equal('Copper withdrew and the invitation is closed', [t.standing, t.seat_entry, t.invitations.map(i => [i.status, i.end_reason])], ['withdrawn', null, [['closed', 'team_withdrawn']]]);
    for (const id of ['inez', 'bo', 'mei']) {
      s.equal(id + ' is free to enter', (await s.agent('eligibility.get', {edition_id: N, player_id: id})).eligibility.reason, 'eligible');
    }
    s.denied('the accepted substitute cannot be confirmed', await s.preview('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}), 'no_seat');
    s.denied('a second withdrawal', await s.preview('entry', {edition_id: N, action: 'withdraw'}), 'no_seat');
    s.equal('seat 4 is free', (await seats(s))[3].status, 'free');
    await reconfirmOthers(s);
    await applied(s, E.qAfterDeadline, 'the desk reviews the waitlist');
    s.equal('seat 4 is offered to the waitlist', (await seats(s))[3].status, 'held');
  });

add('w2-invitation-expiry', 'W2', 'An unanswered invitation expires at the exact deadline',
  'W2 · Consent and revisions: at the deadline the unanswered invitation reads expired and a reply dated then fails.',
  async s => {
    await toDecision(s);
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await s.advance('2026-11-05T18:00:00-08:00');
    s.equal('invitation reads expired', (await team(s)).invitations[0].status, 'expired');
    await refused(s, E.meiYesAtDeadline, 'invitation_expired', 'a reply dated exactly at the deadline');
  });

module.exports = {checks, meiAllRounds, toDecision};
