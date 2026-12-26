'use strict';
// Decisions taken at each placement from the state at that instant: which lines Maren pays with points, which credit and
// offer she uses. The points budget of DESIGN.md section 11:
//   - until 2025-09-30 she redeems promptly (her balance stays low, the one deficit happens);
//   - from October 2025 she saves (Elise announced the 2026 renovation) and redeems only points that expire by the end
//     of the current month; until 2026-06-30 she never reaches the lots posted from her 2025 birthday order to year end,
//     so those lots (the birthday order's among them) expire on 2026-06-30;
//   - from July 2026 her redemptions take only lots posted before July and keep 212 June points;
//   - in November 2026 she redeems an exact multiple of 50 that brings May and June to 212 plus 1-50 points, which a
//     December correction (adj-0005) removes. Lots posted from July on are never redeemed.
const c = require('../../src/common.cjs');
const pointsE = require('../../src/engines/points.cjs');
const offersE = require('../../src/engines/offers.cjs');
const catalog = require('../../src/engines/catalog.cjs');

const CAT_TIER = {brewed:150, tea:150, bakery:150, espresso:300, chai:300, cold_brew:300, refresher:300, blended:300, breakfast:300, lunch:450, beans:450};
const CAP = {50:150, 150:450, 300:750, 450:1300};
const at = (d, t = '00:00') => c.atLocal(d, t);
const PROMPT_END = at('2025-10-01'), JULY = at('2026-07-01'), NOV = at('2026-11-01'), DEC = at('2026-12-01'), NEW_YEAR = at('2026-01-01');
const JUNE_KEEP = 212;

function createPlanner(ctx) {
  const {data, rng, meta, stats} = ctx;
  const ms = v => c.parse(v);
  const live = (l, t) => l.remaining > 0 && t < ms(l.expires_at);
  const available = t => pointsE.balance(data, t).available;
  function monthEnd(t) {
    const d = c.localDate(t), y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7));
    return c.endOfDay(d.slice(0, 7) + '-' + String(c.lastDayOfMonth(y, m)).padStart(2, '0'));
  }
  const protectedLot = l => meta.bdayPlacedAt !== null && ms(l.posted_at) >= meta.bdayPlacedAt && ms(l.posted_at) < NEW_YEAR;
  function due(t) {
    const end = monthEnd(t);
    return data.lots.filter(l => live(l, t) && ms(l.expires_at) <= end && !(t < JULY && protectedLot(l))).reduce((s, l) => s + l.remaining, 0);
  }
  function cap(t) {
    if (t < JULY) {
      if (meta.bdayPlacedAt === null) return Infinity;
      return data.lots.filter(l => live(l, t) && ms(l.posted_at) < meta.bdayPlacedAt).reduce((s, l) => s + l.remaining, 0);
    }
    return Math.max(0, data.lots.filter(l => live(l, t) && ms(l.posted_at) < JULY).reduce((s, l) => s + l.remaining, 0) - JUNE_KEEP);
  }
  const monthLots = (t, ym) => data.lots.filter(l => live(l, t) && c.localDate(l.posted_at).slice(0, 7) === ym).reduce((s, l) => s + l.remaining, 0);

  function optionCharges(l, t) {
    try { return catalog.optionCents(data, {options:l.options.map(x => ({option_id:x.option_id, qty:x.qty}))}, c.localDate(t)); } catch (e) { return 0; }
  }
  function tiersFor(l, t, {addons, valueCheck}) {
    const out = [], tier = CAT_TIER[l.category];
    if (tier && (!valueCheck || l.unit_cents >= 0.5 * CAP[tier])) out.push(tier);
    if (addons && optionCharges(l, t) > 0) out.push(50);
    return out;
  }
  const mine = l => l.person_ref === 'person-maren' || (l.label === null && l.for_name === null);
  // small: take the smaller tier of a line when both fit (more, smaller redemptions).
  function greedy(lines, t, {want, limit, overshoot, addons, valueCheck, small = false}) {
    const ordered = lines.filter(mine).concat(lines.filter(l => !mine(l)));
    const picks = [];
    let left = want, spent = 0;
    for (const l of ordered) {
      if (left <= 0) break;
      const ts = tiersFor(l, t, {addons, valueCheck});
      if (small) ts.reverse();
      let tier = ts.find(x => x <= left && spent + x <= limit);
      if (tier === undefined && overshoot) tier = ts.slice().reverse().find(x => spent + x <= limit);
      if (tier === undefined) continue;
      picks.push({line_id:l.line_id, tier});
      left -= tier;
      spent += tier;
    }
    return picks;
  }

  // spec.rewards: 'auto' (the period's policy), 'none', 'max' (redeem down to under 50 points).
  function rewardsFor(spec, lines, t) {
    if (spec.rewards === 'none' || t >= DEC) return [];
    const avail = available(t), r = rng('rewards|' + spec.key);
    let picks = [];
    if (spec.rewards === 'max') {
      picks = greedy(lines, t, {want:Math.floor(avail / 50) * 50, limit:avail, overshoot:false, addons:true, valueCheck:false});
    } else if (t < PROMPT_END) {
      const threshold = r.int(60, 200);
      if (avail < threshold) return [];
      picks = greedy(lines, t, {want:avail - r.int(0, 40), limit:avail, overshoot:false, addons:true, valueCheck:true, small:r.chance(0.75)});
    } else if (t < NOV) {
      const want = due(t);
      if (want <= 0) return [];
      // Before July, early in the month she takes one or two small rewards; from the 20th (and from July) she clears
      // what is left of the month's expiring points.
      if (t < JULY && Number(c.localDate(t).slice(8, 10)) < 20) {
        picks = greedy(lines, t, {want:Math.min(want, r.pick([150, 150, 200, 300])), limit:Math.min(avail, cap(t)), overshoot:false, addons:true, valueCheck:true, small:true});
      } else {
        picks = greedy(lines, t, {want, limit:Math.min(avail, cap(t)), overshoot:true, addons:true, valueCheck:false});
      }
    } else {
      if (meta.nov === null) {
        const s = monthLots(t, '2026-05') + monthLots(t, '2026-06') - JUNE_KEEP;
        meta.nov = {s, target:Math.max(0, 50 * Math.floor((s - 1) / 50)), redeemed:0};
      }
      const want = meta.nov.target - meta.nov.redeemed;
      if (want <= 0) return [];
      picks = greedy(lines, t, {want, limit:Math.min(avail, cap(t)), overshoot:false, addons:true, valueCheck:false});
      meta.nov.redeemed += picks.reduce((s, p) => s + p.tier, 0);
    }
    if (picks.length) stats.reward_lines += picks.length;
    return picks;
  }

  // Credits: one per matching line. A credit issued in October 2025 is left to expire; the November 2026 credit is still
  // available at the clock.
  function creditsFor(lines, t) {
    const out = [], used = new Set();
    for (const cr of data.credits) {
      if (cr.status !== 'available' || t >= ms(cr.expires_at)) continue;
      const month = c.localDate(cr.issued_at).slice(0, 7);
      if (month === '2025-10' || month === '2026-11') continue;
      const l = lines.find(x => x.item_id === cr.item_id && !used.has(x.line_id));
      if (!l) continue;
      used.add(l.line_id);
      out.push({credit_id:cr.credit_id, line_id:l.line_id});
    }
    return out;
  }

  // An activated offer that applies to this order, used with probability 0.8. From July 2026 no bonus-point offer is
  // used (lots posted from July must add up to exactly 412 points at the clock).
  function offerFor(spec, lines, taken, t) {
    if (t >= DEC) return null;
    const r = rng('offer|' + spec.key);
    const candidates = data.offers.filter(o => o.activated_at !== null && ms(o.activated_at) <= t && offersE.offerState(o, t) === 'activated' && t >= ms(o.starts_at) &&
      !(t >= JULY && o.kind === 'bonus_points')).sort((a, b) => ms(a.expires_at) - ms(b.expires_at) || (a.offer_id < b.offer_id ? -1 : 1));
    const priced = lines.map(l => ({line_id:l.line_id, item_id:l.item_id, size:l.size, unit_cents:l.unit_cents, price_cents:l.price_cents}));
    for (const o of candidates) {
      try {
        offersE.checkUse(data, {offers:[{offer_id:o.offer_id}], lines:priced, store_id:spec.store, taken}, t);
      } catch (e) {
        if (!e.code) throw e;
        continue;
      }
      if (!r.chance(spec.offerChance === undefined ? 0.95 : spec.offerChance)) return null;
      stats.offer_uses++;
      return {offer_id:o.offer_id};
    }
    return null;
  }
  return {rewardsFor, creditsFor, offerFor, due, cap, available, monthLots, JUNE_KEEP, JULY, NOV, DEC};
}

module.exports = {createPlanner, CAT_TIER, JUNE_KEEP};
