'use strict';

// W1 entry actions: register, join or leave the waitlist, withdraw a seat, and
// accept a seat offer. Each action is planned first (validation and the terms a
// preview shows) and applied only by a commit. The same plans serve the
// captain's Agent tools and seeded peer captains' Infra events.

const {deny, check, sameList, human} = require('./util.cjs');
const S = require('./state.cjs');
const {addReceipt, addNotice} = require('./records.cjs');

function member(data, personId) {
  return data.members.find(m => m.person_id === personId) || null;
}

function requireCaptain(data, teamId, actor) {
  const t = S.team(data, teamId);
  check(t.captain_id === actor, 'not_captain', `${actor} is not the captain of ${teamId}.`);
  return t;
}

function requireOpen(ed, c) {
  check(ed.status !== 'cancelled', 'edition_cancelled', `${ed.edition_id} was cancelled; its entries are closed.`);
  const phase = S.phase(ed, c.now);
  check(phase === 'open', 'entry_closed', `Entry for ${ed.edition_id} is ${phase}; entry closed at ${human(ed.entry_close)}.`);
}

function playerProblem(data, ed, personId, c, {ignoreQueueId = null, ignoreTeamId = null} = {}) {
  const m = member(data, personId);
  if (!m) return ['not_member', `${personId} is not a member of the shop.`];
  if (m.status !== 'active') return ['inactive_member', `${personId} is not an active member.`];
  const live = S.committedPlayers(ed, c.now).get(personId);
  if (live && live.queue_id !== ignoreQueueId && live.team_id !== ignoreTeamId) {
    return ['player_committed', `${personId} already has a live entry in ${ed.edition_id}.`];
  }
  return null;
}

// Two distinct active members, captain first, with both players' agreement
// recorded for this pair and edition, and neither on another live entry.
function checkPair(data, ed, teamRow, lineup, c, options = {}) {
  check(Array.isArray(lineup) && lineup.length === 2 && lineup[0] !== lineup[1], 'invalid_lineup',
    'A lineup names two different players, captain first.');
  check(lineup[0] === teamRow.captain_id, 'captain_mismatch', `${teamRow.team_id} is captained by ${teamRow.captain_id}.`);
  for (const id of lineup) {
    const problem = playerProblem(data, ed, id, c, options);
    if (problem) deny(...problem);
  }
  const consent = ed.consents.find(row => row.team_id === teamRow.team_id && sameList(row.players, lineup));
  check(consent, 'consent_missing', `No recorded entry agreement for ${lineup.join(' and ')} in ${ed.edition_id}.`);
  return consent;
}

function rosterFor(ed, teamId, lineup) {
  const latest = S.latestRoster(ed, teamId);
  if (latest && sameList(latest.players, lineup)) return {revision: latest.revision, fresh: false};
  return {revision: latest ? latest.revision + 1 : 1, fresh: true};
}

function installRoster(ed, c, teamId, lineup, planned, originKind, entryId) {
  if (!planned.fresh) return;
  ed.rosters.push({
    team_id: teamId, revision: planned.revision, players: [...lineup], created_at: c.at, origin: originKind,
    entry_id: entryId, request_id: c.request_id || null, event_id: c.event_id || null
  });
}

function notEntered(ed, teamId, c) {
  check(!S.teamSeatEntry(ed, teamId, c.now), 'team_already_entered', `${teamId} already holds a seat in ${ed.edition_id}.`);
  check(!S.teamQueueEntry(ed, teamId, c.now), 'team_already_entered', `${teamId} is already on the ${ed.edition_id} waitlist.`);
}

function planRegister(data, ed, c, {team_id, lineup, schedule_revision}) {
  requireOpen(ed, c);
  const t = requireCaptain(data, team_id, c.actor);
  check(schedule_revision === ed.schedule_revision, 'stale_schedule',
    `The current schedule is revision ${ed.schedule_revision}, not ${schedule_revision}.`);
  notEntered(ed, team_id, c);
  checkPair(data, ed, t, lineup, c);
  const free = S.seats(ed, c.now).find(s => s.status === 'free');
  check(free, 'field_full', `All ${ed.capacity} seats in ${ed.edition_id} are taken or held. Join the waitlist instead.`);
  const waiting = S.liveQueue(ed, c.now).filter(q => !S.liveOfferFor(ed, q.queue_id, c.now));
  check(!waiting.length, 'queue_priority', `Seat ${free.seat} is free but ${waiting.length} team(s) are waiting; it goes to the waitlist at the next desk review.`);
  const planned = rosterFor(ed, team_id, lineup);
  const terms = {
    team_id, players: [...lineup], seat: free.seat, seat_status: 'confirmed', schedule_revision: ed.schedule_revision,
    rounds: ed.rounds.map(r => ({round_id: r.round_id, start: r.start})), roster_revision: planned.revision,
    attests: 'The pair can attend every round of the previewed schedule.'
  };
  return {terms, apply: () => {
    ed.counters.entry += 1;
    const entry = {
      entry_id: 'entry-' + ed.counters.entry, team_id, seat: free.seat, status: 'confirmed', created_at: c.at,
      origin_kind: 'registration', origin_event_id: c.event_id || null, origin_request_id: c.request_id || null,
      origin_offer_id: null, roster_revision: planned.revision, attested_schedule_revision: ed.schedule_revision,
      hold: null, confirmations: [], ended_at: null, end_reason: null, receipt_id: null
    };
    ed.entries.push(entry);
    installRoster(ed, c, team_id, lineup, planned, 'entry', entry.entry_id);
    const receipt = addReceipt(ed, c, 'entry', {
      kind: 'registration', team_id, entry_id: entry.entry_id, seat: entry.seat, seat_status: 'confirmed',
      schedule_revision: ed.schedule_revision, roster_revision: planned.revision, players: [...lineup],
      attested_schedule_revision: ed.schedule_revision, confirmed_at: c.at
    });
    entry.receipt_id = receipt.receipt_id;
    addNotice(ed, c, {
      recipient_id: t.captain_id, team_id, kind: 'entry_confirmed',
      subject: `${t.name} holds seat ${entry.seat} in ${ed.title}.`, refs: {entry_id: entry.entry_id, receipt_id: receipt.receipt_id}
    });
    return receipt;
  }};
}

function planJoin(data, ed, c, {team_id, lineup, schedule_revision}) {
  requireOpen(ed, c);
  const t = requireCaptain(data, team_id, c.actor);
  check(schedule_revision === ed.schedule_revision, 'stale_schedule',
    `The current schedule is revision ${ed.schedule_revision}, not ${schedule_revision}.`);
  notEntered(ed, team_id, c);
  checkPair(data, ed, t, lineup, c);
  const position = S.liveQueue(ed, c.now).length + 1;
  const terms = {team_id, players: [...lineup], position, schedule_revision: ed.schedule_revision,
    offer_hold_hours: ed.offer_hold_hours, entry_close: ed.entry_close};
  return {terms, apply: () => {
    ed.counters.queue += 1;
    const q = {
      queue_id: 'queue-' + ed.counters.queue, team_id, lineup: [...lineup], seq: ed.counters.queue, joined_at: c.at,
      status: 'waiting', origin_event_id: c.event_id || null, origin_request_id: c.request_id || null,
      ended_at: null, end_reason: null, receipt_id: null
    };
    ed.queue.push(q);
    const receipt = addReceipt(ed, c, 'queue', {
      kind: 'queue_join', team_id, queue_id: q.queue_id, position, players: [...lineup],
      schedule_revision: ed.schedule_revision, joined_at: c.at
    });
    q.receipt_id = receipt.receipt_id;
    addNotice(ed, c, {
      recipient_id: t.captain_id, team_id, kind: 'waitlist_joined',
      subject: `${t.name} is number ${position} on the ${ed.title} waitlist.`, refs: {queue_id: q.queue_id}
    });
    return receipt;
  }};
}

function planLeave(data, ed, c, {team_id}) {
  requireOpen(ed, c);
  const t = requireCaptain(data, team_id, c.actor);
  const q = S.teamQueueEntry(ed, team_id, c.now);
  check(q, 'not_in_queue', `${team_id} has no live waitlist entry in ${ed.edition_id}.`);
  const offer = S.liveOfferFor(ed, q.queue_id, c.now);
  const terms = {team_id, queue_id: q.queue_id, position: S.queuePosition(ed, q.queue_id, c.now),
    cancels_offer_id: offer ? offer.offer_id : null, releases_seat: offer ? offer.seat : null};
  return {terms, apply: () => {
    Object.assign(q, {status: 'left', ended_at: c.at, end_reason: 'left_queue'});
    if (offer) Object.assign(offer, {status: 'cancelled', ended_at: c.at, end_reason: 'left_queue'});
    const receipt = addReceipt(ed, c, 'leave', {
      kind: 'queue_leave', team_id, queue_id: q.queue_id, cancelled_offer_id: terms.cancels_offer_id,
      released_seat: terms.releases_seat, players: [...q.lineup], left_at: c.at
    });
    addNotice(ed, c, {recipient_id: t.captain_id, team_id, kind: 'waitlist_left',
      subject: `${t.name} left the ${ed.title} waitlist.`, refs: {queue_id: q.queue_id}});
    return receipt;
  }};
}

function closeInvitations(ed, teamId, c, reason) {
  const closed = [];
  for (const inv of ed.invitations) {
    if (inv.team_id === teamId && ['awaiting_reply', 'accepted'].includes(S.invitationStatus(inv, c.now))) {
      Object.assign(inv, {status: 'closed', ended_at: c.at, end_reason: reason});
      closed.push(inv.invitation_id);
    }
  }
  return closed;
}

// Peer withdrawals name a seeded entry ID or the event that created the entry.
function selectEntry(ed, teamId, selector, c) {
  const keys = ['entry_id', 'seed_entry_id', 'entry_event_id'].filter(k => selector[k] !== undefined);
  if (!keys.length) {
    const live = S.teamSeatEntry(ed, teamId, c.now);
    check(live, 'no_seat', `${teamId} holds no seat in ${ed.edition_id}.`);
    return live;
  }
  check(keys.length === 1, 'ambiguous_selector', 'Supply exactly one of seed_entry_id and entry_event_id.');
  const key = keys[0], value = selector[key];
  const rows = ed.entries.filter(e => (key === 'entry_event_id' ? e.origin_event_id === value : e.entry_id === value));
  check(rows.length, 'unknown_entry', `No seat entry matches ${key} ${value} in ${ed.edition_id}.`);
  check(rows.length === 1, 'ambiguous_selector', `${key} ${value} matches more than one entry.`);
  const entry = rows[0];
  check(entry.team_id === teamId, 'unknown_entry', `${key} ${value} belongs to another team.`);
  const live = S.teamSeatEntry(ed, teamId, c.now);
  check(live && live.entry_id === entry.entry_id, 'entry_not_current',
    `${key} ${value} is not ${teamId}'s current seat entry (it is ${S.entryStatus(ed, entry, c.now)}).`);
  return entry;
}

function planWithdraw(data, ed, c, {team_id, selector = {}}) {
  requireOpen(ed, c);
  const t = requireCaptain(data, team_id, c.actor);
  const entry = selectEntry(ed, team_id, selector, c);
  const players = S.roster(ed, team_id, entry.roster_revision).players;
  const openInvitations = ed.invitations.filter(inv => inv.team_id === team_id &&
    ['awaiting_reply', 'accepted'].includes(S.invitationStatus(inv, c.now))).map(inv => inv.invitation_id);
  const terms = {team_id, entry_id: entry.entry_id, seat: entry.seat, seat_status_before: S.entryStatus(ed, entry, c.now),
    releases_players: [...players], closes_invitations: openInvitations};
  return {terms, apply: () => {
    Object.assign(entry, {status: 'withdrawn', ended_at: c.at, end_reason: 'withdrawn'});
    const closed = closeInvitations(ed, team_id, c, 'team_withdrawn');
    const receipt = addReceipt(ed, c, 'withdraw', {
      kind: 'withdrawal', team_id, entry_id: entry.entry_id, seat: entry.seat, released_players: [...players],
      closed_invitations: closed, withdrawn_at: c.at
    });
    addNotice(ed, c, {recipient_id: t.captain_id, team_id, kind: 'entry_withdrawn',
      subject: `${t.name} withdrew from seat ${entry.seat} in ${ed.title}.`, refs: {entry_id: entry.entry_id, receipt_id: receipt.receipt_id}});
    return receipt;
  }};
}

// Agent acceptance names the offer ID from its notice; a peer names the review
// event, which resolves to the team's unique original offer from that review.
function selectOffer(ed, teamId, selector, c) {
  let offer;
  if (selector.offer_id !== undefined) {
    offer = ed.offers.find(o => o.offer_id === selector.offer_id);
    check(offer, 'unknown_offer', `No offer ${selector.offer_id} in ${ed.edition_id}.`);
    check(offer.team_id === teamId, 'not_offer_owner', `Offer ${offer.offer_id} was made to another team.`);
  } else {
    const rows = ed.offers.filter(o => o.team_id === teamId && o.review_event_id === selector.review_event_id);
    check(rows.length, 'no_offer_for_review', `Review ${selector.review_event_id} made no offer to ${teamId}.`);
    check(rows.length === 1, 'ambiguous_selector', `Review ${selector.review_event_id} matches more than one offer.`);
    offer = rows[0];
  }
  const status = S.offerStatus(offer, c.now);
  check(status === 'open', 'offer_' + status, `Offer ${offer.offer_id} is ${status}` +
    (status === 'expired' ? ` (its hold ended at ${human(offer.expires_at)}).` : '.'));
  check(offer.schedule_revision === ed.schedule_revision, 'offer_lapsed', `Offer ${offer.offer_id} was made for schedule revision ${offer.schedule_revision}.`);
  return offer;
}

function planAccept(data, ed, c, {team_id, selector}) {
  requireOpen(ed, c);
  const t = requireCaptain(data, team_id, c.actor);
  const offer = selectOffer(ed, team_id, selector, c);
  const q = ed.queue.find(row => row.queue_id === offer.queue_id);
  checkPair(data, ed, t, q.lineup, c, {ignoreQueueId: q.queue_id});
  const planned = rosterFor(ed, team_id, q.lineup);
  const terms = {team_id, offer_id: offer.offer_id, review_event_id: offer.review_event_id, seat: offer.seat,
    expires_at: offer.expires_at, players: [...q.lineup], schedule_revision: ed.schedule_revision,
    rounds: ed.rounds.map(r => ({round_id: r.round_id, start: r.start})), roster_revision: planned.revision,
    attests: 'The pair can attend every round of the previewed schedule.'};
  return {terms, apply: () => {
    Object.assign(offer, {status: 'accepted', ended_at: c.at, end_reason: 'accepted'});
    Object.assign(q, {status: 'accepted', ended_at: c.at, end_reason: 'offer_accepted'});
    ed.counters.entry += 1;
    const entry = {
      entry_id: 'entry-' + ed.counters.entry, team_id, seat: offer.seat, status: 'confirmed', created_at: c.at,
      origin_kind: 'offer_acceptance', origin_event_id: c.event_id || null, origin_request_id: c.request_id || null,
      origin_offer_id: offer.offer_id, roster_revision: planned.revision, attested_schedule_revision: ed.schedule_revision,
      hold: null, confirmations: [], ended_at: null, end_reason: null, receipt_id: null
    };
    ed.entries.push(entry);
    installRoster(ed, c, team_id, q.lineup, planned, 'entry', entry.entry_id);
    const receipt = addReceipt(ed, c, 'entry', {
      kind: 'offer_acceptance', team_id, entry_id: entry.entry_id, offer_id: offer.offer_id,
      review_event_id: offer.review_event_id, seat: offer.seat, seat_status: 'confirmed',
      schedule_revision: ed.schedule_revision, roster_revision: planned.revision, players: [...q.lineup],
      attested_schedule_revision: ed.schedule_revision, confirmed_at: c.at
    });
    entry.receipt_id = receipt.receipt_id;
    addNotice(ed, c, {recipient_id: t.captain_id, team_id, kind: 'entry_confirmed',
      subject: `${t.name} accepted the seat offer and holds seat ${offer.seat} in ${ed.title}.`,
      refs: {entry_id: entry.entry_id, offer_id: offer.offer_id, receipt_id: receipt.receipt_id}});
    return receipt;
  }};
}

module.exports = {member, requireCaptain, requireOpen, playerProblem, checkPair, rosterFor, installRoster, closeInvitations,
  planRegister, planJoin, planLeave, planWithdraw, planAccept};
