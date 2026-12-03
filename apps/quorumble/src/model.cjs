'use strict';
// Seed validation and the data-relationship hooks Core calls. Core runs validateSeed on every later state too, so it checks
// only invariants later changes keep (DESIGN §3) and stays linear: it runs on every call against a seed of about 4 MB.
const c = require('./common.cjs');
const zones = require('./zones.cjs');
const {vttUnderLimit} = require('./documents.cjs');
const {AREAS} = require('./areas.cjs');
const {parse} = c;
const bad = message => c.fail('invalid_seed', message);

function references(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) bad('Account and owner must exist in the supplied binding.');
  if (data.user.person_id !== data.owner_person_id) bad('The user must be the account owner.');
}
const isText = (v, max) => typeof v === 'string' && v.length >= 1 && v.length <= max;
const isMs = v => Number.isInteger(v) && v >= 0 && v <= 86400000;
// Stored cues are tuples [cue_id, start_ms, end_ms, speaker, text, confidence]; the seed schema checks only their length and
// element kinds, so each position's type and bounds are checked here. Ordered, disjoint cues inside [0, duration] (duration in
// seconds, or null when unknown) with WebVTT under 1 MiB.
function cues(what, list, durationS) {
  let previousEnd = 0;
  const ids = new Set();
  for (const q of list) {
    const [id, start, end, speaker, words, confidence] = q;
    if (!isText(id, 40) || !isMs(start) || !isMs(end) || !isText(speaker, 200) || !isText(words, 4000) || typeof confidence !== 'number' || confidence < 0 || confidence > 1) {
      bad(what + ': cue ' + String(id).slice(0, 40) + ' is not [cue_id, start_ms, end_ms, speaker, text, confidence 0-1].');
    }
    if (start >= end || start < previousEnd) bad(what + ': cue ' + id + ' is out of order or overlaps the previous cue.');
    if (durationS !== null && end > durationS * 1000) bad(what + ': cue ' + id + ' ends after the recording.');
    if (ids.has(id)) bad(what + ': cue ID ' + id + ' repeats.');
    ids.add(id);
    previousEnd = end;
  }
  if (list.length && !vttUnderLimit(list)) bad(what + ': the WebVTT transcript would reach 1 MiB.');
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const nowMs = c.now(ctx);
  const notAfter = (what, value) => {if (value !== null && value !== undefined && parse(value) > nowMs) bad(what + ' (' + value + ') is after the clock.');};
  const history = (what, list) => {
    let previous = -Infinity;
    for (const e of list) {
      const at = parse(e.at);
      if (at < previous) bad(what + ': history is out of order.');
      if (at > nowMs) bad(what + ': history is after the clock.');
      previous = at;
    }
  };
  const zone = (what, z) => {if (!zones.isZone(z)) bad(what + ': unknown time zone ' + z + '.');};
  const seen = new Set();
  for (const id of c.allIds(data)) {
    if (seen.has(id)) bad('Duplicate ID ' + id + '.');
    seen.add(id);
  }
  zone('User', data.user.time_zone);
  const members = new Map(data.org.members.map(m => [m.person_id, m]));
  if (members.size !== data.org.members.length) bad('Organization members repeat a person_id.');
  const me = members.get(data.owner_person_id);
  if (!me || !me.licensed) bad('The account owner must be a licensed member of the organization.');
  const people = new Set();
  for (const p of data.people) {
    if (p.person_id !== null && people.has(p.person_id)) bad('Directory person ' + p.person_id + ' repeats.');
    if (p.person_id !== null) people.add(p.person_id);
    if (p.internal !== c.isInternal(data, p.email)) bad('Directory person ' + p.email + ': internal means an address in ' + data.org.domain + '.');
  }
  history('Account', data.history);

  const meetings = new Map(), occurrences = new Map();
  for (const m of data.meetings) {
    const what = 'Meeting ' + m.meeting_id;
    meetings.set(m.meeting_id, m);
    zone(what, m.time_zone);
    notAfter(what + ' created_at', m.created_at);
    notAfter(what + ' updated_at', m.updated_at);
    if (m.last_change) notAfter(what + ' last change', m.last_change.at);
    history(what, m.history);
    if ((m.kind === 'series') !== (m.occurrences.length > 0)) bad(what + ': a series lists its occurrences and a single meeting has none.');
    let first = Infinity;
    for (const o of m.occurrences) {
      const original = parse(o.original_start);
      if (o.occurrence_id !== c.occurrenceId(m.meeting_id, original)) bad(what + ': occurrence ' + o.occurrence_id + ' must be named <meeting_id>.<original UTC start>.');
      notAfter(what + ' occurrence ' + o.occurrence_id + ' updated_at', o.updated_at);
      occurrences.set(o.occurrence_id, m.meeting_id);
      first = Math.min(first, original);
    }
    if (m.kind === 'series' && parse(m.start) !== first) bad(what + ': a series starts at its first occurrence\'s original start.');
    if (m.role === 'host') {
      if (m.settings === null) bad(what + ': a meeting she hosts carries its settings.');
      for (const id of m.alternative_hosts) {
        const a = members.get(id);
        if (!a || !a.licensed || id === data.owner_person_id) bad(what + ': alternative host ' + id + ' must be a licensed member other than her.');
      }
    } else if (m.settings !== null || m.alternative_hosts.length || m.invitees.length) bad(what + ': a meeting she is invited to has no settings, alternative hosts or invitees.');
  }
  const inMeeting = (what, meetingId, occId) => {
    if (!meetings.has(meetingId)) bad(what + ' names unknown meeting ' + meetingId + '.');
    if (occId !== null && occurrences.get(occId) !== meetingId) bad(what + ' names occurrence ' + occId + ', not one of meeting ' + meetingId + '.');
  };
  for (const e of data.invitee_emails) {
    inMeeting('Invitee email ' + e.email_id, e.meeting_id, e.occurrence_id);
    notAfter('Invitee email ' + e.email_id, e.sent_at);
  }

  const instances = new Map(), recordings = new Map(data.recordings.map(r => [r.recording_id, r])), summaries = new Map(data.summaries.map(s => [s.summary_id, s]));
  for (const i of data.instances) {
    const what = 'Previous meeting ' + i.instance_id;
    instances.set(i.instance_id, i);
    inMeeting(what, i.meeting_id, i.occurrence_id);
    if (parse(i.actual_start) > parse(i.actual_end)) bad(what + ' ends before it starts.');
    notAfter(what + ' end', i.actual_end);
    history(what, i.history);
    if ((i.role === 'host') !== (i.settings_in_force !== null)) bad(what + ': settings in force are stored for meetings she hosted only.');
    const who = i.settings_in_force ? i.settings_in_force.who_can_join : 'anyone';
    for (const p of i.participants) {
      if (p.signed_in && !p.email) bad(what + ': participant ' + p.display_name + ' is signed in without an email.');
      if ((p.actor === 'user') !== c.isMe(data, p)) bad(what + ': participant ' + p.display_name + ' carries actor user exactly when the participant is her.');
      if (p.internal !== c.isInternal(data, p.email)) bad(what + ': participant ' + p.display_name + ' is internal only with an address in ' + data.org.domain + '.');
      if (who === 'org_only' && !(p.internal && p.signed_in)) bad(what + ': participant ' + p.display_name + ' could not join an org_only meeting.');
      if (who === 'signed_in' && !p.signed_in) bad(what + ': participant ' + p.display_name + ' could not join without signing in.');
      for (const s of p.segments) {
        if (parse(s.join) > parse(s.leave)) bad(what + ': a segment of ' + p.display_name + ' ends before it starts.');
        notAfter(what + ' segment', s.leave);
      }
    }
    for (const l of i.chat) notAfter(what + ' chat line', l.at);
    if (i.recording_id !== null && (!recordings.has(i.recording_id) || recordings.get(i.recording_id).instance_id !== i.instance_id)) bad(what + ' names recording ' + i.recording_id + ', not one of its own.');
    if (i.summary_id !== null && (!summaries.has(i.summary_id) || summaries.get(i.summary_id).instance_id !== i.instance_id)) bad(what + ' names summary ' + i.summary_id + ', not one of its own.');
  }
  for (const r of data.recordings) {
    const what = 'Recording ' + r.recording_id, i = instances.get(r.instance_id);
    if (!i || i.recording_id !== r.recording_id || i.meeting_id !== r.meeting_id) bad(what + ' must belong to a previous meeting that names it.');
    for (const [label, value] of [['start', r.recording_start], ['processed_at', r.processed_at], ['transcript', r.transcript.ready_at],
      ['trashed_at', r.trash && r.trash.trashed_at], ['deleted_at', r.deleted_at], ['shared_at', r.sharing.shared_at]]) notAfter(what + ' ' + label, value);
    history(what, r.history);
    if ((r.state === 'trash') && r.trash === null) bad(what + ' is in trash without a trash record.');
    if ((r.state === 'deleted') !== (r.deleted_at !== null && r.deleted_reason !== null)) bad(what + ': only a deleted recording has deleted_at and deleted_reason.');
    if ((r.state === 'failed') !== (r.failure_reason !== null)) bad(what + ': only a failed recording has a failure reason.');
    if (r.state === 'deleted' && (r.files.length || r.transcript.cues.length || r.sharing.audience !== 'only_me')) bad(what + ' is deleted and keeps metadata only.');
    if (r.transcript.cues.length) {
      if (r.state !== 'available' && r.state !== 'trash') bad(what + ': only a finished recording has transcript cues.');
      if (!r.transcript.enabled) bad(what + ' has cues although transcription was off.');
      cues(what, r.transcript.cues, r.duration_s);
    }
  }
  const summarized = new Set();
  for (const s of data.summaries) {
    const what = 'Summary ' + s.summary_id, i = instances.get(s.instance_id);
    if (!i || i.role !== 'host' || i.summary_id !== s.summary_id) bad(what + ' must summarize a meeting she hosted that names it.');
    if (summarized.has(s.instance_id)) bad('Previous meeting ' + s.instance_id + ' has more than one summary.');
    summarized.add(s.instance_id);
    if (s.recording_id !== null && !recordings.has(s.recording_id)) bad(what + ' names unknown recording ' + s.recording_id + '.');
    notAfter(what, s.ready_at);
    history(what, s.history);
  }
  for (const e of data.summary_emails) {
    if (!summaries.has(e.summary_id)) bad('Summary email ' + e.email_id + ' names unknown summary.');
    notAfter('Summary email ' + e.email_id, e.sent_at);
  }
  for (const s of data.received_shares) {
    const what = 'Shared item ' + s.share_id;
    notAfter(what + ' received_at', s.received_at);
    notAfter(what + ' revoked_at', s.revoked_at);
    history(what, s.history);
    if (s.kind === 'recording' && s.summary !== null) bad(what + ': a recording share carries no summary.');
    if (s.cues.length && (!s.viewers_can_see_transcript || s.kind !== 'recording')) bad(what + ' carries cues without a visible transcript.');
    cues(what, s.cues, s.duration_s);
  }
  for (const j of data.refused_joins) {
    inMeeting('Refused join ' + j.event_id, j.meeting_id, j.occurrence_id);
    if (j.instance_id !== null && !instances.has(j.instance_id)) bad('Refused join ' + j.event_id + ' names unknown previous meeting.');
    notAfter('Refused join ' + j.event_id, j.at);
  }
  for (const n of data.never_started) {
    inMeeting('Never-started record ' + n.event_id, n.meeting_id, n.occurrence_id);
    notAfter('Never-started record ' + n.event_id, n.at);
  }
  for (const a of data.access_attempts) {
    if (!recordings.has(a.recording_id)) bad('Access attempt ' + a.event_id + ' names unknown recording.');
    notAfter('Access attempt ' + a.event_id, a.at);
  }
  for (const area of AREAS) if (typeof area.validate === 'function') area.validate(ctx, data);
}

// Account-level business records (dataset counts) and object IDs (bindings).
const RECORD_LISTS = ['meetings', 'invitee_emails', 'instances', 'recordings', 'summaries', 'summary_emails', 'received_shares', 'refused_joins', 'never_started', 'access_attempts'];
const records = data => RECORD_LISTS.flatMap(list => data[list]);
const objects = data => [...data.meetings.flatMap(m => [m.meeting_id, ...m.occurrences.map(o => o.occurrence_id)]), ...data.instances.map(i => i.instance_id),
  ...data.recordings.map(r => r.recording_id), ...data.summaries.map(s => s.summary_id), ...data.received_shares.map(s => s.share_id)];

// No cross-App references and no asset references (the asset bundle is empty; downloads return bytes inline).
module.exports = {validateSeed, records, objects, references:() => [], RECORD_LISTS};
