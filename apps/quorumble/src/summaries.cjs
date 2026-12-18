'use strict';
// Area C (W3a): summaries.list/get/download and quorumble.summary.ready (summary emails for participants). Views never show the
// evaluator's discrepancy label or the summary emails.
const c = require('./common.cjs');
const z = require('./zones.cjs');
const d = require('./documents.cjs');
const areas = require('./areas.cjs');
const {fail} = c;

const when = (data, iso) => z.longDate(c.parse(iso), data.user.time_zone);

function ownView(data, s) {
  const i = c.instance(data, s.instance_id);
  return {source:'mine', id:s.summary_id, summary_id:s.summary_id, instance_id:s.instance_id, meeting_id:s.meeting_id, occurrence_id:s.occurrence_id,
    recording_id:s.recording_id, topic:s.topic, meeting_start:i.actual_start, meeting_end:i.actual_end, started_by_name:i.started_by.display_name,
    started_by_role:i.started_by_role, quick_recap:s.quick_recap, next_steps:c.copy(s.next_steps), topics:c.copy(s.topics), generated:true,
    notice:d.GENERATED_NOTICE, ready_at:s.ready_at, recipients:s.recipients};
}
const receivedView = (s, availability) => ({source:'shared_with_me', id:s.share_id, share_id:s.share_id, topic:s.topic, owner:c.copy(s.owner),
  meeting_start:s.meeting_start, received_at:s.received_at, expires_at:s.expires_at, note:s.note, viewers_can_download:s.viewers_can_download, availability,
  quick_recap:s.summary.quick_recap, next_steps:c.copy(s.summary.next_steps), topics:c.copy(s.summary.topics), generated:true, notice:d.GENERATED_NOTICE});

// Why a previous meeting has no summary (summary_not_available).
function missing(data, i) {
  const topic = '"' + i.topic + '"', start = when(data, i.actual_start);
  if (i.role !== 'host') return 'She only attended ' + topic + ' on ' + start + '; summaries exist only for meetings she hosted.';
  if (!i.settings_in_force.summary) return 'Summaries were off when ' + topic + ' started on ' + start + ', so it has no summary.';
  return 'The summary of ' + topic + ' (' + start + ') is not ready yet.';
}
// id: a summary, a received summary share, or a recording or previous meeting whose summary it is. {own} or {share}.
function resolve(ctx, data, id) {
  const own = c.find(data.summaries, 'summary_id', id);
  if (own) return {own};
  const share = c.find(data.received_shares, 'share_id', id);
  if (share && share.kind === 'recording') fail('summary_not_available', 'Shared item ' + id + ' is a shared recording, which carries no summary.');
  if (share) {
    areas.area('sharing').openShare(data, id, 'summary', c.now(ctx));
    if (!share.summary) fail('summary_not_available', share.owner.display_name + ' shared "' + share.topic + '" (' + id + ') without its summary content.');
    return {share};
  }
  const rec = c.find(data.recordings, 'recording_id', id), i = c.find(data.instances, 'instance_id', rec ? rec.instance_id : id);
  if (!i) fail('not_found', 'Summary ' + id + ' does not exist in this account.');
  if (i.summary_id === null) fail('summary_not_available', missing(data, i));
  return {own:c.summary(data, i.summary_id)};
}

function list(ctx, data, args) {
  const scope = args.scope || 'mine';
  if (scope === 'shared_with_me') return {scope, summaries:[], received_shares:areas.area('sharing').receivedRows(ctx, data, args, 'summary')};
  const {from, to} = c.range(args), instances = new Map(data.instances.map(i => [i.instance_id, i]));
  const rows = data.summaries.map(s => ({s, start:instances.get(s.instance_id).actual_start}))
    .filter(({s, start}) => {const t = c.parse(start); return t >= from && t <= to && c.matches(args.query, s.topic);})
    .sort((a, b) => c.parse(b.start) - c.parse(a.start) || (a.s.summary_id < b.s.summary_id ? -1 : 1))
    .map(({s, start}) => ({id:s.summary_id, summary_id:s.summary_id, instance_id:s.instance_id, meeting_id:s.meeting_id, occurrence_id:s.occurrence_id,
      recording_id:s.recording_id, topic:s.topic, meeting_start:start, ready_at:s.ready_at, next_step_count:s.next_steps.length}));
  return {scope, summaries:rows, received_shares:[]};
}
function get(ctx, data, args) {
  const {own, share} = resolve(ctx, data, args.id);
  return {summary:own ? ownView(data, own) : receivedView(share, areas.area('sharing').availability(share, c.now(ctx)))};
}
// The summary .txt: header (topic, date and times in her zone, started by; a received summary names who shared it), quick recap,
// next steps, topics and the generated-content notice.
function download(ctx, data, args) {
  const {own, share} = resolve(ctx, data, args.id), zone = data.user.time_zone;
  if (own) {
    const i = c.instance(data, own.instance_id), startMs = c.parse(i.actual_start);
    const text = d.summaryText({topic:own.topic, startMs, endMs:c.parse(i.actual_end), zone, started_by_name:i.started_by.display_name,
      started_by_role:i.started_by_role, quick_recap:own.quick_recap, next_steps:own.next_steps, topics:own.topics});
    return {id:args.id, file:d.fileOut(d.docName(own.topic, startMs, zone, 'txt', 'summary'), 'text/plain', text + '\n')};
  }
  if (!share.viewers_can_download) fail('download_not_allowed', share.owner.display_name + ' shared "' + share.topic + '" (' + share.share_id + ') without downloads; view it in Quorumble instead.');
  const startMs = c.parse(share.meeting_start || share.received_at), endMs = startMs + (share.duration_s || 0) * 1000;
  const full = d.summaryText({topic:share.topic, startMs, endMs, zone, started_by_name:share.owner.display_name, ...share.summary});
  const held = !share.meeting_start ? '' : ', ' + (share.duration_s ? z.longDay(startMs, zone) + ', ' + z.timeRange(startMs, endMs, zone) : z.longDate(startMs, zone));
  const text = share.topic + held + ', shared by ' + share.owner.display_name + '.' + full.slice(full.indexOf('\n\nQuick recap\n')) + '\n';
  return {id:args.id, file:d.fileOut(d.docName(share.topic, startMs, zone, 'txt', 'summary'), 'text/plain', text)};
}

// A summary of a meeting she hosted with summaries on. Recipients participants: one summary email per signed-in participant other than her.
function summaryReady(ctx, data, p, actedBy, event) {
  const i = c.find(data.instances, 'instance_id', p.instance_id);
  if (!i) fail('not_found', 'Previous meeting ' + p.instance_id + ' does not exist in this account.');
  if (i.role !== 'host') fail('not_found', 'She only attended previous meeting ' + p.instance_id + ' ("' + i.topic + '"); summaries are made for meetings she hosted.');
  if (!i.settings_in_force.summary) fail('summary_not_enabled', 'Summaries were off when "' + i.topic + '" started on ' + when(data, i.actual_start) + '.');
  if (i.summary_id !== null) fail('already_exists', 'Previous meeting ' + i.instance_id + ' already has summary ' + i.summary_id + '.');
  c.unusedId(data, p.summary_id, 'already_exists', 'Summary');
  const s = {summary_id:p.summary_id, instance_id:i.instance_id, meeting_id:i.meeting_id, occurrence_id:i.occurrence_id, recording_id:i.recording_id, topic:i.topic,
    quick_recap:p.quick_recap, next_steps:c.copy(p.next_steps), topics:c.copy(p.topics || []), generated:true, ready_at:ctx.virtual_now,
    recipients:i.settings_in_force.summary_recipients, evaluator:{discrepancy:null}, history:[]};
  const seen = new Set(), to = [];
  if (s.recipients === 'participants') {
    for (const x of i.participants) if (x.signed_in && x.email && !c.isMe(data, x) && !seen.has(c.lower(x.email))) {seen.add(c.lower(x.email)); to.push(x);}
  }
  c.record(ctx, s, 'generated', actedBy, 'Recipients ' + s.recipients + (to.length ? '; emailed ' + to.length + ' participant(s).' : '.'));
  data.summaries.push(s);
  i.summary_id = s.summary_id;
  c.record(ctx, i, 'summary_ready', actedBy, s.summary_id);
  for (const x of to) {
    data.summary_emails.push({email_id:c.summaryEmailId(data, s.summary_id, x.email), summary_id:s.summary_id, to:x.email,
      person_id:x.person_id || (c.lookupPerson(data, {email:x.email}) || {}).person_id || null, sent_at:ctx.virtual_now, event_id:event.event_id});
  }
}

module.exports = {
  ops:{'summaries.list':list, 'summaries.get':get, 'summaries.download':download},
  events:{'summary.ready':summaryReady}
};
