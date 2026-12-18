'use strict';
// Area C (W3a): recordings.list/get, transcript get and download, quorumble.recording.processed and quorumble.transcript.ready.
// Views show each recording as the next write or event would store it (the time rules settled on a copy); reads never change data.
const c = require('./common.cjs');
const z = require('./zones.cjs');
const rules = require('./time-rules.cjs');
const d = require('./documents.cjs');
const areas = require('./areas.cjs');
const {fail} = c;

const PAGE = 500;
const SCOPES = {mine:['processing', 'available', 'failed'], trash:['trash']};
const when = (data, iso) => z.longDate(c.parse(iso), data.user.time_zone);
const label = r => r.recording_id + ' (' + r.topic + ')';
const newest = (a, b) => c.parse(b.recording_start) - c.parse(a.recording_start) || (a.recording_id < b.recording_id ? -1 : 1);

// {rec, at}: the recording as of nowMs (a settled copy when a transition is due) and its auto-delete facts.
function asOf(data, stored, nowMs) {
  const at = rules.recordingAt(data, stored, nowMs);
  if (at.state === stored.state) return {rec:stored, at};
  return {rec:rules.settle({virtual_now:c.iso(nowMs)}, {...data, recordings:[c.copy(stored)]}).recordings[0], at};
}
// ready when cues exist, else why not (not_enabled, deleted, processing, failed, pending).
function transcriptStatus(r) {
  if (!r.transcript.enabled) return 'not_enabled';
  if (r.state === 'deleted') return 'deleted';
  if (r.transcript.cues.length) return 'ready';
  return r.state === 'processing' || r.state === 'failed' ? r.state : 'pending';
}
const lowCount = cues => cues.filter(q => c.cueTuple(q)[5] < d.LOW_CONFIDENCE).length;
function autoDeleteView(r, at) {
  const {state, ...facts} = at;
  return {exempt:r.auto_delete.exempt, ...facts};
}
const sharingView = (s, nowMs) => ({audience:s.audience, people:c.copy(s.people), passcode:s.passcode, expires_at:s.expires_at,
  link_expired:rules.linkExpired(s, nowMs), allow_download:s.allow_download, show_transcript:s.show_transcript,
  share_url:s.share_url, shared_at:s.shared_at, views:s.views, downloads:s.downloads});
const summaryOf = (data, r) => {const i = c.find(data.instances, 'instance_id', r.instance_id); return i ? i.summary_id : null;};

function ownView(data, stored, nowMs) {
  const {rec:r, at} = asOf(data, stored, nowMs), cues = r.transcript.cues;
  return {source:'mine', id:r.recording_id, recording_id:r.recording_id, instance_id:r.instance_id, meeting_id:r.meeting_id, occurrence_id:r.occurrence_id,
    topic:r.topic, recording_start:r.recording_start, duration_s:r.duration_s, state:r.state, failure_reason:r.failure_reason, processed_at:r.processed_at,
    files:c.copy(r.files), size_bytes:r.size_bytes,
    transcript:{status:transcriptStatus(r), ready_at:r.transcript.ready_at, cue_count:cues.length, low_confidence_count:lowCount(cues)},
    auto_delete:autoDeleteView(r, at), sharing:sharingView(r.sharing, nowMs), summary_id:summaryOf(data, r)};
}
function row(data, stored, nowMs, summaryId) {
  const {rec:r, at} = asOf(data, stored, nowMs);
  return {id:r.recording_id, recording_id:r.recording_id, instance_id:r.instance_id, meeting_id:r.meeting_id, occurrence_id:r.occurrence_id, topic:r.topic,
    recording_start:r.recording_start, duration_s:r.duration_s, state:r.state, failure_reason:r.failure_reason, size_bytes:r.size_bytes,
    transcript_status:transcriptStatus(r), summary_id:summaryId, audience:r.sharing.audience, auto_delete:autoDeleteView(r, at)};
}

// Her recording for a content read or a sharing change: in_trash, then recording_not_available (processing, failed or deleted).
function usable(data, stored, nowMs, purpose) {
  const {rec:r, at} = asOf(data, stored, nowMs);
  if (r.state === 'trash') fail('in_trash', 'Recording ' + label(r) + ' is in trash since ' + when(data, at.trashed_at) + ' and will be deleted for good on '
    + when(data, at.purge_at) + '; restore it first to ' + purpose + '.');
  if (r.state !== 'available') {
    const why = r.state === 'processing' ? 'is still processing (transcript status processing)'
      : r.state === 'failed' ? 'failed (' + r.failure_reason + ') and has no files or transcript (transcript status failed)'
      : 'was deleted on ' + when(data, r.deleted_at) + ' (' + r.deleted_reason + '); only its metadata remains (transcript status deleted)';
    fail('recording_not_available', 'Recording ' + label(r) + ' ' + why + ', so she cannot ' + purpose + '.');
  }
  return r;
}
// The cues a content read returns: her available recording, or an open received recording share that shows its transcript.
function transcriptSource(ctx, data, id, download) {
  const nowMs = c.now(ctx), stored = c.find(data.recordings, 'recording_id', id);
  if (stored) {
    const r = usable(data, stored, nowMs, (download ? 'download' : 'read') + ' its transcript');
    if (!r.transcript.cues.length) {
      fail('transcript_not_available', !r.transcript.enabled
        ? 'Recording ' + label(r) + ' has no transcript (not_enabled): transcription was off when the meeting started on ' + when(data, r.recording_start) + '.'
        : 'The transcript of recording ' + label(r) + ' is not ready yet (pending); the recording was processed on ' + when(data, r.processed_at) + '.');
    }
    return {recording_id:r.recording_id, share_id:null, topic:r.topic, startMs:c.parse(r.recording_start), cues:r.transcript.cues};
  }
  const s = areas.area('sharing').openShare(data, id, 'recording', nowMs), owner = s.owner.display_name;
  if (!s.viewers_can_see_transcript) fail('transcript_hidden', owner + ' shared "' + s.topic + '" (' + s.share_id + ') without its transcript.');
  if (download && !s.viewers_can_download) fail('download_not_allowed', owner + ' shared "' + s.topic + '" (' + s.share_id + ') without downloads; view it in Quorumble instead.');
  if (!s.cues.length) fail('transcript_not_available', owner + ' shared "' + s.topic + '" (' + s.share_id + ') without transcript cues.');
  return {recording_id:null, share_id:s.share_id, topic:s.topic, startMs:c.parse(s.meeting_start || s.received_at), cues:s.cues};
}

function list(ctx, data, args) {
  const nowMs = c.now(ctx), out = {scope:args.scope, storage:rules.storage(data, nowMs), recordings:[], received_shares:[]};
  if (args.scope === 'shared_with_me') {
    out.received_shares = areas.area('sharing').receivedRows(ctx, data, args, 'recording');
    return out;
  }
  const {from, to} = c.range(args), summaries = new Map(data.instances.map(i => [i.instance_id, i.summary_id]));
  out.recordings = data.recordings.filter(r => {const t = c.parse(r.recording_start); return t >= from && t <= to && c.matches(args.query, r.topic);})
    .sort(newest).map(r => row(data, r, nowMs, summaries.get(r.instance_id) || null)).filter(r => SCOPES[args.scope].includes(r.state));
  return out;
}
function get(ctx, data, args) {
  const nowMs = c.now(ctx), stored = c.find(data.recordings, 'recording_id', args.id);
  if (stored) return {recording:ownView(data, stored, nowMs)};
  const sharing = areas.area('sharing'), s = sharing.openShare(data, args.id, 'recording', nowMs);
  return {recording:{source:'shared_with_me', id:s.share_id, share_id:s.share_id, topic:s.topic, owner:c.copy(s.owner), meeting_start:s.meeting_start,
    duration_s:s.duration_s, viewers_can_see_transcript:s.viewers_can_see_transcript, viewers_can_download:s.viewers_can_download, expires_at:s.expires_at,
    note:s.note, received_at:s.received_at, availability:sharing.availability(s, nowMs), cue_count:s.viewers_can_see_transcript ? s.cues.length : 0}};
}
const cueView = q => ({cue_id:q.cue_id, start_ms:q.start_ms, end_ms:q.end_ms, start:d.stamp(q.start_ms), speaker:q.speaker, text:q.text,
  confidence:q.confidence, low_confidence:q.confidence < d.LOW_CONFIDENCE});
// 500 cues per page (page from 1); total_cues and total_pages count the cues matching the query; a page past the end is empty.
function transcriptGet(ctx, data, args) {
  const src = transcriptSource(ctx, data, args.id, false), page = args.page || 1, query = args.query === undefined ? null : args.query;
  const cues = src.cues.map(c.cueObject).filter(q => c.matches(query, q.text, q.speaker));
  return {id:args.id, recording_id:src.recording_id, share_id:src.share_id, topic:src.topic, page, page_size:PAGE, total_cues:cues.length,
    total_pages:Math.ceil(cues.length / PAGE), query, cues:cues.slice((page - 1) * PAGE, page * PAGE).map(cueView)};
}
function transcriptDownload(ctx, data, args) {
  const src = transcriptSource(ctx, data, args.id, true), text = args.format === 'vtt' ? d.vttText(src.cues) : d.txtText(src.cues);
  return {id:args.id, format:args.format, file:d.fileOut(d.docName(src.topic, src.startMs, data.user.time_zone, args.format, 'transcript'), 'text/plain', text)};
}

// Ordered, disjoint cues of 0-86,400,000 ms inside the duration (seconds, null when unknown), confidence 0-1, unique IDs, WebVTT under 1 MiB.
function checkCues(cues, durationS, code, what) {
  let previous = null;
  const ids = new Set();
  for (const q of cues) {
    const id = q.cue_id, span = d.stamp(Math.max(0, q.start_ms)) + ' to ' + d.stamp(Math.max(0, q.end_ms));
    if (ids.has(id)) fail(code, what + ': cue ID ' + id + ' repeats.');
    if (!Number.isInteger(q.start_ms) || !Number.isInteger(q.end_ms) || q.start_ms < 0 || q.end_ms > 86400000) fail(code, what + ': cue ' + id + ' (' + q.start_ms + ' to ' + q.end_ms + ' ms) must lie within 0 and 86,400,000 ms.');
    if (q.start_ms >= q.end_ms) fail(code, what + ': cue ' + id + ' (' + span + ') must end after it starts.');
    if (previous && q.start_ms < previous.end_ms) fail(code, what + ': cue ' + id + ' (' + span + ') starts before cue ' + previous.cue_id + ' ends at ' + d.stamp(previous.end_ms) + '; cues are ordered and disjoint.');
    if (durationS !== null && q.end_ms > durationS * 1000) fail(code, what + ': cue ' + id + ' ends at ' + d.stamp(q.end_ms) + ', after the recording ends at ' + d.stamp(durationS * 1000) + '.');
    if (!(q.confidence >= 0 && q.confidence <= 1)) fail(code, what + ': cue ' + id + ' has confidence ' + q.confidence + '; confidence lies between 0 and 1.');
    ids.add(id);
    previous = q;
  }
  if (!d.vttUnderLimit(cues)) fail(code, what + ': the ' + cues.length + ' cues would make a WebVTT transcript of 1 MiB or more.');
}

// available: files, size, duration and processed_at (storage and auto-delete now apply); failed: failure_reason (default processing_error).
function processed(ctx, data, p, actedBy) {
  const r = c.find(data.recordings, 'recording_id', p.recording_id);
  if (!r) fail('invalid_state', 'Recording ' + p.recording_id + ' does not exist in this account, so it is not processing.');
  if (r.state !== 'processing') fail('invalid_state', 'Recording ' + label(r) + ' is ' + r.state + ', not processing.');
  if (p.outcome === 'available') {
    const files = (p.files || []).map(f => ({file_id:f.file_id, file_type:f.file_type, size_bytes:f.size_bytes, duration_s:f.duration_s}));
    const size = files.reduce((n, f) => n + f.size_bytes, 0);
    Object.assign(r, {state:'available', files, size_bytes:size, duration_s:files.length ? Math.max(...files.map(f => f.duration_s)) : null, processed_at:ctx.virtual_now});
    c.record(ctx, r, 'processed', actedBy, files.length + ' file(s), ' + size + ' bytes' + (r.duration_s === null ? '.' : ', ' + r.duration_s + ' s.'));
  } else {
    Object.assign(r, {state:'failed', failure_reason:p.failure_reason || 'processing_error', processed_at:ctx.virtual_now});
    c.record(ctx, r, 'processing_failed', actedBy, r.failure_reason);
  }
}
function transcriptReady(ctx, data, p, actedBy) {
  const r = c.find(data.recordings, 'recording_id', p.recording_id);
  if (!r) fail('invalid_state', 'Recording ' + p.recording_id + ' does not exist in this account, so it is not available for a transcript.');
  if (!r.transcript.enabled) fail('transcript_not_enabled', 'Transcription was off when recording ' + label(r) + ' started on ' + when(data, r.recording_start) + '.');
  if (r.state !== 'available') fail('invalid_state', 'Recording ' + label(r) + ' is ' + r.state + '; a transcript is added only to an available recording.');
  if (r.transcript.cues.length) fail('invalid_state', 'Recording ' + label(r) + ' already has a transcript of ' + r.transcript.cues.length + ' cues since ' + when(data, r.transcript.ready_at) + '.');
  if (!p.cues.length) fail('invalid_cues', 'The transcript of recording ' + label(r) + ' has no cues.');
  checkCues(p.cues, r.duration_s, 'invalid_cues', 'Transcript of recording ' + r.recording_id);
  r.transcript.cues = p.cues.map(c.cueTuple);
  r.transcript.ready_at = ctx.virtual_now;
  c.record(ctx, r, 'transcript_ready', actedBy, p.cues.length + ' cues, ' + lowCount(p.cues) + ' below 0.60 confidence.');
}

module.exports = {
  ops:{'recordings.list':list, 'recordings.get':get, 'recordings.transcript.get':transcriptGet, 'recordings.transcript.download':transcriptDownload},
  events:{'recording.processed':processed, 'transcript.ready':transcriptReady},
  asOf, ownView, usable, checkCues, transcriptStatus
};
