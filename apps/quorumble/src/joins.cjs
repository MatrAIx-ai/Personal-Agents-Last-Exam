'use strict';
// Area B helper for quorumble.meeting.held: attendee identities, the per-attendee join checks in DESIGN §7 order (who can join,
// passcode, waiting room; an invented order) and the start rule. Pure: nothing here changes data.
const c = require('./common.cjs');

const FROM_LAST = 'from_last_invitation';
const EMAIL = /^[^@\s]+@[^@\s]+$/;
const same = (a, b) => (!!a.person_id && a.person_id === b.person_id) || (!!a.email && !!b.email && c.lower(a.email) === c.lower(b.email));

// An attendee as stored: person_id, name and address completed from the directory. Without an address the attendee is a guest,
// never signed in (addressless participants are guests; validateSeed refuses a signed-in participant without an email).
function identity(data, a) {
  const p = c.resolvePerson(data, {person_id:a.person_id || null, email:a.email || null, name:a.display_name || null});
  return {person_id:p.person_id, display_name:p.name.slice(0, 200), email:p.email, signed_in:a.signed_in === true && p.email !== null};
}

// Quorumble's latest email (invitation, update or cancellation) to this address about the meeting or this occurrence, else null.
function lastEmail(data, meetingId, occId, email) {
  let last = null;
  if (email) for (const e of data.invitee_emails) {
    if (e.meeting_id === meetingId && (e.occurrence_id === null || e.occurrence_id === occId) && c.lower(e.to) === c.lower(email)
      && (!last || c.parse(e.sent_at) >= c.parse(last.sent_at))) last = e;
  }
  return last;
}

// The refusal reason of one attendee under the settings in force at the start, or null when admitted. In order: who can join
// (org_only needs a signed-in internal address, signed_in a signed-in attendee); the passcode (omitted means the current link;
// from_last_invitation takes the passcode of the latest email to that address; any other value is compared as typed); the waiting
// room (admitted: false).
function refusal(data, m, occId, inForce, a, who) {
  if (inForce.who_can_join === 'org_only' && !(who.signed_in && c.isInternal(data, who.email))) return 'org_only';
  if (inForce.who_can_join === 'signed_in' && !who.signed_in) return 'sign_in_required';
  if (a.passcode === FROM_LAST) {
    const e = lastEmail(data, m.meeting_id, occId, who.email);
    if (!e) return 'no_invitation';
    if (e.passcode !== inForce.passcode) return 'outdated_passcode';
  } else if (a.passcode !== undefined && a.passcode !== inForce.passcode) return 'wrong_passcode';
  if (inForce.waiting_room && a.admitted === false) return 'not_admitted';
  return null;
}

// The starter's role from the stored meeting: its host, a current alternative host (or her, on a meeting where she is one), or anyone else.
function roleOf(data, m, who) {
  if (same(m.host, who)) return 'host';
  if ((who.person_id && m.alternative_hosts.includes(who.person_id)) || (m.role === 'alternative_host' && c.isMe(data, who))) return 'alternative_host';
  return 'participant';
}
// The person started_by names (a person_id or an email): as listed among the attendees, else from the directory. An unknown
// person keeps no person_id.
function namedStarter(data, startedBy, people) {
  const ref = startedBy.includes('@') ? {person_id:null, email:startedBy} : {person_id:startedBy, email:null};
  const listed = people.find(w => same(ref, w)), known = listed ? null : c.lookupPerson(data, ref);
  if (listed) return {person_id:listed.person_id, display_name:listed.display_name, email:listed.email};
  if (known) return {person_id:known.person_id, display_name:known.name, email:known.email};
  return {person_id:null, display_name:startedBy.slice(0, 200), email:EMAIL.test(startedBy) ? startedBy : null};
}
// The start rule of a meeting she hosts: started_by is the host or a current alternative host; otherwise the meeting starts only
// with join before host on and the waiting room off, started by the first admitted attendee (earliest join); otherwise it never
// starts (null). `named` tells whether the starter is the person started_by names.
function starter(data, m, inForce, p, people, reasons) {
  const named = namedStarter(data, p.started_by, people), role = roleOf(data, m, named);
  if (role !== 'participant') return {who:named, role, named:true};
  if (!inForce.join_before_host || inForce.waiting_room) return null;
  const joinAt = k => c.parse(p.attendees[k].segments[0].join);
  let first = -1;
  reasons.forEach((r, k) => {if (r === null && (first < 0 || joinAt(k) < joinAt(first))) first = k;});
  if (first < 0) return null;
  const w = people[first], who = {person_id:w.person_id, display_name:w.display_name, email:w.email};
  return {who, role:roleOf(data, m, who), named:false};
}

module.exports = {FROM_LAST, identity, lastEmail, refusal, roleOf, namedStarter, starter};
