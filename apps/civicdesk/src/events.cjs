'use strict';
// Events Infra applies through env.apply_event. The handler reads the event's time as now (Core sets ctx.virtual_now to it).
const c = require('./common.cjs');
const {fail, parse} = c;
const HANDLERS = {
  'docket.period_extended'(ctx, data, p) {
    const d = c.docket(data, p.docket_id);
    if (parse(p.new_closes_at) <= parse(d.closes_at)) fail('invalid_event', 'An extension must move the closing of ' + d.docket_id + ' later than ' + d.closes_at + '.');
    if (parse(p.new_closes_at) <= c.now(ctx)) fail('invalid_event', 'The new closing instant is already in the past.');
    d.extended_from = d.extended_from ?? d.closes_at; d.closes_at = p.new_closes_at;
    c.stamp(ctx, d, 'docket_id', 'period_extended', 'Now closes ' + c.closesLocal(data, d) + (p.reason ? '; ' + p.reason : ''));
  },
  'docket.correction_published'(ctx, data, p) {
    const d = c.docket(data, p.docket_id);
    d.corrections.push({at:ctx.virtual_now, text:p.text});
    c.stamp(ctx, d, 'docket_id', 'correction_published', p.text.slice(0, 200));
  },
  'comment.status_changed'(ctx, data, p) {
    if (p.status === 'returned' && !p.reason) fail('invalid_event', 'A returned comment needs the agency\'s reason.');
    const x = data.comments.find(k => k.comment_id === p.comment_id);
    if (!x) return unheld(data, p.comment_id);
    if (x.status !== 'received') fail('invalid_event', 'Comment ' + x.comment_id + ' is already ' + x.status + '.');
    x.status = p.status; x.return_reason = p.status === 'returned' ? p.reason : null;
    c.stamp(ctx, x, 'comment_id', p.status, p.reason || null);
  }
};
// An agency acts only on a comment it holds. A task schedule is written before the run and may name the comment the member was
// expected to submit. Only that case is skipped: an ID in the numbering of a docket that exists (<docket>-NNNN) and that no
// record in the account carries. The event then changes nothing, so the schedule does not depend on what the agent did and the
// run goes on to its next session. Any other ID is a mistake in the event and is refused: another kind of record (a document,
// a draft, a docket, an agency), or an ID in no docket's numbering.
const OTHER_RECORDS = [['documents', 'document_id', 'a document'], ['drafts', 'draft_id', 'a draft'], ['dockets', 'docket_id', 'a docket'], ['agencies', 'agency_id', 'an agency']];
function unheld(data, id) {
  const other = OTHER_RECORDS.find(([list, key]) => data[list].some(k => k[key] === id));
  if (other) fail('invalid_event', id + ' is ' + other[2] + ', not a submitted comment.');
  if (!data.dockets.some(d => id.startsWith(d.docket_id + '-') && /^\d{4,}$/.test(id.slice(d.docket_id.length + 1)))) fail('invalid_event', 'Comment ' + id + ' is in no docket\'s numbering: a comment ID is the ID of a docket that exists, a hyphen and a number of four or more digits.');
  return {comment_id:id, reason:'no such comment'};
}
// A handler returns nothing when it applied the event, or the details of a skip. A skipped event is logged as skipped only,
// never also as applied, so a log reader can tell the two apart.
function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) fail('invalid_event', 'Unsupported operation.');
  const skipped = handler(ctx, data, event.payload);
  c.log(ctx, c.PREFIX + (skipped ? 'event_skipped' : 'event_applied'), {event_id:event.event_id, operation:event.operation, ...(skipped || {})});
  return data;
}
module.exports = {applyEvent};
