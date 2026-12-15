'use strict';
// Account (W1): the member overview [§3]. data is the effective state at the clock (src/operations.cjs), so the view
// shows every transition already due.
const c = require('../common.cjs');
const {zone, money} = c;
const calendar = require('../engines/calendar.cjs');
const membership = require('../engines/membership.cjs');
const pricing = require('../engines/pricing.cjs');
const pt = require('../engines/pt.cjs');

const byNewest = key => (a, b) => zone.parse(b[key]) - zone.parse(a[key]);
function cancellationSummary(data) {
  const x = data.cancellations.filter(k => k.state !== 'reversed').sort(byNewest('requested_at'))[0];
  if (!x) return null;
  const last = zone.addDays(x.effective_on, -1);
  return {cancellation_id:x.cancellation_id, state:x.state, channel:x.channel, confirmation:x.confirmation, effective_on:x.effective_on, last_club_day:last,
    reversible_until:x.state === 'pending' ? last : null};
}
function alerts(data, now, today, s, planId) {
  const out = [];
  if (s.past_due) out.push({code:'past_due', text:money.format(s.balance_cents) + ' is past due since ' + zone.longDate(s.past_due_since) +
    '; check-ins are refused from ' + zone.longDate(s.suspension_from) + '. Pay it in Billing.'});
  if (s.suspended) out.push({code:'suspended', text:'Check-ins are refused until the past-due balance is paid.'});
  for (const f of data.freezes.filter(x => x.state === 'scheduled')) out.push({code:'freeze_scheduled', text:'A freeze starts on ' + zone.longDate(f.start) +
    ' (' + calendar.plural(f.cycles, 'cycle') + '); access resumes on ' + zone.longDate(f.resume_on) + '.'});
  const pending = data.cancellations.find(x => x.state === 'pending');
  if (pending) out.push({code:'cancellation_pending', text:'The membership ends on ' + zone.longDate(pending.effective_on) + ' (confirmation ' + pending.confirmation +
    '); it can be reversed until ' + zone.longDate(zone.addDays(pending.effective_on, -1)) + '.'});
  for (const n of data.price_notices.filter(x => x.state === 'noticed' && (x.plan_id === planId || x.plan_id === 'addon'))) {
    out.push({code:'price_change', text:(n.plan_id === 'addon' ? 'The add-on price' : c.planName(data, n.plan_id) + ' dues') + ' change to ' +
      money.format(n.new_monthly_cents) + ' a month from ' + zone.longDate(n.effective_from) + ' (noticed ' + zone.longDate(n.noticed_at) + ').'});
  }
  for (const p of data.pt_packages.filter(x => x.state === 'active')) {
    const left = pt.counts(data, p.package_id).available;
    if (left > 0 && zone.daysBetween(today, p.expires_on) <= 30) out.push({code:'pt_expiring', text:calendar.plural(left, 'PT session') + ' of package ' +
      p.package_id + ' expire on ' + zone.longDate(p.expires_on) + '.'});
  }
  return out;
}

// lungelot.account.get [§3]: profile, membership, standing, cards, add-ons, alerts, timeline and home-club news.
function get(ctx, data) {
  const now = c.now(ctx), today = c.today(ctx), s = membership.standing(data, now), planId = membership.planAt(data, now) || data.membership.plan_id;
  const promo = data.agreement.promotion, next = calendar.nextBillingDate(data, today), nextLines = pricing.duesLines(data, next);
  const home = data.profile.home_club_id;
  return {
    profile:structuredClone(data.profile),
    membership:{plan:{plan_id:planId, name:c.planName(data, planId)}, state:membership.state(data, now), flags:membership.flags(data, now), home_club:c.clubRef(data, home),
      monthly_cents:pricing.monthlyTotal(data, today),
      promotion:pricing.promotionApplies(data, planId, today) ? {monthly_cents:promo.monthly_cents, through:promo.through} : null,
      next_billing:nextLines ? {date:next, projected_cents:pricing.total(nextLines)} : null,
      cancellation:cancellationSummary(data),
      scheduled_changes:data.plan_changes.filter(p => p.state === 'scheduled')
        .map(p => ({plan_change_id:p.plan_change_id, kind:p.kind, effective_on:p.effective_on, member_id:p.member_id}))},
    standing:{balance_cents:s.balance_cents, past_due_since:s.past_due_since, suspension_from:s.suspension_from, suspended:s.suspended},
    cards:data.cards.map(k => c.maskCard(k, now)),
    household:data.household.map(a => ({member_id:a.member_id, name:a.name, kind:a.kind, access:a.access, state:a.state, removal_effective:a.removal_effective})),
    alerts:alerts(data, now, today, s, planId),
    timeline:c.timeline(data.activity, 10),
    news:data.announcements.filter(a => a.club_id === home).sort(byNewest('posted_at')).slice(0, 3)
      .map(a => ({announcement_id:a.announcement_id, club:c.clubRef(data, a.club_id), posted_at:a.posted_at, title:a.title, body:a.body}))
  };
}

module.exports = {tools:{'account.get':get}, events:{}};
