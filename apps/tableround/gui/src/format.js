// Presentation of TableRound values: shop time (America/Los_Angeles), names instead of IDs, plain-language statuses.
// Nothing here decides business rules; it only words what the App returned.

export const TZ = 'America/Los_Angeles';
const parts = (iso, options) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: TZ, ...options}).formatToParts(new Date(iso)).map(p => [p.type, p.value]));
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

// "Nov 7th, 2026"
export function day(iso) {
  const p = parts(iso, {month: 'short', day: 'numeric', year: 'numeric'});
  return `${p.month} ${ordinal(Number(p.day))}, ${p.year}`;
}
// "Saturday, November 7th 2026 at 2:00 PM PST"
export function dayLong(iso) {
  const p = parts(iso, {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'});
  return `${p.weekday}, ${p.month} ${ordinal(Number(p.day))} ${p.year} at ${p.hour}:${p.minute} ${p.dayPeriod} ${p.timeZoneName}`;
}
// "Sat, Nov 7, 2:00 PM PST"
export function when(iso) {
  const p = parts(iso, {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'});
  return `${p.weekday}, ${p.month} ${p.day}, ${p.hour}:${p.minute} ${p.dayPeriod} ${p.timeZoneName}`;
}
// "Sat, Nov 7, 2026"
export function date(iso) {
  const p = parts(iso, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
  return `${p.weekday}, ${p.month} ${p.day}, ${p.year}`;
}
// "2:00 PM"
export function time(iso) {
  const p = parts(iso, {hour: 'numeric', minute: '2-digit'});
  return `${p.hour}:${p.minute} ${p.dayPeriod}`;
}
export function zone(iso) {
  return parts(iso, {timeZoneName: 'short'}).timeZoneName;
}
// Local calendar date "2026-11-07" in shop time, for grouping.
export function localDate(iso) {
  const p = parts(iso, {year: 'numeric', month: '2-digit', day: '2-digit'});
  return `${p.year}-${p.month}-${p.day}`;
}
// "November 2026" for "2026-11"
export function monthName(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'});
}
// "Nov 7th – 22nd, 2026" from the first and last round.
export function span(fromIso, toIso) {
  const a = parts(fromIso, {month: 'short', day: 'numeric', year: 'numeric'});
  const b = parts(toIso, {month: 'short', day: 'numeric', year: 'numeric'});
  if (a.year !== b.year) return `${day(fromIso)} – ${day(toIso)}`;
  if (a.month !== b.month) return `${a.month} ${ordinal(Number(a.day))} – ${b.month} ${ordinal(Number(b.day))}, ${a.year}`;
  if (a.day === b.day) return day(fromIso);
  return `${a.month} ${ordinal(Number(a.day))} – ${ordinal(Number(b.day))}, ${a.year}`;
}
// Time left until a deadline, from the shop clock: "11 h 59 min", "2 days 6 h".
export function left(fromIso, toIso) {
  const ms = Date.parse(toIso) - Date.parse(fromIso);
  if (ms <= 0) return null;
  const minutes = Math.floor(ms / 60000);
  if (!minutes) return 'under a minute';
  const d = Math.floor(minutes / 1440), h = Math.floor((minutes % 1440) / 60), m = minutes % 60;
  if (d) return `${d} day${d > 1 ? 's' : ''}${h ? ' ' + h + ' h' : ''}`;
  if (h) return `${h} h${m ? ' ' + m + ' min' : ''}`;
  return `${m} min`;
}

export const roundLabel = id => 'Round ' + String(id).replace(/^r/i, '');
export const score = s => (s ? `${s[0]}–${s[1]}` : '–');
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// Names come from the App's `names` map (people by person_id, teams by team_id).
export function makeNames(...results) {
  const people = {}, teams = {};
  for (const r of results) {
    if (!r || !r.names) continue;
    Object.assign(people, r.names.people);
    Object.assign(teams, r.names.teams);
  }
  return {
    people, teams,
    person: id => people[id] || id,
    team: id => teams[id] || id,
    pair: ids => (ids || []).map(id => people[id] || id).join(' & ')
  };
}

// Plain words for the App's codes.
export const PHASE = {open: 'Registration open', closed: 'Registration closed', locked: 'Field locked', cancelled: 'Cancelled'};
export const SEAT = {free: 'Open seat', held: 'Held for a waitlisted team', confirmed: 'Confirmed', pending_reconfirmation: 'Awaiting reconfirmation'};
export const MATCH = {scheduled: 'Scheduled', open: 'Reporting open', pending: 'Awaiting opponent', disputed: 'Disputed', final: 'Final', unplayed: 'Not played'};
export const STANDING = {
  not_entered: 'Not entered', seated: 'Registered', pending_reconfirmation: 'Reconfirm your seat', offered: 'Seat offered to you',
  waitlisted: 'On the waitlist', withdrawn: 'Withdrawn', released: 'Seat released', confirmed: 'Registered',
  waitlist_left: 'Left the waitlist', waitlist_expired: 'Offer expired', waitlist_closed: 'Waitlist closed', waitlist_accepted: 'Registered from the waitlist',
  waitlist_cancelled: 'Left the waitlist', waitlist_waiting: 'On the waitlist'
};
export const OFFER = {open: 'Waiting for you', accepted: 'Accepted', expired: 'Expired', lapsed: 'Lapsed (schedule changed)', cancelled: 'Cancelled', superseded: 'Replaced by a newer offer', closed: 'Closed'};
export const INVITE = {awaiting_reply: 'Waiting for a reply', accepted: 'Accepted — confirm the change', declined: 'Declined', withdrawn: 'Withdrawn',
  expired: 'Expired', superseded: 'Superseded by a newer schedule', confirmed: 'Confirmed', closed: 'Closed'};

// Reasons TableRound gives when an action is not available, in the captain's words.
export const REASON = {
  field_full: 'All seats are taken. You can join the waitlist instead.',
  queue_priority: 'A seat is open, but waitlisted teams come first. Join the waitlist; the desk offers seats in waitlist order.',
  entry_closed: 'Entry for this league has closed.',
  edition_cancelled: 'This league was cancelled.',
  consent_missing: 'The shop has no entry consent on file for this pair. Both players must sign the league consent at the desk.',
  not_member: 'That member handle is not a Lantern Table member.',
  inactive_member: 'That member\'s membership is not active.',
  player_committed: 'That player already plays for another team in this league.',
  candidate_committed: 'That player has joined another team in this league since you invited them.',
  already_on_team: 'That player is already on your team.',
  invalid_lineup: 'A pair is two different members, the captain first.',
  not_in_queue: 'Your team is not on the waitlist.',
  no_seat: 'Your team does not hold a seat in this league.',
  not_pending: 'Your seat is not waiting for reconfirmation.',
  invitation_open: 'You already have an open invitation. Withdraw it before inviting someone else.',
  no_invitation: 'There is no invitation to act on.',
  stale_schedule: 'The schedule changed again since this was offered.',
  stale_schedule_revision: 'The schedule changed since you opened this page.',
  offer_lapsed: 'This offer lapsed because the schedule changed. Your waitlist place is kept.',
  offer_expired: 'This seat offer has expired.',
  offer_closed: 'This seat offer is no longer open.',
  unknown_offer: 'That seat offer was not found.',
  not_offer_owner: 'This seat offer belongs to another team.',
  invitation_expired: 'This invitation has expired.',
  invitation_withdrawn: 'This invitation was withdrawn.',
  invitation_superseded: 'A newer schedule replaced this invitation.',
  invitation_declined: 'The player declined this invitation.',
  invitation_not_accepted: 'The player has not accepted yet.',
  field_not_locked: 'Pairings are published when the field locks.',
  illegal_score: 'A best-of-three result is 2–0, 2–1, 1–2 or 0–2.',
  no_change: 'Your report already says this score.',
  not_in_match: 'Your team does not play this match.',
  no_match: 'Your team has no match in this round.',
  entry_not_current: 'That entry is no longer current.',
  entry_still_open: 'Entry is still open.'
};
export function reasonText(reason, message, names) {
  if (REASON[reason]) return REASON[reason];
  if (reason && reason.startsWith('offer_')) return 'This seat offer is no longer open (' + reason.slice(6).replace(/_/g, ' ') + ').';
  if (reason && reason.startsWith('invitation_')) return 'This invitation is no longer open (' + reason.slice(11).replace(/_/g, ' ') + ').';
  if (reason && /^(reporting|match)_/.test(reason)) return humanize(message || reason.replace(/_/g, ' '), names);
  return humanize(message || 'This action is not available right now.', names);
}

// Refusal messages (and notices in seeds written before subjects used names) mention people, teams and records by ID;
// show names and plain references instead. Text that already uses names passes through unchanged.
export function humanize(text, names) {
  if (!text) return '';
  return String(text)
    .replace(/\b[a-z0-9-]+:r(\d):\d+v\d+\b/g, (_, r) => `the round ${r} match`)
    .replace(/\boffer-\d+\b/g, 'this seat offer').replace(/\binvite-\d+\b/g, 'the invitation')
    .replace(/\b(?:lt-\d{4}-\d{2}|lantern-[a-z]+)\b/g, 'this league')
    .replace(/\bR(\d)\b/g, 'Round $1')
    .replace(/\b([0-2])-([0-2])\b/g, '$1–$2')
    .replace(/\b[a-z][a-z0-9]*\b/g, word => (names && (names.teams[word] || names.people[word])) || word)
    .replace(/^([a-z])/, c => c.toUpperCase());
}

// One sentence per notice. Stored subjects are written with names and round numbers, so most kinds show them as
// they are; a few kinds get a shorter sentence built from their references.
export function noticeText(n, names) {
  const t = names.team(n.team_id);
  switch (n.kind) {
    case 'seat_offer':
      return `Seat ${n.refs.seat} is held for ${t}. Accept it before the deadline or it goes to the next team.`;
    case 'offer_lapsed':
      return `Your seat offer lapsed because the schedule changed. ${t} keeps its waitlist place for the next desk review.`;
    case 'reconfirmation_required':
      return humanize(n.subject.split('. Seat')[0], names) + `. Reconfirm your pair or confirm a substitute before the deadline, or seat ${n.refs.seat} is released.`;
    case 'invitation_withdrawn': return `${t} withdrew its invitation.`;
    case 'pairings_published': return humanize(n.subject.split('. ')[0], names) + '. Pairings and home/away order are published.';
    default: return humanize(n.subject, names);
  }
}

export const NOTICE_KIND = {
  entry_confirmed: 'Registration', waitlist_joined: 'Waitlist', waitlist_left: 'Waitlist', waitlist_closed: 'Waitlist', entry_withdrawn: 'Withdrawal',
  seat_offer: 'Seat offer', offer_lapsed: 'Seat offer', reconfirmation_required: 'Schedule change', seat_confirmed: 'Seat reconfirmed',
  invitation_received: 'Invitation', invitation_reply: 'Invitation reply', invitation_withdrawn: 'Invitation', lineup_confirmed: 'Lineup',
  released_from_lineup: 'Lineup', pairings_published: 'Pairings', arrival_recorded: 'Check-in', opponent_reported: 'Score report',
  result_final: 'Result', dispute_opened: 'Dispute', ruling_published: 'Ruling', edition_cancelled: 'Cancellation'
};

export const RECEIPT = {
  registration: 'Registered', withdrawal: 'Withdrew', queue_join: 'Joined the waitlist', queue_leave: 'Left the waitlist',
  offer_acceptance: 'Accepted a seat offer', reconfirmation: 'Reconfirmed the pair', invitation: 'Invited a substitute',
  invitation_withdrawal: 'Withdrew an invitation', substitution: 'Confirmed a substitute', score_report: 'Reported a score'
};
