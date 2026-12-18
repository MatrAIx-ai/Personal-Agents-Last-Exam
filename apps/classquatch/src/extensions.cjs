'use strict';
// Area D: extension requests and decisions.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');

const MAX_DOCUMENTS = 2;
const D = () => areas.area('courses');
const docView = f => ({filename:f.filename, mime_type:f.mime_type, size:f.size, sha256:f.sha256});
const view = e => ({id:e.extension_id, extension_id:e.extension_id, item_id:e.item_id, course_id:e.course_id, reason:e.reason, requested_due_at:e.requested_due_at,
  message:e.message, documents:e.documents.map(docView), extension_status:e.status, requested_at:e.requested_at, decided_at:e.decided_at,
  decision_note:e.decision_note, decided_due_at:e.decided_due_at, withdrawn_at:e.withdrawn_at});
const REASON_NAMES = {illness:'illness', family_emergency:'family emergency', university_activity:'university activity', religious_observance:'religious observance',
  accommodation:'accommodation', other:'other'};

function list(ctx, data, args) {
  if (args.course_id !== undefined) c.course(data, args.course_id);
  const status = args.extension_status || 'all';
  const rows = data.extensions.filter(e => (args.course_id === undefined || e.course_id === args.course_id) && (status === 'all' || e.status === status));
  rows.sort((a, b) => c.parse(b.requested_at) - c.parse(a.requested_at) || D().cmp(a.extension_id, b.extension_id));
  return {extensions:rows.map(view)};
}

// Checks run in this order and every refusal comes before any file is stored.
function create(ctx, data, args, actedBy) {
  const item = c.item(data, args.id), course = c.course(data, item.course_id), rules = course.syllabus.extension_rules;
  if (!areas.extensionsAccepted(data, item)) c.fail('requests_not_accepted', course.code + ' ' + item.title + ' does not take extension requests.');
  if (data.extensions.some(e => e.item_id === item.item_id && e.status === 'pending')) c.fail('request_pending', 'A request for ' + item.title + ' is already pending; withdraw it to ask again.');
  const used = data.extensions.filter(e => e.course_id === course.course_id && e.status !== 'withdrawn').length;
  if (used >= rules.per_term_limit) c.fail('request_limit_reached', course.code + ' allows ' + rules.per_term_limit + ' extension request(s) per term; ' + used + ' already made.');
  if (!rules.allowed_reasons.includes(args.reason)) c.fail('reason_not_allowed', course.code + ' does not accept ' + REASON_NAMES[args.reason] + ' as a reason; allowed: ' + rules.allowed_reasons.map(r => REASON_NAMES[r]).join(', ') + '.');
  const due = dates.effectiveDates(data, item).due_at, now = c.now(ctx);
  if (due === null) c.fail('invalid_dates', item.title + ' has no due date to extend.');
  const cutoff = c.parse(due) - rules.min_hours_before_due * c.HOUR;
  if (now > cutoff) c.fail('request_too_late', 'Requests for ' + item.title + ' close ' + rules.min_hours_before_due + ' hours before the due date ' + D().longDate(data, due) + ', at ' + D().longDate(data, c.iso(cutoff)) + '.');
  const requested = c.parse(args.requested_due_at);
  if (requested <= c.parse(due)) c.fail('invalid_dates', 'The requested due date must be after the current due date ' + D().longDate(data, due) + '.');
  if (requested - c.parse(due) > rules.max_extension_days * c.DAY) c.fail('extension_too_long', course.code + ' extends at most ' + rules.max_extension_days + ' days, to ' + D().longDate(data, c.iso(c.parse(due) + rules.max_extension_days * c.DAY)) + '.');
  const files = args.documents || [];
  if (files.length > MAX_DOCUMENTS) c.fail('too_many_files', 'A request takes at most ' + MAX_DOCUMENTS + ' documents; ' + files.length + ' were attached.');
  const metas = files.map(f => c.inspectFile(f, c.DOCUMENT_MIME, 'Document'));
  if (rules.documentation_required.includes(args.reason) && !files.length) c.fail('documentation_required', course.code + ' needs a supporting document for ' + REASON_NAMES[args.reason] + ' requests.');
  c.checkBudget(data, metas);
  const id = c.unusedId(data, c.deriveId('ext', data, item.item_id, args.request_id));
  const e = {extension_id:id, item_id:item.item_id, course_id:course.course_id, reason:args.reason, requested_due_at:args.requested_due_at, message:args.message,
    documents:c.storeFiles(ctx, data, 'extension_request', id, files, metas, args.request_id), status:'pending', requested_at:ctx.virtual_now, decided_at:null,
    decision_note:null, decided_due_at:null, decided_available_until:null, override_id:null, withdrawn_at:null, history:[]};
  c.record(ctx, e, 'requested', actedBy);
  data.extensions.push(e);
  return {id, extension_status:'pending', documents:e.documents.map(docView)};
}
function withdraw(ctx, data, args, actedBy) {
  const e = c.extension(data, args.id);
  if (e.status !== 'pending') c.fail('not_pending', 'Request ' + e.extension_id + ' is ' + e.status + '; only a pending request can be withdrawn.');
  e.status = 'withdrawn';
  e.withdrawn_at = ctx.virtual_now;
  c.record(ctx, e, 'withdrawn', actedBy);
  return {id:e.extension_id, extension_status:'withdrawn'};
}

// Approval makes the decided dates her override (the requested date when the decision names none), replacing any earlier override.
function decided(ctx, data, p, actedBy, event) {
  const e = c.extension(data, p.extension_id);
  if (e.status !== 'pending') c.fail('not_pending', 'Request ' + e.extension_id + ' is ' + e.status + ', not pending.');
  const item = c.item(data, e.item_id), course = c.course(data, e.course_id), before = dates.effectiveDates(data, item);
  e.status = p.decision;
  e.decided_at = ctx.virtual_now;
  e.decision_note = p.note === undefined || p.note === '' ? null : p.note;
  let last;
  if (p.decision === 'approved') {
    const due = p.due_at === undefined ? e.requested_due_at : p.due_at, lock = p.available_until === undefined ? null : p.available_until;
    const id = c.unusedId(data, c.deriveId('ovr', data, e.extension_id, event.event_id));
    D().replaceOverride(ctx, data, item.item_id, actedBy, id);
    const replies = item.discussion && item.discussion.replies_due_at !== null && c.parse(item.discussion.replies_due_at) < c.parse(due) ? due : null;
    const o = {override_id:id, item_id:item.item_id, source:'extension', extension_id:e.extension_id, available_from:null, due_at:due, available_until:lock,
      replies_due_at:replies, status:'active', set_at:ctx.virtual_now, history:[]};
    c.record(ctx, o, 'set', actedBy);
    data.overrides.push(o);
    D().checkDates(data, item);
    Object.assign(e, {decided_due_at:due, decided_available_until:lock, override_id:id});
    last = 'Your due date is now ' + D().longDate(data, due) + '.';
  } else {
    if (p.due_at !== undefined || p.available_until !== undefined) c.fail('invalid_dates', 'A denial names no dates.');
    last = before.due_at === null ? 'The item has no due date.' : 'The due date stays ' + D().longDate(data, before.due_at) + '.';
  }
  c.record(ctx, e, p.decision, actedBy);
  c.addNotice(ctx, data, event, actedBy, {kind:'extension_decided', course_id:course.course_id, object_type:'extension_request', object_id:e.extension_id,
    title:course.code + ': Extension request for ' + item.title + ' ' + p.decision,
    body:['Your extension request for ' + item.title + ' was ' + p.decision + '.', ...(e.decision_note ? [e.decision_note] : []), last].join('\n\n'),
    route_id:D().ROUTE[item.kind]});
  if (p.decision === 'approved') D().notifyPersonal(ctx, data, event, actedBy, item, before);
}

// Request rules stored on the records: status fields agree, one pending request per item, an allowed reason with any required document,
// and the per-term limit counted over requests that are not withdrawn.
function validate(ctx, data) {
  const nowMs = c.now(ctx), pending = new Set(), used = new Map();
  for (const e of data.extensions) {
    const what = 'Extension ' + e.extension_id, rules = c.course(data, e.course_id).syllabus.extension_rules, set = k => e[k] !== null;
    const shape = {pending:[], approved:['decided_at', 'decided_due_at', 'override_id'], denied:['decided_at'], withdrawn:['withdrawn_at']}[e.status];
    for (const k of ['decided_at', 'decided_due_at', 'decided_available_until', 'override_id', 'withdrawn_at']) {
      if (shape.includes(k) !== set(k) && !(k === 'decided_available_until' && e.status === 'approved')) c.fail('invalid_seed', what + ' is ' + e.status + ' but ' + k + (set(k) ? ' is set.' : ' is missing.'));
    }
    for (const k of ['decided_at', 'withdrawn_at']) if (set(k) && (c.parse(e[k]) < c.parse(e.requested_at) || c.parse(e[k]) > nowMs)) c.fail('invalid_seed', what + ': ' + k + ' is before the request or after the clock.');
    if (e.status === 'approved' && !data.overrides.some(o => o.override_id === e.override_id && o.extension_id === e.extension_id && o.source === 'extension')) c.fail('invalid_seed', what + ' names an override that is not its own.');
    if (e.decision_note !== null && e.status !== 'approved' && e.status !== 'denied') c.fail('invalid_seed', what + ' has a decision note but no decision.');
    if (!rules.allowed_reasons.includes(e.reason)) c.fail('invalid_seed', what + ' gives a reason its course does not allow.');
    if (rules.documentation_required.includes(e.reason) && !e.documents.length) c.fail('invalid_seed', what + ' lacks the document its reason requires.');
    if (e.status === 'pending') {
      if (pending.has(e.item_id)) c.fail('invalid_seed', 'Item ' + e.item_id + ' has more than one pending extension request.');
      pending.add(e.item_id);
    }
    if (e.status !== 'withdrawn') used.set(e.course_id, (used.get(e.course_id) || 0) + 1);
  }
  for (const [courseId, n] of used) if (n > c.course(data, courseId).syllabus.extension_rules.per_term_limit) c.fail('invalid_seed', 'Course ' + courseId + ' has more extension requests than its per-term limit.');
}

module.exports = {
  ops:{'extensions.list':list, 'extensions.create':create, 'extensions.withdraw':withdraw},
  events:{'extension.decided':decided},
  validate
};
