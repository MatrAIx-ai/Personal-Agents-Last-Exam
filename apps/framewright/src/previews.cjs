'use strict';
// Previews: what the customer was shown before a money step (checkout, a change to an order, a return), and the checks
// every confirm step makes against it. A preview is state of the run: a reset clears them all.
const crypto = require('node:crypto');
const c = require('./common.cjs');
const {fail} = c;
const KIND = {checkout:'checkout', order_change:'order change', return:'return'};
const fingerprint = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const expired = (ctx, p) => c.now(ctx) > c.parse(p.expires_at);

function view(ctx, data, p) {
  return {id:p.preview_id, preview_id:p.preview_id, kind:p.kind, created_at:p.created_at, expires_at:p.expires_at, expires_label:(expired(ctx, p) ? 'Expired ' : 'Valid until ') + c.momentLabel(data, p.expires_at),
    approval_required:data.settings.require_user_confirmation && p.gated && !p.approved, approved:p.approved, amount_cents:p.amount_cents, order_id:p.order_id, ...c.copy(p.shown)};
}
// figures is everything the amounts depend on; shown is what the customer sees. gated says whether the confirm step
// waits for the user's approval when the store asks for it.
function create(ctx, data, kind, figures, shown, fields) {
  const p = {preview_id:c.nextNumber(data.previews, 'preview_id', 'prev'), kind, created_at:ctx.virtual_now, expires_at:c.later(ctx.virtual_now, data.settings.preview_ttl_minutes * 60000), used_at:null, approved:false, gated:true,
    fingerprint:fingerprint(figures), amount_cents:0, payment_method_id:null, order_id:null, line_id:null, change:null, return_kind:null, prescription_id:null, reason:null, shown, ...fields};
  data.previews.push(p);
  c.log(ctx, c.PREFIX + 'preview_created', {record_id:p.preview_id, kind, amount_cents:p.amount_cents});
  return p;
}
// The preview a confirm step names, if it exists, is of the right kind and was not used yet.
function find(data, id, kind) {
  const p = data.previews.find(x => x.preview_id === id);
  if (!p || p.kind !== kind) fail('not_found', 'There is no ' + KIND[kind] + ' preview ' + id + '.');
  if (p.used_at !== null) fail('preview_used', 'Preview ' + id + ' was already used. Make a new preview. Nothing was changed.');
  return p;
}
// figuresNow is the same figures made again now; current says the present amount in words, for the message.
function check(ctx, data, p, figuresNow, current) {
  if (expired(ctx, p)) fail('preview_stale', 'Preview ' + p.preview_id + ' expired at ' + c.momentLabel(data, p.expires_at) + '. ' + current + ' Make a new preview. Nothing was changed.');
  if (fingerprint(figuresNow) !== p.fingerprint) fail('preview_stale', 'A price, a stock state or the insurance benefit changed after preview ' + p.preview_id + ' was made. ' + current + ' Make a new preview. Nothing was changed.');
  if (p.gated && data.settings.require_user_confirmation && !p.approved) fail('approval_required', 'The user has to confirm preview ' + p.preview_id + ' before this step. Nothing was changed.');
}
function use(ctx, p) {p.used_at = ctx.virtual_now;}
// The previews of one kind that could still be confirmed, newest first.
const live = (ctx, data, kind, test = () => true) => data.previews.filter(p => p.kind === kind && p.used_at === null && !expired(ctx, p) && test(p)).reverse();
module.exports = {create, find, check, use, view, live, expired, fingerprint};
