'use strict';
// Shared helpers: clock, period status in the agency's time zone, lookups, validation of a comment, tracking numbers.
const crypto = require('node:crypto');
const {fail, copy, references} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const APP = require('../app.json').app_id;
const PREFIX = APP + '.';

const parse = value => Date.parse(value);
function now(ctx) {const t = Date.parse(ctx.virtual_now); if (!Number.isFinite(t)) fail('invalid_time', 'The run clock is not a valid time.'); return t;}
const iso = ms => new Date(ms).toISOString().replace(/\.000Z$/, 'Z');
const days = n => n * 86400000;
const local = (value, tz) => new Intl.DateTimeFormat('en-US', {timeZone:tz, month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'}).format(new Date(value));
const dayIn = (value, tz) => {const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:tz, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(value)).map(x => [x.type, x.value])); return p.year + '-' + p.month + '-' + p.day;};
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const short = value => sha256(value).slice(0, 16);

function byId(list, key, id, what) {const item = list.find(x => x[key] === id); if (!item) fail('not_found', what + ' ' + id + ' does not exist.'); return item;}
const agency = (data, id) => byId(data.agencies, 'agency_id', id, 'Agency');
const docket = (data, id) => {const d = data.dockets.find(x => x.docket_id === id); if (!d) fail('unknown_docket', 'Docket ' + id + ' does not exist.'); return d;};
const document = (data, id) => byId(data.documents, 'document_id', id, 'Document');
const draft = (data, id) => byId(data.drafts, 'draft_id', id, 'Draft');
const comment = (data, id) => byId(data.comments, 'comment_id', id, 'Comment');
function allIds(data) {
  const ids = [];
  for (const [list, key] of [[data.agencies, 'agency_id'], [data.dockets, 'docket_id'], [data.documents, 'document_id'], [data.drafts, 'draft_id'], [data.comments, 'comment_id']]) for (const x of list) ids.push(x[key]);
  return ids;
}
// IDs the App issues are never reused: a new draft takes the number after the highest one ever issued, counting the drafts
// still open and the drafts that submitted comments consumed (a comment keeps its draft_id), so a page that still shows a
// consumed draft can never name a newer one by accident.
function nextId(data, prefix) {
  const issued = [...allIds(data), ...data.comments.map(x => x.draft_id)].filter(id => typeof id === 'string' && id.startsWith(prefix + '-')).map(id => Number(id.slice(prefix.length + 1))).filter(Number.isFinite);
  return prefix + '-' + (Math.max(0, ...issued) + 1);
}
function stamp(ctx, record, idKey, action, detail = null) {
  if (now(ctx) < parse(record.updated_at)) fail('invalid_time', 'The run clock must not precede the last record update.');
  record.updated_at = ctx.virtual_now;
  record.history.push(detail === null ? {at:ctx.virtual_now, action} : {at:ctx.virtual_now, action, detail});
  log(ctx, PREFIX + action, {record_id:record[idKey]});
}

// ---- comment periods: open, extended or closed by the clock, shown in the agency's time zone ----
const periodStatus = (d, nowMs) => nowMs > parse(d.closes_at) ? 'closed' : d.extended_from !== null ? 'extended' : 'open';
const daysLeft = (d, nowMs) => nowMs > parse(d.closes_at) ? null : Math.ceil((parse(d.closes_at) - nowMs) / days(1));
const closesLocal = (data, d) => local(d.closes_at, agency(data, d.agency_id).timezone);
const closedText = (data, d) => 'The comment period for ' + d.docket_id + ' closed on ' + closesLocal(data, d) + '.';
const closingSoon = (data, d, nowMs) => periodStatus(d, nowMs) !== 'closed' && daysLeft(d, nowMs) <= data.settings.closing_soon_days;

// ---- validation shared by validate, draft and submit ----
const ORGANIZATION_REQUIRED = 'A submission from an organization needs the organization\'s name; leave the organization out to submit as an individual.';   // the comment form (gui/src/pages.js) says the same sentence
function problems(data, d, {text, submitter, supplemental}, nowMs, {except = null} = {}) {
  const out = [], n = (text || '').trim().length, s = data.settings;
  const chars = k => k + (k === 1 ? ' character' : ' characters'), are = k => k + (k === 1 ? ' is' : ' are');
  if (n < s.min_comment_chars) out.push({code:'too_short', message:'The comment has ' + chars(n) + '; at least ' + are(s.min_comment_chars) + ' required.'});
  if (n > s.max_comment_chars) out.push({code:'too_long', message:'The comment has ' + chars(n) + '; at most ' + are(s.max_comment_chars) + ' allowed.'});
  if (submitter.kind === 'named' && !(submitter.name && submitter.name.trim())) out.push({code:'name_required', message:'A named submission needs the submitter\'s name; choose anonymous to leave it off the public record.'});
  // An organization is optional (null). One that is given must have a name in it: a string of spaces is not a name.
  if (submitter.kind === 'named' && typeof submitter.organization === 'string' && !submitter.organization.trim()) out.push({code:'organization_required', message:ORGANIZATION_REQUIRED});
  if (periodStatus(d, nowMs) === 'closed') out.push({code:'period_closed', message:closedText(data, d)});
  const mine = data.comments.filter(c => c.docket_id === d.docket_id && c.comment_id !== except);
  if (mine.length && !supplemental) out.push({code:'possible_duplicate', message:'You already submitted ' + mine.map(c => c.comment_id).join(', ') + ' on ' + d.docket_id + '. Mark this one supplemental to add to it; it is then labeled as a supplemental comment.'});
  return out;
}
// Tracking numbers look like the platform's (three groups of lowercase letters and digits); comment IDs continue the
// docket's own numbering (<docket>-NNNN), the next number after its documents and the submissions already counted.
// The comment's own ID is part of the hash: two comments with the same text on one docket at one clock time get different numbers.
function tracking(d, text, at, commentId = '') {
  const h = crypto.createHash('sha256').update(d.docket_id + '|' + text + '|' + at + (commentId ? '|' + commentId : '')).digest(), A = '0123456789abcdefghijklmnopqrstuvwxyz', ch = i => A[h[i] % 36];
  return ch(0) + ch(1) + ch(2) + '-' + ch(3) + ch(4) + ch(5) + ch(6) + '-' + ch(7) + ch(8) + ch(9) + ch(10);
}
function commentId(data, d) {
  const ids = new Set(allIds(data)), docs = data.documents.filter(x => x.docket_id === d.docket_id).length;
  const numbered = [...data.documents, ...data.comments].filter(x => x.docket_id === d.docket_id).map(x => Number((x.document_id || x.comment_id).slice(d.docket_id.length + 1))).filter(Number.isFinite);
  let n = Math.max(docs + d.public_comment_count, ...numbered) + 1;
  while (ids.has(d.docket_id + '-' + String(n).padStart(4, '0'))) n++;
  return d.docket_id + '-' + String(n).padStart(4, '0');
}
const file = (filename, mime_type, buffer) => ({filename, mime_type, base64:buffer.toString('base64'), sha256:sha256(buffer)});

module.exports = {APP, PREFIX, fail, copy, references, log, parse, now, iso, days, local, dayIn, sha256, short, byId, agency, docket, document, draft, comment, allIds, nextId, stamp,
  periodStatus, daysLeft, closesLocal, closedText, closingSoon, problems, tracking, commentId, file};
