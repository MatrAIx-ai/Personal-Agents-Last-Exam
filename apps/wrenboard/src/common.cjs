'use strict';
const {fail, len} = require('./util.cjs');
const d = require('./derive.cjs');
const APP = 'wrenboard';
// Records the Agent creates get app-a1, res-a1, srch-a1, msg-a1, ... in commit order; notifications written for events get ntf-e1, ...
const PREFIX = {application: 'app-a', resume: 'res-a', search: 'srch-a', message: 'msg-a', notification: 'ntf-e'};
const AGENT_FORM = /^(app|res|srch|msg)-a\d+$/;
function allIds(data) {
  return new Set([...data.employers.map(x => x.employer_id), ...data.recruiters.map(x => x.recruiter_id), ...data.postings.map(x => x.posting_id), ...data.searches.map(x => x.search_id), ...data.resumes.map(x => x.resume_id),
    ...data.applications.map(x => x.application_id), ...data.interviews.map(x => x.interview_id), ...data.offers.map(x => x.offer_id), ...data.threads.map(x => x.thread_id),
    ...data.threads.flatMap(t => t.messages.map(m => m.message_id)), ...data.notifications.map(x => x.notification_id)]);
}
function nextId(data, kind) {
  const ids = allIds(data);
  let id;
  do { data.counters[kind] += 1; id = PREFIX[kind] + data.counters[kind]; } while (ids.has(id));
  return id;
}
function record(ctx, data, actor, action, fields = {}) {
  data.log.push({seq: data.log.length + 1, at: ctx.virtual_now, actor, action, object_id: null, request_id: null, event_id: null, details: null, ...fields});
}
function notify(ctx, data, kind, text, refs = {}) {
  data.notifications.push({notification_id: nextId(data, 'notification'), kind, at: ctx.virtual_now, text, posting_id: null, application_id: null, interview_id: null, offer_id: null, thread_id: null, search_id: null, ...refs});
}
// The reason and the limit are part of the message, so the caller can shorten the text without guessing.
const limit = (value, max, label) => { if (value !== null && value !== undefined && len(value) > max) fail('text_too_long', label + ' is ' + len(value) + ' characters; the limit is ' + max + '.'); };
// When an application leaves its live statuses, its open interview rounds are cancelled.
function closeRounds(data, applicationId, now) {
  const closed = [];
  for (const i of data.interviews) if (i.application_id === applicationId && d.OPEN_ROUND.includes(i.x_status)) { i.x_status = 'cancelled'; i.updated_at = now; closed.push(i.interview_id); }
  return closed;
}
module.exports = {APP, AGENT_FORM, fail, allIds, nextId, record, notify, limit, closeRounds};
