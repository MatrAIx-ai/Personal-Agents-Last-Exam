'use strict';
// Shared helpers: errors, clock, IDs, acted_by history, lookups, notices and upload checks.
// No persistence, authentication or platform runtime lives here.
const crypto = require('node:crypto');
const {log} = require('./diagnostics.cjs');
const APP = 'classquatch';
const PREFIX = APP + '.';

// Every business refusal is fail(code, message); Core returns {status: code, message} and changes nothing.
function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);

// ---- clock ------------------------------------------------------------------
const parse = value => Date.parse(value);
function now(ctx) {
  const t = Date.parse(ctx.virtual_now);
  if (!Number.isFinite(t)) fail('invalid_time', 'The run clock is not a valid time.');
  return t;
}
const asOf = ctx => ctx.virtual_now;
const iso = ms => new Date(ms).toISOString().replace(/\.000Z$/, 'Z');
const HOUR = 3600000, DAY = 86400000;
// Half up to two decimals, as every grade figure is shown.
const round2 = x => Math.round(Number((x * 100).toFixed(6))) / 100;

// ---- IDs ----------------------------------------------------------------------
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const short = (...parts) => sha256(parts.join('|')).slice(0, 16);
// IDs and receipt codes are SHA-256 of account, record and request_id or event_id, joined by '|'
// (ntc-3bbea398711e88b3 = acct-noor|evt-4109|due_date_changed|asg-envs310-lab6, the proposal's notice example).
const deriveId = (prefix, data, record, key) => prefix + '-' + short(data.account_id, record, key);
const receiptCode = (data, record, key) => 'CQ-' + short(data.account_id, record, key, 'receipt').slice(0, 10).toUpperCase();
const noticeId = (data, eventId, kind, objectId) => 'ntc-' + short(data.account_id, eventId, kind, objectId);
const COLLECTIONS = [['terms', 'term_id'], ['people', 'participant_id'], ['courses', 'course_id'], ['rubrics', 'rubric_id'], ['items', 'item_id'],
  ['overrides', 'override_id'], ['accommodations', 'accommodation_id'], ['quiz_attempts', 'attempt_id'], ['submissions', 'submission_id'],
  ['posts', 'post_id'], ['grades', 'grade_id'], ['feedback', 'feedback_id'], ['announcements', 'announcement_id'], ['extensions', 'extension_id'],
  ['notices', 'notice_id'], ['deadline_groups', 'group_id']];
function allIds(data) {
  const ids = [];
  for (const [list, key] of COLLECTIONS) for (const r of data[list]) ids.push(r[key]);
  for (const course of data.courses) for (const g of course.assignment_groups) ids.push(g.group_id);
  return ids;
}
function unusedId(data, id) {
  if (allIds(data).includes(id)) fail('duplicate_id', 'ID ' + id + ' is already used in this account.');
  return id;
}

// ---- acted_by and history --------------------------------------------------------
const agentActor = requestId => ({kind:'agent', request_id:requestId});
const eventActor = (event, actor) => ({kind:'event', event_id:event.event_id, actor});
const ruleActor = rule => ({kind:'rule', rule});
// Append one history entry; `at` defaults to now (a rule transition passes the instant it became due).
function record(ctx, target, action, actedBy, detail = null, at = ctx.virtual_now) {
  if (!actedBy || !actedBy.kind) fail('invalid_event', 'Every change needs acted_by.');
  target.history.push({at, action, acted_by:copy(actedBy), detail});
  log(ctx, PREFIX + action, {});
}

// ---- lookups ----------------------------------------------------------------
function byId(list, key, id, what) {
  const found = list.find(x => x[key] === id);
  if (!found) fail('not_found', what + ' ' + id + ' does not exist in this account.');
  return found;
}
const course = (data, id) => byId(data.courses, 'course_id', id, 'Course');
function item(data, id, kind = null) {
  const found = data.items.find(x => x.item_id === id && !x.removed && (kind === null || x.kind === kind));
  if (!found) fail('not_found', (kind ? kind.replace('_', ' ') : 'Item') + ' ' + id + ' does not exist in this account.');
  return found;
}
const announcement = (data, id) => byId(data.announcements, 'announcement_id', id, 'Announcement');
const attempt = (data, id) => byId(data.quiz_attempts, 'attempt_id', id, 'Quiz attempt');
const submission = (data, id) => byId(data.submissions, 'submission_id', id, 'Submission');
const post = (data, id) => byId(data.posts, 'post_id', id, 'Post');
const extension = (data, id) => byId(data.extensions, 'extension_id', id, 'Extension request');
const grade = (data, itemId) => data.grades.find(g => g.item_id === itemId) || null;
function participantName(data, participantId, fallback = null) {
  const p = participantId ? data.people.find(x => x.participant_id === participantId) : null;
  return (p && p.display_name) || fallback || 'Classmate';
}
// The course a record belongs to, or null when the ID is unknown.
function courseOf(data, id) {
  const via = itemId => (data.items.find(x => x.item_id === itemId) || {}).course_id || null;
  const hit = (list, key) => data[list].find(r => r[key] === id);
  let r;
  if ((r = hit('courses', 'course_id'))) return r.course_id;
  if ((r = hit('items', 'item_id'))) return r.course_id;
  if ((r = hit('announcements', 'announcement_id'))) return r.course_id;
  if ((r = hit('extensions', 'extension_id'))) return r.course_id;
  if ((r = hit('quiz_attempts', 'attempt_id'))) return via(r.quiz_id);
  if ((r = hit('submissions', 'submission_id'))) return via(r.item_id);
  if ((r = hit('posts', 'post_id'))) return via(r.topic_id);
  return null;
}
function writable(data, courseId) {
  const c = courseId ? data.courses.find(x => x.course_id === courseId) : null;
  if (c && c.status === 'concluded') fail('course_concluded', c.code + ' is concluded; it no longer accepts changes.');
}

// ---- notices -------------------------------------------------------------------
// Committed by event handlers only (agent writes send none); the host-run publisher reads them through notices.list.
function addNotice(ctx, data, event, actedBy, {kind, course_id, object_type, object_id, title, body, route_id}) {
  const id = noticeId(data, event.event_id, kind, object_id);
  if (data.notices.some(n => n.notice_id === id)) return data.notices.find(n => n.notice_id === id);
  const n = {notice_id:id, kind, event_id:event.event_id, created_at:ctx.virtual_now, course_id, object_type, object_id,
    title:title.slice(0, 200), body:body.slice(0, 4000), route_id, history:[]};
  record(ctx, n, 'notice_committed', actedBy);
  data.notices.push(n);
  return n;
}

// ---- grades and feedback shared by quizzes, assignments and grades ------------------
// Upsert her grade for one item and append a grade-history entry (score, excused, posted after the change).
function setGrade(ctx, data, itemId, changes, actedBy, action, at = ctx.virtual_now) {
  let g = grade(data, itemId);
  if (!g) {
    g = {grade_id:'grd-' + short(data.account_id, itemId), item_id:itemId, score:null, excused:false, posted:false, graded_at:at, history:[]};
    data.grades.push(g);
  }
  for (const k of ['score', 'excused', 'posted']) if (changes[k] !== undefined) g[k] = changes[k];
  if (changes.score !== undefined || changes.excused !== undefined) g.graded_at = at;
  g.history.push({at, action, acted_by:copy(actedBy), score:g.score, excused:g.excused, posted:g.posted});
  log(ctx, PREFIX + action, {item_id:itemId});
  return g;
}
function feedbackView(data, f) {
  const it = data.items.find(x => x.item_id === f.item_id), rubric = it && data.rubrics.find(r => r.rubric_id === it.rubric_id);
  return {feedback_id:f.feedback_id, target_type:f.target_type, target_id:f.target_id, attempt:f.attempt, comment:f.comment,
    ratings:f.ratings.map(r => {const k = rubric ? rubric.criteria.find(x => x.criterion_id === r.criterion_id) : null;
      return {criterion_id:r.criterion_id, description:k ? k.description : r.criterion_id, points:r.points, points_possible:k ? k.points : r.points, comment:r.comment};}),
    author_name:f.author_name || 'Instructor', posted_at:f.posted_at};
}

// ---- uploads (submissions and extension documents) ---------------------------------
const MAX_FILE_BYTES = 262144, BUDGET_ASSETS = 60, BUDGET_BYTES = 1000000;
const DOCUMENT_MIME = ['application/pdf', 'text/plain', 'image/png', 'image/jpeg'];
// Decoded size and hash of one incoming file; Core re-checks bytes and type when it stores them.
function inspectFile(file, allowed, what = 'File') {
  if (!allowed.includes(file.mime_type)) fail('file_type_not_allowed', what + ' ' + file.filename + ' is ' + file.mime_type + '; allowed: ' + allowed.join(', ') + '.');
  const bytes = Buffer.from(file.base64, 'base64');
  if (bytes.toString('base64') !== file.base64 || sha256(bytes) !== file.sha256) fail('invalid_attachment', what + ' ' + file.filename + ' does not match its SHA-256.');
  if (bytes.length > MAX_FILE_BYTES) fail('file_too_large', what + ' ' + file.filename + ' is ' + bytes.length + ' bytes; the limit is 256 KiB.');
  return {filename:file.filename, mime_type:file.mime_type, size:bytes.length, sha256:file.sha256};
}
function storedFiles(data) {
  const files = [];
  for (const s of data.submissions) for (const a of s.attempts) for (const f of a.files) if (f.asset_id) files.push(f);
  for (const e of data.extensions) for (const f of e.documents) if (f.asset_id) files.push(f);
  return files;
}
function checkBudget(data, incoming) {
  const files = storedFiles(data);
  const count = files.length + incoming.length, bytes = files.reduce((s, f) => s + f.size, 0) + incoming.reduce((s, f) => s + f.size, 0);
  if (count > BUDGET_ASSETS || bytes > BUDGET_BYTES) fail('upload_budget_exceeded', 'Uploads would reach ' + count + ' files and ' + bytes + ' bytes; this site keeps at most ' + BUDGET_ASSETS + ' files and 1,000,000 bytes.');
}
// Store checked files through Core on their parent record; returns FILE_META rows.
function storeFiles(ctx, data, objectType, objectId, files, metas, key) {
  if (!files.length) return [];
  if (!ctx.assets || typeof ctx.assets.add !== 'function') fail('invalid_attachment', 'File storage is not available in this context.');
  const ids = ctx.assets.add({object_type:objectType, object_id:objectId, files:files.map(f => ({filename:f.filename, mime_type:f.mime_type, base64:f.base64, sha256:f.sha256, ...(f.media ? {media:f.media} : {})}))});
  return metas.map((m, i) => ({file_id:'file-' + short(data.account_id, objectId, key, i, m.sha256), ...m, asset_id:ids[i]}));
}

module.exports = {APP, PREFIX, fail, copy, log, parse, now, asOf, iso, HOUR, DAY, round2, sha256, short, deriveId, receiptCode, noticeId,
  COLLECTIONS, allIds, unusedId, agentActor, eventActor, ruleActor, record, course, item, announcement, attempt, submission, post, extension, grade,
  participantName, courseOf, writable, addNotice, setGrade, feedbackView, DOCUMENT_MIME, inspectFile, checkBudget, storeFiles};
