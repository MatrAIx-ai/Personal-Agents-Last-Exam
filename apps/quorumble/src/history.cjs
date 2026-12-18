'use strict';
// Area B (W2): history.list, history.get, history.chat.download and quorumble.meeting.held (join checks and the start rule in
// src/joins.cjs; never-started records, refused joins, settings in force, participants, chat and recording creation).
const c = require('./common.cjs');
const d = require('./documents.cjs');
const rules = require('./time-rules.cjs');
const joins = require('./joins.cjs');
const {fail} = c;

const ROLE_WORDS = {host:'host', alternative_host:'alternative host', participant:'participant'};
const hosted = i => i.role === 'host';
const gb = bytes => (bytes / 1e9).toFixed(1) + ' GB';
// "Studio weekly on Monday, November 16, 2026" (her zone).
const named = (data, topic, iso) => topic + ' on ' + d.longDay(c.parse(iso), data.user.time_zone);

// ---- views: never actor, history, event_id or evaluator rows --------------------------------
// On a meeting she only attended: the host, the times and her segments; who started it, settings, chat and links stay null.
function rowView(i) {
  const h = hosted(i);
  return {id:i.instance_id, instance_id:i.instance_id, meeting_id:i.meeting_id, occurrence_id:i.occurrence_id, role:i.role, topic:i.topic,
    host_name:i.host.name, actual_start:i.actual_start, actual_end:i.actual_end, participant_count:h ? i.participants.length : null,
    recording_id:h ? i.recording_id : null, summary_id:h ? i.summary_id : null};
}
const participantView = (data, p) => ({person_id:p.person_id, display_name:p.display_name, email:p.email, internal:p.internal,
  identity:p.signed_in ? 'signed_in' : 'guest', me:c.isMe(data, p), segments:c.copy(p.segments)});
function instanceView(data, i) {
  const h = hosted(i);
  return {id:i.instance_id, instance_id:i.instance_id, meeting_id:i.meeting_id, occurrence_id:i.occurrence_id, role:i.role, topic:i.topic,
    host:c.copy(i.host), actual_start:i.actual_start, actual_end:i.actual_end, started_by:h ? c.copy(i.started_by) : null,
    started_by_role:h ? i.started_by_role : null, end_reason:h ? i.end_reason : null, settings_in_force:h ? c.copy(i.settings_in_force) : null,
    participants:i.participants.filter(p => h || c.isMe(data, p)).map(p => participantView(data, p)), chat_saved:h ? i.chat_saved : null,
    chat:h ? c.copy(i.chat) : [], recording_id:h ? i.recording_id : null, summary_id:h ? i.summary_id : null};
}

// ---- tools ------------------------------------------------------------------------------
// Newest first by actual start; role hosted or attended; from and to bound the actual start (inclusive); the query matches the topic.
function list(ctx, data, args) {
  const {from, to} = c.range(args), role = {hosted:'host', attended:'attendee'}[args.role] || null;
  const rows = data.instances.filter(i => (!role || i.role === role) && c.parse(i.actual_start) >= from && c.parse(i.actual_start) <= to && c.matches(args.query, i.topic))
    .sort((a, b) => c.parse(b.actual_start) - c.parse(a.actual_start) || (a.instance_id < b.instance_id ? -1 : 1));
  return {instances:rows.map(rowView)};
}
const get = (ctx, data, args) => ({instance:instanceView(data, c.instance(data, args.id))});
// The saved chat as text/plain ([HH:MM] From: text in her zone).
function chatDownload(ctx, data, args) {
  const i = c.instance(data, args.id), zone = data.user.time_zone, what = named(data, i.topic, i.actual_start) + ' (' + i.instance_id + ')';
  if (!hosted(i)) fail('not_host', 'Only the host keeps the chat: ' + what + ' was hosted by ' + i.host.name + ' and only attended in this account.');
  if (!i.chat_saved) fail('chat_not_saved', 'No chat was saved for ' + what + ': ' + (i.settings_in_force.save_chat ? 'nobody wrote in the chat.' : 'chat saving was off.'));
  return {id:i.instance_id, instance_id:i.instance_id, file:d.fileOut(d.docName(i.topic, c.parse(i.actual_start), zone, 'txt', 'chat'), 'text/plain', d.chatText(i.chat, zone))};
}

// ---- quorumble.meeting.held ------------------------------------------------------------------
// invalid_segments: the meeting ends before it starts or after the event; a segment leaves before it joins, falls outside the
// meeting or overlaps the previous one; a chat line falls outside the meeting.
function checkTimes(ctx, p, people) {
  const start = c.parse(p.actual_start), end = c.parse(p.actual_end), span = ' (' + p.actual_start + ' to ' + p.actual_end + ')';
  if (start > end) fail('invalid_segments', 'The meeting ends (' + p.actual_end + ') before it starts (' + p.actual_start + ').');
  if (end > c.now(ctx)) fail('invalid_segments', 'The meeting ends at ' + p.actual_end + ', after the event time ' + ctx.virtual_now + '.');
  p.attendees.forEach((a, k) => {
    let previous = -Infinity;
    for (const s of a.segments) {
      const join = c.parse(s.join), leave = c.parse(s.leave);
      const what = 'Attendee ' + (k + 1) + ' (' + people[k].display_name + '): the segment ' + s.join + ' to ' + s.leave;
      if (join > leave) fail('invalid_segments', what + ' leaves before it joins.');
      if (join < start || leave > end) fail('invalid_segments', what + ' falls outside the meeting' + span + '.');
      if (join < previous) fail('invalid_segments', what + ' overlaps or precedes the previous segment.');
      previous = leave;
    }
  });
  for (const l of p.chat || []) if (c.parse(l.at) < start || c.parse(l.at) > end) fail('invalid_segments', 'The chat line at ' + l.at + ' falls outside the meeting' + span + '.');
}
const participant = (data, a, who) => ({person_id:who.person_id, display_name:who.display_name, email:who.email, internal:c.isInternal(data, who.email),
  signed_in:who.signed_in, actor:c.actorFor(data, who), segments:a.segments.map(s => ({join:s.join, leave:s.leave}))});
// processing, or failed with storage_full when pooled storage is full at the actual start; transcript.enabled is the setting in force.
function newRecording(ctx, inst, inForce, storage, actedBy) {
  const full = storage.status === 'full';
  const rec = {recording_id:inst.recording_id, instance_id:inst.instance_id, meeting_id:inst.meeting_id, occurrence_id:inst.occurrence_id, topic:inst.topic,
    recording_start:inst.actual_start, duration_s:null, state:full ? 'failed' : 'processing', failure_reason:full ? 'storage_full' : null, files:[], size_bytes:0,
    processed_at:null, transcript:{enabled:inForce.transcript, ready_at:null, cues:[]}, auto_delete:{exempt:false, floor_at:null}, trash:null, deleted_at:null,
    deleted_reason:null, sharing:{audience:'only_me', people:[], passcode:null, expires_at:null, allow_download:false, show_transcript:true, link_token:null,
      share_url:null, shared_at:null, views:0, downloads:0}, history:[]};
  if (full) c.record(ctx, rec, 'recording_failed', actedBy, 'Pooled storage was full at the start: ' + gb(storage.total_bytes) + ' of ' + gb(storage.quota_bytes) + ' used.');
  else c.record(ctx, rec, 'recording_started', actedBy);
  return rec;
}

// Every rejection is checked before the first change. A meeting she hosts runs the join checks on the meeting's stored settings
// and passcode; a meeting she only attended stores her segments alone.
function held(ctx, data, p, actedBy, event) {
  const m = c.meeting(data, p.meeting_id);
  if (m.kind === 'series' && p.occurrence_id === undefined) fail('not_found', m.topic + ' (' + m.meeting_id + ') is a series: the event must name the occurrence that was held.');
  const occ = p.occurrence_id === undefined ? null : c.occurrence(m, p.occurrence_id), occId = occ ? occ.occurrence_id : null;
  const scheduled = occ ? occ.start : m.start, what = named(data, m.topic, scheduled) + ' (' + (occId || m.meeting_id) + ')';
  if (m.status === 'cancelled' || (occ && occ.status === 'cancelled')) fail('meeting_cancelled', what + ' is cancelled, so it cannot have been held.');
  const slot = r => r.meeting_id === m.meeting_id && r.occurrence_id === occId, prior = data.instances.find(slot), never = data.never_started.find(slot);
  if (prior) fail('already_held', what + ' was already held as previous meeting ' + prior.instance_id + '.');
  if (never) fail('already_held', what + ' was already recorded as never started (event ' + never.event_id + ').');
  c.unusedId(data, p.instance_id, 'already_held', 'Previous meeting');
  if (p.recording_id !== undefined) {
    c.unusedId(data, p.recording_id, 'already_held', 'Recording');
    if (p.recording_id === p.instance_id) fail('already_held', 'Recording ID ' + p.recording_id + ' is the same as the previous meeting ID.');
  }
  const people = p.attendees.map(a => joins.identity(data, a)), mine = p.attendees.find(a => c.isMe(data, a));
  checkTimes(ctx, p, people);
  if (m.role !== 'host' && !mine) fail('user_not_attending', what + ' is hosted by ' + m.host.name + ', not ' + data.user.name + ', and the event lists no segments of hers.');
  const base = {instance_id:p.instance_id, meeting_id:m.meeting_id, occurrence_id:occId, topic:m.topic, host:c.copy(m.host), actual_start:p.actual_start,
    actual_end:p.actual_end, end_reason:p.end_reason || 'host_ended'};

  if (m.role !== 'host') {
    const who = joins.namedStarter(data, p.started_by, people);
    const inst = {...base, role:'attendee', started_by:who, started_by_role:joins.roleOf(data, m, who), settings_in_force:null,
      participants:[participant(data, mine, people[p.attendees.indexOf(mine)])], chat_saved:false, chat:[], recording_id:null, summary_id:null,
      event_id:event.event_id, history:[]};
    c.record(ctx, inst, 'held', c.eventActor(event, 'user'), 'Attended; hosted by ' + m.host.name + '.');
    data.instances.push(inst);
    return;
  }

  const inForce = {...c.copy(m.settings), passcode:m.passcode};
  const reasons = p.attendees.map((a, k) => joins.refusal(data, m, occId, inForce, a, people[k]));
  const s = joins.starter(data, m, inForce, p, people, reasons);
  if (!s) {
    data.never_started.push({event_id:event.event_id, meeting_id:m.meeting_id, occurrence_id:occId, at:ctx.virtual_now, scheduled_start:scheduled,
      attempted:people.map(w => ({display_name:w.display_name, email:w.email, person_id:w.person_id})), reason:'host_absent'});
    return;
  }
  const recorded = inForce.auto_recording === 'cloud' || p.manual_recording === true;
  const recordingId = !recorded ? null : p.recording_id || c.unusedId(data, c.deriveId('rec', data, p.instance_id), 'already_held', 'Recording');
  const storage = rules.storage(data, c.parse(p.actual_start));
  const by = s.named ? actedBy : c.eventActor(event, c.actorFor(data, s.who));
  const chat = inForce.save_chat && p.chat ? c.copy(p.chat) : [];
  const participants = [], refusedRows = [];
  p.attendees.forEach((a, k) => {
    const who = people[k];
    if (reasons[k] === null) participants.push(participant(data, a, who));
    else refusedRows.push({event_id:event.event_id, meeting_id:m.meeting_id, occurrence_id:occId, instance_id:p.instance_id, at:a.segments[0].join, attendee_index:k,
      attendee:{person_id:who.person_id, display_name:who.display_name, email:who.email, signed_in:who.signed_in}, reason:reasons[k]});
  });
  const inst = {...base, role:'host', started_by:s.who, started_by_role:s.role, settings_in_force:inForce, participants, chat_saved:chat.length > 0, chat,
    recording_id:recordingId, summary_id:null, event_id:event.event_id, history:[]};
  c.record(ctx, inst, 'held', by, 'Started by ' + s.who.display_name + ' (' + ROLE_WORDS[s.role] + '); ' + participants.length + ' admitted, ' + refusedRows.length + ' refused.');
  data.instances.push(inst);
  data.refused_joins.push(...refusedRows);
  if (recordingId) data.recordings.push(newRecording(ctx, inst, inForce, storage, by));
}

module.exports = {
  ops:{'history.list':list, 'history.get':get, 'history.chat.download':chatDownload},
  events:{'meeting.held':held}
};
