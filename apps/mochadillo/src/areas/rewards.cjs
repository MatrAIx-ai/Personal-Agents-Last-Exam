'use strict';
// Area: points, rewards and credits (DESIGN.md sections 4.3, 4.4, 5 and 6). Reads take expiry from the clock without
// writing; the ledger also shows the expired entries the next write or event will store (time-rules.cjs settle).
const c = require('../common.cjs');
const points = require('../engines/points.cjs');
const rewards = require('../engines/rewards.cjs');

const desc = (a, b) => (a < b ? 1 : a > b ? -1 : 0);

function creditView(data, cr, now) {
  return {credit_id:cr.credit_id, item_id:cr.item_id, name:c.itemName(data, cr.item_id), size:cr.size, options:c.optionLines(data, cr.options),
    issued_at:cr.issued_at, expires_at:cr.expires_at, credit_status:rewards.creditState(cr, now),
    from:{order_id:cr.from.order_id, line_id:cr.from.line_id, report_id:cr.from.report_id}, used_in:cr.used_in && {order_id:cr.used_in.order_id, line_id:cr.used_in.line_id}};
}
// The window open now or the next one: used, available (open and eligible), not_eligible (reason says what is missing),
// or upcoming (a future window for a member; a points-earning purchase may still come before it opens).
function birthdayState(s) {
  if (s.used) return 'used';
  if (s.open) return s.eligible ? 'available' : 'not_eligible';
  return s.member ? 'upcoming' : 'not_eligible';
}

function get(ctx, data) {
  const now = c.now(ctx), {available} = points.balance(data, now), s = rewards.birthdayStatus(data, now);
  return {balance:available, deficit:data.deficit, expiring:points.expiring(data, now),
    tiers:data.program.tiers.map(t => ({tier:t.tier, kind:t.kind, cap_cents:t.cap_cents, categories:t.categories.slice(), affordable:available >= t.tier})),
    birthday:{date:data.profile.birthday, window_from:s.from, window_until:s.until, birthday_status:birthdayState(s), reason:s.reason && 'Needs ' + s.reason + '.'},
    credits:data.credits.filter(cr => rewards.creditState(cr, now) === 'available').map(cr => creditView(data, cr, now))};
}

// Lots and ledger as the next write would find them after storing the points expiries due now (on copies).
function settledLoyalty(data, now) {
  if (!data.lots.some(l => l.remaining > 0 && c.parse(l.expires_at) <= now)) return data;
  const copy = {lots:structuredClone(data.lots), ledger:data.ledger.slice(), sequences:{...data.sequences}, deficit:data.deficit};
  points.expire(copy, now);
  return copy;
}
function ledger(ctx, data, args) {
  const now = c.now(ctx), view = settledLoyalty(data, now), kinds = args.kinds ? new Set(args.kinds) : null;
  const expiry = new Map(view.lots.map(l => [l.lot_id, l.expires_at]));
  const rows = view.ledger.filter(e => {
    const day = c.localDate(e.posted_at);
    return (!args.from || day >= args.from) && (!args.to || day <= args.to) && (!kinds || kinds.has(e.kind));
  }).sort((a, b) => c.parse(b.posted_at) - c.parse(a.posted_at) || desc(a.entry_id, b.entry_id));
  return {entries:rows.slice(0, args.limit || 50).map(e => ({entry_id:e.entry_id, posted_at:e.posted_at, kind:e.kind, points:e.points, ref:e.ref,
    lots:e.lots.map(([lotId, n]) => ({lot_id:lotId, points:n, expires_at:expiry.get(lotId)}))})), matched:rows.length};
}

// Positive: a new lot dated at the event (no deficit repayment); negative: taken oldest first, a shortfall becoming deficit.
// Adjustments have no record of their own: the ledger entry and the top-level history entry carry the adjustment ID.
function adjusted(ctx, data, p, actedBy) {
  const prior = data.ledger.find(e => e.ref === p.adjustment_id);
  if (prior) c.fail('duplicate_adjustment', 'Adjustment ' + p.adjustment_id + ' was already applied at ' + c.clock(prior.posted_at) + ' on ' + c.longDate(prior.posted_at) + '.');
  if (!Number.isInteger(p.points) || p.points === 0 || Math.abs(p.points) > 5000) {
    c.fail('invalid_points', 'A points adjustment is a whole number from -5000 to 5000 other than 0; ' + p.adjustment_id + ' has ' + p.points + '.');
  }
  const at = c.nowIso(ctx);
  points.adjust(data, {points:p.points, ref:p.adjustment_id}, at);
  c.record(data, at, 'points_adjusted', actedBy, {adjustment_id:p.adjustment_id, points:p.points, reason:p.reason});
  c.raiseMark(data, p.adjustment_id);
}

module.exports = {tools:{'rewards.get':get, 'rewards.ledger':ledger}, events:{'points.adjusted':adjusted}, views:{creditView}};
