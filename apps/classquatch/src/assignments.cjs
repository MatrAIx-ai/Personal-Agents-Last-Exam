'use strict';
// Area C: assignments, submissions with receipts and files, and student.acted submission.
// One submission per item; a resubmission appends an attempt and the latest attempt is graded.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');

const TEXT_MAX = 20000, URL_MAX = 2000;
const submissionOf = (data, itemId) => data.submissions.find(s => s.item_id === itemId) || null;
const latest = s => s.attempts[s.attempts.length - 1];
const fileView = f => ({file_id:f.file_id, filename:f.filename, mime_type:f.mime_type, size:f.size, sha256:f.sha256, stored:f.asset_id !== null});
const receipt = (s, a) => ({submission_id:s.submission_id, item_id:s.item_id, attempt:a.attempt, submitted_at:a.submitted_at, type:a.type, late:a.late, days_late:a.days_late,
  files:a.files.map(fileView), text_length:a.text === null ? null : [...a.text].length, url:a.url, receipt_code:a.receipt_code});
function visibleSubmission(data, id) {
  const s = c.submission(data, id);
  if (!data.items.some(x => x.item_id === s.item_id && !x.removed)) c.fail('not_found', 'Submission ' + id + ' does not exist in this account.');
  return s;
}
function validUrl(u) {
  if (typeof u !== 'string' || !u.length || u.length > URL_MAX || /\s/.test(u)) return false;
  try {const x = new URL(u); return x.protocol === 'https:' && x.hostname.length > 0;} catch {return false;}
}

// Work facts for the shared item status: the latest attempt decides submitted, late and days late. A later change of her
// effective due date applies only in her favour: days late are the lesser of the receipt's days_late (issued on arrival)
// and the days from submitted_at to her current effective due date. Receipts keep the values they showed.
function workState(ctx, data, item) {
  const s = submissionOf(data, item.item_id);
  if (!s) return {submitted:false, submitted_at:null, late:false, days_late:0};
  const a = latest(s), days = Math.min(a.days_late, dates.daysLate(c.parse(a.submitted_at), dates.effectiveDates(data, item).due_at));
  return {submitted:true, submitted_at:a.submitted_at, late:days > 0, days_late:days};
}

function get(ctx, data, args) {
  const item = c.item(data, args.id, 'assignment'), course = c.course(data, item.course_id), a = item.assignment, s = submissionOf(data, item.item_id);
  const used = s ? s.attempts.length : 0, rubric = item.rubric_id ? data.rubrics.find(r => r.rubric_id === item.rubric_id) : null;
  return {assignment:{...areas.itemSummary(ctx, data, item), description:item.description, submission_types:[...a.submission_types], allowed_mime_types:[...a.allowed_mime_types],
    max_files:a.max_files, max_attempts:a.max_attempts, attempts_used:used, attempts_left:a.max_attempts === null ? null : Math.max(0, a.max_attempts - used),
    late_policy:{...course.grading.late_policy, exempt:item.late_exempt}, rubric:rubric ? c.copy(rubric) : null, submission_id:s ? s.submission_id : null,
    latest:s ? receipt(s, latest(s)) : null, grade:areas.area('grades').gradeView(ctx, data, item),
    extension_ids:data.extensions.filter(e => e.item_id === item.item_id).map(e => e.extension_id)}};
}
function getSubmission(ctx, data, args) {
  const s = visibleSubmission(data, args.id), item = data.items.find(x => x.item_id === s.item_id);
  return {submission:{id:s.submission_id, submission_id:s.submission_id, item_id:s.item_id, course_id:item.course_id, attempts:s.attempts.map(a => ({...receipt(s, a), text:a.text}))},
    feedback:data.feedback.filter(f => f.target_type === 'submission' && f.target_id === s.submission_id).map(f => c.feedbackView(data, f))};
}
function file(ctx, data, args) {
  const s = visibleSubmission(data, args.id), a = s.attempts.find(x => x.attempt === args.attempt);
  if (!a) c.fail('not_found', 'Submission ' + s.submission_id + ' has no attempt ' + args.attempt + '.');
  const f = a.files.find(x => x.file_id === args.file_id);
  if (!f) c.fail('not_found', 'Attempt ' + a.attempt + ' of submission ' + s.submission_id + ' has no file ' + args.file_id + '.');
  if (!f.asset_id) c.fail('not_found', f.filename + ' on attempt ' + a.attempt + ' is kept as metadata only; its bytes are not stored.');
  let bytes;
  try {bytes = ctx.assets.read(f.asset_id);} catch {c.fail('not_found', 'The bytes of ' + f.filename + ' are not available.');}
  return {submission_id:s.submission_id, attempt:a.attempt, file:{filename:f.filename, mime_type:f.mime_type, base64:bytes.base64, sha256:f.sha256}};
}

// Shared by submissions.create (key = request_id, acted_by agent) and student.acted (key = event_id, acted_by student).
// Check order: item, availability, type, attempts left, fields for the type, then the content checks.
function submit(ctx, data, itemId, p, key, actedBy) {
  const item = c.item(data, itemId, 'assignment'), a = item.assignment, title = item.title;
  const d = dates.effectiveDates(data, item), nowMs = c.now(ctx), availability = dates.availability(d, nowMs);
  if (availability === 'upcoming') c.fail('not_available_yet', title + ' opens ' + dates.longDate(data, d.available_from) + '.');
  if (availability === 'locked') c.fail('closed', title + ' closed ' + dates.longDate(data, d.available_until) + '.');
  if (!a.submission_types.includes(p.type)) {
    const types = a.submission_types.filter(t => t !== 'none');
    c.fail('submission_type_not_allowed', title + (types.length ? ' takes ' + types.join(' or ') + ', not ' + p.type + '.' : ' takes no online submission.'));
  }
  let s = submissionOf(data, item.item_id);
  const used = s ? s.attempts.length : 0;
  if (a.max_attempts !== null && used >= a.max_attempts) c.fail('no_attempts_left', title + ' allows ' + a.max_attempts + ' attempt' + (a.max_attempts === 1 ? '' : 's') + '; all are used.');
  const files = p.files || [];
  if ((p.type !== 'file_upload' && files.length) || (p.type !== 'text_entry' && p.text !== undefined) || (p.type !== 'url' && p.url !== undefined)) {
    c.fail('invalid_arguments', 'A ' + p.type + ' submission takes only its own field (' + {file_upload:'files', text_entry:'text', url:'url'}[p.type] + ').');
  }
  const id = s ? s.submission_id : c.unusedId(data, 'sub-' + c.short(data.account_id, item.item_id));
  let stored = [], text = null, url = null;
  if (p.type === 'file_upload') {
    if (!files.length) c.fail('invalid_arguments', 'A file upload needs 1 to ' + a.max_files + ' files.');
    if (files.length > a.max_files) c.fail('too_many_files', title + ' takes at most ' + a.max_files + ' file' + (a.max_files === 1 ? '' : 's') + '; ' + files.length + ' were given.');
    const metas = files.map(f => c.inspectFile(f, a.allowed_mime_types, 'File'));
    c.checkBudget(data, metas);
    stored = c.storeFiles(ctx, data, 'submission', id, files, metas, key);
  } else if (p.type === 'text_entry') {
    const length = typeof p.text === 'string' ? [...p.text].length : 0;
    if (!length || !p.text.trim() || length > TEXT_MAX) c.fail('invalid_text', 'A text entry needs 1 to 20,000 characters; this one has ' + length + '.');
    text = p.text;
  } else {
    if (!validUrl(p.url)) c.fail('invalid_url', 'A URL submission needs an https address of at most 2,000 characters.');
    url = p.url;
  }
  const days = dates.daysLate(nowMs, d.due_at), number = used + 1;
  const entry = {attempt:number, submitted_at:ctx.virtual_now, type:p.type, files:stored, text, url, late:days > 0, days_late:days,
    receipt_code:c.receiptCode(data, id, key), acted_by:c.copy(actedBy)};
  if (!s) {
    s = {submission_id:id, item_id:item.item_id, attempts:[], history:[]};
    data.submissions.push(s);
  }
  s.attempts.push(entry);
  c.record(ctx, s, number === 1 ? 'submitted' : 'resubmitted', actedBy, 'attempt ' + number + (days ? ', ' + days + ' day' + (days === 1 ? '' : 's') + ' late' : ''));
  return {s, entry};
}
function create(ctx, data, args, actedBy) {
  const {s, entry} = submit(ctx, data, args.id, args, args.request_id, actedBy);
  return {id:s.submission_id, receipt:receipt(s, entry)};
}
function studentActed(ctx, data, p, actedBy, event) {
  submit(ctx, data, p.item_id, p, event.event_id, actedBy);
}

// Area rules on stored submissions: one per item, and each attempt kept the item's rules when accepted.
function validate(ctx, data) {
  const bad = msg => c.fail('invalid_seed', msg), seen = new Set();
  for (const s of data.submissions) {
    const what = 'Submission ' + s.submission_id, a = data.items.find(x => x.item_id === s.item_id).assignment;
    if (seen.has(s.item_id)) bad('Item ' + s.item_id + ' has more than one submission.');
    seen.add(s.item_id);
    if (a.max_attempts !== null && s.attempts.length > a.max_attempts) bad(what + ' has more attempts than the ' + a.max_attempts + ' allowed.');
    for (const t of s.attempts) {
      const at = what + ' attempt ' + t.attempt;
      if (!a.submission_types.includes(t.type)) bad(at + ' is a ' + t.type + ', which the assignment does not take.');
      if (t.type === 'file_upload' && (!t.files.length || t.files.length > a.max_files || t.files.some(f => !a.allowed_mime_types.includes(f.mime_type)))) bad(at + ' breaks the file rules.');
      if (t.type !== 'file_upload' && t.files.length) bad(at + ' carries files.');
      if ((t.type === 'text_entry') !== (t.text !== null) || (t.type === 'url') !== (t.url !== null)) bad(at + ' does not match its type.');
      if (t.url !== null && !validUrl(t.url)) bad(at + ' has a URL that is not https.');
      if (t.late !== (t.days_late > 0)) bad(at + ': late and days late disagree.');
      if (!/^CQ-[0-9A-F]{10}$/.test(t.receipt_code)) bad(at + ' has no receipt code.');
      if (new Set(t.files.map(f => f.file_id)).size !== t.files.length) bad(at + ' repeats a file ID.');
    }
  }
}

module.exports = {
  ops:{'assignments.get':get, 'submissions.get':getSubmission, 'submissions.file':file, 'submissions.create':create},
  events:{},
  studentActed, workState, validate
};
