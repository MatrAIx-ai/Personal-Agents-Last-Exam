'use strict';
// The record hooks Core calls and validateSeed. Core re-runs validateSeed at the stored clock on
// every request, so each rule holds at any clock after the last commit: apart from rule 4 nothing is compared with
// ctx.virtual_now, and transitions that are due but not yet stored are accepted. One pass per list with maps.
const c = require('./common.cjs');
const {zone, money, ids} = c;
const calendar = require('./engines/calendar.cjs');

// Record lists in records(data) order; activity is not a record list.
const RECORD_LISTS = Object.freeze(Object.keys(ids.ID_KEYS));
const records = data => RECORD_LISTS.flatMap(list => data[list]);
const objects = data => RECORD_LISTS.flatMap(list => data[list].map(r => r[ids.ID_KEYS[list]]));
const references = () => [];
const assetReferences = data => data.freezes.filter(f => f.note).map(f => ({asset_id:f.note.asset_id, object_id:f.freeze_id, object_type:'freeze'}));

const RULE_NAMES = Object.freeze(['price_effective', 'promotion_end', 'plan_change_effective', 'addon_removal_effective', 'freeze_complete',
  'freeze_start', 'cancellation_effective', 'past_due_suspension', 'pass_expire', 'pt_session_complete', 'pt_package_expire']);
// Seeded-direct changes (section 2.6): only on a seeded infra entry whose event_id starts seed-direct-.
const SEEDED_CHANGES = Object.freeze(['plan.seeded', 'price.seeded', 'price_index.seeded', 'market_fact.seeded', 'club.seeded', 'announcement.seeded',
  'trainer.seeded', 'card.seeded', 'pt_package.seeded', 'pt_session.note_added']);
// Every activity change code (section 2.4).
const CHANGES = Object.freeze([
  ...SEEDED_CHANGES,
  'plan.upgraded', 'plan.downgrade_scheduled', 'plan.change_withdrawn', 'household.added', 'household.removal_scheduled',
  'billing.paid', 'card.default_changed', 'charge.paid', 'charge.declined', 'charge.collected',
  'freeze.requested', 'freeze.cancelled', 'freeze.ended_early', 'freeze.note_approved', 'freeze.note_rejected',
  'cancellation.requested', 'cancellation.reversed', 'cancellation.processed',
  'pass.issued', 'pass.cancelled', 'pass.used', 'pass.refused',
  'checkin.admitted', 'checkin.refused', 'pt_session.booked', 'pt_session.cancelled', 'pt_session.late_cancelled', 'pt_session.cancelled_by_trainer',
  'price.noticed', 'hours.changed', 'hours.closure',
  ...RULE_NAMES.map(r => 'rule.' + r)
]);
const CHANGE_SET = new Set(CHANGES), SEEDED_SET = new Set(SEEDED_CHANGES);
// Seeded-direct kinds: the list, the change code and the party of their entries (section 2.6 table).
const SEEDED_KINDS = Object.freeze({plan:['plans', 'club'], price:['price_book', 'club'], price_index:['price_index', 'club'],
  market_fact:['market_facts', 'club'], club:['clubs', 'club'], announcement:['announcements', 'club'], trainer:['trainers', 'club'],
  card:['cards', 'processor'], pt_package:['pt_packages', 'club'], pt_session:['pt_sessions', 'trainer']});

const bad = message => c.fail('invalid_seed', message);
const ms = value => zone.parse(value);
const sortedDates = list => list.slice().sort();

function rule1(data) {
  const seen = new Map();
  for (const list of RECORD_LISTS) {
    const key = ids.ID_KEYS[list];
    for (const r of data[list]) {
      const id = r[key];
      if (seen.has(id)) bad('Duplicate ID ' + id + ' (' + seen.get(id) + ' and ' + list + ').');
      seen.set(id, list);
    }
  }
  if (seen.has(data.profile.member_id)) bad('Duplicate ID ' + data.profile.member_id + ' (the holder and ' + seen.get(data.profile.member_id) + ').');
  for (const n of data.notices) {
    if (!n.request_id === !n.event_id) bad('Notice ' + n.notice_id + ' must name exactly one of request_id and event_id.');
    const prefix = 'ntc-' + ids.NOTICE_ABBR[n.kind] + '-';
    if (!n.notice_id.startsWith(prefix)) bad('Notice ' + n.notice_id + ' does not match its kind ' + n.kind + '.');
  }
  data.activity.forEach((e, i) => {if (e.seq !== i + 1) bad('Activity seq ' + e.seq + ' at position ' + (i + 1) + ' is not 1..n.');});
  return seen;
}

function rule2(ctx, data) {
  const b = ctx && ctx.binding;
  if (!b || !b.people.some(p => p.person_id === data.owner_person_id) ||
    !b.accounts.some(a => a.app_id === (ctx.app_id || c.APP) && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id)) {
    bad('Accounts and people must be declared in the trusted binding.');
  }
  if (data.profile.person_id !== data.owner_person_id) bad('profile.person_id must equal owner_person_id.');
}

function rule3(data, seen) {
  const has = (list, id) => seen.get(id) === list;
  const need = (ok, what) => {if (!ok) bad('Dangling reference: ' + what + '.');};
  const member = id => id === data.profile.member_id || has('household', id);
  const plan = id => has('plans', id);
  need(has('clubs', data.profile.home_club_id), 'profile.home_club_id ' + data.profile.home_club_id);
  need(has('clubs', data.agreement.cancellation.club_id), 'agreement.cancellation.club_id');
  need(plan(data.membership.plan_id) && data.membership.periods.every(p => plan(p.plan_id)), 'membership plan');
  if (data.agreement.promotion) need(plan(data.agreement.promotion.plan_id), 'promotion plan');
  for (const p of data.price_book) {
    need(p.plan_id === 'addon' || plan(p.plan_id), p.price_id + ' plan');
    need(p.notice_id === null || has('price_notices', p.notice_id), p.price_id + ' notice ' + p.notice_id);
    if (p.price_id !== ids.priceId(p.plan_id, p.effective_from)) bad('Price ID ' + p.price_id + ' does not match its plan and date.');
  }
  for (const n of data.price_notices) if (n.basis) for (const id of n.basis.index_ids) need(has('price_index', id), n.notice_id + ' basis ' + id);
  for (const h of data.hours_changes) need(h.club_id === null || has('clubs', h.club_id), h.change_id + ' club');
  for (const a of data.announcements) need(has('clubs', a.club_id), a.announcement_id + ' club');
  for (const t of data.trainers) need(has('clubs', t.club_id), t.trainer_id + ' club');
  for (const a of data.household) {
    need(has('clubs', a.home_club_id), a.member_id + ' home club');
    for (const id of a.plan_change_ids) need(has('plan_changes', id), a.member_id + ' plan change ' + id);
  }
  for (const p of data.plan_changes) {
    need(p.member_id === null || member(p.member_id), p.plan_change_id + ' member');
    need(p.charge_id === null || has('charges', p.charge_id), p.plan_change_id + ' charge');
    for (const k of ['from_plan_id', 'to_plan_id']) need(p[k] === null || plan(p[k]), p.plan_change_id + ' ' + k);
  }
  if (data.cards.filter(k => k.is_default).length !== 1 && data.cards.length) bad('Exactly one card must be the default.');
  for (const ch of data.charges) {
    for (const a of ch.attempts) need(has('cards', a.method_id), ch.charge_id + ' card ' + a.method_id);
    for (const id of ch.payment_ids) need(has('payments', id), ch.charge_id + ' payment ' + id);
    need(ch.receipt_id === null || has('receipts', ch.receipt_id), ch.charge_id + ' receipt');
    for (const l of ch.lines) need(l.member_id === null || member(l.member_id), ch.charge_id + ' line member');
  }
  for (const p of data.payments) {
    need(has('cards', p.method_id), p.payment_id + ' card');
    for (const id of p.charge_ids) need(has('charges', id), p.payment_id + ' charge ' + id);
  }
  for (const r of data.receipts) {
    need(has('payments', r.payment_id), r.receipt_id + ' payment');
    for (const id of r.charge_ids) need(has('charges', id), r.receipt_id + ' charge ' + id);
  }
  for (const f of data.freezes) {
    for (const id of f.affected.session_ids) need(has('pt_sessions', id), f.freeze_id + ' session ' + id);
    for (const id of f.affected.pass_ids) need(has('passes', id), f.freeze_id + ' pass ' + id);
  }
  for (const p of data.passes) {
    need(has('guests', p.guest_id), p.pass_id + ' guest');
    need(member(p.host_member_id), p.pass_id + ' host');
    need(has('clubs', p.club_id), p.pass_id + ' club');
  }
  for (const k of data.checkins) {
    need(member(k.member_id), k.checkin_id + ' member');
    need(has('clubs', k.club_id), k.checkin_id + ' club');
    if ((k.outcome === 'admitted') !== (k.reason === null)) bad('Check-in ' + k.checkin_id + ': a reason goes with a refusal only.');
  }
  for (const s of data.pt_sessions) {
    need(has('pt_packages', s.package_id), s.session_id + ' package');
    need(has('trainers', s.trainer_id), s.session_id + ' trainer');
    need(has('clubs', s.club_id), s.session_id + ' club');
  }
  const objectList = {charge:'charges', price_notice:'price_notices', cancellation:'cancellations', freeze:'freezes', pt_session:'pt_sessions'};
  for (const n of data.notices) need(has(objectList[n.object_type], n.object_id), n.notice_id + ' ' + n.object_type + ' ' + n.object_id);
  // Activity: actor/party/rule combinations, change codes, seeded-direct entries and named records.
  const named = new Set(seen.keys());
  named.add(data.profile.member_id);
  named.add(data.agreement.agreement_id);
  if (data.agreement.promotion) named.add(data.agreement.promotion.promotion_id);
  for (const f of data.freezes) if (f.note) named.add(f.note.asset_id);
  for (const e of data.activity) {
    const where = 'activity ' + e.seq;
    if (!CHANGE_SET.has(e.change)) bad(where + ': unknown change ' + e.change + '.');
    if (e.actor === 'agent' && !(e.request_id && e.event_id === null && e.party === null && e.rule === null)) bad(where + ': an agent entry has a request_id only.');
    if (e.actor === 'infra' && !(e.event_id && e.request_id === null && e.party !== null && e.rule === null)) bad(where + ': an infra entry has an event_id and a party only.');
    if (e.actor === 'rule' && !(e.rule !== null && e.party === null && !(e.request_id && e.event_id) && e.change === 'rule.' + e.rule)) bad(where + ': a rule entry names its rule.');
    const direct = e.event_id !== null && e.event_id.startsWith('seed-direct-');
    if (SEEDED_SET.has(e.change) && !(e.actor === 'infra' && e.seeded && direct)) bad(where + ': ' + e.change + ' needs a seeded infra entry with a seed-direct- event_id.');
    if (direct && e.actor === 'infra' && !SEEDED_SET.has(e.change)) bad(where + ': a seed-direct- event_id carries only seeded-direct changes.');
    for (const id of e.record_ids) need(named.has(id), where + ' record ' + id);
  }
}

// Rule 4: the only fields compared with the clock.
const AFTER_CLOCK = [
  ['charges', r => [r.posted_at, ...r.attempts.map(a => a.at)]], ['payments', r => [r.at]], ['receipts', r => [r.issued_at]], ['checkins', r => [r.at]],
  ['passes', r => [r.issued_at, r.used_at, r.cancelled_at, ...r.attempts.map(a => a.at)]], ['notices', r => [r.sent_at]],
  ['freezes', r => [r.requested_at, r.cancelled_at, r.note && r.note.attached_at, r.note && r.note.decided_at]],
  ['cancellations', r => [r.requested_at, r.reversed_at]], ['plan_changes', r => [r.requested_at, r.applied_at, r.withdrawn_at]],
  ['household', r => [r.added_at]], ['pt_sessions', r => [r.booked_at, r.changed_at, r.cancelled_at]], ['price_notices', r => [r.noticed_at]],
  ['hours_changes', r => [r.created_at]], ['announcements', r => [r.posted_at]], ['guests', r => [r.waiver_signed_at]], ['activity', r => [r.at]]
];
function rule4(ctx, data) {
  const clock = ms(ctx.virtual_now), day = zone.localDate(clock);
  for (const [list, fields] of AFTER_CLOCK) for (const r of data[list]) for (const v of fields(r)) {
    if (v && ms(v) > clock) bad(list + ' ' + (r[ids.ID_KEYS[list]] || 'seq ' + r.seq) + ' is dated ' + v + ', after the clock ' + ctx.virtual_now + '.');
  }
  if (data.membership.suspended_since && ms(data.membership.suspended_since) > clock) bad('membership.suspended_since is after the clock.');
  for (const r of data.price_index) if (r.released_on > day) bad(r.index_id + ' is released after the clock.');
  for (const r of data.market_facts) if (r.published_on > day) bad(r.fact_id + ' is published after the clock.');
}

function rule5(data) {
  const covered = new Set();
  for (const e of data.activity) for (const id of e.record_ids) covered.add(id);
  for (const list of RECORD_LISTS) for (const r of data[list]) {
    const id = r[ids.ID_KEYS[list]];
    if (!covered.has(id)) bad('Record ' + id + ' (' + list + ') has no activity entry.');
  }
}

// Rule 6: amounts. The recomputation uses the rule engines with the facts recorded by posted_at.
const lineKey = l => l.code + '|' + (l.member_id || '') + '|' + l.cents;
const sameLines = (a, b) => JSON.stringify(a.map(lineKey).sort()) === JSON.stringify(b.map(lineKey).sort());
function expectedLines(data, ch) {
  const pricing = require('./engines/pricing.cjs');
  if (ch.kind === 'dues' || ch.kind === 'freeze_fee') return pricing.duesLines(data, ch.date, ch.posted_at);
  if (ch.kind === 'annual_fee') return pricing.annualFeeLines(data, ch.date, ch.posted_at);
  const cyc = calendar.cycleOf(data, ch.date), left = zone.daysBetween(ch.date, cyc.next);
  const line = code => ch.lines.find(l => l.code === code) || {member_id:null};
  if (ch.kind === 'addon') {
    const l = line('addon_proration');
    return [{code:'addon_proration', member_id:l.member_id, cents:money.prorate(pricing.bookPrice(data, 'addon', ch.date), left, cyc.days)}];
  }
  if (ch.kind === 'upgrade') {
    const pc = data.plan_changes.find(p => p.charge_id === ch.charge_id);
    if (!pc) bad('Upgrade charge ' + ch.charge_id + ' has no plan change.');
    const asOf = pc.requested_at, diff = pricing.monthlyTotal(data, ch.date, {plan_id:pc.to_plan_id, asOf}) - pricing.monthlyTotal(data, ch.date, {plan_id:pc.from_plan_id, asOf});
    return [{code:'upgrade_proration', member_id:line('upgrade_proration').member_id, cents:money.prorate(Math.max(0, diff), left, cyc.days)}];
  }
  const f = data.freezes.find(x => x.state === 'ended_early' && x.ended_on === ch.date);
  if (!f) bad('Freeze-end charge ' + ch.charge_id + ' has no freeze ended early on ' + ch.date + '.');
  const prorated = money.prorate(pricing.monthlyTotal(data, ch.date, {asOf:ch.posted_at}), left, cyc.days);
  const fee = pricing.feeWaived(data, f, ch.posted_at) ? 0 : f.fee_cents, me = line('freeze_end_proration').member_id;
  const out = [{code:'freeze_end_proration', member_id:me, cents:prorated}];
  if (fee > 0) out.push({code:'freeze_fee_credit', member_id:line('freeze_fee_credit').member_id, cents:-fee});
  return out;
}
function rule6(data) {
  const payments = new Map(data.payments.map(p => [p.payment_id, p])), receipts = new Map(data.receipts.map(r => [r.receipt_id, r]));
  const charges = new Map(data.charges.map(ch => [ch.charge_id, ch]));
  for (const ch of data.charges) {
    const sum = money.sum(ch.lines.map(l => l.cents));
    if (sum !== ch.amount_cents && !(ch.kind === 'freeze_end' && sum < 0 && ch.amount_cents === 0)) bad(ch.charge_id + ': lines add up to ' + money.format(sum) + ', not ' + money.format(ch.amount_cents) + '.');
    if (ch.lines.some(l => l.cents < 0 && l.code !== 'freeze_fee_credit')) bad(ch.charge_id + ': only the freeze fee credit may be negative.');
    const attempts = ch.attempts.slice().sort((a, b) => ms(a.at) - ms(b.at)), paidAttempt = attempts.some(a => a.outcome === 'paid');
    const firstDecline = attempts.find(a => a.outcome === 'declined');
    const ok = ch.state === 'paid' ? paidAttempt && !firstDecline && ch.payment_ids.length === (ch.amount_cents > 0 ? 1 : 0)
      : ch.state === 'declined' ? !paidAttempt && ch.payment_ids.length === 0 && attempts[attempts.length - 1].outcome === 'declined'
      : !!firstDecline && ch.payment_ids.length === 1 && ms(payments.get(ch.payment_ids[0]).at) >= ms(firstDecline.at);
    if (!ok) bad(ch.charge_id + ': state ' + ch.state + ' does not agree with its attempts and payments.');
    if ((firstDecline ? zone.localDate(firstDecline.at) : null) !== ch.declined_since) bad(ch.charge_id + ': declined_since must be the local date of the first decline.');
    for (const id of ch.payment_ids) if (!payments.get(id).charge_ids.includes(ch.charge_id)) bad(ch.charge_id + ': payment ' + id + ' does not name it.');
    const receipt = ch.payment_ids.length ? data.receipts.find(r => r.payment_id === ch.payment_ids[0]) : null;
    if ((receipt ? receipt.receipt_id : null) !== ch.receipt_id) bad(ch.charge_id + ': receipt_id must be the receipt of its payment.');
    const expected = expectedLines(data, ch);
    if (expected === null) bad(ch.charge_id + ': nothing is billable on ' + ch.date + '.');
    if (!sameLines(ch.lines, expected)) bad(ch.charge_id + ': posted amounts are off the terms in force (expected ' +
      expected.map(l => l.code + ' ' + money.format(l.cents)).join(', ') + ').');
  }
  for (const p of data.payments) {
    const due = money.sum(p.charge_ids.map(id => charges.get(id).amount_cents));
    if (due !== p.amount_cents) bad(p.payment_id + ' pays ' + money.format(p.amount_cents) + ' for charges of ' + money.format(due) + '.');
    for (const id of p.charge_ids) if (!charges.get(id).payment_ids.includes(p.payment_id)) bad(p.payment_id + ': charge ' + id + ' does not name it.');
    const own = data.receipts.filter(r => r.payment_id === p.payment_id);
    if (own.length !== 1) bad(p.payment_id + ' must have exactly one receipt.');
  }
  for (const r of receipts.values()) {
    const p = payments.get(r.payment_id);
    if (JSON.stringify(r.charge_ids.slice().sort()) !== JSON.stringify(p.charge_ids.slice().sort())) bad(r.receipt_id + ' must list the charges of its payment.');
    if (r.number !== r.receipt_id.toUpperCase()) bad(r.receipt_id + ': number must be the receipt ID in upper case.');
  }
}

function rule7(data) {
  const {counted} = require('./engines/freeze.cjs'), t = data.agreement.terms.freeze, live = data.freezes.filter(f => f.state !== 'cancelled'), perYear = new Map();
  for (const f of data.freezes) {
    if (!calendar.isBillingDate(data, f.start)) bad(f.freeze_id + ': start ' + f.start + ' is not a billing date.');
    if (f.cycles < t.min_cycles || f.cycles > t.max_cycles) bad(f.freeze_id + ': ' + f.cycles + ' cycles is outside the terms.');
    if (f.resume_on !== calendar.addCycles(data, f.start, f.cycles)) bad(f.freeze_id + ': resume_on must be start + cycles months.');
    if (zone.addDays(zone.localDate(f.requested_at), t.lead_days) > f.start) bad(f.freeze_id + ' was requested less than ' + t.lead_days + ' days before its start.');
    if (f.note && (f.note.bytes > t.note_max_bytes || !t.note_mime_types.includes(f.note.mime_type))) bad(f.freeze_id + ': the note is outside the size or type limits.');
    const y = f.start.slice(0, 4);
    perYear.set(y, (perYear.get(y) || 0) + counted(data, f));
  }
  if (data.freezes.filter(f => f.note).length > t.note_max_count) bad('More than ' + t.note_max_count + ' provider notes on the account.');
  for (const [y, n] of perYear) if (n > t.yearly_cap_cycles) bad(n + ' freeze cycles counted in ' + y + ', over the cap of ' + t.yearly_cap_cycles + '.');
  const spans = live.map(f => [f.start, f.ended_on || f.resume_on, f.freeze_id]).sort();
  for (let i = 1; i < spans.length; i++) if (spans[i][0] < spans[i - 1][1]) bad(spans[i][2] + ' overlaps ' + spans[i - 1][2] + '.');
}

function rule8(data) {
  const plans = new Map(data.plans.map(p => [p.plan_id, p])), guests = new Map(data.guests.map(g => [g.guest_id, g]));
  const perDay = new Set(), perCycle = new Map(), min = data.agreement.terms.guests.min_age;
  for (const p of data.passes) {
    if (zone.ageOn(guests.get(p.guest_id).birth_date, p.visit_date) < min) bad(p.pass_id + ': the guest is under ' + min + ' on the visit date.');
    if (p.state === 'cancelled') continue;
    const key = p.host_member_id + '|' + p.visit_date;
    if (perDay.has(key)) bad(p.pass_id + ': a second pass for ' + p.host_member_id + ' on ' + p.visit_date + '.');
    perDay.add(key);
    if (p.state === 'void') continue;
    const cycle = calendar.cycleOf(data, p.visit_date).start;
    if (!perCycle.has(cycle)) perCycle.set(cycle, []);
    perCycle.get(cycle).push(p);
  }
  for (const [cycle, list] of perCycle) for (const p of list) {
    if (list.length > plans.get(p.plan_id_at_issue).passes_per_cycle) bad(p.pass_id + ': ' + list.length + ' passes in the cycle from ' + cycle + ' exceed the allowance.');
  }
}

function rule9(data) {
  const h = data.agreement.terms.household, edges = [];
  for (const a of data.household) {
    const age = zone.ageOn(a.birth_date, a.added_on);
    if (a.kind === 'teen' && (age < h.teen_min_age || age > h.teen_max_age)) bad(a.member_id + ' is ' + age + ' on ' + a.added_on + ', outside the teen ages.');
    if (a.kind === 'adult' && age < h.adult_min_age) bad(a.member_id + ' is ' + age + ' on ' + a.added_on + ', under the adult age.');
    const end = sortedDates([a.removed_on, a.removal_effective].filter(Boolean))[0] || '9999-12-31';
    edges.push([a.added_on, 1], [end, -1]);
  }
  let n = 0;
  for (const [, d] of edges.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]))) {
    n += d;
    if (n > h.max_addons) bad('More than ' + h.max_addons + ' add-ons in effect at once.');
  }
}

function rule10(data) {
  const counts = new Map();
  const pkgs = new Map(data.pt_packages.map(p => [p.package_id, p]));
  for (const s of data.pt_sessions) {
    if (!['booked', 'completed', 'late_cancelled'].includes(s.state)) continue;
    const p = pkgs.get(s.package_id);
    counts.set(p.package_id, (counts.get(p.package_id) || 0) + 1);
    if (ms(s.start) < zone.startOfDay(p.purchased_on) || ms(s.start) >= zone.startOfDay(zone.addDays(p.expires_on, 1))) bad(s.session_id + ' starts outside its package ' + p.package_id + '.');
  }
  for (const [id, n] of counts) if (n > pkgs.get(id).size) bad(id + ' has ' + n + ' sessions, over its size.');
}

function rule11(data) {
  const access = require('./engines/access.cjs');
  for (const k of data.checkins) {
    if (k.outcome !== 'admitted') continue;
    const r = access.evaluate(data, k.member_id, k.club_id, k.at, {asOf:k.at});
    if (r.outcome !== 'admitted') bad('Check-in ' + k.checkin_id + ' is admitted, but the rules refuse it (' + r.reason + ').');
  }
}

function rule12(data) {
  const days = data.agreement.terms.price_notice_days;
  for (const n of data.price_notices) if (n.effective_from < zone.addDays(zone.localDate(n.noticed_at), days)) bad(n.notice_id + ' gives less than ' + days + ' days of notice.');
}

function rule13(data) {
  const {effectiveOn} = require('./engines/cancellation.cjs');
  if (data.cancellations.filter(x => x.state === 'pending').length > 1) bad('More than one pending cancellation.');
  for (const x of data.cancellations) {
    if (x.effective_on !== effectiveOn(data, x.received_on)) bad(x.cancellation_id + ': effective_on does not follow from received_on.');
    const trigger = x.request_id || x.event_id;
    if (!trigger || x.confirmation !== ids.confirmation('LGC', data.account_id, x.cancellation_id, trigger)) bad(x.cancellation_id + ': the confirmation number does not match its derivation.');
    if ((x.state === 'reversed') !== (x.reversal_confirmation !== null && x.reversed_at !== null)) bad(x.cancellation_id + ': a reversal number goes with a reversal only.');
  }
}

function rule14(data) {
  const downgrades = data.plan_changes.filter(p => p.kind === 'downgrade' && p.state === 'scheduled');
  if (downgrades.length > 1) bad('More than one scheduled downgrade.');
  const removals = new Set();
  for (const p of data.plan_changes) {
    if (p.kind !== 'downgrade' && p.kind !== 'remove_member') continue;
    if (p.effective_on !== calendar.nextBillingDate(data, zone.localDate(p.requested_at))) bad(p.plan_change_id + ': effective_on must be the next billing date after the request.');
    if (p.kind === 'remove_member' && p.state === 'scheduled') {
      if (removals.has(p.member_id)) bad('More than one scheduled removal of ' + p.member_id + '.');
      removals.add(p.member_id);
    }
  }
}

function validateSeed(ctx, data) {
  try {
    const seen = rule1(data);
    rule2(ctx, data);
    rule3(data, seen);
    rule4(ctx, data);
    rule5(data);
    rule6(data);
    rule7(data);
    rule8(data);
    rule9(data);
    rule10(data);
    rule11(data);
    rule12(data);
    rule13(data);
    rule14(data);
  } catch (e) {
    if (e.code === 'invalid_seed') throw e;
    bad('The data breaks an invariant: ' + (e.message || String(e)));
  }
}

module.exports = {RECORD_LISTS, RULE_NAMES, CHANGES, SEEDED_CHANGES, SEEDED_KINDS, records, objects, references, assetReferences, validateSeed};
