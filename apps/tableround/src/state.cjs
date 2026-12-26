'use strict';

// Effective edition state at a virtual instant. Offer expiry, invitation expiry
// and the release of unreconfirmed seats are exclusive deadlines that are
// computed on read from Core time; nothing is written when the clock moves.
// Write paths call settle() first so that the stored record matches what a
// read at the same instant reports.

const {ms, iso, deny} = require('./util.cjs');

const CHECKIN_MINUTES = 30;

function edition(data, editionId) {
  const ed = data.editions.find(row => row.edition_id === editionId);
  if (!ed) deny('unknown_edition', 'No edition ' + editionId + ' at this shop.');
  return ed;
}

function team(data, teamId) {
  const row = data.teams.find(t => t.team_id === teamId);
  if (!row) deny('unknown_team', 'No team ' + teamId + ' at this shop.');
  return row;
}

// Notice subjects are written for people: display names and round numbers, never
// person, team, match, offer or invitation IDs (those stay in the notice refs).
function personName(data, personId) {
  const row = data.members.find(m => m.person_id === personId);
  if (!row) deny('unknown_member', 'No member ' + personId + ' at this shop.');
  return row.display_name;
}

function pairNames(data, players) {
  return players.map(p => personName(data, p)).join(' and ');
}

function roundNumber(roundId) {
  return roundId.slice(1);
}

function phase(ed, now) {
  if (ed.status === 'locked' || ed.status === 'cancelled') return ed.status;
  return now >= ms(ed.entry_close) ? 'closed' : 'open';
}

function offerStatus(offer, now) {
  return offer.status === 'open' && now >= ms(offer.expires_at) ? 'expired' : offer.status;
}

function latestOffer(ed, queueId) {
  const rows = ed.offers.filter(o => o.queue_id === queueId);
  return rows.length ? rows[rows.length - 1] : null;
}

function queueStatus(ed, entry, now) {
  if (entry.status !== 'waiting') return entry.status;
  const offer = latestOffer(ed, entry.queue_id);
  return offer && offerStatus(offer, now) === 'expired' ? 'expired' : 'waiting';
}

// A cancelled league ends every seat entry that was still live, also in a state
// or seed that stored the entry as confirmed.
function entryStatus(ed, entry, now) {
  if (ed.status === 'cancelled' && LIVE_SEAT.has(entry.status)) return 'cancelled';
  return entry.status === 'pending_reconfirmation' && now >= ms(entry.hold.confirm_by) ? 'released' : entry.status;
}

function entryEndedAt(ed, entry, now) {
  const status = entryStatus(ed, entry, now);
  if (status === entry.status) return entry.ended_at;
  return status === 'released' ? entry.hold.confirm_by : ed.field.locked_at;
}

function invitationStatus(inv, now) {
  return (inv.status === 'awaiting_reply' || inv.status === 'accepted') && now >= ms(inv.expires_at) ? 'expired' : inv.status;
}

const LIVE_SEAT = new Set(['confirmed', 'pending_reconfirmation']);

function liveSeatEntries(ed, now) {
  return ed.entries.filter(e => LIVE_SEAT.has(entryStatus(ed, e, now)));
}

function liveQueue(ed, now) {
  return ed.queue.filter(q => queueStatus(ed, q, now) === 'waiting').sort((a, b) => a.seq - b.seq);
}

function liveOffers(ed, now) {
  return ed.offers.filter(o => offerStatus(o, now) === 'open');
}

function roster(ed, teamId, revision) {
  return ed.rosters.find(r => r.team_id === teamId && r.revision === revision) || null;
}

function latestRoster(ed, teamId) {
  const rows = ed.rosters.filter(r => r.team_id === teamId);
  return rows.length ? rows.reduce((a, b) => (b.revision > a.revision ? b : a)) : null;
}

function teamSeatEntry(ed, teamId, now) {
  return liveSeatEntries(ed, now).find(e => e.team_id === teamId) || null;
}

function teamQueueEntry(ed, teamId, now) {
  return liveQueue(ed, now).find(q => q.team_id === teamId) || null;
}

function liveOfferFor(ed, queueId, now) {
  return liveOffers(ed, now).find(o => o.queue_id === queueId) || null;
}

// Every live entry (confirmed or pending seat, waiting queue entry with or
// without its offer) reserves its players for this edition.
function committedPlayers(ed, now) {
  const players = new Map();
  for (const entry of liveSeatEntries(ed, now)) {
    for (const id of roster(ed, entry.team_id, entry.roster_revision).players) {
      players.set(id, {kind: 'seat', team_id: entry.team_id, entry_id: entry.entry_id});
    }
  }
  for (const q of liveQueue(ed, now)) {
    for (const id of q.lineup) players.set(id, {kind: 'queue', team_id: q.team_id, queue_id: q.queue_id});
  }
  return players;
}

// In a cancelled league no seat is free, held or taken: each reads `cancelled`,
// with the team that held it when the league was cancelled, if any.
function seats(ed, now) {
  const rows = [];
  for (let seat = 1; seat <= ed.capacity; seat++) {
    if (ed.status === 'cancelled') {
      const ended = ed.entries.find(e => e.seat === seat && entryStatus(ed, e, now) === 'cancelled');
      rows.push(ended ? {seat, status: 'cancelled', team_id: ended.team_id, entry_id: ended.entry_id} : {seat, status: 'cancelled', team_id: null});
      continue;
    }
    const entry = liveSeatEntries(ed, now).find(e => e.seat === seat);
    const offer = liveOffers(ed, now).find(o => o.seat === seat);
    if (entry) rows.push({seat, status: entryStatus(ed, entry, now), team_id: entry.team_id, entry_id: entry.entry_id});
    else if (offer) rows.push({seat, status: 'held', team_id: offer.team_id, offer_id: offer.offer_id});
    else rows.push({seat, status: 'free', team_id: null});
  }
  return rows;
}

function queuePosition(ed, queueId, now) {
  const index = liveQueue(ed, now).findIndex(q => q.queue_id === queueId);
  return index < 0 ? null : index + 1;
}

function checkinWindow(round) {
  const start = ms(round.start);
  return {opens_at: iso(start - CHECKIN_MINUTES * 60000), closes_at: round.start};
}

// Persist what reads already report: expired offers (and their queue entries),
// released holds and expired invitations, each closed at its own deadline.
function settle(ed, now) {
  for (const offer of ed.offers) {
    if (offer.status === 'open' && offerStatus(offer, now) === 'expired') {
      Object.assign(offer, {status: 'expired', ended_at: offer.expires_at, end_reason: 'hold_expired'});
      const q = ed.queue.find(row => row.queue_id === offer.queue_id);
      if (q && q.status === 'waiting') Object.assign(q, {status: 'expired', ended_at: offer.expires_at, end_reason: 'offer_expired'});
    }
  }
  for (const entry of ed.entries) {
    if (entry.status === 'pending_reconfirmation' && entryStatus(ed, entry, now) === 'released') {
      Object.assign(entry, {status: 'released', ended_at: entry.hold.confirm_by, end_reason: 'reconfirmation_deadline'});
    }
  }
  for (const inv of ed.invitations) {
    if (invitationStatus(inv, now) === 'expired' && inv.status !== 'expired') {
      Object.assign(inv, {status: 'expired', ended_at: inv.expires_at, end_reason: 'deadline'});
    }
  }
}

module.exports = {
  CHECKIN_MINUTES, edition, team, personName, pairNames, roundNumber, phase, offerStatus, queueStatus, entryStatus, entryEndedAt, invitationStatus, liveSeatEntries,
  liveQueue, liveOffers, latestOffer, roster, latestRoster, teamSeatEntry, teamQueueEntry, liveOfferFor,
  committedPlayers, seats, queuePosition, checkinWindow, settle
};
