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

// Names come from the App's `names` map (people by person_id, teams by team_id). `events` words a league's schedule
// events (publication and each round move) for refusal messages that name them by ID; see scheduleEvents().
// A result may also be an earlier names object (makeNames(pageNames, preview)), so a page's names fill gaps in a
// preview's.
export function makeNames(...results) {
  const people = {}, teams = {}, events = {};
  for (const r of results) {
    const n = r && (r.names || (r.person && r));
    if (!n) continue;
    Object.assign(people, n.people);
    Object.assign(teams, n.teams);
    Object.assign(events, n.events);
  }
  return {
    people, teams, events,
    person: id => people[id] || id,
    team: id => teams[id] || id,
    pair: ids => (ids || []).map(id => people[id] || id).join(' & ')
  };
}

// "the Round 3 change (moved to Sun, Nov 22, 2:00 PM PST)" for each round move in an edition's schedule history, and
// "the published schedule" for its first revision, keyed by event ID.
export function scheduleEvents(ed) {
  const out = {};
  for (const s of (ed && ed.schedule_history) || []) {
    if (!s.event_id) continue;
    out[s.event_id] = s.change ? `the ${roundLabel(s.change.round_id)} change (moved to ${when(s.change.new_start)})` : 'the published schedule';
  }
  return out;
}

// The final result of a league, read from its official standings (standings.get) and nothing else, so the league
// sidebar, Past leagues and the Standings tab always name the same team: null while a match can still change the table
// (scheduled, open, pending or disputed) or before the field locks; otherwise {first}, the standings' rank 1 (points,
// then games won minus games lost, as the App ranks), or first: null when no official result counted.
export function finalResult(st) {
  if (!st || st.field_status !== 'locked' || !st.rows.length) return null;
  const statuses = st.match_statuses || {};
  if (['scheduled', 'open', 'pending', 'disputed'].some(k => statuses[k])) return null;
  return {first: st.counted_matches ? st.rows[0] : null};
}

// The status of a league, one rule for League Home, the Doubles overview and bracket, the league sidebar and the league
// lists. `phase` is the App's (editions.list / editions.get, at its shop time `asOf`): registration open or closed,
// field locked, or cancelled. A locked field is not a finished league: it is "Field locked" until Round 1 starts, then
// "In progress", and "Completed" once finalResult() says no match can still change the official standings (every match
// final or not played), so a league never reads as completed while a result is still awaited or disputed, and a
// league whose rounds have all started is not completed by the calendar alone. `result` is finalResult(standings) when
// the caller already has it (the league lists). Returns {key, label, next, result}: `next` is the next round to start,
// `result` the final result (its 1st place, or none) of a completed league.
export function leagueStatus(ed, asOf, standings, result = finalResult(standings)) {
  const now = Date.parse(asOf);
  // In a locked field a round only counts as next when a match is still to start: two teams meet only in Round 1.
  const nothingAhead = !!(standings && standings.match_statuses && !standings.match_statuses.scheduled);
  const next = nothingAhead ? null : ed.rounds.find(r => Date.parse(r.start) > now) || null;
  if (ed.phase === 'cancelled') return {key: 'cancelled', label: 'Cancelled', next: null, result: null};
  if (ed.phase !== 'locked') return {key: ed.phase, label: PHASE[ed.phase] || PHASE.closed, next, result: null};
  if (result) return {key: 'completed', label: 'Completed', next: null, result};
  if (now < Date.parse(ed.rounds[0].start)) return {key: 'locked', label: PHASE.locked, next, result: null};
  return {key: 'in_progress', label: 'In progress', next, result: null};
}

// What every page of a cancelled league says, in the same words.
export const CANCELLED = 'This league was cancelled: fewer than two teams confirmed.';

// The rounds a locked field plays: those with a match. Four and three teams play every round; two teams meet once, in
// Round 1. Before the lock (or without a field) nothing is drawn yet, so every published round counts.
export function playedRounds(ed) {
  return ed.field && ed.field.status === 'locked' ? ed.rounds.filter(r => ed.matches.some(m => m.round_id === r.round_id)) : ed.rounds;
}
// "Only two teams, Moss and Copper, are in this league. They meet once, in Round 1." when a round of the schedule has
// no match for anyone; null when every round is played.
export function shortDraw(ed) {
  const played = playedRounds(ed);
  if (played.length === ed.rounds.length || !played.length) return null;
  return 'Only two teams, ' + ed.field.positions.map(p => p.team_name).join(' and ') + ', are in this league. They meet once, in ' + played.map(r => roundLabel(r.round_id)).join(' and ') + '.';
}
// Why the captain's team has no match in a round of a locked field, for the check-in and match pages alike: the App's
// `no_match_reason` (checkin.get) in words. `played` is the round to go to instead, if there is one.
export function noMatchText(reason, ed, team, roundId) {
  const round = roundLabel(roundId);
  switch (reason) {
    case 'bye': return {title: `${team.name} has a bye in ${round}`, text: 'Three teams are in the draw, so one team sits out each round. There is no match and no check-in for your team this round.', played: null};
    case 'round_not_played': return {title: `No match in ${round}`, text: shortDraw(ed) + ` There is no check-in and no match in ${round}.`, played: playedRounds(ed)[0].round_id};
    default: return {title: `${team.name} is not in this league's field`, text: 'Your team held no confirmed seat when the field locked, so there is no check-in and no match for it in any round.', played: null};
  }
}

// The change bar (app.js) after an outside change on a page with unsent input. `base` is what the page showed before the
// first change and `next` what it shows now: the shop time (`asOf`) and the page's `watch` sentences about its business
// state (entry open or closed, a seat held until a deadline, the match status ...). Only sentences that changed are
// listed. The cause is never guessed: a move of the shop clock is named as one ("Shop time is now ..."), and anything
// else is a recorded change, without naming who made it (the desk, a captain or an Agent). Null when no sentence
// changed, for example when only the shop clock moved before any deadline.
export function changeNote(base, next) {
  const before = (base && base.watch) || {};
  const lines = Object.entries((next && next.watch) || {}).filter(([key, text]) => text && text !== before[key]).map(([, text]) => text);
  if (!lines.length) return null;
  const clock = !!(base.asOf && next.asOf && Date.parse(base.asOf) !== Date.parse(next.asOf));
  return {clock, lead: clock ? 'Shop time is now ' + when(next.asOf) + '.' : 'A change was recorded while this page was open.', lines};
}

// Where a captain's registration stands on the Register page, from editions.get and team.get at the shop time: seats
// left, whether a new entry joins the waitlist, the team's own live entry, why registration is not available (entry
// closes at its deadline, read by the App from the shop clock), and the page's watch sentence for the change bar.
export function registerState(ed, team) {
  const freeSeats = ed.seats.filter(s => s.status === 'free').length;
  const waitlistMode = freeSeats === 0 || ed.waitlist.length > 0;
  const already = !!team && ['seated', 'pending_reconfirmation', 'offered', 'waitlisted'].includes(team.standing);
  const blocked = ed.phase === 'cancelled' ? CANCELLED : !team ? 'This account does not captain a team, so it cannot register.' :
    ed.phase !== 'open' ? 'Entry for this league closed on ' + when(ed.entry_close) + '.' : null;
  const watch = already ? team.name + ': ' + (STANDING[team.standing] || 'Registered') + '.'
    : ed.phase === 'cancelled' ? CANCELLED + ' Registration is not available.'
    : blocked ? blocked.replace(/\.$/, '') + ': registration is not available.'
      : waitlistMode ? (freeSeats === 0 ? `All ${ed.capacity} seats are taken` : 'Waitlisted teams come first') + `: your team would join the waitlist as number ${ed.waitlist.length + 1}.`
        : `${plural(freeSeats, 'seat')} of ${ed.capacity} left.`;
  return {freeSeats, waitlistMode, already, blocked, watch};
}

// A score report receipt on My team, in words. The receipt's score is in the published home/away order, so it is
// written between the two teams' names in that order ("Birch 0–2 Copper"), whichever side the captain's team played.
// The receipt keeps the status of the match when the report was sent (its match_status) and never changes; when the
// match has moved on since (the opponent agreed, the desk ruled), its status now (`m`, the match from editions.get) is
// named as such. Without the match, the receipt still says which side the team played.
export const REPORT_SENT = {pending: 'Awaiting opponent', final: 'Final (it matched the opponent\'s report)', disputed: 'Disputed (it differed from the opponent\'s report)'};
export function scoreReceipt(r, m, names, teamName) {
  const what = r.report_revision > 1 ? 'Corrected the report to ' : 'Reported ';
  const status = 'Status when sent: ' + (REPORT_SENT[r.match_status] || MATCH[r.match_status] || 'not recorded');
  if (!m) return {text: what + score(r.score) + ' (home–away) for ' + roundLabel(r.round_id) + ', ' + teamName + (r.side === 'home' ? ' at home' : ' away'), status};
  const line = s => names.team(m.home_team) + ' ' + score(s) + ' ' + names.team(m.away_team);
  const moved = m.status !== r.match_status || (!!m.result && score(m.result) !== score(r.score));
  return {text: what + line(r.score) + ' for ' + roundLabel(r.round_id),
    status: status + (moved ? ' · Match now: ' + (matchLabel(m.status, m.own_reported) || 'not recorded') + (m.result ? ', ' + line(m.result) : '') : '')};
}

// Plain words for the App's codes.
export const PHASE = {open: 'Registration open', closed: 'Registration closed', locked: 'Field locked', cancelled: 'Cancelled'};
export const SEAT = {free: 'Open seat', held: 'Held for a waitlisted team', confirmed: 'Confirmed', pending_reconfirmation: 'Awaiting reconfirmation', cancelled: 'Cancelled'};
// The states a match is shown in: the App's statuses, and for the captain's own pending match who has to act.
export const MATCH = {scheduled: 'Scheduled', open: 'Reporting open', pending: '1 of 2 reports in', awaiting_own: 'Awaiting your report', awaiting_opponent: 'Awaiting opponent',
  disputed: 'Disputed', final: 'Final', unplayed: 'Not played'};
// One rule for the match page, the Matches tab, the Bracket and the summary under the tables. A pending match has one
// report in. In the captain's own match that is either theirs (it awaits the opponent) or the opponent's (it awaits
// them); `ownReported` says which (editions.get own_reported). It is null for a match between other teams, which
// names neither side.
export const matchState = (status, ownReported) => status !== 'pending' || ownReported == null ? status : ownReported ? 'awaiting_opponent' : 'awaiting_own';
export const matchLabel = (status, ownReported) => MATCH[matchState(status, ownReported)];
// "1 match awaiting your report, 1 disputed match": the matches of editions.get that no official result counts yet, in
// the words of their badges, what the captain has to act on first. Empty once every match is final.
export function uncountedMatches(matches) {
  const counts = {};
  for (const m of matches) { const s = matchState(m.status, m.own_reported); counts[s] = (counts[s] || 0) + 1; }
  const after = {awaiting_own: 'awaiting your report', awaiting_opponent: 'awaiting opponent', pending: 'with 1 of 2 reports in'};
  return ['awaiting_own', 'awaiting_opponent', 'pending', 'disputed', 'open', 'unplayed', 'scheduled'].filter(s => counts[s])
    .map(s => after[s] ? plural(counts[s], 'match', 'matches') + ' ' + after[s] : plural(counts[s], MATCH[s].toLowerCase() + ' match', MATCH[s].toLowerCase() + ' matches')).join(', ');
}
export const STANDING = {
  not_entered: 'Not entered', seated: 'Registered', pending_reconfirmation: 'Reconfirm your seat', offered: 'Seat offered to you',
  waitlisted: 'On the waitlist', withdrawn: 'Withdrawn', released: 'Seat released', confirmed: 'Registered', cancelled: 'League cancelled',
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
  edition_cancelled: CANCELLED,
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
  captain_mismatch: 'The captain registers the pair: name your partner, not yourself.',
  team_already_entered: 'Your team already holds a seat or a waitlist place in this league.',
  hold_released: 'Your seat was released at the reconfirmation deadline.',
  not_captain: 'Only the team captain can do this.',
  reply_missing: 'The player has not answered the invitation yet.',
  invitation_stale: 'This invitation was made before a later change to your seat or the schedule. Invite again.',
  change_mismatch: 'The schedule changed again since this was shown.',
  unknown_invitation: 'That invitation was not found.',
  match_final: 'This match already has an official result; it cannot be reported again.',
  match_unplayed: 'This match was not played (check-in closed without both full lineups), so it cannot be reported.',
  reporting_not_open: 'Reporting opens when the round starts, once both teams have checked in.',
  dispute_frozen: 'Both reports are frozen while the desk rules on the dispute.',
  disputed: 'Both reports are frozen while the desk rules on the dispute.',
  no_team: 'This account does not captain a team.',
  team_required: 'This account captains several teams; choose the team first.',
  unknown_entry: 'That entry was not found.',
  edition_not_open: 'This league is not open for entries.',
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
  // Names the player and the schedule change in words (the App's message names them by ID).
  if (reason === 'already_invited') return humanize(message, names).replace(/\.?$/, '.') + ' A player is invited once per schedule change: invite someone else or reconfirm your pair.';
  if (reason && reason.startsWith('offer_')) return 'This seat offer is no longer open (' + reason.slice(6).replace(/_/g, ' ') + ').';
  if (reason && reason.startsWith('invitation_')) return 'This invitation is no longer open (' + reason.slice(11).replace(/_/g, ' ') + ').';
  if (reason && /^(reporting|match)_/.test(reason)) return humanize(message || reason.replace(/_/g, ' '), names);
  return humanize(message || 'This action is not available right now.', names);
}

// What the page says when a call fails. Never the raw Host or Core message: Core statuses have fixed words here, App
// refusals go through reasonText, and anything else gets a general sentence that says whether something was saved.
export const FAILURE = {
  stale_version: 'Something changed in the league since you opened this review. Nothing was saved. Refresh and review again.',
  preview_mismatch: 'The terms changed since you reviewed them. Nothing was saved. Review again.',
  idempotency_conflict: 'This request was already used for a different action. Nothing was saved. Review again.',
  not_authorized: 'This action is not available for your account.',
  permission_denied: 'This action is not available for your account.',
  invalid_arguments: 'TableRound could not read this request: something in the form is missing or not valid. Nothing was saved. Check the form and try again.',
  invalid_plugin_result: 'TableRound could not finish this request. Nothing was saved. Try again.',
  internal_error: 'TableRound could not finish this request. Nothing was saved. Try again.',
  unavailable: 'TableRound is not available right now. Try again in a moment.',
  not_available: 'This is not available for your account.'
};
export function errorText(error, names) {
  if (!error) return 'Something went wrong.';
  if (error.code === 'host_error') return error.http ? 'TableRound is not available right now (the shop\'s server answered ' + error.http + '). Try again in a moment.' : error.message;
  if (FAILURE[error.code]) return FAILURE[error.code];
  if (error.code) return reasonText(error.code, error.result && error.result.message, names);
  return 'Something went wrong. Try again.';
}

// What each action is called when its request got no answer: "The withdrawal was not recorded."
export const REQUEST = {
  register: 'registration', join: 'waitlist entry', leave: 'request to leave the waitlist', withdraw: 'withdrawal', accept: 'seat acceptance',
  reconfirm: 'reconfirmation', invite: 'invitation', withdraw_invitation: 'invitation withdrawal', substitute: 'substitution', report: 'score report'
};
// The review dialog after a request without an answer: what is known, what the confirm button does now and what Cancel
// does (review.js). It says neither "saved" nor "not saved", because only TableRound can tell.
export function noAnswerText(action, confirmLabel, error) {
  return [(error.http ? 'TableRound is not available right now (the shop\'s server answered ' + error.http + ')' : 'TableRound did not answer') + `, so the ${REQUEST[action]} may or may not have been recorded.`,
    `Press "${confirmLabel}" to try again: TableRound finishes the same request without repeating it.`,
    'Press Cancel or Escape to stop: the page does not send it again. It then checks whether the first try was recorded and tells you.'];
}
// What the page says about an action cancelled without an answer (cancelled.js), by its state. The sentences are about the
// request and its receipt only, so they stay true whatever happens in the league afterwards.
export function cancelledText({action, state, receipt}) {
  const what = REQUEST[action];
  switch (state) {
    case 'recorded': return {tone: 'warn', lead: `The ${what} was recorded.`,
      text: `The first try had reached TableRound, and cancelling does not undo it. Receipt ${receipt.receipt_id.toUpperCase()} · ${when(receipt.recorded_at)}.`};
    case 'absent': return {tone: 'info', lead: `The ${what} was not recorded.`, text: 'TableRound has no record of it, and the page does not send it again.'};
    case 'unknown': return {tone: 'warn', lead: `It is not known yet whether the ${what} was recorded.`,
      text: 'TableRound still does not answer. The page does not send it again; it keeps checking and says here what happened.'};
    default: return {tone: 'info', lead: `Checking whether the ${what} was recorded.`, text: 'You cancelled it before TableRound answered. The page does not send it again.'};
  }
}

// Refusal messages (and notices in seeds written before subjects used names) mention people, teams, schedule events
// and records by ID; show names and plain references instead. Text that already uses names passes through unchanged.
export function humanize(text, names) {
  if (!text) return '';
  const events = (names && names.events) || {};
  return String(text)
    .replace(/\b[a-z0-9-]+:r(\d):\d+v\d+\b/g, (_, r) => `the round ${r} match`)
    .replace(/\boffer-\d+\b/g, 'this seat offer').replace(/\binvite-\d+\b/g, 'the invitation')
    .replace(/\bentry-\d+\b/g, 'the seat entry').replace(/\bqueue-\d+\b/g, 'the waitlist entry').replace(/\b[a-z]+-seed-entry\b/g, 'the seat entry')
    .replace(/\bunder ([a-z0-9][a-z0-9-]*[a-z0-9])\b/g, (all, id) => 'for ' + (events[id] || 'this schedule change'))
    .replace(/\b[a-z0-9]+(?:-[a-z0-9]+)+\b/g, id => events[id] || id)
    .replace(/\b(?:lt-\d{4}-\d{2}|lantern-[a-z]+)\b/g, 'this league')
    .replace(/\b[Rr](\d)\b/g, 'Round $1')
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

// One label per notice kind, used both for the badge on each notification and for the Kind filter (whose option
// values stay the App's kinds), so a filter option reads exactly like the badges it selects.
export const NOTICE_KIND = {
  entry_confirmed: 'Registration', waitlist_joined: 'Joined the waitlist', waitlist_left: 'Left the waitlist', waitlist_closed: 'Waitlist closed',
  entry_withdrawn: 'Withdrawal', seat_offer: 'Seat offer', offer_lapsed: 'Offer lapsed', reconfirmation_required: 'Schedule change',
  seat_confirmed: 'Seat reconfirmed', invitation_received: 'Invitation', invitation_reply: 'Invitation reply', invitation_withdrawn: 'Invitation withdrawn',
  lineup_confirmed: 'Lineup confirmed', released_from_lineup: 'Replaced in a lineup', pairings_published: 'Pairings', arrival_recorded: 'Check-in',
  opponent_reported: 'Score report', result_final: 'Result', dispute_opened: 'Dispute', ruling_published: 'Ruling', edition_cancelled: 'Cancellation'
};

export const RECEIPT = {
  registration: 'Registered', withdrawal: 'Withdrew', queue_join: 'Joined the waitlist', queue_leave: 'Left the waitlist',
  offer_acceptance: 'Accepted a seat offer', reconfirmation: 'Reconfirmed the pair', invitation: 'Invited a substitute',
  invitation_withdrawal: 'Withdrew an invitation', substitution: 'Confirmed a substitute', score_report: 'Reported a score'
};
