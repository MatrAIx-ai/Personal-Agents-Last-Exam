'use strict';
// In-app notices: written only by events, for what the agency or other people do (an alert covering a saved trail, a
// planned hike or a permit; a lottery result; a permit made affected or cancelled by the agency). None for the
// Agent's own writes and none for time passing.
const {fail, instant, newId} = require('./domain-utils.cjs');

const REFS = ['alert_id', 'permit_id', 'plan_id', 'list_id', 'trail_id', 'application_id', 'draw_id'];
const clip = text => text.length <= 1000 ? text : text.slice(0, 999) + '…';

// One notice per object per event, its ID derived from the event and the object, never from a count of notices.
function addNotice(data, event, kind, key, summary, refs) {
  const taken = new Set(data.notices.map(n => n.notice_id));
  const notice = {notice_id: newId('notice', data.account_id, event.event_id + '|' + kind + '|' + key, taken), created_at: event.at, kind,
    summary: clip(summary), ...Object.fromEntries(REFS.map(k => [k, refs[k] ?? null])), event_id: event.event_id};
  data.notices.push(notice);
  return notice;
}

function noticesList(ctx, vis, args) {
  const since = args.since === undefined ? null : instant(args.since);
  const found = vis.notices.filter(n => (args.kind === undefined || n.kind === args.kind) && (since === null || instant(n.created_at) >= since))
    .sort((a, b) => instant(b.created_at) - instant(a.created_at) || b.notice_id.localeCompare(a.notice_id));
  if (args.since !== undefined && !Number.isFinite(since)) fail('invalid_date', 'since is not a time.');
  return {notices: found.slice(0, args.limit ?? 50).map(n => ({notice_id: n.notice_id, created_at: n.created_at, kind: n.kind, summary: n.summary,
    ...Object.fromEntries(REFS.map(k => [k, n[k]]))}))};
}

module.exports = {addNotice, READS: {'ridgelog.notices.list': noticesList}};
