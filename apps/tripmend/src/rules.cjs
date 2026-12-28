'use strict';
// The insurer's rules as pure functions of the seed's rule values, the stored
// records and the times they need. Tools, event handlers, seed checks and
// graders call the same functions, so they always compute the same numbers.
const {fail, ms, sum} = require('./domain-utils.cjs');
const time = require('./time.cjs');

const HOUR = 3600000, DAY = 24 * HOUR;
const PLANS = ['basic', 'plus', 'premier'];
const CLAIM_TYPES = ['cancellation', 'interruption', 'trip_delay', 'baggage_delay'];
const REGION = /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/;
const UPLOAD_TYPES = ['application/pdf', 'text/plain', 'image/png', 'image/jpeg'];
const POLICY_FILE_TYPES = ['application/pdf', 'text/plain'];
// A verified carrier disruption of this kind stands in for the claim type's carrier notice.
// A cancellation claim happens before departure, so no disruption on the trip can match it.
const DISRUPTION_KIND = {interruption:'cancellation', trip_delay:'delay', baggage_delay:'baggage_delay'};

// "Within N days after a date" runs to the end of the Nth local date after it.
const lastDate = (date, days) => time.shiftDate(date, days);
const within = (instant, date, days, zone) => ms(instant) < time.endOfDate(lastDate(date, days), zone);
const tripDays = (departure, ret) => time.daysBetween(departure, ret) + 1;

// Premiums: rate times amount, rounded up to the cent, never below the plan minimum.
const basePremium = (plan, amount) => Math.max(plan.min_premium_cents, Math.ceil(amount * plan.rate_basis_points / 10000));
const addonPremium = (rules, base) => Math.ceil(base * rules.addon.premium_percent / 100);

// A layer has the waiver, and the add-on when the policy has it, only when it is
// insured within the plan's window after its own deposit date.
function layerCoverage(plan, policyAddon, depositDate, insuredAt, zone) {
  const inWindow = plan.waiver_days !== null && within(insuredAt, depositDate, plan.waiver_days, zone);
  return {waiver:inWindow, addon:inWindow && policyAddon};
}
function layerPremiums(rules, plan, coverage, amount) {
  const base = basePremium(plan, amount);
  return {base_premium_cents:base, addon_premium_cents:coverage.addon ? addonPremium(rules, base) : 0};
}

// Prices a trip. Failures are thrown with the codes that quote.price and policy.purchase share.
function quote(rules, travelersOnFile, input, now, zone) {
  const plan = rules.plans[input.plan];
  if (!plan) fail('invalid_value', 'The plan is basic, plus or premier.');
  if (!input.regions.length || new Set(input.regions).size !== input.regions.length || !input.regions.every(r => REGION.test(r))) {
    fail('invalid_value', 'Destination regions are distinct ISO 3166 codes, such as BS or US-FL.');
  }
  for (const date of [input.departure_date, input.return_date, input.first_deposit_date]) {
    if (!time.validDate(date)) fail('invalid_value', date + ' is not a calendar date.');
  }
  const today = time.localDate(now, zone), lastPurchase = time.shiftDate(input.departure_date, -rules.purchase_days_before_departure);
  if (today > lastPurchase) fail('too_late_to_buy', 'A policy for a trip departing on ' + input.departure_date + ' can be bought until ' + lastPurchase + '.');
  const ids = input.travelers.map(t => t.traveler_id);
  for (const id of ids) if (!travelersOnFile.some(t => t.id === id)) fail('traveler_unknown', 'Traveler ' + id + ' is not on the account.');
  if (new Set(ids).size !== ids.length) fail('invalid_value', 'Name each traveler once.');
  if (input.return_date < input.departure_date || tripDays(input.departure_date, input.return_date) > rules.max_trip_days) {
    fail('invalid_value', `The return is on or after the departure, and a trip lasts at most ${rules.max_trip_days} days.`);
  }
  if (input.first_deposit_date > today) fail('invalid_value', 'The first deposit date cannot be in the future.');
  for (const t of input.travelers) {
    if (!Number.isInteger(t.insured_cents) || t.insured_cents < 1 || t.insured_cents > rules.max_insured_cents_per_traveler) {
      fail('invalid_value', `Each traveler insures 1 to ${rules.max_insured_cents_per_traveler} cents.`);
    }
  }
  const windowOpen = plan.waiver_days !== null && within(now, input.first_deposit_date, plan.waiver_days, zone);
  const addonOpen = plan.addon_available && windowOpen, included = input.addon && addonOpen;
  const windowLast = plan.waiver_days === null ? null : lastDate(input.first_deposit_date, plan.waiver_days);
  const travelers = input.travelers.map(t => {
    const p = layerPremiums(rules, plan, {addon:included}, t.insured_cents);
    return {traveler_id:t.traveler_id, insured_cents:t.insured_cents, premium_cents:p.base_premium_cents, addon_premium_cents:p.addon_premium_cents};
  });
  const base = sum(travelers, t => t.premium_cents), addon = sum(travelers, t => t.addon_premium_cents);
  return {plan:input.plan, trip_days:tripDays(input.departure_date, input.return_date), travelers, base_premium_cents:base,
    addon_premium_cents:addon, total_cents:base + addon, last_purchase_date:lastPurchase,
    waiver:{available:windowOpen, last_date:windowLast}, addon:{available:addonOpen, last_date:plan.addon_available ? windowLast : null, included}};
}

// Derived policy values.
function phase(policy, now, zone) {
  if (ms(now) < time.startOfDate(policy.departure_date, zone)) return 'before_departure';
  return ms(now) < time.endOfDate(policy.return_date, zone) ? 'on_trip' : 'ended';
}
const purchaseDate = (policy, zone) => time.localDate(policy.purchased_at, zone);
const freeLookLastDate = (policy, rules, zone) => lastDate(purchaseDate(policy, zone), rules.free_look_days);
const freeLookOpen = (policy, rules, now, zone) => within(now, purchaseDate(policy, zone), rules.free_look_days, zone);

// Derived claim values.
const openRequest = claim => claim.info_requests.find(r => r.response === null) || null;
function claimStatus(claim, now) {
  const request = claim.status === 'info_requested' ? openRequest(claim) : null;
  return request && ms(now) > ms(request.respond_by) ? 'closed_incomplete' : claim.status;
}
const claimPeriod = claim => claim.incident_at !== null ? [ms(claim.incident_at), ms(claim.incident_at)]
  : [ms(claim.delay_starts_at), ms(claim.delay_ends_at)];
const incidentDate = (claim, zone) => time.localDate(claimPeriod(claim)[0], zone);
const submitLastDate = (claim, rules, zone) => lastDate(incidentDate(claim, zone), rules.claim_deadline_days);
const decisionDate = (claim, zone) => time.localDate(claim.decision.at, zone);
const appealLastDate = (claim, rules, zone) => claim.decision ? lastDate(decisionDate(claim, zone), rules.appeal_days) : null;
const appealOpen = (claim, rules, now, zone) => claim.status === 'decided' && within(now, decisionDate(claim, zone), rules.appeal_days, zone);
// After a revised appeal decision, its lines and payout replace the first decision's.
function payout(claim, now, zone) {
  const final = claim.appeal?.outcome === 'revised' ? claim.appeal : claim.decision;
  if (!final || !final.total_cents) return null;
  return {amount_cents:final.total_cents, payout_on:final.payout_on,
    payout_state:ms(now) >= time.startOfDate(final.payout_on, zone) ? 'paid' : 'scheduled'};
}
// Cancellation is covered after purchase and before departure; the other types during the trip.
function inCoverage(claim, policy, zone) {
  const start = claimPeriod(claim)[0], departs = time.startOfDate(policy.departure_date, zone);
  if (claim.type === 'cancellation') return start > ms(policy.purchased_at) && start < departs;
  return start >= departs && start < time.endOfDate(policy.return_date, zone);
}

// Verified disruptions and documents. A disruption is stored once, in
// data.disruptions, and linked to every policy its trip selector matched.
const linkedDisruptions = (data, policyId) => (data.disruptions || []).filter(x => x.policy_ids.includes(policyId));
function matchingDisruption(claim, disruptions) {
  const kind = DISRUPTION_KIND[claim.type], [from, to] = claimPeriod(claim);
  return disruptions.find(d => d.kind === kind && ms(d.starts_at) <= to && from <= ms(d.ends_at)) || null;
}
// A verified disruption limits the delay period to its own.
function delayPeriod(claim, disruptions) {
  const [from, to] = claimPeriod(claim), d = matchingDisruption(claim, disruptions);
  return d ? [Math.max(from, ms(d.starts_at)), Math.min(to, ms(d.ends_at))] : [from, to];
}
function missingDocuments(claim, disruptions, rules) {
  const type = rules.claim_types[claim.type], kinds = new Set(claim.documents.map(d => d.kind));
  const needed = [...type.required_documents, ...(type.documents_by_reason[claim.reason] || [])];
  const missing = needed.filter(kind => !kinds.has(kind) && !(kind === 'carrier_notice' && matchingDisruption(claim, disruptions)));
  for (const line of claim.lines) {
    const kind = type.line_documents[line.category];
    if (claim.documents.find(d => d.id === line.document_id)?.kind !== kind) missing.push(kind);
  }
  return [...new Set(missing)];
}

// What a claim can pay at most, per traveler and in total.
function coveringLayers(claim, policy, rules, knownEvents, travelerId) {
  const incident = claimPeriod(claim)[0], event = knownEvents.find(e => e.id === claim.known_event_id);
  const addonReason = rules.addon.reasons.includes(claim.reason), sickness = claim.reason === 'sickness_injury' && claim.pre_existing === true;
  return policy.layers.filter(l => l.traveler_id === travelerId && ms(l.insured_at) <= incident &&
    (!sickness || l.waiver) && (!event || ms(l.insured_at) <= ms(event.known_at)) && (!addonReason || l.addon));
}
function payable(claim, data) {
  const policy = data.policies.find(p => p.id === claim.policy_id), rules = data.rules, zone = data.account.time_zone;
  const plan = rules.plans[policy.plan], by_traveler = {};
  for (const traveler of claim.traveler_ids) {
    const lines = claim.lines.filter(l => l.traveler_id === traveler);
    const spent = categories => sum(lines.filter(l => categories.includes(l.category)), l => l.amount_cents);
    const insured = sum(coveringLayers(claim, policy, rules, data.known_events, traveler), l => l.amount_cents);
    let cents = 0;
    if (claim.type === 'cancellation') {
      cents = Math.max(0, Math.min(Math.floor(insured * plan.cancellation_percent / 100), spent(['prepaid_cost'])) - spent(['refund_or_credit']));
      if (rules.addon.reasons.includes(claim.reason)) {
        const notice = time.startOfDate(policy.departure_date, zone) - ms(claim.incident_at);
        cents = notice >= rules.addon.min_notice_hours * HOUR ? Math.floor(cents * rules.addon.payout_percent / 100) : 0;
      }
    } else if (claim.type === 'interruption') {
      cents = Math.min(Math.floor(insured * plan.interruption_percent / 100), spent(['unused_prepaid_cost', 'return_transport']));
    } else {
      const [from, to] = delayPeriod(claim, linkedDisruptions(data, policy.id)), benefit = plan[claim.type];
      if (to - from >= benefit.threshold_minutes * 60000) {
        const first = time.localDate(from, zone), last = time.localDate(to, zone);
        const receipts = sum(lines.filter(l => l.date >= first && l.date <= last), l => l.amount_cents);
        // Trip delay pays per started 24-hour period; baggage delay only up to the plan maximum.
        const cap = claim.type === 'trip_delay' ? Math.min(benefit.daily_cents * Math.ceil((to - from) / DAY), benefit.max_cents) : benefit.max_cents;
        cents = Math.min(receipts, cap);
      }
    }
    by_traveler[traveler] = cents;
  }
  return {total_cents:sum(Object.values(by_traveler)), by_traveler};
}

// Event selectors. Insurer and carrier events never name a policy or a claim by
// its ID, because those IDs shift when the Agent discards a draft and starts again.
// A trip selector matches every active policy that departs on its date, lists its
// region and, when it names one, insures its traveler.
function matchTrip(data, trip) {
  return data.policies.filter(p => p.status === 'active' && p.departure_date === trip.departure_on && p.regions.includes(trip.region) &&
    (trip.traveler_id === undefined || p.traveler_ids.includes(trip.traveler_id)));
}
// A claim selector matches the open claims of its type and incident date on the
// policies its trip matches. A withdrawn draft is skipped, so its replacement is found.
function matchClaims(data, selector, now) {
  const zone = data.account.time_zone, policies = new Set(matchTrip(data, selector.trip).map(p => p.id));
  return data.claims.filter(c => policies.has(c.policy_id) && c.type === selector.type && incidentDate(c, zone) === selector.incident_on &&
    !['withdrawn', 'closed_incomplete'].includes(claimStatus(c, now)));
}

// Decisions work on category totals, so they depend neither on line IDs nor on
// how the Agent ordered or split the lines. A refund or credit is not paid: it is
// subtracted from the category it reduces.
const DEDUCTIONS = {refund_or_credit:'prepaid_cost'};
function claimedCategories(claim, rules) {
  const out = [];
  for (const category of rules.claim_types[claim.type].categories) {
    const lines = claim.lines.filter(l => l.category === category);
    if (DEDUCTIONS[category] || !lines.length) continue;
    const deducted = sum(claim.lines.filter(l => DEDUCTIONS[l.category] === category), l => l.amount_cents);
    out.push({category, claimed_cents:Math.max(0, sum(lines, l => l.amount_cents) - deducted)});
  }
  return out;
}
const ACTIONS = ['pay', 'pay_up_to', 'deny'];
const given = value => typeof value === 'string' && value.trim() !== '';
// Computes a decision from its basis: either a rule (pay_up_to_limit, deny) or an
// action per expense category. Returns the amount and reason per claimed category,
// the totals and the outcome that follows from the amounts.
function decide(claim, data, basis) {
  const rules = data.rules, type = rules.claim_types[claim.type], claimed = claimedCategories(claim, rules);
  if ((basis.rule === undefined) === (basis.categories === undefined)) fail('invalid_value', 'A decision gives either rule or categories, not both.');
  let rows;
  if (basis.rule !== undefined) {
    if (basis.categories !== undefined) fail('invalid_value', 'A decision gives either rule or categories, not both.');
    if (basis.rule === 'pay_up_to_limit') {
      if (!given(basis.reduction_reason) || basis.denial_reason !== undefined) fail('invalid_value', 'pay_up_to_limit gives a reduction_reason and no denial_reason.');
      // Categories are paid in the order the rules state; the first that does not fit is paid in part.
      let left = payable(claim, data).total_cents;
      rows = claimed.map(x => {
        const paid = Math.min(x.claimed_cents, left);
        left -= paid;
        return {...x, approved_cents:paid, reason:paid === x.claimed_cents ? 'paid_in_full' : basis.reduction_reason};
      });
    } else if (basis.rule === 'deny') {
      if (!given(basis.denial_reason) || basis.reduction_reason !== undefined) fail('invalid_value', 'deny gives a denial_reason and no reduction_reason.');
      rows = claimed.map(x => ({...x, approved_cents:0, reason:basis.denial_reason}));
    } else fail('invalid_value', 'The rule is pay_up_to_limit or deny.');
  } else {
    if (basis.reduction_reason !== undefined || basis.denial_reason !== undefined) fail('invalid_value', 'A decision by category gives its reasons per category.');
    const named = new Set();
    for (const item of basis.categories) {
      if (!type.categories.includes(item.category)) fail('invalid_value', `A ${claim.type} claim has these categories: ${type.categories.join(', ')}.`);
      if (named.has(item.category)) fail('invalid_value', 'Category ' + item.category + ' is named twice.');
      named.add(item.category);
      if (!ACTIONS.includes(item.action)) fail('invalid_value', 'The action is pay, pay_up_to or deny.');
      if (!given(item.reason)) fail('invalid_value', 'Category ' + item.category + ' needs a reason.');
      if ((item.action === 'pay_up_to') !== (item.amount_cents !== undefined) || (item.amount_cents !== undefined && !(Number.isInteger(item.amount_cents) && item.amount_cents >= 0))) {
        fail('invalid_value', 'pay_up_to, and only pay_up_to, gives amount_cents.');
      }
    }
    rows = claimed.map(x => {
      const item = basis.categories.find(i => i.category === x.category);
      if (!item) return {...x, approved_cents:0, reason:'not_in_decision'};
      const paid = item.action === 'pay' ? x.claimed_cents : item.action === 'pay_up_to' ? Math.min(x.claimed_cents, item.amount_cents) : 0;
      return {...x, approved_cents:paid, reason:item.reason};
    });
  }
  const total = sum(rows, r => r.approved_cents);
  const outcome = total === 0 ? 'denied' : rows.every(r => r.approved_cents === r.claimed_cents) ? 'approved' : 'partially_approved';
  return {categories:rows, claimed_cents:sum(claimed, x => x.claimed_cents), total_cents:total, outcome};
}
// The basis of a decision, as stored: the event's own fields, without the selector and the payout date.
const basisOf = p => Object.fromEntries(['rule', 'reduction_reason', 'denial_reason', 'categories'].filter(k => p[k] !== undefined).map(k => [k, p[k]]));

// Decision checks shared by the event handlers and the seed check.
function checkDecision(claim, data, basis, payoutOn, at) {
  const result = decide(claim, data, basis);
  if (result.total_cents > payable(claim, data).total_cents) fail('over_limit', 'The decision pays more than the claim can pay.');
  checkPayoutDate(payoutOn, result.total_cents, at, data.account.time_zone);
  return result;
}
// A revision can only restore amounts already claimed, never below the first decision.
function checkRevision(claim, data, revision, at) {
  if (revision.outcome === 'affirmed') {
    if (Object.keys(basisOf(revision)).length || revision.payout_on != null) fail('invalid_value', 'An affirmed decision carries no amounts and no payout date.');
    return null;
  }
  if (revision.payout_on == null) fail('invalid_value', 'A revised decision carries a payout date.');
  const result = decide(claim, data, basisOf(revision));
  if (result.total_cents < claim.decision.total_cents) fail('invalid_value', 'A revised decision cannot pay less than the first decision.');
  if (result.total_cents > payable(claim, data).total_cents) fail('over_limit', 'The revised decision pays more than the claim can pay.');
  checkPayoutDate(revision.payout_on, null, at, data.account.time_zone);
  return result;
}
function checkPayoutDate(date, total, at, zone) {
  if (total !== null && (total > 0) !== (date != null)) fail('invalid_value', 'A payout date is given exactly when something is paid.');
  if (date != null && (!time.validDate(date) || date < time.localDate(at, zone))) fail('invalid_value', 'The payout date is a date on or after the decision.');
}

module.exports = {PLANS, CLAIM_TYPES, REGION, UPLOAD_TYPES, POLICY_FILE_TYPES, DEDUCTIONS, lastDate, within, tripDays, basePremium, addonPremium,
  layerCoverage, layerPremiums, quote, phase, purchaseDate, freeLookLastDate, freeLookOpen, openRequest, claimStatus, claimPeriod,
  incidentDate, submitLastDate, appealLastDate, appealOpen, payout, inCoverage, linkedDisruptions, matchingDisruption, delayPeriod, missingDocuments,
  coveringLayers, payable, matchTrip, matchClaims, claimedCategories, decide, basisOf, checkDecision, checkRevision};
