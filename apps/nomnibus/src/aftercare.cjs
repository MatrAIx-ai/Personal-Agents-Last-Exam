'use strict';
// Reports, ratings and support decisions (W6, DESIGN §8): orders.report, ratings.set and the event report.decided.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const notices = require('./notices.cjs');
const v = require('./views.cjs');

const ops = {
  // Delivered orders only, until 17:00 on the next business day; each line once; remake only before 12:45 on the delivery day.
  'orders.report'(ctx, data, args, by) {
    const nowMs = c.now(ctx), at = c.isoLocal(nowMs), o = c.find(data.orders, 'order_id', args.id);
    if (!o) c.fail('not_found', 'Order ' + String(args.id).slice(0, 100) + ' does not exist.');
    if (o.status !== 'delivered') c.fail('not_delivered', 'Order ' + o.order_id + ' is ' + o.status + ', not delivered.');
    const closes = c.toInstant(cal.nextBusinessDay(data, o.date), '17:00');
    if (nowMs >= closes) c.fail('report_window_closed', 'Reports for ' + o.order_id + ' closed at ' + c.isoLocal(closes) + '.');
    const ids = args.line_ids;
    if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !o.lines.some(l => l.line_id === id))) {
      c.fail('invalid_lines', 'line_ids must be distinct lines of ' + o.order_id + ' (' + o.lines.map(l => l.line_id).join(', ') + ').');
    }
    const done = ids.find(id => data.reports.some(r => r.line_ids.includes(id)));
    if (done) c.fail('already_reported', 'Line ' + done + ' is already reported.');
    if (args.request === 'remake' && nowMs >= c.toInstant(o.date, '12:45')) c.fail('remake_too_late', 'A remake can be asked only before 12:45 on ' + c.longDate(o.date) + '.');
    const id = c.nextId('rpt', data.reports.map(r => r.report_id));
    const report = {report_id:id, order_id:o.order_id, line_ids:[...ids], kind:args.kind, request:args.request, note:args.note === undefined ? null : args.note,
      submitted_at:at, by:c.copy(by), decision:null};
    data.reports.push(report);
    return {id, report:v.reportView(data, report)};
  },
  // A delivered line, 1-5 stars, before delivered_at + 14 days; a new rating moves the old one into previous.
  'ratings.set'(ctx, data, args, by) {
    const nowMs = c.now(ctx), at = c.isoLocal(nowMs), found = v.lineOf(data, args.id);
    if (!found) c.fail('not_found', 'Line ' + String(args.id).slice(0, 100) + ' does not exist.');
    const {order, line} = found;
    if (order.status !== 'delivered' || !order.lines.includes(line)) c.fail('not_delivered', 'Line ' + line.line_id + ' was not delivered.');
    if (nowMs >= c.parse(order.delivered_at) + 14 * c.DAY) c.fail('rating_window_closed', 'Ratings for ' + line.line_id + ' closed 14 days after delivery.');
    if (!Number.isInteger(args.stars) || args.stars < 1 || args.stars > 5) c.fail('invalid_rating', 'Stars must be a whole number from 1 to 5.');
    let rating = c.find(data.ratings, 'line_id', line.line_id);
    if (rating) {
      rating.previous.push({stars:rating.stars, rated_at:rating.rated_at, by:rating.by});
      if (rating.previous.length > 50) rating.previous.shift();
      Object.assign(rating, {stars:args.stars, rated_at:at, by:c.copy(by)});
    } else {
      rating = {rating_id:c.nextId('rtg', data.ratings.map(r => r.rating_id)), line_id:line.line_id, stars:args.stars, rated_at:at, by:c.copy(by), previous:[]};
      data.ratings.push(rating);
    }
    return {id:rating.rating_id, rating:v.ratingView(data, rating)};
  }
};

// Support's decision (DESIGN §8). refunded: her share min(amount, personal) goes back to the card first (up to the charge's net),
// then as released credit; the rest returns to the company. credited: added to her balance. remade, declined: no money.
function reportDecided(ctx, data, p, by, event) {
  const r = c.find(data.reports, 'report_id', p.report_id);
  if (!r || r.decision) c.fail('not_pending', 'Report ' + p.report_id + (r ? ' is already decided.' : ' does not exist.'));
  if ((p.refund_cents !== undefined && p.decision !== 'refunded') || (p.credit_cents !== undefined && p.decision !== 'credited')) {
    c.fail('invalid_event', 'refund_cents goes with refunded and credit_cents with credited.');
  }
  const amount = p.decision === 'refunded' ? p.refund_cents : p.decision === 'credited' ? p.credit_cents : 0;
  if (amount === undefined) c.fail('invalid_event', 'A ' + p.decision + ' decision needs its amount (' + (p.decision === 'refunded' ? 'refund_cents' : 'credit_cents') + ').');
  const o = c.find(data.orders, 'order_id', r.order_id), lines = [...o.lines, ...(o.previous ? o.previous.lines : [])];
  const total = r.line_ids.reduce((s, id) => s + lines.find(l => l.line_id === id).price_cents, 0);
  if (amount > total) c.fail('amount_too_high', c.dollars(amount) + ' is above the reported lines\' total of ' + c.dollars(total) + '.');
  const at = c.isoLocal(c.now(ctx));
  r.decision = {kind:p.decision, amount_cents:amount, note:p.note === undefined ? null : p.note, at, event_id:event.event_id};
  if (p.decision === 'refunded') {
    const share = Math.min(amount, o.total_cents - o.subsidy_cents), ch = o.charge_id ? c.find(data.charges, 'charge_id', o.charge_id) : null;
    const card = ch ? Math.min(share, ch.amount_cents - ch.refunded_cents) : 0, credit = Math.min(share - card, o.credit_cents);
    if (card > 0) ch.refunded_cents += card;
    if (credit > 0) o.credit_cents -= credit;
    if (card > 0 || credit > 0) c.record(o, at, 'refunded', by, r.report_id + ': card ' + c.dollars(card) + ', credit ' + c.dollars(credit));
  }
  notices.add(data, 'report_decided', at, event.event_id, o.order_id, {report_id:r.report_id, order_id:o.order_id, decision:p.decision, amount_cents:amount});
}

module.exports = {ops, events:{'report.decided':reportDecided}};
