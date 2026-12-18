'use strict';
// Area A (W1): meetings.list/get/invitation/ics/create/update/cancel, Quorumble's invitee emails, and the events
// quorumble.invitation.received and quorumble.meeting.changed_by_host (DESIGN §6 W1, §7, §8).
const c = require('./common.cjs');
const z = require('./zones.cjs');
const d = require('./documents.cjs');
const rules = require('./time-rules.cjs');

const SETTING_KEYS = ['waiting_room', 'who_can_join', 'join_before_host', 'auto_recording', 'transcript', 'summary', 'summary_recipients', 'save_chat'];
const ACCOUNT_ONLY = ['passcode_new_meetings', 'auto_delete_days'];
const OCCURRENCE_KEYS = ['start', 'start_local', 'time_zone', 'duration_min'];
const SECURITY_KEYS = ['passcode', 'waiting_room', 'who_can_join'];
const EMAIL_FIELDS = ['email_id', 'occurrence_id', 'kind', 'to', 'person_id', 'sent_at', 'subject', 'start', 'time_zone', 'passcode', 'join_url', 'sequence'];
const SUBJECT = {invitation:'Invitation: ', update:'Updated invitation: ', cancellation:'Cancelled: '};
const PASSCODE = /^[A-Za-z0-9]{6,10}$/;
const LIST_MAX_DAYS = 92, LIST_DEFAULT_DAYS = 30;

const ms = value => c.parse(value);
const endMs = (startMs, minutes) => startMs + minutes * c.MINUTE;
const herZone = data => data.user.time_zone;
const locked = (data, key, fallback) => Object.hasOwn(data.org.locks, key) ? data.org.locks[key] : fallback;
const byStart = (a, b) => ms(a.start) - ms(b.start);
const upcoming = (m, nowMs) => m.occurrences.filter(o => ms(o.start) > nowMs && o.status !== 'cancelled');
const sentence = parts => parts.join('; ').replace(/^./, s => s.toUpperCase());

// ---- lookups and edit rights ------------------------------------------------------------------
// The meeting named by id; an occurrence ID passed as id says how to name it.
function target(data, id) {
  const m = c.find(data.meetings, 'meeting_id', id);
  if (m) return m;
  const parent = c.find(data.meetings, 'meeting_id', String(id).replace(/\.[^.]*$/, ''));
  if (parent && parent.occurrences.some(o => o.occurrence_id === id)) {
    c.fail('not_found', id + ' is an occurrence of ' + parent.meeting_id + '; pass id ' + parent.meeting_id + ' with occurrence_id ' + id + '.');
  }
  return c.meeting(data, id);
}
// Only meetings she hosts can be edited or cancelled; invited meetings change only through the host's events.
function hosted(data, id) {
  const m = target(data, id);
  if (m.role !== 'host') c.fail('not_host', 'Only the host, ' + m.host.name + ', can edit or cancel ' + m.topic + '; this account is ' +
    (m.role === 'alternative_host' ? 'an alternative host, who can start the meeting but not change it.' : 'invited to it.'));
  return m;
}
function cancelledText(data, m, o) {
  const what = o ? 'The ' + z.shortDay(ms(o.start), m.time_zone) + ' occurrence of ' + m.topic + ' (' + o.occurrence_id + ')' : m.topic + ' (' + m.meeting_id + ')';
  return what + ' is cancelled; a cancelled meeting cannot be changed or cancelled again.';
}

// ---- views ------------------------------------------------------------------------------------
// Row and occurrence status: the past-meeting time rule that effectiveState applies too (src/time-rules.cjs).
const {heldIndex, slotStatus:rowStatus} = rules;
function occurrenceView(m, o, held, nowMs, zone) {
  const start = ms(o.start), instanceId = held.get(m.meeting_id + '|' + o.occurrence_id) || null;
  return {occurrence_id:o.occurrence_id, original_start:z.isoInZone(ms(o.original_start), m.time_zone), start:z.isoInZone(start, m.time_zone),
    start_local:z.isoInZone(start, zone), end:z.isoInZone(endMs(start, o.duration_min), m.time_zone), duration_min:o.duration_min,
    status:rowStatus(o.status, start, o.duration_min, instanceId, nowMs), sequence:o.sequence, instance_id:instanceId, updated_at:o.updated_at};
}
const emailView = e => Object.fromEntries(EMAIL_FIELDS.map(k => [k, e[k]]));
function meetingView(ctx, data, m) {
  const nowMs = c.now(ctx), zone = herZone(data), held = heldIndex(data), start = ms(m.start), end = endMs(start, m.duration_min);
  const single = m.kind === 'single', instanceId = single ? held.get(m.meeting_id + '|') || null : null;
  return {id:m.meeting_id, meeting_id:m.meeting_id, kind:m.kind, role:m.role, host:c.copy(m.host), number:m.number, topic:m.topic, agenda:m.agenda,
    start:z.isoInZone(start, m.time_zone), start_local:z.isoInZone(start, zone), end:z.isoInZone(end, m.time_zone), time_zone:m.time_zone,
    duration_min:m.duration_min, passcode:m.passcode, join_url:m.join_url, settings:c.copy(m.settings),
    alternative_hosts:m.alternative_hosts.map(id => c.lookupPerson(data, {person_id:id})), invitees:c.copy(m.invitees), status:m.status,
    time_status:single ? (end > nowMs ? 'upcoming' : instanceId ? 'held' : 'ended') : null, instance_id:instanceId, sequence:m.sequence,
    created_at:m.created_at, updated_at:m.updated_at, occurrences:m.occurrences.map(o => occurrenceView(m, o, held, nowMs, zone)),
    last_change:c.copy(m.last_change), invitee_emails:m.role === 'host' ? data.invitee_emails.filter(e => e.meeting_id === m.meeting_id).map(emailView) : []};
}

// ---- reads ------------------------------------------------------------------------------------
// One row per single meeting or occurrence overlapping [from, to). from defaults to now (or to - 30 days when only to is given),
// to defaults to from + 30 days; at most 92 days.
function list(ctx, data, args) {
  const nowMs = c.now(ctx), zone = herZone(data), held = heldIndex(data), span = LIST_DEFAULT_DAYS * c.DAY;
  const f = args.from === undefined ? null : c.instant(args.from, 'from'), t = args.to === undefined ? null : c.instant(args.to, 'to');
  const {from, to} = c.range(args, {from:f === null && t !== null ? t - span : nowMs, to:(f === null ? nowMs : f) + span, maxDays:LIST_MAX_DAYS});
  const role = args.role && args.role !== 'all' ? args.role : null, rows = [];
  for (const m of data.meetings) {
    if ((role && m.role !== role) || !c.matches(args.query, m.topic, m.host.name)) continue;
    const slots = m.kind === 'series' ? m.occurrences : [null];
    for (const o of slots) {
      const s = o || m, start = ms(s.start), end = endMs(start, s.duration_min);
      if (start >= to || end <= from) continue;
      const instanceId = held.get(m.meeting_id + '|' + (o ? o.occurrence_id : '')) || null, status = rowStatus(s.status, start, s.duration_min, instanceId, nowMs);
      if (status === 'cancelled' && !args.include_cancelled) continue;
      rows.push([start, {id:m.meeting_id, meeting_id:m.meeting_id, occurrence_id:o ? o.occurrence_id : null, kind:m.kind, role:m.role, topic:m.topic,
        host_name:m.host.name, start:z.isoInZone(start, m.time_zone), start_local:z.isoInZone(start, zone), end:z.isoInZone(end, m.time_zone),
        time_zone:m.time_zone, duration_min:s.duration_min, status, number:m.number, join_url:m.join_url, passcode:m.passcode, sequence:s.sequence}]);
    }
  }
  rows.sort((a, b) => a[0] - b[0] || (a[1].occurrence_id || a[1].meeting_id).localeCompare(b[1].occurrence_id || b[1].meeting_id));
  return {from:z.isoInZone(from, zone), to:z.isoInZone(to, zone), meetings:rows.map(r => r[1])};
}
const get = (ctx, data, args) => ({meeting:meetingView(ctx, data, target(data, args.id))});
const occurrenceOf = (m, args) => args.occurrence_id === undefined ? null : c.occurrence(m, args.occurrence_id);
function invitation(ctx, data, args) {
  const m = target(data, args.id), o = occurrenceOf(m, args), text = d.invitationText(m, o, herZone(data), c.now(ctx));
  return {id:m.meeting_id, meeting_id:m.meeting_id, occurrence_id:o ? o.occurrence_id : null, text,
    file:d.fileOut(d.docName(m.topic, ms((o || m).start), m.time_zone, 'txt', 'invitation'), 'text/plain', text)};
}
function ics(ctx, data, args) {
  const m = target(data, args.id), o = occurrenceOf(m, args), nowMs = c.now(ctx);
  if (m.kind === 'series' && !o) {
    const example = (upcoming(m, nowMs).sort(byStart)[0] || m.occurrences[0]).occurrence_id;
    c.fail('invalid_time', m.topic + ' is a series of ' + m.occurrences.length + ' occurrences and each occurrence is its own .ics export; give occurrence_id, for example ' + example + '.');
  }
  return {id:m.meeting_id, meeting_id:m.meeting_id, ...d.meetingExport(m, o, nowMs)};
}

// ---- write inputs (the handler, not Core, answers these; DESIGN §2) ------------------------------------
// A start given as an instant (start) or as a wall time (start_local) in zone; null when neither is given.
function startIn(p, zone) {
  if (p.start !== undefined && p.start_local !== undefined) c.fail('invalid_time', 'Give either start (an instant with an offset) or start_local (YYYY-MM-DDTHH:MM in time_zone), not both.');
  if (p.start !== undefined) return c.instant(p.start, 'start');
  return p.start_local === undefined ? null : z.toInstant(p.start_local, zone);
}
function durationIn(minutes) {
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 1440) c.fail('invalid_time', 'A meeting lasts 15 to 1,440 minutes; ' + minutes + ' minutes is outside that range.');
}
function passcodeIn(value) {
  if (value !== null && !PASSCODE.test(value)) c.fail('invalid_passcode', 'Passcode "' + value + '" (' + value.length + ' characters) is not 6 to 10 letters or digits.');
}
function future(data, startMs, zone, nowMs, subject, tail) {
  if (startMs <= nowMs) c.fail('meeting_in_past', subject + ' ' + z.longDateBoth(startMs, zone, herZone(data)) + ', which is not after now (' + z.longDate(nowMs, herZone(data)) + ')' + tail + '.');
}
// setting_locked (DESIGN §6 W1 Locks): an explicit value other than the organization's forced one; removing the passcode while
// passcode_new_meetings is locked on.
function checkLocks(data, p, removesPasscode) {
  for (const k of SETTING_KEYS) if (p[k] !== undefined && Object.hasOwn(data.org.locks, k) && p[k] !== data.org.locks[k]) {
    c.fail('setting_locked', data.org.name + ' locks ' + k + ' to ' + JSON.stringify(data.org.locks[k]) + '; it cannot be set to ' + JSON.stringify(p[k]) + '.');
  }
  if (removesPasscode && data.org.locks.passcode_new_meetings === true) c.fail('setting_locked', data.org.name + ' locks passcode_new_meetings on, so a meeting keeps a passcode; passcode cannot be null.');
}
function checkSecurity(data, passcode, s) {
  if (data.org.policy.security_option_required && passcode === null && !s.waiting_room && s.who_can_join === 'anyone') {
    c.fail('security_option_required', data.org.name + ' requires a security option, and this meeting would have none: set a passcode, turn on the waiting room, or let only signed_in or org_only users join.');
  }
}
// Licensed members other than her, by person_id or email; stored as deduplicated person_ids.
function alternativeHosts(data, refs) {
  const out = [];
  for (const ref of refs) {
    const member = c.licensedMember(data, ref);
    if (!member) {
      const known = data.org.members.find(x => x.person_id === ref || c.lower(x.email) === c.lower(ref));
      c.fail('alternative_host_invalid', ref + ' cannot be an alternative host: ' + (known && known.person_id === data.owner_person_id ? 'she hosts the meeting herself'
        : known ? known.name + ' has no license' : 'alternative hosts are licensed ' + data.org.name + ' members (' + data.org.domain + ')') + '.');
    }
    if (!out.includes(member.person_id)) out.push(member.person_id);
  }
  return out;
}
// Invitees deduplicated by email, each {email, person_id|null, name|null} completed from the directory.
function inviteesIn(data, list) {
  const out = [], seen = new Set();
  for (const i of list) {
    if (seen.has(c.lower(i.email))) continue;
    seen.add(c.lower(i.email));
    const p = c.lookupPerson(data, {person_id:i.person_id || null, email:i.email});
    out.push({email:i.email, person_id:i.person_id || (p && p.person_id) || null, name:i.name || (p && p.name) || null});
  }
  return out;
}

// ---- invitee emails (App records the host sees, not deliveries; acted_by inline) -----------------------
// The link and passcode are the meeting's current ones, except that a removed invitee's cancellation keeps those the invitee last
// held (slot.link), so a passcode changed in the same save never reaches a removed invitee (meeting.held from_last_invitation).
function send(ctx, data, m, kind, invitee, slot, actedBy) {
  const link = slot.link || m;
  data.invitee_emails.push({email_id:c.inviteeEmailId(data, m.meeting_id, slot.occurrence_id, invitee.email, kind, c.keyOf(actedBy)), meeting_id:m.meeting_id,
    occurrence_id:slot.occurrence_id, kind, to:invitee.email, person_id:invitee.person_id || null, sent_at:ctx.virtual_now,
    subject:SUBJECT[kind] + m.topic + (slot.note || ''), start:slot.start, time_zone:m.time_zone, passcode:link.passcode, join_url:link.join_url,
    sequence:slot.sequence, acted_by:c.copy(actedBy)});
}
// What a meeting-level email names: the single meeting, or a series' next upcoming occurrence (not cancelled when possible).
function meetingSlot(m, nowMs) {
  if (m.kind === 'single') return {occurrence_id:null, start:m.start, sequence:m.sequence};
  const ahead = m.occurrences.filter(o => ms(o.start) > nowMs).sort(byStart);
  return {occurrence_id:null, start:(ahead.find(o => o.status !== 'cancelled') || ahead[0] || m).start, sequence:m.sequence};
}
const occurrenceSlot = (m, o, more = '') => ({occurrence_id:o.occurrence_id, start:o.start, sequence:o.sequence, note:' (' + z.shortDay(ms(o.start), m.time_zone) + more + ')'});

// ---- writes -----------------------------------------------------------------------------------
function create(ctx, data, args, actedBy) {
  const nowMs = c.now(ctx), key = c.keyOf(actedBy), zone = args.time_zone === undefined ? herZone(data) : z.validZone(args.time_zone);
  const startMs = startIn(args, zone);
  if (startMs === null) c.fail('invalid_time', 'A new meeting needs start (an instant with an offset) or start_local (YYYY-MM-DDTHH:MM) with time_zone.');
  durationIn(args.duration_min);
  future(data, startMs, zone, nowMs, 'The requested start is', '; schedule a later time');
  if (args.passcode !== undefined) passcodeIn(args.passcode);
  checkLocks(data, args, args.passcode === null);
  const settings = Object.fromEntries(SETTING_KEYS.map(k => [k, args[k] !== undefined ? args[k] : locked(data, k, data.settings[k])]));
  const id = c.unusedId(data, c.newMeetingId(data, key));
  const passcode = args.passcode !== undefined ? args.passcode
    : locked(data, 'passcode_new_meetings', data.settings.passcode_new_meetings) ? c.generatedPasscode(data, id, key) : null;
  checkSecurity(data, passcode, settings);
  const alternative_hosts = alternativeHosts(data, args.alternative_hosts || []), invitees = inviteesIn(data, args.invitees || []);
  const number = c.meetingNumber(data, id, key), token = passcode === null ? null : c.linkToken(data, id, key), now = ctx.virtual_now;
  const m = {meeting_id:id, kind:'single', role:'host', host:{person_id:data.user.person_id, name:data.user.name, email:data.user.email}, number,
    topic:args.topic, agenda:args.agenda === undefined ? null : args.agenda, start:z.isoInZone(startMs, zone), time_zone:zone, duration_min:args.duration_min,
    passcode, link_token:token, join_url:c.joinUrl(number, token), settings, alternative_hosts, invitees, status:'scheduled', sequence:0,
    created_at:now, updated_at:now, occurrences:[], last_change:null, history:[]};
  data.meetings.push(m);
  const notify = args.notify_invitees !== false;
  if (notify) for (const i of invitees) send(ctx, data, m, 'invitation', i, meetingSlot(m, nowMs), actedBy);
  c.record(ctx, m, 'created', actedBy, 'Scheduled for ' + z.longDate(startMs, zone) + ', ' + args.duration_min + ' minutes; ' +
    (notify ? invitees.length : 0) + ' invitation email' + ((notify ? invitees.length : 0) === 1 ? '' : 's') + '.');
  return {id, meeting:meetingView(ctx, data, m)};
}

// Check order: rights, occurrence, level, cancelled, the target's start, then the new values; nothing changes before every check passes.
function update(ctx, data, args, actedBy) {
  const m = hosted(data, args.id), o = occurrenceOf(m, args), p = args.patch, keys = Object.keys(p), nowMs = c.now(ctx);
  const accountOnly = keys.filter(k => ACCOUNT_ONLY.includes(k));
  if (accountOnly.length) c.fail('meeting_level_setting', accountOnly.join(' and ') + ' belong to her account defaults; change them with quorumble.account.settings.update.');
  const wide = o ? keys.filter(k => !OCCURRENCE_KEYS.includes(k)) : [];
  if (wide.length) c.fail('meeting_level_setting', wide.join(', ') + ' apply to the whole meeting; send them without occurrence_id (one occurrence changes only start, start_local, time_zone and duration_min).');
  if (m.status === 'cancelled' || (o && o.status === 'cancelled')) c.fail('not_found', cancelledText(data, m, o));
  const tail = '; a meeting that has started can no longer be changed';
  if (o) future(data, ms(o.start), m.time_zone, nowMs, 'The ' + z.shortDay(ms(o.start), m.time_zone) + ' occurrence of ' + m.topic + ' started', tail);
  else if (m.kind === 'single') future(data, ms(m.start), m.time_zone, nowMs, m.topic + ' started', tail);
  else future(data, Math.max(...m.occurrences.map(x => ms(x.start))), m.time_zone, nowMs, 'The last occurrence of ' + m.topic + ' started', tail);
  const zone = p.time_zone === undefined ? m.time_zone : z.validZone(p.time_zone);
  if ((p.start !== undefined || p.start_local !== undefined) && m.kind === 'series' && !o) {
    c.fail('invalid_time', m.topic + ' is a series, and its start changes only per occurrence: send start or start_local with occurrence_id, for example ' +
      (upcoming(m, nowMs).sort(byStart)[0] || m.occurrences[0]).occurrence_id + '.');
  }
  const newStart = startIn(p, zone);
  if (p.duration_min !== undefined) durationIn(p.duration_min);
  if (newStart !== null) future(data, newStart, o ? m.time_zone : zone, nowMs, 'The new start is', '; choose a later time');
  if (p.passcode !== undefined) passcodeIn(p.passcode);
  checkLocks(data, p, p.passcode === null && m.passcode !== null);
  if (SECURITY_KEYS.some(k => p[k] !== undefined)) {
    checkSecurity(data, p.passcode !== undefined ? p.passcode : m.passcode, {...m.settings, ...Object.fromEntries(SETTING_KEYS.filter(k => p[k] !== undefined).map(k => [k, p[k]]))});
  }
  const altHosts = p.alternative_hosts === undefined ? null : alternativeHosts(data, p.alternative_hosts);
  const invitees = p.invitees === undefined ? null : inviteesIn(data, p.invitees);

  const now = ctx.virtual_now, key = c.keyOf(actedBy), slot0 = o || m, changes = [];
  const previous = {start:slot0.start, duration_min:slot0.duration_min, topic:m.topic, join_url:m.join_url, passcode:m.passcode};
  const before = m.invitees, has = (list, i) => list.some(x => c.lower(x.email) === c.lower(i.email));
  let raise = false, added = [], removed = [];
  if (o) {
    if (newStart !== null && newStart !== ms(o.start)) {changes.push('moved the occurrence ' + o.occurrence_id + ' from ' + o.start + ' to ' + z.isoInZone(newStart, m.time_zone)); o.start = z.isoInZone(newStart, m.time_zone);}
    if (p.duration_min !== undefined && p.duration_min !== o.duration_min) {changes.push('occurrence duration ' + o.duration_min + ' to ' + p.duration_min + ' minutes'); o.duration_min = p.duration_min;}
    if (changes.length) {o.status = 'moved'; o.sequence++; o.updated_at = now; raise = true;}
  } else {
    if (zone !== m.time_zone) {
      changes.push('time zone ' + m.time_zone + ' to ' + zone + ' (same instants)');
      m.time_zone = zone;
      m.start = z.isoInZone(ms(m.start), zone);
      for (const x of m.occurrences) {x.original_start = z.isoInZone(ms(x.original_start), zone); x.start = z.isoInZone(ms(x.start), zone);}
    }
    if (newStart !== null && newStart !== ms(m.start)) {changes.push('moved from ' + m.start + ' to ' + z.isoInZone(newStart, zone)); m.start = z.isoInZone(newStart, zone); raise = true;}
    if (p.duration_min !== undefined) {
      const affected = m.kind === 'series' ? upcoming(m, nowMs).filter(x => x.duration_min !== p.duration_min) : [];
      if (p.duration_min !== m.duration_min || affected.length) {
        changes.push('duration ' + m.duration_min + ' to ' + p.duration_min + ' minutes');
        m.duration_min = p.duration_min;
        for (const x of affected) x.duration_min = p.duration_min;
        raise = true;
      }
    }
    if (p.topic !== undefined && p.topic !== m.topic) {changes.push('topic'); m.topic = p.topic; raise = true;}
    if (p.agenda !== undefined && p.agenda !== m.agenda) {changes.push('agenda'); m.agenda = p.agenda;}
    if (p.passcode !== undefined && p.passcode !== m.passcode) {
      changes.push(p.passcode === null ? 'passcode removed' : m.passcode === null ? 'passcode added' : 'passcode changed');
      m.passcode = p.passcode;
      m.link_token = p.passcode === null ? null : c.linkToken(data, m.meeting_id, key);
      m.join_url = c.joinUrl(m.number, m.link_token);
      raise = true;
    }
    for (const k of SETTING_KEYS) if (p[k] !== undefined && p[k] !== m.settings[k]) {changes.push(k); m.settings[k] = p[k];}
    if (altHosts && JSON.stringify(altHosts) !== JSON.stringify(m.alternative_hosts)) {changes.push('alternative hosts'); m.alternative_hosts = altHosts;}
    if (invitees && JSON.stringify(invitees) !== JSON.stringify(m.invitees)) {
      added = invitees.filter(i => !has(before, i));
      removed = before.filter(i => !has(invitees, i));
      changes.push('invitees (' + added.length + ' added, ' + removed.length + ' removed)');
      m.invitees = invitees;
    }
    if (raise && m.kind === 'series') for (const x of upcoming(m, nowMs)) {x.sequence++; x.updated_at = now;}
  }
  if (raise) m.sequence++;
  if (changes.length) {m.updated_at = now; m.last_change = {at:now, kind:'updated', occurrence_id:o ? o.occurrence_id : null, previous};}
  // A notified save that changes anything records an email to each invitee (proposal §2 W1): an update to those who stay (at the
  // current sequence when nothing raised it), an invitation to those added, a cancellation to those removed. "No change." records none.
  if (args.notify_invitees !== false) {
    const slot = o ? occurrenceSlot(m, o) : meetingSlot(m, nowMs);
    if (changes.length) for (const i of m.invitees) if (has(before, i)) send(ctx, data, m, 'update', i, slot, actedBy);
    for (const i of added) send(ctx, data, m, 'invitation', i, slot, actedBy);
    for (const i of removed) send(ctx, data, m, 'cancellation', i, {...slot, link:previous}, actedBy);
  }
  c.record(ctx, m, 'updated', actedBy, changes.length ? sentence(changes) + (raise ? '; sequence ' + slot0.sequence : '') + '.' : 'No change.');
  return {id:m.meeting_id, meeting:meetingView(ctx, data, m)};
}

// scope: meeting (default without occurrence_id), occurrence (default with it) or all_future; returns the STATUS:CANCELLED exports.
function cancel(ctx, data, args, actedBy) {
  const m = hosted(data, args.id), o = occurrenceOf(m, args), nowMs = c.now(ctx), now = ctx.virtual_now;
  let scope = args.scope || (o ? 'occurrence' : 'meeting');
  if (scope !== 'meeting' && !o) {
    if (m.kind === 'series') c.fail('invalid_arguments', 'Scope ' + scope + ' needs occurrence_id: name the occurrence of ' + m.topic + ' to cancel.');
    scope = 'meeting';
  }
  if (m.status === 'cancelled') c.fail('not_found', cancelledText(data, m, null));
  const tail = '; a meeting that has started cannot be cancelled';
  let targets;
  if (m.kind === 'single') {
    future(data, ms(m.start), m.time_zone, nowMs, m.topic + ' started', tail);
    targets = [null];
  } else if (scope === 'meeting') {
    future(data, Math.max(...m.occurrences.map(x => ms(x.start))), m.time_zone, nowMs, 'The last occurrence of ' + m.topic + ' started', tail);
    targets = upcoming(m, nowMs).sort(byStart);
  } else {
    future(data, ms(o.start), m.time_zone, nowMs, 'The ' + z.shortDay(ms(o.start), m.time_zone) + ' occurrence of ' + m.topic + ' started', tail);
    if (scope === 'occurrence' && o.status === 'cancelled') c.fail('not_found', cancelledText(data, m, o));
    targets = scope === 'occurrence' ? [o] : m.occurrences.filter(x => ms(x.start) >= ms(o.start) && x.status !== 'cancelled').sort(byStart);
    if (!targets.length) c.fail('not_found', 'The ' + z.shortDay(ms(o.start), m.time_zone) + ' occurrence of ' + m.topic + ' and every later one are already cancelled.');
  }
  const named = scope === 'meeting' ? m : o;
  m.last_change = {at:now, kind:'cancelled', occurrence_id:scope === 'meeting' ? null : o.occurrence_id,
    previous:{start:named.start, duration_min:named.duration_min, topic:m.topic, join_url:m.join_url, passcode:m.passcode}};
  for (const x of targets) if (x) {x.status = 'cancelled'; x.sequence++; x.updated_at = now;}
  if (scope === 'meeting') m.status = 'cancelled';
  m.sequence++;
  m.updated_at = now;
  if (args.notify_invitees !== false) {
    const slot = scope === 'meeting' ? meetingSlot(m, nowMs) : occurrenceSlot(m, o, scope === 'all_future' ? ' and later' : '');
    for (const i of m.invitees) send(ctx, data, m, 'cancellation', i, slot, actedBy);
  }
  const occurrences = targets.filter(Boolean).length;
  c.record(ctx, m, 'cancelled', actedBy, (scope === 'meeting' ? 'Cancelled the meeting' : scope === 'occurrence' ? 'Cancelled the occurrence ' + o.occurrence_id
    : 'Cancelled ' + o.occurrence_id + ' and later occurrences') + (m.kind === 'series' ? ' (' + occurrences + ' occurrence' + (occurrences === 1 ? '' : 's') + ')' : '') +
    '; sequence ' + m.sequence + '.');
  return {id:m.meeting_id, meeting:meetingView(ctx, data, m), exports:targets.map(x => d.meetingExport(m, x, nowMs))};
}

// ---- events -----------------------------------------------------------------------------------
// Number and link token of a join URL (https://quorumble.example/j/<digits>?pwd=<token>); the number is derived when absent.
function fromUrl(data, meetingId, url, key) {
  const n = /\/j\/(\d{9,11})(?:[/?#]|$)/.exec(url);
  let token = null;
  try {token = new URL(url).searchParams.get('pwd') || null;} catch {token = null;}
  return {number:n ? n[1] : c.meetingNumber(data, meetingId, key), link_token:token && token.length <= 64 ? token : null};
}
// A meeting another person hosts, as invitee or alternative host: settings null, no alternative hosts or invitees, explicit
// occurrences for a series (its starts are start and occurrences[]), last_change invited.
function invitationReceived(ctx, data, p, actedBy, event) {
  c.unusedId(data, p.meeting_id, 'duplicate_meeting', 'Meeting');
  if (!z.isZone(p.time_zone)) c.fail('invalid_event', 'Time zone "' + p.time_zone + '" is not an IANA zone such as America/Toronto.');
  const zone = z.validZone(p.time_zone), now = ctx.virtual_now, series = p.occurrences !== undefined;
  const starts = [...new Set([p.start, ...(p.occurrences || [])].map(ms))].sort((a, b) => a - b);
  const host = c.resolvePerson(data, {person_id:p.host.person_id || null, email:p.host.email, name:p.host.display_name});
  const m = {meeting_id:p.meeting_id, kind:series ? 'series' : 'single', role:p.role, host, ...fromUrl(data, p.meeting_id, p.join_url, event.event_id),
    topic:p.topic, agenda:p.agenda === undefined ? null : p.agenda, start:z.isoInZone(series ? starts[0] : ms(p.start), zone), time_zone:zone,
    duration_min:p.duration_min, passcode:p.passcode === undefined ? null : p.passcode, join_url:p.join_url, settings:null, alternative_hosts:[], invitees:[],
    status:'scheduled', sequence:0, created_at:now, updated_at:now,
    occurrences:series ? starts.map(t => ({occurrence_id:c.occurrenceId(p.meeting_id, t), original_start:z.isoInZone(t, zone), start:z.isoInZone(t, zone),
      duration_min:p.duration_min, status:'scheduled', sequence:0, updated_at:now})) : [],
    last_change:{at:now, kind:'invited', occurrence_id:null, previous:null}, history:[]};
  data.meetings.push(m);
  c.record(ctx, m, 'invited', actedBy, 'Invited as ' + p.role.replace('_', ' ') + ' by ' + host.name + '; ' + (series ? starts.length + ' occurrences from ' : '') +
    z.longDateBoth(starts[0], zone, herZone(data)) + '.');
}
// The host changed or cancelled a meeting she is invited to (DESIGN §7, contracts review 2026-12-02). With occurrence_id, start and
// duration move that occurrence; topic, join_url and passcode always apply to the whole meeting. The meeting's sequence rises once.
function changedByHost(ctx, data, p, actedBy, event) {
  const m = target(data, p.meeting_id);
  if (m.role === 'host') c.fail('not_invited', 'She hosts ' + m.topic + ' (' + m.meeting_id + '); only meetings someone else hosts change through the host\'s events.');
  const o = occurrenceOf(m, p), ch = p.kind === 'updated' ? p.changes || {} : {};
  if (m.kind === 'series' && !o && ch.start !== undefined) c.fail('not_found', m.topic + ' is a series; a new start needs occurrence_id, the occurrence that moves.');
  if (m.status === 'cancelled' || (o && o.status === 'cancelled')) c.fail('not_found', cancelledText(data, m, o));
  const nowMs = c.now(ctx), now = ctx.virtual_now, slot = o || m, ahead = upcoming(m, nowMs), raised = new Set(), changes = [];
  const previous = {start:slot.start, duration_min:slot.duration_min, topic:m.topic, join_url:m.join_url, passcode:m.passcode};
  if (p.kind === 'cancelled') {
    if (o) raised.add(o);
    else {m.status = 'cancelled'; for (const x of ahead) raised.add(x);}
    for (const x of raised) x.status = 'cancelled';
    changes.push(o ? 'cancelled the occurrence ' + o.occurrence_id : 'cancelled the meeting');
  } else {
    if (ch.start !== undefined) {slot.start = z.isoInZone(ms(ch.start), m.time_zone); changes.push('start ' + previous.start + ' to ' + slot.start);}
    if (ch.duration_min !== undefined) {
      slot.duration_min = ch.duration_min;
      if (!o) for (const x of ahead) x.duration_min = ch.duration_min;
      changes.push('duration ' + previous.duration_min + ' to ' + ch.duration_min + ' minutes');
    }
    if (o && (ch.start !== undefined || ch.duration_min !== undefined)) o.status = 'moved';
    if (ch.topic !== undefined) {m.topic = ch.topic; changes.push('topic');}
    if (ch.passcode !== undefined) {m.passcode = ch.passcode; changes.push('passcode');}
    if (ch.join_url !== undefined) {Object.assign(m, fromUrl(data, m.meeting_id, ch.join_url, event.event_id)); m.join_url = ch.join_url; changes.push('join link');}
    if (o) raised.add(o);
    if (!o || ['topic', 'join_url', 'passcode'].some(k => ch[k] !== undefined)) for (const x of ahead) raised.add(x);
  }
  for (const x of raised) {x.sequence++; x.updated_at = now;}
  m.sequence++;
  m.updated_at = now;
  m.last_change = {at:now, kind:p.kind, occurrence_id:o ? o.occurrence_id : null, previous};
  c.record(ctx, m, p.kind === 'cancelled' ? 'cancelled_by_host' : 'updated_by_host', actedBy, sentence(changes.length ? changes : ['no field changed']) + '; sequence ' + m.sequence + '.');
}

module.exports = {
  ops:{'meetings.list':list, 'meetings.get':get, 'meetings.invitation':invitation, 'meetings.ics':ics,
    'meetings.create':create, 'meetings.update':update, 'meetings.cancel':cancel},
  events:{'invitation.received':invitationReceived, 'meeting.changed_by_host':changedByHost},
  meetingView, rowStatus
};
