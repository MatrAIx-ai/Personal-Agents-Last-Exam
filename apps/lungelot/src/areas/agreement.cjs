'use strict';
// Agreement and price book (W1): the terms, the dated prices with their notices and CPI basis, the published figures, the
// agreement PDF, and the club's price-change notices [§2 W1, §3 Shared data].
const c = require('../common.cjs');
const {zone} = c;
const membership = require('../engines/membership.cjs');
const pricing = require('../engines/pricing.cjs');
const notices = require('../notices.cjs');
const documents = {agreement:data => require('../documents/agreement.cjs').agreement(data)};

const SOURCE_TITLES = {'hfa-consumer-report-2025':'Health & Fitness Association, 2025 U.S. Health & Fitness Consumer Report (data year 2024)',
  'hfa-press-2024':'Health & Fitness Association press release, 2024-10-16', 'bls-cpi-serf01':'BLS CPI-U, club membership and participant sports fees (CUUR0000SERF01)'};
const decimal = milli => Math.floor(milli / 1000) + '.' + String(milli % 1000).padStart(3, '0');
function history(data, planId) {
  return data.price_book.filter(p => p.plan_id === planId).sort((a, b) => (a.effective_from < b.effective_from ? -1 : 1)).map(p => {
    const n = p.notice_id ? c.find(data.price_notices, 'notice_id', p.notice_id) : null;
    return {effective_from:p.effective_from, monthly_cents:p.monthly_cents, notice_id:p.notice_id, noticed_at:n ? n.noticed_at : null, state:n ? n.state : null,
      basis:n ? n.basis : null};
  });
}

// lungelot.agreement.get
function get(ctx, data, args) {
  const a = data.agreement, today = c.today(ctx), club = c.club(data, a.cancellation.club_id);
  return {
    agreement:{agreement_id:a.agreement_id, signed_on:a.signed_on, member_since:a.member_since, enrollment:a.enrollment, terms:a.terms, promotion:a.promotion,
      cancellation:{method:a.cancellation.method, notice_days:a.cancellation.notice_days, clause:a.cancellation.clause,
        club:{club_id:club.club_id, name:club.name, address:club.address}}, text_ids:a.text_ids},
    plans:data.plans.map(p => ({plan_id:p.plan_id, name:p.name, clubs:p.clubs, passes_per_cycle:p.passes_per_cycle, addons_allowed:p.addons_allowed,
      description:p.description, price_now_cents:pricing.bookPrice(data, p.plan_id, today) || 0, price_history:history(data, p.plan_id)})),
    addon:{price_now_cents:pricing.bookPrice(data, 'addon', today) || 0, price_history:history(data, 'addon')},
    price_index:data.price_index.slice().sort((x, y) => (x.period < y.period ? -1 : 1)).map(r => ({index_id:r.index_id, source_id:r.source_id, series_id:r.series_id,
      period:r.period, value:decimal(r.value_milli), value_milli:r.value_milli, released_on:r.released_on})),
    market:data.market_facts.map(f => ({fact_id:f.fact_id, source_id:f.source_id, source_title:SOURCE_TITLES[f.source_id] || f.source_id, measure:f.measure,
      data_year:f.data_year, cents:f.cents, published_on:f.published_on})),
    document:args.with_document ? documents.agreement(data) : null
  };
}

// lungelot.price.change_notice [club]: notice_too_short -> duplicate_id -> invalid_event. A price_change notice goes out
// when the plan is hers now or on the effective date (for the add-on price: when an add-on is in effect then).
function changeNotice(ctx, data, payload, trace) {
  const today = c.today(ctx), at = c.nowIso(ctx), from = payload.effective_from, days = data.agreement.terms.price_notice_days;
  if (!zone.isDate(from)) c.fail('invalid_event', 'effective_from ' + from + ' is not a calendar date.');
  const earliest = zone.addDays(today, days);
  if (from < earliest) c.fail('notice_too_short', 'A price change needs ' + days + " days' notice: noticed on " + zone.longDate(today) +
    ', it can take effect on ' + zone.longDate(earliest) + ' at the earliest, not ' + zone.longDate(from) + '.');
  const price_id = c.ids.priceId(payload.plan, from), used = c.ids.allIds(data);
  if (used.has(payload.notice_id)) c.fail('duplicate_id', 'The price notice ID ' + payload.notice_id + ' is already in use.');
  if (used.has(price_id)) c.fail('duplicate_id', 'The price book already has a ' + payload.plan + ' price from ' + zone.longDate(from) + ' (' + price_id + ').');
  const cents = payload.new_monthly_cents;
  if (!Number.isInteger(cents) || cents < 1 || cents > 100000) c.fail('invalid_event', 'new_monthly_cents must be 1 to 100000, not ' + cents + '.');
  const basis = payload.basis || null;
  if (basis) for (const id of basis.index_ids) if (!c.find(data.price_index, 'index_id', id)) c.fail('invalid_event', 'The basis names ' + id + ', which is not a loaded CPI value.');
  data.price_notices.push({notice_id:payload.notice_id, plan_id:payload.plan, new_monthly_cents:cents, effective_from:from, noticed_at:at, state:'noticed', basis,
    event_id:trace.event_id});
  data.price_book.push({price_id, plan_id:payload.plan, monthly_cents:cents, effective_from:from, notice_id:payload.notice_id});
  const hers = payload.plan === 'addon'
    ? [today, from].some(d => membership.inEffect(data, d) && membership.addonsOn(data, d).length > 0)
    : (membership.inEffect(data, today) && membership.planAt(data, c.now(ctx)) === payload.plan) || (membership.inEffect(data, from) && membership.planOn(data, from) === payload.plan);
  const ids = [payload.notice_id, price_id];
  if (hers) {
    const n = notices.build('price_change', null, data, {object_id:payload.notice_id, event_id:trace.event_id, nowMs:ctx.virtual_now});
    data.notices.push(n);
    ids.push(n.notice_id);
  }
  c.append(ctx, data, {trace, record_ids:ids, change:'price.noticed', detail:{plan_id:payload.plan, monthly_cents:cents, effective_from:from}});
}

module.exports = {tools:{'agreement.get':get}, events:{'price.change_notice':changeNotice}};
