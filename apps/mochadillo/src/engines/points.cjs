'use strict';
// Points lots and ledger (DESIGN.md sections 3 Loyalty and 4.3). Each function mutates the data it is given and returns
// the ledger entries and lot changes it made. Sign convention: an entry's `points` is the signed change of
// (sum of lot remaining - deficit); its `lots` holds the signed change per lot.
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const {fail} = require('../errors.cjs');

const ms = value => zone.parse(value);
const stamp = value => zone.iso(zone.parse(value));
const pad = n => String(n).padStart(2, '0');
const byId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// 23:59:59 local on the last day of the sixth calendar month after the posting month.
function lotExpiry(postedAt) {
  const p = zone.parts(postedAt);
  let y = p.y, m = p.m + 6;
  if (m > 12) { m -= 12; y += 1; }
  return zone.iso(zone.endOfDay(y + '-' + pad(m) + '-' + pad(zone.lastDayOfMonth(y, m))));
}
const isExpired = (lot, now) => ms(now) >= ms(lot.expires_at);
const oldestFirst = (a, b) => ms(a.posted_at) - ms(b.posted_at) || byId(a.lot_id, b.lot_id);

function balance(data, now) {
  const t = ms(now);
  let unexpired = 0;
  for (const lot of data.lots) if (t < ms(lot.expires_at)) unexpired += lot.remaining;
  return {available:Math.max(0, unexpired - data.deficit), unexpired, deficit:data.deficit};
}
// Unexpired points grouped by expiry instant, soonest first.
function expiring(data, now) {
  const t = ms(now), sums = new Map();
  for (const lot of data.lots) if (lot.remaining > 0 && t < ms(lot.expires_at)) sums.set(lot.expires_at, (sums.get(lot.expires_at) || 0) + lot.remaining);
  return [...sums].map(([expires_at, points]) => ({expires_at, points})).sort((a, b) => ms(a.expires_at) - ms(b.expires_at));
}

const outcome = () => ({entries:[], lots:[]});
function addEntry(data, out, at, kind, points, ref, lots) {
  if (typeof ref !== 'string') throw new Error('points.' + kind + ': ref (the order, purchase or adjustment ID) is required');
  const entry = {entry_id:ids.nextId(data, 'pts'), posted_at:at, kind, points, ref, lots};
  data.ledger.push(entry);
  out.entries.push(entry);
  for (const pair of lots) out.lots.push(pair.slice());
  return entry;
}
function lotOf(data, lotId) {
  const lot = data.lots.find(l => l.lot_id === lotId);
  if (!lot) fail('not_found', 'There is no points lot ' + lotId + '.');
  return lot;
}
function newLot(data, at, ref) {
  const lot = {lot_id:ids.nextId(data, 'lot'), posted_at:at, expires_at:lotExpiry(at), points:0, remaining:0, ref};
  data.lots.push(lot);
  return lot;
}
function wholePoints(n, what) {
  if (!Number.isInteger(n) || n < 0) fail('invalid_arguments', what + ' must be a whole number of points of 0 or more; got ' + n + '.');
  return n;
}
// Takes points from unexpired lots (the `first` lot before the others, then oldest first); the rest is the shortfall.
function take(data, points, now, first = null) {
  const t = ms(now), live = data.lots.filter(l => l.remaining > 0 && t < ms(l.expires_at)).sort(oldestFirst);
  const i = first === null ? -1 : live.findIndex(l => l.lot_id === first);
  if (i > 0) live.unshift(live.splice(i, 1)[0]);
  const allocations = [];
  let left = points;
  for (const lot of live) {
    if (left === 0) break;
    const n = Math.min(lot.remaining, left);
    lot.remaining -= n;
    left -= n;
    allocations.push([lot.lot_id, -n]);
  }
  return {allocations, shortfall:left};
}

// Earning at placement or on a scanned purchase. Each part (earned, then the offer bonus) first repays the deficit; the
// rest posts to one new lot. Only earnings repay a deficit.
function earn(data, {points = 0, bonus = 0, ref}, now) {
  wholePoints(points, 'Earned points');
  wholePoints(bonus, 'Bonus points');
  const at = stamp(now), out = outcome();
  let lot = null, repaid = 0;
  const post = (kind, amount) => {
    const r = Math.min(data.deficit, amount);
    if (r > 0) {
      data.deficit -= r;
      repaid += r;
      addEntry(data, out, at, 'deficit_repaid', r, ref, []);
    }
    const rest = amount - r;
    if (rest > 0) {
      if (!lot) lot = newLot(data, at, ref);
      lot.points += rest;
      lot.remaining += rest;
      addEntry(data, out, at, kind, rest, ref, [[lot.lot_id, rest]]);
    }
    return rest;
  };
  const earned = post('earned', points), bonusPosted = post('bonus', bonus);
  return {lot_id:lot ? lot.lot_id : null, expires_at:lot ? lot.expires_at : null, earned, bonus:bonusPosted, repaid, ...out};
}

// Rewards: one `redeemed` entry per rewarded line, in the order given (line order), each oldest lot first. The
// allocations (positive points per lot) go on the line as discount.lots; order.points.redeemed is their concatenation.
function redeem(data, {lines, ref}, now) {
  const need = lines.reduce((s, l) => s + wholePoints(l.points, 'Reward points'), 0);
  const {available} = balance(data, now);
  if (need > available) fail('insufficient_points', 'These rewards need ' + need + ' points; ' + available + ' are available.');
  const at = stamp(now), out = outcome(), allocations = [];
  for (const line of lines) {
    if (line.points === 0) continue;
    const {allocations:taken} = take(data, line.points, now);
    addEntry(data, out, at, 'redeemed', -line.points, ref, taken);
    allocations.push({line_id:line.line_id, points:line.points, lots:taken.map(([id, n]) => [id, -n])});
  }
  return {allocations, redeemed:[].concat(...allocations.map(a => a.lots)), points:need, ...out};
}

// Cancellation or refund of a rewarded line: exactly its allocations rejoin their lots. Points returned to a lot that
// has already expired are recorded `returned`, then `expired` at the same instant.
function returnPoints(data, {lots, ref}, now) {
  const at = stamp(now), out = outcome(), pairs = lots.filter(([, n]) => n > 0).map(([id, n]) => [id, n]);
  if (!pairs.length) return {returned:0, expired:0, ...out};
  let returned = 0;
  for (const [id, n] of pairs) {
    lotOf(data, id).remaining += n;
    returned += n;
  }
  addEntry(data, out, at, 'returned', returned, ref, pairs);
  let expired = 0;
  for (const id of [...new Set(pairs.map(([lotId]) => lotId))]) {
    const lot = lotOf(data, id);
    if (isExpired(lot, now) && lot.remaining > 0) {
      const n = lot.remaining;
      lot.remaining = 0;
      expired += n;
      addEntry(data, out, at, 'expired', -n, lot.ref, [[id, -n]]);
    }
  }
  return {returned, expired, ...out};
}

// Earned and bonus points of a refunded line or cancelled order: the order's own lot first, then oldest first; a
// shortfall becomes deficit (it stays in the entry's points and is absent from its lots).
function reverse(data, {points, lot_id = null, ref}, now) {
  wholePoints(points, 'Reversed points');
  const out = outcome();
  if (points === 0) return {taken:0, shortfall:0, ...out};
  const {allocations, shortfall} = take(data, points, now, lot_id);
  data.deficit += shortfall;
  addEntry(data, out, stamp(now), 'reversed', -points, ref, allocations);
  return {taken:points - shortfall, shortfall, ...out};
}

// points.adjusted: positive -> a new lot dated now (no deficit repayment); negative -> taken oldest first, a shortfall
// becoming deficit.
function adjust(data, {points, ref}, now) {
  if (!Number.isInteger(points) || points === 0 || Math.abs(points) > 5000) {
    fail('invalid_points', 'An adjustment is a whole number of points from -5000 to 5000 other than 0; got ' + points + '.');
  }
  const at = stamp(now), out = outcome();
  if (points > 0) {
    const lot = newLot(data, at, ref);
    lot.points = points;
    lot.remaining = points;
    addEntry(data, out, at, 'adjusted', points, ref, [[lot.lot_id, points]]);
    return {lot_id:lot.lot_id, taken:0, shortfall:0, ...out};
  }
  const {allocations, shortfall} = take(data, -points, now);
  data.deficit += shortfall;
  addEntry(data, out, at, 'adjusted', points, ref, allocations);
  return {lot_id:null, taken:-points - shortfall, shortfall, ...out};
}

// Rule points_expiry: an `expired` entry, dated expires_at, for every lot past expiry that still holds points.
function expire(data, now) {
  const t = ms(now), out = outcome();
  const due = data.lots.filter(l => l.remaining > 0 && ms(l.expires_at) <= t)
    .sort((a, b) => ms(a.expires_at) - ms(b.expires_at) || byId(a.lot_id, b.lot_id));
  for (const lot of due) {
    const n = lot.remaining;
    lot.remaining = 0;
    addEntry(data, out, stamp(lot.expires_at), 'expired', -n, lot.ref, [[lot.lot_id, -n]]);
  }
  return out;
}

module.exports = {lotExpiry, isExpired, oldestFirst, balance, expiring, earn, redeem, returnPoints, reverse, adjust, expire};
