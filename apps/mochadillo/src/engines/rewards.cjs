'use strict';
// Tier rewards, credits, the birthday reward and the one-discount-per-line plan (DESIGN.md section 4.4).
const zone = require('../zone.cjs');
const {fail} = require('../errors.cjs');
const {usd} = require('../money.cjs');
const catalog = require('./catalog.cjs');
const points = require('./points.cjs');
const offers = require('./offers.cjs');

const ms = value => zone.parse(value);
const tierRule = (data, tier) => data.program.tiers.find(t => t.tier === Number(tier)) || null;
// A category as the menu names it ("Coolers and lemonade"); the code only when the menu lists no name for it.
const categoryName = (data, k) => ((data.menu.categories || []).find(x => x.category === k) || {name:k}).name;

// addon (50): one unit's option charges up to its cap; the other tiers: one unit of an item in their categories up to
// the cap. The excess is paid.
function rewardCents(data, tier, line, date) {
  const rule = tierRule(data, tier), it = catalog.item(data, line.item_id), name = it ? it.name : line.item_id;
  if (!rule) fail('reward_not_eligible', 'There is no ' + tier + '-point reward; the tiers are ' + data.program.tiers.map(t => t.tier).join(', ') + '.');
  if (rule.kind === 'addon') {
    const extra = catalog.optionCents(data, line, date);
    if (extra <= 0) fail('reward_not_eligible', 'The ' + rule.tier + '-point reward covers add-on charges, and the ' + name + ' line has none.');
    return Math.min(rule.cap_cents, extra);
  }
  if (!it || !rule.categories.includes(it.category)) {
    fail('reward_not_eligible', 'The ' + rule.tier + '-point reward covers ' + rule.categories.map(k => categoryName(data, k)).join(', ') + '; ' + name + ' is ' +
      (it ? 'in ' + categoryName(data, it.category) : 'not on the menu') + '.');
  }
  return Math.min(rule.cap_cents, line.unit_cents);
}

// A credit is valid for program.credit_days local days after issue (same wall time); expired when now >= expires_at.
function creditExpiry(data, issuedAt) {
  const p = zone.parts(issuedAt), pad = n => String(n).padStart(2, '0');
  return zone.iso(zone.atLocal(zone.addDays(zone.localDate(issuedAt), data.program.credit_days), pad(p.hh) + ':' + pad(p.mm) + ':' + pad(p.ss)));
}
function creditState(credit, now) {
  if (credit.status !== 'available') return credit.status;
  return ms(now) >= ms(credit.expires_at) ? 'expired' : 'available';
}
// Covers one unit of the same item_id in full.
function creditCents(data, creditId, line, now) {
  const c = data.credits.find(x => x.credit_id === creditId);
  if (!c) fail('not_found', 'There is no credit ' + creditId + '.');
  const state = creditState(c, now);
  if (state === 'used') fail('reward_not_available', 'Credit ' + creditId + ' was already used on order ' + (c.used_in ? c.used_in.order_id : 'unknown') + '.');
  if (state === 'expired') fail('reward_not_available', 'Credit ' + creditId + ' expired at ' + zone.clock(c.expires_at) + ' on ' + zone.longDate(c.expires_at) + '.');
  if (c.item_id !== line.item_id) {
    fail('reward_not_eligible', 'Credit ' + creditId + ' is for ' + catalog.refName(data, c.item_id) + ', not ' + catalog.refName(data, line.item_id) + '.');
  }
  return line.unit_cents;
}

// The birthday window of a year: 00:00 on the birthday to 23:59:59 on the last of program.birthday.days days (inclusive).
function birthdayWindowOf(data, year) {
  const start = year + '-' + data.profile.birthday, end = zone.addDays(start, data.program.birthday.days - 1);
  return {year, ref:'birthday-' + year, start, from:zone.atLocal(start, '00:00'), until:zone.endOfDay(end)};
}
// The window open now or the next one.
function birthdayWindow(data, now) {
  const t = ms(now), w = birthdayWindowOf(data, zone.parts(t).y);
  return t > w.until ? birthdayWindowOf(data, w.year + 1) : w;
}
// Eligible when member_since is at least member_days before the window start and an order with earned points (not
// fully cancelled) or a points-earning scanned purchase falls in the lookback_days before it; once per window: used
// while a line carrying it stays open on an order not cancelled.
function birthdayStatus(data, now) {
  const t = ms(now), w = birthdayWindow(data, t), b = data.program.birthday, since = zone.addDays(w.start, -b.lookback_days);
  const inLookback = at => { const d = zone.localDate(at); return d >= since && d < w.start; };
  const member = data.profile.member_since <= zone.addDays(w.start, -b.member_days);
  const earning = data.orders.some(o => o.status !== 'cancelled' && o.points.earned > 0 && inLookback(o.placed_at)) ||
    data.purchases.some(p => p.status === 'posted' && p.scanned && p.points > 0 && inLookback(p.at));
  const used = data.orders.some(o => o.status !== 'cancelled' &&
    o.lines.some(l => l.discount && l.discount.kind === 'birthday' && l.discount.ref === w.ref && l.cancelled_qty < l.qty));
  const open = t >= w.from && t <= w.until;
  let reason = null;
  if (!member) reason = 'a member for at least ' + b.member_days + ' days before ' + w.start;
  else if (!earning) reason = 'a points-earning purchase between ' + since + ' and ' + zone.addDays(w.start, -1);
  return {year:w.year, ref:w.ref, from:zone.iso(w.from), until:zone.iso(w.until), open, member, earning, eligible:member && earning, used,
    available:open && member && earning && !used, reason};
}
// One item up to program.birthday.cap_cents, inside the window, when eligible and unused.
function birthdayCents(data, line, now) {
  const s = birthdayStatus(data, now), b = data.program.birthday;
  if (!s.open) fail('reward_not_available', 'The birthday reward can be used from ' + zone.clock(s.from) + ' on ' + zone.longDate(s.from) + ' to ' + zone.clock(s.until) + ' on ' + zone.longDate(s.until) + '.');
  if (s.reason) fail('reward_not_available', 'The ' + s.year + ' birthday reward needs ' + s.reason + '.');
  if (s.used) fail('reward_not_available', 'The ' + s.year + ' birthday reward was already used.');
  return {cents:Math.min(b.cap_cents, line.unit_cents), ref:s.ref};
}

// The discounts of a preview or placement, in check order: the offer (section 4.5), rewards, credits, the birthday
// reward. At most one discount per line (a second one is reward_not_eligible). `lines` are priced cart lines in cart
// order. With collect, refusals become issues [{code, line_id, message}] instead of being thrown.
function planDiscounts(data, {lines, store_id = null, offers:offerRequests = [], rewards = [], credits = [], birthday = null}, now, {collect = false} = {}) {
  const t = ms(now), date = zone.localDate(t), discounts = {}, issues = [];
  const position = id => { const i = lines.findIndex(l => l.line_id === id); return i < 0 ? lines.length : i; };
  const attempt = (lineId, fn) => {
    try { fn(); } catch (e) {
      if (!e.code || !collect) throw e;
      issues.push({code:e.code, line_id:lineId, message:e.message});
    }
  };
  const lineOf = id => lines.find(l => l.line_id === id) || fail('not_found', 'Line ' + id + ' is not in this order.');
  const claim = (line, discount) => {
    const had = discounts[line.line_id];
    if (had) fail('reward_not_eligible', 'Line ' + line.line_id + ' already has a ' + had.kind + ' discount; one reward per line.');
    discounts[line.line_id] = discount;
  };
  const taken = rewards.map(r => r.line_id).concat(credits.map(c => c.line_id), birthday ? [birthday.line_id] : []);
  let offer = null;
  attempt(offerRequests.length === 1 && offerRequests[0].line_id ? offerRequests[0].line_id : null, () => {
    offer = offers.checkUse(data, {offers:offerRequests, lines, store_id, taken}, t);
    if (offer && offer.line_id) claim(lineOf(offer.line_id), {kind:'offer', ref:offer.offer_id, cents:offer.cents, lots:[]});
  });
  const redeem = [];
  for (const r of rewards.slice().sort((a, b) => position(a.line_id) - position(b.line_id))) {
    attempt(r.line_id, () => {
      const line = lineOf(r.line_id), cents = rewardCents(data, r.tier, line, date);
      claim(line, {kind:'reward', ref:String(r.tier), cents, lots:[]});
      redeem.push({line_id:line.line_id, points:Number(r.tier)});
    });
  }
  const need = redeem.reduce((s, r) => s + r.points, 0);
  if (need > 0) {
    attempt(null, () => {
      const {available} = points.balance(data, t);
      if (need > available) fail('insufficient_points', 'These rewards need ' + need + ' points; ' + available + ' are available.');
    });
  }
  const seen = new Set();
  for (const c of credits) {
    attempt(c.line_id, () => {
      const line = lineOf(c.line_id);
      if (seen.has(c.credit_id)) fail('reward_not_available', 'Credit ' + c.credit_id + ' is named twice; it covers one unit once.');
      const cents = creditCents(data, c.credit_id, line, t);
      claim(line, {kind:'credit', ref:c.credit_id, cents, lots:[]});
      seen.add(c.credit_id);
    });
  }
  if (birthday) {
    attempt(birthday.line_id, () => {
      const line = lineOf(birthday.line_id), b = birthdayCents(data, line, t);
      claim(line, {kind:'birthday', ref:b.ref, cents:b.cents, lots:[]});
    });
  }
  return {discounts, offer, redeem, points_to_redeem:need, issues};
}
// Short text for a discount, e.g. in receipts and timelines.
function discountText(discount) {
  if (!discount) return '';
  const what = {reward:discount.ref + '-point reward', credit:'credit ' + discount.ref, birthday:'birthday reward', offer:'offer ' + discount.ref}[discount.kind];
  return what + ' -' + usd(discount.cents);
}

module.exports = {tierRule, rewardCents, creditExpiry, creditState, creditCents, birthdayWindowOf, birthdayWindow, birthdayStatus, birthdayCents,
  planDiscounts, discountText};
