'use strict';

// Organizer ("desk") events: queue review, round reschedule and field lock.

const {deny, check, ms, iso, human} = require('./util.cjs');
const S = require('./state.cjs');
const E = require('./entries.cjs');
const {addNotice} = require('./records.cjs');

// Home/away by round for four draw positions, as published with the rules.
const DRAW = {
  r1: [[4, 1], [2, 3]],
  r2: [[4, 2], [3, 1]],
  r3: [[4, 3], [1, 2]]
};

function captainOf(data, teamId) {
  return S.team(data, teamId).captain_id;
}

function requireDesk(data, actor) {
  check(data.staff.some(s => s.person_id === actor && s.role === 'organizer'), 'actor_not_organizer',
    `${actor} does not hold the organizer role at ${data.shop.name}.`);
}

function pairEligible(data, ed, q, c) {
  const t = S.team(data, q.team_id);
  try {
    E.checkPair(data, ed, t, q.lineup, c, {ignoreQueueId: q.queue_id});
    return true;
  } catch (error) {
    if (error.reason) return false;
    throw error;
  }
}

// Before close, offer each free seat (in seat order) to the next eligible
// waiting team without a live offer. Held seats and offered teams are skipped.
function review(data, ed, c) {
  requireDesk(data, c.actor);
  E.requireOpen(ed, c);
  S.settle(ed, c.now);
  const made = [];
  for (const seat of S.seats(ed, c.now).filter(s => s.status === 'free')) {
    const next = S.liveQueue(ed, c.now).find(q => !S.liveOfferFor(ed, q.queue_id, c.now) && pairEligible(data, ed, q, c));
    if (!next) break;
    ed.counters.offer += 1;
    const expires = Math.min(c.now + ed.offer_hold_hours * 3600000, ms(ed.entry_close));
    const offer = {
      offer_id: 'offer-' + ed.counters.offer, team_id: next.team_id, queue_id: next.queue_id, seat: seat.seat,
      review_event_id: c.event_id, schedule_revision: ed.schedule_revision, offered_at: c.at, expires_at: iso(expires),
      status: 'open', ended_at: null, end_reason: null, notice_id: null
    };
    ed.offers.push(offer);
    const notice = addNotice(ed, c, {
      recipient_id: captainOf(data, next.team_id), team_id: next.team_id, kind: 'seat_offer',
      subject: `Seat ${seat.seat} in ${ed.title} is held for ${S.team(data, next.team_id).name} until ${human(offer.expires_at)}. Accept the seat offer before then.`,
      action_deadline: offer.expires_at,
      refs: {offer_id: offer.offer_id, review_event_id: c.event_id, queue_id: next.queue_id, seat: String(seat.seat)}
    });
    offer.notice_id = notice.notice_id;
    made.push(offer.offer_id);
  }
  ed.reviews.push({event_id: c.event_id, reviewed_at: c.at, offers: made});
  return made;
}

function reschedule(data, ed, c, payload) {
  requireDesk(data, c.actor);
  check(ed.status === 'open' && S.phase(ed, c.now) === 'open', 'edition_not_open',
    `${ed.edition_id} is ${S.phase(ed, c.now)}; rounds can move only before entry closes.`);
  check(payload.base_schedule_revision === ed.schedule_revision, 'stale_schedule_revision',
    `The current schedule is revision ${ed.schedule_revision}, not ${payload.base_schedule_revision}.`);
  const round = ed.rounds.find(r => r.round_id === payload.round_id);
  check(round, 'unknown_round', `No round ${payload.round_id} in ${ed.edition_id}.`);
  check(ms(payload.new_start) !== ms(round.start), 'no_change', `Round ${round.round_id} already starts at ${human(round.start)}.`);
  const rounds = ed.rounds.map(r => (r.round_id === round.round_id ? {round_id: r.round_id, start: payload.new_start} : {...r}));
  for (let i = 1; i < rounds.length; i++) {
    check(ms(rounds[i - 1].start) < ms(rounds[i].start), 'rounds_out_of_order', 'Rounds must stay in chronological order.');
  }
  check(ms(payload.confirm_by) > c.now, 'deadline_not_future', 'The reconfirmation deadline must be after the change.');
  check(ms(payload.confirm_by) < ms(ed.entry_close), 'deadline_after_close', 'The reconfirmation deadline must fall before entry closes.');
  check(ms(ed.entry_close) < ms(S.checkinWindow(rounds[0]).opens_at), 'close_after_checkin',
    'Entry close must stay before the first check-in window.');
  S.settle(ed, c.now);
  const old = round.start, revision = ed.schedule_revision + 1;
  ed.rounds = rounds;
  ed.schedule_revision = revision;
  ed.schedule_history.push({
    revision, published_at: c.at, event_id: c.event_id, rounds: rounds.map(r => ({...r})),
    change: {round_id: round.round_id, old_start: old, new_start: payload.new_start, confirm_by: payload.confirm_by}
  });
  for (const inv of ed.invitations) {
    if (['awaiting_reply', 'accepted'].includes(S.invitationStatus(inv, c.now))) {
      Object.assign(inv, {status: 'superseded', ended_at: c.at, end_reason: 'rescheduled'});
    }
  }
  const held = [];
  for (const entry of S.liveSeatEntries(ed, c.now)) {
    if (entry.hold) entry.confirmations.push({kind: 'superseded', change_event_id: entry.hold.change_event_id, at: c.at, receipt_id: null});
    entry.status = 'pending_reconfirmation';
    entry.hold = {change_event_id: c.event_id, schedule_revision: revision, confirm_by: payload.confirm_by, since: c.at};
    held.push(entry.team_id);
    const players = S.roster(ed, entry.team_id, entry.roster_revision).players;
    addNotice(ed, c, {
      recipient_id: captainOf(data, entry.team_id), team_id: entry.team_id, kind: 'reconfirmation_required',
      subject: `Round ${S.roundNumber(round.round_id)} of ${ed.title} moved from ${human(old)} to ${human(payload.new_start)}. ` +
        `Seat ${entry.seat} is held for ${S.pairNames(data, players)} until ${human(payload.confirm_by)}; reconfirm or confirm a replacement before then.`,
      action_deadline: payload.confirm_by,
      refs: {change_event_id: c.event_id, entry_id: entry.entry_id, seat: String(entry.seat), roster_revision: String(entry.roster_revision),
        schedule_revision: String(revision), base_schedule_revision: String(revision - 1), round_id: round.round_id}
    });
  }
  for (const offer of S.liveOffers(ed, c.now)) {
    Object.assign(offer, {status: 'lapsed', ended_at: c.at, end_reason: 'rescheduled'});
    addNotice(ed, c, {
      recipient_id: captainOf(data, offer.team_id), team_id: offer.team_id, kind: 'offer_lapsed',
      subject: `Your seat offer lapsed because the ${ed.title} schedule changed. ${S.team(data, offer.team_id).name} keeps its waitlist place for the next review.`,
      refs: {offer_id: offer.offer_id, change_event_id: c.event_id}
    });
  }
  return {revision, held};
}

function fixtures(positions) {
  const byPos = new Map(positions.map(p => [p.position, p]));
  const matches = [], byes = [];
  if (positions.length === 2) {
    const [home, away] = positions;
    matches.push({round_id: 'r1', home, away});
    return {matches, byes};
  }
  for (const [roundId, pairs] of Object.entries(DRAW)) {
    for (const [h, a] of pairs) {
      const home = byPos.get(h), away = byPos.get(a);
      if (home && away) matches.push({round_id: roundId, home, away});
      else if (home || away) byes.push({round_id: roundId, team_id: (home || away).team_id, position: (home || away).position});
    }
  }
  return {matches, byes};
}

function lock(data, ed, c) {
  requireDesk(data, c.actor);
  check(ed.status === 'open', ed.status === 'locked' ? 'already_locked' : 'already_cancelled',
    `${ed.edition_id} field is already ${ed.status}.`);
  check(c.now >= ms(ed.entry_close), 'entry_still_open', `Entry for ${ed.edition_id} closes at ${human(ed.entry_close)}.`);
  S.settle(ed, c.now);
  const confirmed = S.liveSeatEntries(ed, c.now).filter(e => e.status === 'confirmed').sort((a, b) => a.seat - b.seat);
  const positions = confirmed.map((e, i) => {
    const r = S.roster(ed, e.team_id, e.roster_revision);
    return {position: i + 1, seat: e.seat, team_id: e.team_id, entry_id: e.entry_id, roster_revision: r.revision, players: [...r.players]};
  });
  const cancelled = positions.length < 2;
  for (const q of S.liveQueue(ed, c.now)) {
    Object.assign(q, {status: 'closed', ended_at: c.at, end_reason: cancelled ? 'edition_cancelled' : 'field_locked'});
    addNotice(ed, c, {recipient_id: captainOf(data, q.team_id), team_id: q.team_id, kind: 'waitlist_closed',
      subject: `${cancelled ? `${ed.title} is cancelled: fewer than two confirmed teams` : `The ${ed.title} field is set`}; ${S.team(data, q.team_id).name}'s waitlist entry is closed.`,
      refs: {queue_id: q.queue_id}});
  }
  if (cancelled) {
    // The seat a team still held ends with the league; its entry, roster and receipts stay on record.
    for (const e of confirmed) Object.assign(e, {status: 'cancelled', ended_at: c.at, end_reason: 'edition_cancelled'});
    ed.status = 'cancelled';
    ed.field = {status: 'cancelled', locked_at: c.at, lock_event_id: c.event_id, positions, byes: [],
      reason: `Only ${positions.length} confirmed team(s); at least two are needed.`};
    for (const p of positions) {
      addNotice(ed, c, {recipient_id: captainOf(data, p.team_id), team_id: p.team_id, kind: 'edition_cancelled',
        subject: `${ed.title} is cancelled: fewer than two confirmed teams.`, refs: {lock_event_id: c.event_id}});
    }
    return {status: 'cancelled', matches: 0};
  }
  const {matches, byes} = fixtures(positions);
  ed.status = 'locked';
  ed.field = {status: 'locked', locked_at: c.at, lock_event_id: c.event_id, positions, byes, reason: null};
  const side = p => ({team_id: p.team_id, seat: p.seat, position: p.position, roster_revision: p.roster_revision, players: [...p.players]});
  for (const m of matches) {
    ed.matches.push({
      match_id: `${ed.edition_id}:${m.round_id}:${m.home.seat}v${m.away.seat}`, round_id: m.round_id,
      home: side(m.home), away: side(m.away), reports: [], dispute: null, result: null
    });
  }
  for (const p of positions) {
    const mine = ed.matches.filter(m => m.home.team_id === p.team_id || m.away.team_id === p.team_id);
    addNotice(ed, c, {
      recipient_id: captainOf(data, p.team_id), team_id: p.team_id, kind: 'pairings_published',
      subject: `${ed.title} field locked with ${positions.length} teams. ` + mine.map(m => {
        const round = ed.rounds.find(r => r.round_id === m.round_id);
        return `Round ${S.roundNumber(m.round_id)}, ${human(round.start)}: ${S.team(data, m.home.team_id).name} (home) v ${S.team(data, m.away.team_id).name} (away)`;
      }).join('; ') + (byes.some(b => b.team_id === p.team_id) ? `; bye in round ${byes.filter(b => b.team_id === p.team_id).map(b => S.roundNumber(b.round_id)).join(', ')}` : '') + '.',
      refs: {lock_event_id: c.event_id, position: String(p.position), roster_revision: String(p.roster_revision)}
    });
  }
  return {status: 'locked', matches: matches.length};
}

module.exports = {DRAW, requireDesk, review, reschedule, lock, fixtures, captainOf, deny};
