'use strict';
// A plan's benefit is given once in a plan year: one frame allowance and one set of covered lenses for a member.
// An order that takes it uses it up, and a cancellation or a refund gives it back.
//
// The plan's own record of the member (seed.members) says from which day each part is available. An order that takes
// a part moves that day to the first day of the next plan year and keeps the earlier day (order.benefit_use), so that
// giving the part back restores exactly what was there. The eligibility result held for the session is brought along,
// because the store itself files the claim and so knows what it took. An order keeps its own prices (order.pricing),
// so a later change to that order is still priced with the benefit it took.
const PARTS = [['frame', 'frame_available_on', 'frame_restore'], ['lenses', 'lenses_available_on', 'lenses_restore']];
const nextYear = year => (year + 1) + '-01-01';
// What the order's benefit pair takes from the plan now: the frame allowance, covered lenses, or both.
function taken(o) {
  const l = o.lines.find(x => x.coverage === 'benefit');
  return {frame:!!l && l.frame.plan_paid_cents > 0, lenses:!!l && l.lens !== null && l.lens.plan_paid_cents > 0};
}
const heldFor = (data, u) => data.insurance && data.insurance.member_id === u.member_id && data.insurance.benefit && data.insurance.benefit.plan_year === u.plan_year ? data.insurance.benefit : null;
// Bring the member's record in line with what the order takes. active is false for an order that is cancelled or refunded.
function sync(ctx, data, o, active = true) {
  const want = active ? taken(o) : {frame:false, lenses:false};
  if (!o.benefit_use) {
    const e = o.pricing && o.pricing.insurance;
    if (!(want.frame || want.lenses) || !e || !e.member_id || !e.benefit) return;
    o.benefit_use = {member_id:e.member_id, plan_year:e.benefit.plan_year, frame_restore:null, lenses_restore:null, released_at:null};
  }
  const u = o.benefit_use, m = data.members.find(x => x.member_id === u.member_id), next = nextYear(u.plan_year), held = heldFor(data, u);
  for (const [part, field, kept] of PARTS) {
    if (want[part] && u[kept] === null) {
      u[kept] = m ? m[field] : next;
      if (m && m[field] < next) m[field] = next;
      if (held && held[field] < next) held[field] = next;
    } else if (!want[part] && u[kept] !== null) {
      if (m && m[field] === next) m[field] = u[kept];
      if (held && held[field] === next) held[field] = u[kept];
      u[kept] = null;
    }
  }
  u.released_at = u.frame_restore === null && u.lenses_restore === null ? ctx.virtual_now : null;
}
// The order that holds a part of a member's benefit for a plan year, or null.
const usedBy = (data, memberId, planYear, part) => data.orders.find(o => o.benefit_use && o.benefit_use.member_id === memberId && o.benefit_use.plan_year === planYear && o.benefit_use[part + '_restore'] !== null) || null;
// In words, for the order page and the receipt.
function label(o) {
  const u = o.benefit_use;
  if (!u) return null;
  const parts = [u.frame_restore !== null ? 'frame' : null, u.lenses_restore !== null ? 'lens' : null].filter(Boolean);
  if (parts.length) return 'This order uses the ' + parts.join(' and ') + ' benefit of plan year ' + u.plan_year + '. It is available again from ' + new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'short', day:'numeric', year:'numeric'}).format(Date.parse(nextYear(u.plan_year) + 'T00:00:00Z')) + ', or when this order is cancelled or refunded.';
  return 'The benefit of plan year ' + u.plan_year + ' that this order used was given back.';
}
module.exports = {sync, taken, usedBy, label, nextYear};
