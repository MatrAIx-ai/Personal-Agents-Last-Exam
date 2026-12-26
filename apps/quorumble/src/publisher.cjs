'use strict';
// Host-run notice publisher (DESIGN §9). Right after a notice-producing event commits, before the next event, clock change or actor
// turn, the caller runs it with its own Agent-role connection to Quorumble (client quorumble-publisher) and a trusted publishing
// connection to Messaging. It reads the record through the public read tools, plus account.get for her zone, builds one CloudEvents 1.0
// message and calls router.publish. A refused read (source_read) or a read whose version differs from the committed one
// (version_changed) publishes nothing. Receipts go to the caller only: Quorumble is never written to and stores no notice status.
// A rejection is reported, an unknown acknowledgement halts, and nothing is retried.
const z = require('./zones.cjs');
const d = require('./documents.cjs');
const APP = 'quorumble', T = APP + '.';
const TYPE = 'org.pale.mail.notification.v1', PAYLOAD = 'urn:pale:email-payload:1', CHANNEL = 'channel.email';
const KINDS = ['recording_available', 'summary_ready', 'shared_with_you', 'meeting_update'];
const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$/;
const TITLE_MAX = 200, BODY_MAX = 20000, LIST_MAX = 20;
const VIEW = {[T + 'recordings.get']:'recording', [T + 'summaries.get']:'summary', [T + 'meetings.get']:'meeting'};
const FILE_TYPES = {shared_screen_with_speaker_view:'Shared screen with speaker view', audio_only:'Audio only'};

// The notice an event produces and the record it reads, or null (meeting.held, a failed recording, the other events).
function sourceOf(event) {
  const p = event.payload || {};
  switch (event.operation) {
    case T + 'recording.processed': return p.outcome === 'available' ? {kind:'recording_available', tool:T + 'recordings.get', id:p.recording_id} : null;
    case T + 'summary.ready': return {kind:'summary_ready', tool:T + 'summaries.get', id:p.summary_id};
    case T + 'share.received': return {kind:'shared_with_you', tool:T + (p.kind === 'summary' ? 'summaries.get' : 'recordings.get'), id:p.share_id};
    case T + 'invitation.received': case T + 'meeting.changed_by_host': return {kind:'meeting_update', tool:T + 'meetings.get', id:p.meeting_id};
    default: return null;
  }
}

// ---- text -----------------------------------------------------------------------------------------
const ms = iso => Date.parse(iso);
// At most max UTF-16 units (the schemas' maxLength), never splitting a surrogate pair.
function clip(s, max) {
  if (s.length <= max) return s;
  let cut = max - 1;
  if (/[\uD800-\uDBFF]/.test(s[cut - 1])) cut--;
  return s.slice(0, cut) + '…';
}
const SHORTENED = '\n[Shortened to fit the email limit; the full text is in Quorumble.]';
// The body within 20,000 characters; tail (the generated-content notice) is always kept.
const fit = (text, tail = '') => text.length + tail.length <= BODY_MAX ? text + tail : clip(text, BODY_MAX - tail.length - SHORTENED.length) + SHORTENED + tail;
const size = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : b >= 1e3 ? (b / 1e3).toFixed(1) + ' KB' : b + ' bytes';
function duration(s) {
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  return [h && h + ' h', m && m + ' min', (sec || !(h || m)) && sec + ' s'].filter(Boolean).join(' ');
}

// ---- the four notices (each {object_type, object_id, id, route_id, title, text, tail?}) ----------------
// recording_available: topic, time in her zone, duration, files and the auto-delete dates.
function recordingNotice(r, zone, account) {
  const startMs = ms(r.recording_start), a = r.auto_delete;
  const rule = account.auto_delete.days + ' days, ' + (account.auto_delete.source === 'user' ? 'your setting' : 'organization setting');
  const autoDelete = a.exempt ? 'Auto-delete: exempt; it stays until you move it to trash.'
    : a.trash_due_at ? 'Auto-delete: eligible on ' + z.longDate(ms(a.eligible_at), zone) + ' (' + rule + '); it moves to trash on ' +
      z.longDate(ms(a.trash_due_at), zone) + ' unless you exempt it.'
      : 'State: ' + r.state + '.';
  return {object_type:'recording', object_id:r.recording_id, id:'quorumble-notice-recording-' + r.recording_id, route_id:'recording',
    title:'Recording available: ' + r.topic + ' (' + z.shortDay(startMs, zone) + ')',
    text:['The cloud recording of ' + r.topic + ' is available.', '',
      'Recorded: ' + z.longDay(startMs, zone) + ', ' + z.timeRange(startMs, startMs + (r.duration_s || 0) * 1000, zone),
      'Duration: ' + duration(r.duration_s || 0),
      'Files:', ...r.files.map(f => '- ' + (FILE_TYPES[f.file_type] || f.file_type) + ', ' + size(f.size_bytes) + ', ' + duration(f.duration_s)),
      autoDelete].join('\n')};
}
// summary_ready: the proposal's body (recap, next steps, the generated-content notice; no topics).
function summaryNotice(s, zone) {
  const startMs = ms(s.meeting_start), tail = '\n\n' + d.GENERATED_NOTICE;
  const full = d.summaryText({topic:s.topic, startMs, endMs:ms(s.meeting_end), zone, started_by_name:s.started_by_name, started_by_role:s.started_by_role,
    quick_recap:s.quick_recap, next_steps:s.next_steps, topics:s.topics}, {withTopics:false});
  return {object_type:'summary', object_id:s.summary_id, id:'quorumble-notice-summary-' + s.summary_id, route_id:'summary',
    title:'Meeting summary: ' + s.topic + ' (' + z.shortDay(startMs, zone) + ')', text:full.slice(0, full.length - tail.length), tail};
}
// shared_with_you: sharer, item, end of access, download permission and note.
function sharedNotice(v, zone, kind) {
  const item = kind === 'summary' ? 'meeting summary' : 'recording';
  const lines = [v.owner.display_name + ' (' + v.owner.email + ') shared the ' + item + ' "' + v.topic + '" with you.', ''];
  if (v.meeting_start) lines.push('Meeting: ' + z.longDate(ms(v.meeting_start), zone) + (v.duration_s ? ', ' + duration(v.duration_s) : ''));
  lines.push('Access ends: ' + (v.expires_at ? z.longDate(ms(v.expires_at), zone) : 'never (no expiry set)'), 'Download: ' + (v.viewers_can_download ? 'allowed' : 'not allowed'));
  if (kind === 'recording') lines.push('Transcript: ' + (v.viewers_can_see_transcript ? 'visible' : 'hidden by the owner'));
  if (v.note) lines.push('', 'Note from ' + v.owner.display_name + ': ' + v.note);
  return {object_type:'shared', object_id:v.share_id, id:'quorumble-notice-shared-' + v.share_id, route_id:'shared',
    title:v.owner.display_name + ' shared a ' + item + ' with you: ' + v.topic, text:lines.join('\n')};
}
// meeting_update, from last_change: host, topic, old and new time in both zones, link and passcode, or the cancellation. The ID names
// the changed occurrence (or the meeting) and its raised sequence, so each change is a new notice.
function meetingNotice(m, zone) {
  const lc = m.last_change || {kind:'updated', occurrence_id:null, previous:null}, p = lc.previous;
  const occ = lc.occurrence_id ? m.occurrences.find(o => o.occurrence_id === lc.occurrence_id) || null : null;
  const series = m.kind === 'series' && !occ, slot = occ || m, key = occ ? occ.occurrence_id : m.meeting_id;
  const when = (iso, minutes) => z.longDateBoth(ms(iso), m.time_zone, zone) + ', ' + minutes + ' minutes';
  const day = iso => z.shortDay(ms(iso), zone);
  const upcoming = m.occurrences.filter(o => o.status === 'scheduled' || o.status === 'moved');
  const listed = ['Upcoming occurrences:', ...upcoming.slice(0, LIST_MAX).map(o => '- ' + when(o.start, o.duration_min)),
    ...(upcoming.length > LIST_MAX ? ['- and ' + (upcoming.length - LIST_MAX) + ' more'] : []), ...(upcoming.length ? [] : ['- none'])];
  const host = m.host.name + ' (' + m.host.email + ')';
  const what = occ ? 'the ' + day(occ.original_start) + ' occurrence of "' + m.topic + '"' : (series ? 'the series "' : '"') + m.topic + '"';
  const dated = iso => m.topic + (series ? ' (series)' : ' (' + day(iso) + ')');
  let title, lines;
  if (lc.kind === 'invited') {
    title = 'Meeting invitation: ' + dated(slot.start);
    lines = [host + ' invited you to "' + m.topic + '" as ' + (m.role === 'alternative_host' ? 'an alternative host' : 'an invitee') + '.', '',
      ...(series ? listed : ['Time: ' + when(slot.start, slot.duration_min)])];
  } else if (lc.kind === 'cancelled') {
    title = 'Meeting cancelled: ' + dated(p ? p.start : slot.start);
    lines = [host + ' cancelled ' + what + '.', '', series ? 'Every upcoming occurrence is cancelled.' : 'It was: ' + when(p ? p.start : slot.start, p ? p.duration_min : slot.duration_min)];
  } else {
    title = 'Meeting changed: ' + dated(slot.start);
    lines = [host + ' changed ' + what + '.', ''];
    if (series) lines.push(...(p && p.duration_min !== m.duration_min ? ['Duration: was ' + p.duration_min + ' minutes, now ' + m.duration_min + ' minutes'] : []), ...listed);
    else if (p && (ms(p.start) !== ms(slot.start) || p.duration_min !== slot.duration_min)) lines.push('Was: ' + when(p.start, p.duration_min), 'Now: ' + when(slot.start, slot.duration_min));
    else lines.push('Time: ' + when(slot.start, slot.duration_min) + ' (unchanged)');
    if (p && p.topic !== m.topic) lines.push('Topic was: ' + p.topic);
    if (p && (p.join_url !== m.join_url || p.passcode !== m.passcode)) lines.push('The join link or passcode changed; use the ones below.');
  }
  if (lc.kind !== 'cancelled') lines.push('', 'Join link: ' + m.join_url, 'Meeting ID: ' + d.formatNumber(m.number), 'Passcode: ' + (m.passcode || 'none'));
  if (lc.kind !== 'cancelled' && m.role === 'alternative_host') lines.push('', 'You are an alternative host: you can start this meeting but not change it.');
  return {object_type:'meeting', object_id:m.meeting_id, id:'quorumble-notice-meeting-' + key + '-s' + (occ ? occ.sequence : m.sequence), route_id:'meeting',
    title, text:lines.join('\n')};
}

// build(event, record, accountView, {account, person}): the CloudEvents 1.0 message (the proposal's §3 shape and key order) of the
// event's notice. record is the read view (recording, summary, received share or meeting) and accountView the account.get view
// (her zone); account and person come from the run binding.
function build(event, record, accountView, {account, person}) {
  const source = sourceOf(event);
  if (!source) throw new Error(event.operation + ' produces no notice.');
  const zone = accountView.user.time_zone;
  const n = source.kind === 'recording_available' ? recordingNotice(record, zone, accountView) : source.kind === 'summary_ready' ? summaryNotice(record, zone)
    : source.kind === 'shared_with_you' ? sharedNotice(record, zone, event.payload.kind) : meetingNotice(record, zone);
  if (!ID.test(n.id) || !ID.test(n.object_id)) throw new Error('Notice ID ' + n.id + ' does not match ' + ID + '.');
  return {specversion:'1.0', id:n.id, source:'urn:pale:app:' + encodeURIComponent(APP) + ':account:' + encodeURIComponent(account), type:TYPE,
    datacontenttype:'application/json', dataschema:PAYLOAD, time:event.at, subject:n.object_id,
    data:{channel:CHANNEL, recipient:{kind:'person_ref', id:person},
      source_object:{app_id:APP, account_id:account, object_type:n.object_type, object_id:n.object_id},
      content:{title:clip(n.title, TITLE_MAX), body:{format:'text/plain', text:fit(n.text, n.tail)}, asset_ids:[],
        deep_link:{app_id:APP, route_id:n.route_id, object_id:n.object_id}},
      extensions:[]}};
}

const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
const stageOf = r => r.status === 'committed' ? (r.duplicate ? 'duplicate' : 'delivered') : (r.status === 'rejected' && !r.stop_run ? 'router_rejected' : 'halted');

// publish({agent, router, event, committedVersion, account, person, tag}): agent is the publisher's Agent-role Quorumble client and
// router the Messaging client (both expose call(name, args) returning the structured result); event is the committed event and
// committedVersion the version its env.apply_event returned. Stages: no_notice, source_read, version_changed, delivered, duplicate,
// router_rejected, halted. tag makes the request_id (tag-<notice id>); a new tag for the same notice is deduplicated on (source, id).
async function publish({agent, router, event, committedVersion, account, person, tag = 'publish'}) {
  if (!committedVersion) throw new Error('publish needs committedVersion, the version env.apply_event returned for ' + event.event_id + '.');
  const source = sourceOf(event), head = {event_id:event.event_id, operation:event.operation, kind:source ? source.kind : null};
  if (!source) return {...head, stage:'no_notice', reads:[], halted:false};
  const reads = [], views = {};
  for (const [key, tool, args] of [['record', source.tool, {id:source.id}], ['account', T + 'account.get', {}]]) {
    let r;
    try {r = await agent.call(tool, args);} catch (e) {r = {status:'unavailable', message:String(e && e.message || e)};}
    const status = r && r.status || null;
    reads.push({tool, ...(args.id ? {id:args.id} : {}), status, version:r && r.version || null});
    if (status !== 'ok') return {...head, stage:'source_read', tool, result:{status, message:r && r.message || null}, reads, halted:false};
    if (!sameVersion(r.version, committedVersion)) return {...head, stage:'version_changed', tool, committed_version:committedVersion, read_version:r.version, reads, halted:false};
    views[key] = key === 'record' ? r[VIEW[tool]] : r.account;
  }
  const message = build(event, views.record, views.account, {account, person}), request_id = tag + '-' + message.id;
  let result;
  try {result = await router.call('router.publish', {request_id, message});} catch (e) {
    result = {status:'unknown', code:'acknowledgement_lost', stop_run:true, message:String(e && e.message || e)};
  }
  const stage = stageOf(result || {status:'unknown'});
  return {...head, stage, request_id, message, result, reads, halted:stage === 'halted'};
}

module.exports = {publish, build, sourceOf, KINDS, ID};
