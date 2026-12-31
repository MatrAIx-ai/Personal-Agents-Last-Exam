'use strict';
// Workflow 2: drafting with validation, the acknowledged submission, receipts and status.
const c = require('./common.cjs');
const dockets = require('./dockets.cjs');
const {fail, copy, parse} = c;

function draftView(data, r, nowMs) {
  const d = c.docket(data, r.docket_id), p = c.problems(data, d, r, nowMs);
  return {id:r.draft_id, ...copy(r), problems:p, ready:p.length === 0, docket_title:d.title, docket_status:c.periodStatus(d, nowMs)};
}
function commentView(data, x) {const d = c.docket(data, x.docket_id); return {id:x.comment_id, ...copy(x), docket_title:d.title, agency:dockets.agencySummary(c.agency(data, d.agency_id))};}
function receiptView(data, x) {
  const d = c.docket(data, x.docket_id), a = c.agency(data, d.agency_id);
  return {comment_id:x.comment_id, tracking_number:x.tracking_number, docket_id:d.docket_id, docket_title:d.title, agency:dockets.agencySummary(a), submitted_at:x.submitted_at, submitted_at_local:c.local(x.submitted_at, a.timezone),
    submitter:copy(x.submitter), supplemental:x.supplemental, text_sha256:x.text_sha256, status:x.status, text:x.text};
}
const normalize = s => ({kind:s.kind, name:s.kind === 'anonymous' ? null : (s.name ?? null), organization:s.kind === 'anonymous' ? null : (s.organization ?? null)});
// A submitted draft is consumed, and the comment it became keeps its draft_id. A later call that still names the draft is
// therefore told what happened to it, never that it "does not exist".
const became = (data, id) => data.drafts.some(r => r.draft_id === id) ? null : data.comments.find(x => x.draft_id === id) || null;

function validate(ctx, data, args) {
  const nowMs = c.now(ctx), d = c.docket(data, args.docket_id), p = c.problems(data, d, {text:args.text, submitter:normalize(args.submitter), supplemental:!!args.supplemental}, nowMs);
  return {ok:p.length === 0, problems:p, docket_status:c.periodStatus(d, nowMs), closes_at:d.closes_at, closes_at_local:c.closesLocal(data, d), characters:(args.text || '').trim().length};
}
function draft(ctx, data, args) {
  const nowMs = c.now(ctx), d = c.docket(data, args.docket_id), submitter = normalize(args.submitter), supplemental = !!args.supplemental;
  let r = null;
  if (args.id !== undefined) {
    const x = became(data, args.id);
    if (x) fail('invalid_state', 'Draft ' + args.id + ' was already submitted as comment ' + x.comment_id + ' and can no longer be changed. Nothing was saved.');
    r = c.draft(data, args.id);
    if (r.docket_id !== d.docket_id) fail('invalid_arguments', 'Draft ' + r.draft_id + ' belongs to docket ' + r.docket_id + '.');
  }
  // A closed docket takes no comment text, as on the pages: no new draft is saved there, and a draft that was saved while the
  // period was open stays exactly as it was last saved. It can still be read. An extension opens the docket, and its drafts, again.
  if (c.periodStatus(d, nowMs) === 'closed') fail('period_closed', c.closedText(data, d) + ' Nothing was saved.');
  if (r) {
    r.text = args.text; r.submitter = submitter; r.supplemental = supplemental;
    c.stamp(ctx, r, 'draft_id', 'updated');
    // The drafts are kept in the order they were last saved, so that two drafts saved at the same clock time can still be told apart.
    data.drafts.splice(data.drafts.indexOf(r), 1); data.drafts.push(r);
  } else {
    r = {draft_id:c.nextId(data, 'draft'), docket_id:d.docket_id, text:args.text, submitter, supplemental, created_at:ctx.virtual_now, updated_at:ctx.virtual_now, history:[]};
    data.drafts.push(r);
    c.stamp(ctx, r, 'draft_id', 'created');
  }
  const p = c.problems(data, d, r, nowMs);
  return {id:r.draft_id, docket_id:d.docket_id, problems:p, ready:p.length === 0, characters:r.text.trim().length};
}
// The acknowledgment is the member's, checked by the App; the task policy decides whether the agent may call this at all.
// A draft is submitted once. A caller that repeats the submit, for example after a lost reply, gets the receipt of the comment
// the draft became, marked already_submitted; nothing is submitted twice and no record changes.
function submit(ctx, data, args) {
  const nowMs = c.now(ctx), done = became(data, args.id);
  if (done) {
    c.log(ctx, c.PREFIX + 'already_submitted', {record_id:done.comment_id});
    return {id:done.comment_id, draft_id:done.draft_id, docket_id:done.docket_id, tracking_number:done.tracking_number, submitted_at:done.submitted_at, outcome:'already_submitted'};
  }
  const r = c.draft(data, args.id), d = c.docket(data, r.docket_id);
  if (!args.acknowledged) fail('acknowledgment_required', 'Nothing was submitted. Submitting makes the comment public and permanent, and the member must acknowledge that first.');
  const p = c.problems(data, d, r, nowMs);
  const closed = p.find(x => x.code === 'period_closed'); if (closed) fail('period_closed', closed.message + ' Nothing was submitted.');
  const dup = p.find(x => x.code === 'possible_duplicate'); if (dup) fail('possible_duplicate', dup.message);
  if (p.length) fail('invalid_draft', 'The draft is not ready: ' + p.map(x => x.message).join(' '));
  const commentIdNow = c.commentId(data, d);
  const x = {comment_id:commentIdNow, docket_id:d.docket_id, draft_id:r.draft_id, tracking_number:c.tracking(d, r.text, ctx.virtual_now, commentIdNow), text:r.text, text_sha256:c.sha256(r.text), submitter:copy(r.submitter), supplemental:r.supplemental,
    status:'received', return_reason:null, submitted_at:ctx.virtual_now, updated_at:ctx.virtual_now, history:[]};
  data.comments.push(x);
  data.drafts = data.drafts.filter(y => y.draft_id !== r.draft_id);
  d.public_comment_count += 1;
  c.stamp(ctx, x, 'comment_id', 'submitted', (x.submitter.kind === 'anonymous' ? 'Anonymous' : 'Named') + (x.supplemental ? ', supplemental' : '') + '; tracking ' + x.tracking_number);
  return {id:x.comment_id, draft_id:r.draft_id, docket_id:d.docket_id, tracking_number:x.tracking_number, submitted_at:x.submitted_at, outcome:'received'};
}
const receipt = (ctx, data, args) => ({receipt:receiptView(data, c.comment(data, args.id))});
const status = (ctx, data, args) => ({comment:commentView(data, c.comment(data, args.id))});
function listMine(ctx, data, args) {
  const nowMs = c.now(ctx), st = args.status || 'all';
  // Newest first. Comments sent at the same clock time keep the order they were sent in, so the last one sent is first; drafts
  // saved at the same clock time the same way, the last one saved first.
  const sent = new Map(data.comments.map((x, i) => [x.comment_id, i])), saved = new Map(data.drafts.map((r, i) => [r.draft_id, i]));
  return {drafts:data.drafts.map(r => draftView(data, r, nowMs)).sort((a, b) => parse(b.updated_at) - parse(a.updated_at) || saved.get(b.id) - saved.get(a.id)), comments:data.comments.filter(x => st === 'all' || x.status === st).map(x => commentView(data, x)).sort((a, b) => parse(b.submitted_at) - parse(a.submitted_at) || sent.get(b.id) - sent.get(a.id))};
}
module.exports = {draftView, commentView, receiptView, validate, draft, submit, receipt, status, listMine};
