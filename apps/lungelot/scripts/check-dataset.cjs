'use strict';
// History checks on the evaluation seeds [§4 "schema and validateSeed on both seeds, recomputed amounts, replay
// determinism, text hashes"], recomputed here from the records, independently of the rule engines: the seed schema and
// validateSeed at the seed's clock and a year later; nothing dated after the clock and no seeded-direct entry after the
// default clock; every charge's amount from the plan, promotion, price book, add-ons, freezes and notes in force; every
// check-in's outcome and reason from the hours, plan, freeze, standing and access rules as recorded at its instant; pass
// allowances, one guest per host and day, guest ages, hosts' scans and waivers; PT package counts, expiry forfeits and
// notes; every notice against its source record and its derived ID; every real and mixed field against its stored source
// fact (data/sources/*.json), the price notice's CPI basis recomputed; drafted texts against data/text/bank.json; the size
// budget; and, for both seeds, that examples/schedule.json replayed on the default seed gives the end seed.
//   node scripts/check-dataset.cjs [default|end|both] [--json FILE] [--require-text]
//     Exit 1 on any failure. Without a bank the text check is reported as pending (a failure with --require-text).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const c = require('../src/common.cjs');
const model = require('../src/model.cjs');
const {zone} = c;
const {SEEDS, label} = require('./paths.cjs');

const root = path.resolve(__dirname, '..');
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const ms = v => zone.parse(v);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const toMin = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const prorate = (cents, left, days) => Math.floor((2 * cents * left + days) / (2 * days));
const LATER = '2027-12-31T23:00:00-07:00', SEED_LIMIT = 1500000, LINE_LIMIT = 1900000, DATASET_BUDGET = 80 * 1024;
const ABBR = {payment_failed:'pay', price_change:'prc', cancellation_update:'cxl', freeze_update:'frz', pt_session_update:'pts'};

// ---- the account as it stood: plan, promotion, prices, add-ons, freezes, cancellations, standing, hours -----------------
function facts(data) {
  const t = data.agreement.terms, billingDay = t.billing_day;
  const billing = d => d.slice(8, 10) === String(billingDay).padStart(2, '0');
  const cycle = d => {
    const start = d.slice(8, 10) >= String(billingDay).padStart(2, '0') ? d.slice(0, 8) + String(billingDay).padStart(2, '0')
      : zone.addMonths(d.slice(0, 8) + String(billingDay).padStart(2, '0'), -1);
    const next = zone.addMonths(start, 1);
    return {start, next, days:zone.daysBetween(start, next)};
  };
  const seenBy = (v, asOf) => v !== null && ms(v) <= asOf;
  const planAt = tMs => { const p = data.membership.periods.find(x => ms(x.since) <= tMs && (x.until === null || tMs < ms(x.until))); return p ? p.plan_id : null; };
  const bookPrice = (plan, D) => data.price_book.filter(p => p.plan_id === plan && p.effective_from <= D).sort((a, b) => (a.effective_from < b.effective_from ? 1 : -1))[0].monthly_cents;
  const promo = data.agreement.promotion;
  const promoOn = (plan, D) => !!promo && promo.plan_id === plan && promo.from <= D && D <= promo.through && (promo.lost_on === null || promo.lost_on > D);
  const promoApplies = (plan, D) => promoOn(plan, D) && planAt(zone.startOfDay(D)) === plan;
  const planPrice = (plan, D) => (promoApplies(plan, D) ? promo.monthly_cents : bookPrice(plan, D));
  const addonsOn = (D, asOf) => data.household.filter(a => a.added_on <= D && seenBy(a.added_at, asOf) && (a.removed_on === null || a.removed_on > D) &&
    (a.removal_effective === null || a.removal_effective > D));
  const cancelledBy = (D, asOf) => data.cancellations.some(x => seenBy(x.requested_at, asOf) && x.effective_on <= D && !(x.reversed_at !== null && ms(x.reversed_at) <= asOf));
  const inEffect = (D, asOf) => data.membership.started_on <= D && !cancelledBy(D, asOf);
  const freezeOn = (D, asOf) => data.freezes.find(f => seenBy(f.requested_at, asOf) && !(f.cancelled_at !== null && ms(f.cancelled_at) <= asOf) &&
    f.start <= D && D < (f.ended_on || f.resume_on)) || null;
  const waived = (f, asOf) => f.kind === 'medical' && f.note && seenBy(f.note.attached_at, asOf) && !(f.note.state === 'rejected' && seenBy(f.note.decided_at, asOf));
  const suspendedAt = tMs => data.charges.some(k => {
    const declines = k.attempts.filter(a => a.outcome === 'declined' && ms(a.at) <= tMs);
    if (!declines.length || k.amount_cents === 0) return false;
    const paid = k.payment_ids.some(id => ms(data.payments.find(p => p.payment_id === id).at) <= tMs) || k.attempts.some(a => a.outcome === 'paid' && ms(a.at) <= tMs);
    return !paid && zone.localDate(tMs) >= zone.addDays(zone.localDate(declines[0].at), t.past_due_grace_days);
  });
  const hoursOn = (clubId, D, asOf) => {
    const club = data.clubs.find(k => k.club_id === clubId);
    const ch = data.hours_changes.filter(h => (h.club_id === null || h.club_id === clubId) && h.from <= D && D <= h.to && ms(h.created_at) <= asOf);
    if (ch.some(h => h.kind === 'closure')) return 'closed';
    const own = ch.filter(h => h.kind === 'hours' && h.club_id === clubId), chain = ch.filter(h => h.kind === 'hours' && h.club_id === null);
    const holiday = chain.filter(h => h.holiday);
    const h = (holiday.length ? holiday : own.length ? own : chain).sort((a, b) => ms(b.created_at) - ms(a.created_at))[0];
    if (h) return {open:h.open, close:h.close};
    if (club.weekly === null) return 'unknown';
    return club.weekly[zone.weekday(D)] || 'closed';
  };
  return {t, billing, cycle, planAt, bookPrice, promo, promoOn, promoApplies, planPrice, addonsOn, inEffect, freezeOn, waived, suspendedAt, hoursOn};
}

// The first reason a scan at tMs is refused, from the facts recorded by then, or null.
function scanReason(data, F, k) {
  const tMs = ms(k.at), D = zone.localDate(tMs), time = zone.localTime(tMs), holder = k.member_id === data.profile.member_id;
  const a = holder ? null : data.household.find(x => x.member_id === k.member_id);
  if (!F.inEffect(D, tMs)) return 'membership_ended';
  if (a && (a.added_on > D || (a.removed_on !== null && a.removed_on <= D) || (a.removal_effective !== null && a.removal_effective <= D))) return 'membership_ended';
  if (F.freezeOn(D, tMs)) return 'frozen';
  if (F.suspendedAt(tMs)) return 'suspended_past_due';
  const h = F.hoursOn(k.club_id, D, tMs);
  if (h === 'closed' || (h !== 'unknown' && !(toMin(h.open) <= toMin(time) && toMin(time) < toMin(h.close)))) return 'club_closed';
  const home = data.profile.home_club_id, all = F.planAt(tMs) === 'all_clubs';
  if (holder ? !(all || k.club_id === home) : (a.kind === 'teen' || a.access === 'home_club') ? k.club_id !== a.home_club_id : !(all || k.club_id === home)) return 'club_not_on_plan';
  const th = F.t.household.teen_hours;
  if (a && a.kind === 'teen' && !(th.from <= time && time < th.to)) return 'outside_access_hours';
  return null;
}

// Expected lines of a charge, as [code, member_id, cents] sorted; null when nothing is billable.
function expectedLines(data, F, k) {
  const asOf = ms(k.posted_at), holder = data.profile.member_id, L = (code, member, cents) => [code, member, cents];
  if (k.kind === 'dues' || k.kind === 'freeze_fee') {
    if (!F.inEffect(k.date, asOf)) return null;
    const f = F.freezeOn(k.date, asOf);
    if (f) return [F.waived(f, asOf) ? L('freeze_fee_waived', holder, 0) : L('freeze_fee', holder, f.fee_cents)];
    const plan = F.planAt(zone.startOfDay(k.date));
    return [L(F.promoApplies(plan, k.date) ? 'promotion' : 'plan', holder, F.planPrice(plan, k.date)),
      ...F.addonsOn(k.date, asOf).map(a => L('addon', a.member_id, F.bookPrice('addon', k.date)))];
  }
  if (k.kind === 'annual_fee') return F.inEffect(k.date, asOf) ? [L('annual_fee', holder, F.t.annual_fee_cents)] : null;
  const cyc = F.cycle(k.date), left = zone.daysBetween(k.date, cyc.next);
  if (k.kind === 'addon') return [L('addon_proration', k.lines[0].member_id, prorate(F.bookPrice('addon', k.date), left, cyc.days))];
  if (k.kind === 'upgrade') {
    const pc = data.plan_changes.find(p => p.charge_id === k.charge_id);
    const price = plan => (F.promoOn(plan, k.date) ? F.promo.monthly_cents : F.bookPrice(plan, k.date));
    return [L('upgrade_proration', k.lines[0].member_id, prorate(Math.max(0, price(pc.to_plan_id) - price(pc.from_plan_id)), left, cyc.days))];
  }
  return k.lines.map(l => L(l.code, l.member_id, l.cents));
}
const sortLines = list => list.map(x => x.join('|')).sort();

function loadSources(dir = path.join(root, 'data/sources')) {
  const read = f => (fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : null);
  return {opm:read('opm-holidays.json'), cpi:read('bls-cpi.json'), hfa:read('hfa-fees.json')};
}
function loadText() {
  const bankFile = path.join(root, 'data/text/bank.json'), briefsFile = path.join(root, 'data/text/briefs.json');
  return {bank:fs.existsSync(bankFile) ? readJson(bankFile) : null, briefs:fs.existsSync(briefsFile) ? readJson(briefsFile) : null};
}

function checkSeed(data, {name, clock, binding, sources = loadSources(), text = loadText(), requireText = false}) {
  const checks = [];
  const add = (check, checked, failures, extra = {}) => checks.push({name:check, checked, failed:failures.length, passed:failures.length === 0,
    failures:failures.slice(0, 20), ...extra});
  const clockMs = ms(clock), defaultMs = ms(SEEDS.default.clock);

  // Seed schema and validateSeed, at the clock and a year later (the state stays valid as time passes).
  const seedValid = c.compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas')), errs = [];
  if (!seedValid(data)) errs.push('the seed schema rejects the seed');
  for (const at of [clock, LATER]) {
    try { model.validateSeed(Object.freeze({app_id:c.APP, virtual_now:at, binding}), data); } catch (e) { errs.push('validateSeed at ' + at + ': ' + e.message); }
  }
  add('seed schema and validateSeed at the clock and at ' + LATER, model.records(data).length, errs);

  try {
    const F = facts(data);
    // Nothing after the clock; seeded-direct entries none after the default clock.
    const late = [], instants = [];
    const push = (where, v) => { if (v) instants.push([where, v]); };
    for (const k of data.charges) { push(k.charge_id, k.posted_at); k.attempts.forEach(a => push(k.charge_id, a.at)); }
    for (const p of data.payments) push(p.payment_id, p.at);
    for (const r of data.receipts) push(r.receipt_id, r.issued_at);
    for (const k of data.checkins) push(k.checkin_id, k.at);
    for (const p of data.passes) { [p.issued_at, p.used_at, p.cancelled_at].forEach(v => push(p.pass_id, v)); p.attempts.forEach(a => push(p.pass_id, a.at)); }
    for (const n of data.notices) push(n.notice_id, n.sent_at);
    for (const f of data.freezes) [f.requested_at, f.cancelled_at, f.note && f.note.attached_at, f.note && f.note.decided_at].forEach(v => push(f.freeze_id, v));
    for (const x of data.cancellations) [x.requested_at, x.reversed_at].forEach(v => push(x.cancellation_id, v));
    for (const p of data.plan_changes) [p.requested_at, p.applied_at, p.withdrawn_at].forEach(v => push(p.plan_change_id, v));
    for (const a of data.household) push(a.member_id, a.added_at);
    for (const s of data.pt_sessions) [s.booked_at, s.changed_at, s.cancelled_at].forEach(v => push(s.session_id, v));
    for (const n of data.price_notices) push(n.notice_id, n.noticed_at);
    for (const h of data.hours_changes) push(h.change_id, h.created_at);
    for (const a of data.announcements) push(a.announcement_id, a.posted_at);
    for (const g of data.guests) push(g.guest_id, g.waiver_signed_at);
    for (const e of data.activity) push('activity ' + e.seq, e.at);
    push('membership.suspended_since', data.membership.suspended_since);
    for (const [where, v] of instants) if (ms(v) > clockMs) late.push(where + ' at ' + v);
    const day = zone.localDate(clockMs);
    for (const r of data.price_index) if (r.released_on > day) late.push(r.index_id + ' released ' + r.released_on);
    for (const r of data.market_facts) if (r.published_on > day) late.push(r.fact_id + ' published ' + r.published_on);
    for (const e of data.activity) if (e.event_id && e.event_id.startsWith('seed-direct-') && e.actor === 'infra' && ms(e.at) > defaultMs) late.push('seeded-direct activity ' + e.seq + ' at ' + e.at);
    for (let i = 1; i < data.activity.length; i++) if (ms(data.activity[i].at) < ms(data.activity[i - 1].at)) late.push('activity ' + data.activity[i].seq + ' is dated before entry ' + data.activity[i - 1].seq);
    add('nothing dated after the clock; no seeded-direct entry after the default clock; activity in time order', instants.length, late);

    // Amounts.
    const amountFail = [];
    for (const k of data.charges) {
      const exp = expectedLines(data, F, k), got = k.lines.map(l => [l.code, l.member_id, l.cents]);
      if (exp === null) amountFail.push(k.charge_id + ': nothing is billable on ' + k.date);
      else if (JSON.stringify(sortLines(exp)) !== JSON.stringify(sortLines(got))) amountFail.push(k.charge_id + ': lines ' + sortLines(got).join(', ') + ', recomputed ' + sortLines(exp).join(', '));
      const sum = k.lines.reduce((s, l) => s + l.cents, 0);
      if (Math.max(0, sum) !== k.amount_cents) amountFail.push(k.charge_id + ': amount ' + k.amount_cents + ', lines add up to ' + sum);
      const paidBy = k.payment_ids.map(id => data.payments.find(p => p.payment_id === id));
      if (k.state !== 'declined' && k.amount_cents > 0 && (paidBy.length !== 1 || paidBy[0].amount_cents !== k.amount_cents)) amountFail.push(k.charge_id + ': not paid exactly once in full');
      if (k.receipt_id && !data.receipts.some(r => r.receipt_id === k.receipt_id && r.payment_id === k.payment_ids[0])) amountFail.push(k.charge_id + ': receipt of another payment');
    }
    const billingDates = new Set(data.charges.filter(k => k.kind === 'dues' || k.kind === 'freeze_fee').map(k => k.date));
    for (let d = '2025-01-05'; d <= zone.localDate(clockMs); d = zone.addMonths(d, 1)) if (!billingDates.has(d) && ms(zone.iso(zone.atLocal(d, '03:00'))) <= clockMs) amountFail.push('no posting for ' + d);
    add('charge amounts recomputed from the plan, promotion, price book, add-ons, freezes and notes in force; payments and receipts', data.charges.length, amountFail);

    // Check-ins.
    const scanFail = [];
    for (const k of data.checkins) {
      const why = scanReason(data, F, k);
      if (why !== k.reason || (why === null) !== (k.outcome === 'admitted')) scanFail.push(k.checkin_id + ': stored ' + k.outcome + (k.reason ? ' ' + k.reason : '') + ', recomputed ' + (why || 'admitted'));
    }
    add('every check-in\'s outcome and reason recomputed from the facts recorded by its instant', data.checkins.length, scanFail,
      {admitted:data.checkins.filter(k => k.outcome === 'admitted').length, refused:data.checkins.filter(k => k.outcome === 'refused').length});

    // Passes.
    const passFail = [], perCycle = new Map(), perDay = new Set();
    for (const p of data.passes) {
      const g = data.guests.find(x => x.guest_id === p.guest_id);
      if (zone.ageOn(g.birth_date, p.visit_date) < data.agreement.terms.guests.min_age) passFail.push(p.pass_id + ': guest under age');
      if (p.state !== 'cancelled') {
        const k = p.host_member_id + '|' + p.visit_date;
        if (perDay.has(k)) passFail.push(p.pass_id + ': a second pass that day');
        perDay.add(k);
      }
      if (p.state !== 'cancelled' && p.state !== 'void') {
        const cyc = F.cycle(p.visit_date).start;
        perCycle.set(cyc, [...(perCycle.get(cyc) || []), p]);
      }
      if (p.state === 'used') {
        const host = data.checkins.find(k => k.member_id === p.host_member_id && k.club_id === p.club_id && zone.localDate(k.at) === p.visit_date && k.outcome === 'admitted' &&
          ms(k.at) <= ms(p.used_at));
        if (!host) passFail.push(p.pass_id + ': used without the host\'s admitted scan there that day');
        if (!g.waiver_signed_at || ms(g.waiver_signed_at) > ms(p.used_at)) passFail.push(p.pass_id + ': used without a waiver on file or signed at the desk');
      }
      if (p.state === 'expired' && (p.used_at || ms(zone.iso(zone.startOfDay(zone.addDays(p.visit_date, 1)))) > clockMs)) passFail.push(p.pass_id + ': expired before its date ended');
    }
    for (const [cyc, list] of perCycle) {
      const allowed = Math.min(...list.map(p => data.plans.find(x => x.plan_id === p.plan_id_at_issue).passes_per_cycle));
      if (list.length > allowed) passFail.push(list.length + ' passes in the cycle from ' + cyc + ' (allowed ' + allowed + ')');
    }
    add('pass allowances per cycle, one guest per host and day, guests 18+, used passes with the host\'s scan and a waiver', data.passes.length, passFail,
      {guests:data.guests.length});

    // PT.
    const ptFail = [];
    for (const p of data.pt_packages) {
      const own = data.pt_sessions.filter(s => s.package_id === p.package_id);
      const used = own.filter(s => s.state === 'completed' || s.state === 'late_cancelled').length, booked = own.filter(s => s.state === 'booked').length;
      if (used + booked > p.size) ptFail.push(p.package_id + ': ' + (used + booked) + ' sessions over ' + p.size);
      if (p.expires_on !== zone.addDays(p.purchased_on, p.valid_days)) ptFail.push(p.package_id + ': expiry is not purchase + valid days');
      if (p.state === 'expired' && p.forfeited_count !== p.size - used - booked) ptFail.push(p.package_id + ': forfeited ' + p.forfeited_count + ', left ' + (p.size - used - booked));
      for (const s of own) if (['booked', 'completed', 'late_cancelled'].includes(s.state) && (s.start.slice(0, 10) < p.purchased_on || s.start.slice(0, 10) > p.expires_on)) ptFail.push(s.session_id + ': outside its package');
    }
    for (const s of data.pt_sessions) {
      if ((s.note !== null) !== (s.state === 'completed' && ms(s.end) <= defaultMs)) ptFail.push(s.session_id + ': a note goes with a session completed by the default clock');
      if (s.state === 'completed' && ms(s.end) > clockMs) ptFail.push(s.session_id + ': completed after the clock');
    }
    add('PT package counts, validity and expiry forfeits; trainer notes on the sessions completed by the default clock', data.pt_sessions.length, ptFail);

    // Notices.
    const noticeFail = [], objects = {charge:'charges', price_notice:'price_notices', cancellation:'cancellations', freeze:'freezes', pt_session:'pt_sessions'};
    const idKey = {charges:'charge_id', price_notices:'notice_id', cancellations:'cancellation_id', freezes:'freeze_id', pt_sessions:'session_id'};
    for (const n of data.notices) {
      const list = objects[n.object_type], obj = list && data[list].find(r => r[idKey[list]] === n.object_id);
      if (!obj) noticeFail.push(n.notice_id + ': no ' + n.object_type + ' ' + n.object_id);
      const trigger = n.request_id || n.event_id, want = 'ntc-' + ABBR[n.kind] + '-' + sha([data.account_id, n.object_id, trigger].join('|')).slice(0, 16);
      if (n.notice_id !== want) noticeFail.push(n.notice_id + ': derived ID ' + want);
      const entry = data.activity.find(e => e.record_ids.includes(n.notice_id));
      if (!entry || ms(n.sent_at) !== ms(entry.at)) noticeFail.push(n.notice_id + ': sent_at is not the instant of the entry that names it');
    }
    const count = (kind, sub) => data.notices.filter(n => n.kind === kind && (sub === undefined || n.subkind === sub)).length;
    const expect = [
      ['payment_failed', undefined, data.charges.reduce((s, k) => s + k.attempts.filter(a => a.outcome === 'declined').length, 0)],
      ['pt_session_update', 'trainer', data.pt_sessions.filter(s => s.state === 'cancelled_by_trainer').length],
      ['pt_session_update', 'club', data.pt_sessions.filter(s => s.state === 'cancelled_by_club').length],
      ['cancellation_update', 'online_received', data.cancellations.filter(x => x.channel === 'online').length],
      ['cancellation_update', 'reversed', data.cancellations.filter(x => x.state === 'reversed').length],
      ['freeze_update', 'scheduled', data.freezes.length],
      ['price_change', undefined, data.price_notices.length]
    ];
    for (const [kind, sub, n] of expect) if (count(kind, sub) !== n) noticeFail.push(kind + (sub ? '/' + sub : '') + ': ' + count(kind, sub) + ' notices for ' + n + ' sources');
    add('every notice against its source record, its derived ID and its commit; one notice per declined attempt, cancellation step, freeze, price notice and returned session',
      data.notices.length, noticeFail, {by_kind:data.notices.reduce((m, n) => (m[n.kind] = (m[n.kind] || 0) + 1, m), {})});

    // Real and mixed records against the stored source facts.
    const srcFail = [], cited = {price_index:0, market_facts:0, holiday_hours:0, price_notice_basis:0};
    if (!sources.cpi || !sources.hfa || !sources.opm) srcFail.push('data/sources is incomplete: ' + ['opm', 'cpi', 'hfa'].filter(k => !sources[k]).join(', ') + ' missing');
    if (sources.cpi) {
      const byPeriod = new Map(sources.cpi.facts.map(f => [f.period, f])), dayDefault = zone.localDate(defaultMs);
      for (const r of data.price_index) {
        const f = byPeriod.get(r.period);
        cited.price_index++;
        if (!f || f.value_milli !== r.value_milli || f.released_on !== r.released_on || r.source_id !== sources.cpi.source_id || r.series_id !== f.series_id) {
          srcFail.push(r.index_id + ': ' + r.value_milli + ' released ' + r.released_on + ', source ' + (f ? f.value_milli + ' released ' + f.released_on : 'none'));
        }
      }
      for (const f of sources.cpi.facts) {
        const due = f.value_milli !== null && f.released_on && f.released_on <= dayDefault && (f.period >= '2025-01' || f.period === '2024-09');
        if (due && !data.price_index.some(r => r.period === f.period)) srcFail.push('the published CPI value of ' + f.period + ' (released ' + f.released_on + ') is not loaded');
      }
      for (const n of data.price_notices.filter(x => x.basis)) {
        cited.price_notice_basis++;
        const [a, b] = n.basis.index_ids.map(id => data.price_index.find(r => r.index_id === id));
        const tenths = a && b ? Math.floor(((b.value_milli - a.value_milli) * 1000 * 2 + a.value_milli) / (2 * a.value_milli)) : null;
        if (!a || !b || a.period !== n.basis.base_period || b.period !== n.basis.period || tenths !== n.basis.change_tenths_pct) {
          srcFail.push(n.notice_id + ': basis ' + n.basis.change_tenths_pct + ' tenths of a percent, recomputed ' + tenths);
        }
      }
    }
    if (sources.hfa) {
      for (const r of data.market_facts) {
        cited.market_facts++;
        const f = sources.hfa.facts.find(x => x.measure === r.measure && x.data_year === r.data_year);
        if (!f || f.cents !== r.cents || f.published_on !== r.published_on || r.source_id !== sources.hfa.source_id) srcFail.push(r.fact_id + ': not the stored figure');
      }
      if (data.market_facts.length !== sources.hfa.facts.length) srcFail.push(data.market_facts.length + ' dues figures loaded of ' + sources.hfa.facts.length);
    }
    if (sources.opm) {
      const byDate = new Map(sources.opm.facts.map(f => [f.date, f]));
      const holiday = data.hours_changes.filter(h => h.holiday && h.holiday.source_id);
      for (const h of holiday) {
        cited.holiday_hours++;
        const f = byDate.get(h.from);
        if (!f || f.name !== h.holiday.name || h.from !== h.to || h.club_id !== null || h.holiday.source_id !== sources.opm.source_id) srcFail.push(h.change_id + ': ' + h.from + ' ' + h.holiday.name + ' is not a stored OPM holiday');
      }
      for (const f of sources.opm.facts) if (!holiday.some(h => h.from === f.date)) srcFail.push('the OPM holiday ' + f.date + ' has no hours entry');
    }
    add('real records (CPI values, dues figures) and mixed fields (holiday dates and names, the price notice basis) equal their stored source facts',
      Object.values(cited).reduce((a, b) => a + b, 0), srcFail, {by_kind:cited});

    // Drafted text against the bank.
    const textFail = [], pending = [];
    const fields = [];
    for (const k of data.clubs) fields.push(['club:' + k.club_id + ':description', k.description]);
    for (const t of data.trainers) fields.push(['trainer:' + t.trainer_id + ':bio', t.bio]);
    for (const p of data.plans) fields.push(['plan:' + p.plan_id + ':description', p.description]);
    for (const a of data.announcements) fields.push(['announcement:' + a.announcement_id, a.body, a.title]);
    for (const s of data.pt_sessions) if (s.note !== null) fields.push(['session:' + s.session_id + ':note', s.note]);
    for (const h of data.hours_changes) if (h.reason !== null) fields.push(['hours:' + h.change_id + ':reason', h.reason]);
    const briefKeys = text.briefs ? new Set(text.briefs.briefs.map(b => b.key)) : null;
    for (const [key] of fields) if (briefKeys && !briefKeys.has(key)) textFail.push(key + ': no brief in data/text/briefs.json');
    const entries = text.bank ? text.bank.entries || {} : null;
    for (const [key, body, title] of fields) {
      const e = entries && entries[key];
      if (!entries) { pending.push(key); continue; }
      if (!e || typeof e.text !== 'string') textFail.push(key + ': not in the bank');
      else if (sha(e.text) !== sha(body) || (title !== undefined && sha(e.title || '') !== sha(title))) textFail.push(key + ': the seed text differs from the bank');
    }
    for (const key of data.agreement.text_ids) {
      if (!entries) pending.push(key);
      else if (!entries[key] || typeof entries[key].text !== 'string') textFail.push(key + ': agreement paragraph not in the bank');
    }
    if (pending.length && requireText) textFail.push('no data/text/bank.json: ' + pending.length + ' texts not drafted');
    add('drafted texts equal their bank entries (SHA-256), every key has a brief, every agreement paragraph is in the bank', fields.length + data.agreement.text_ids.length,
      textFail, pending.length && !requireText ? {pending:pending.length + ' texts await data/text/bank.json'} : {});

    // Size budget.
    const json = JSON.stringify(data), bytes = Buffer.byteLength(json);
    const dataset = readJson(path.join(root, 'contribution/dataset.json')), catalog = readJson(path.join(root, 'contribution/assets.catalog.json'));
    dataset.expected_counts = {records:model.records(data).length, assets:0};
    const line = Buffer.byteLength(JSON.stringify({jsonrpc:'2.0', id:2, method:'tools/call', params:{name:'env.load_seed', arguments:{expected_version:{epoch:1, revision:0},
      request_id:'seed-load', data, virtual_now:clock, bundle:{dataset, catalog, blobs:{}}}}})) + Math.max(0, DATASET_BUDGET - Buffer.byteLength(JSON.stringify(dataset)));
    add('size budget: seed at most ' + SEED_LIMIT + ' bytes compact, env.load_seed line under ' + LINE_LIMIT + ' bytes (with an 80 KB dataset.json)', 2,
      [...(bytes > SEED_LIMIT ? ['seed ' + bytes + ' bytes'] : []), ...(line >= LINE_LIMIT ? ['load line ' + line + ' bytes'] : [])], {seed_bytes:bytes, load_line_bytes:line});
  } catch (e) {
    add('history checks completed', 0, ['stopped on a malformed seed: ' + e.message]);
  }
  const failed = checks.filter(x => !x.passed).length;
  return {seed:name, file:SEEDS[name].file, clock, passed:failed === 0, failed_checks:failed, checks};
}

function main(argv) {
  const arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const which = argv.find(a => ['default', 'end', 'both'].includes(a)) || 'both';
  const names = which === 'both' ? ['default', 'end'] : [which];
  const binding = readJson(path.join(root, 'fixtures/binding.json')), sources = loadSources(), text = loadText(), out = {checked_with:'apps/lungelot/scripts/check-dataset.cjs', seeds:[]};
  let ok = true;
  const seeds = {};
  for (const name of names) {
    const file = path.join(root, SEEDS[name].file);
    if (!fs.existsSync(file)) { console.log('FAIL ' + SEEDS[name].file + ' does not exist'); ok = false; continue; }
    seeds[name] = readJson(file);
    const r = checkSeed(seeds[name], {name, clock:SEEDS[name].clock, binding, sources, text, requireText:argv.includes('--require-text')});
    for (const x of r.checks) {
      console.log((x.passed ? (x.pending ? 'PENDING ' : 'PASS ') : 'FAIL ') + name + ': ' + x.name + ': ' + x.checked + ' checked' +
        (x.failed ? ', ' + x.failed + ' failed: ' + x.failures.slice(0, 5).join('; ') : '') + (x.pending ? ' (' + x.pending + ')' : ''));
    }
    console.log((r.passed ? 'PASS ' : 'FAIL ') + label(file) + ' at ' + r.clock + ': ' + (r.checks.length - r.failed_checks) + '/' + r.checks.length + ' checks');
    ok = ok && r.passed;
    out.seeds.push(r);
  }
  if (seeds.default && seeds.end) {
    const sched = path.join(root, 'examples/schedule.json');
    let same = false, why = null;
    try {
      const r = require('./gen/schedule.cjs').replay(seeds.default, readJson(sched), SEEDS.default.clock);
      same = JSON.stringify(r.data) === JSON.stringify(seeds.end);
      if (!same) why = 'the replayed state differs from data/end-seed.json';
    } catch (e) { why = e.message; }
    out.determinism = {schedule:'apps/lungelot/examples/schedule.json', replay_equals_end_seed:same, error:why};
    console.log((same ? 'PASS' : 'FAIL') + ' determinism: examples/schedule.json replayed on the default seed through the test harness, with the seeded post-pass, ' +
      (same ? 'equals' : 'does not equal') + ' data/end-seed.json byte for byte' + (why ? ' (' + why + ')' : ''));
    ok = ok && same;
  }
  if (arg('--json')) fs.writeFileSync(path.resolve(arg('--json')), JSON.stringify(out, null, 1) + '\n');
  return ok ? 0 : 1;
}

module.exports = {checkSeed, scanReason, expectedLines, facts};
if (require.main === module) process.exitCode = main(process.argv.slice(2));
