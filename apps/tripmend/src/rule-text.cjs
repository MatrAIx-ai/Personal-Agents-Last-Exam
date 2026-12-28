'use strict';
// Every rule in words, filled in with the seed's own values, so that an Agent
// can learn the whole rule book from tripmend.rules.get.
const {PLANS} = require('./rules.cjs');
const {money} = require('./domain-utils.cjs');

const hours = minutes => minutes % 60 ? minutes + ' minutes' : minutes / 60 + ' hours';
const words = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);

function planText(p) {
  const window = p.waiver_days === null ? 'It has no pre-existing condition waiver and no add-on.'
    : `The waiver${p.addon_available ? ' and the add-on are' : ' is'} available within ${p.waiver_days} days after the first trip deposit.`;
  return `${p.name}: premium rate ${(p.rate_basis_points / 100).toFixed(1)}% of each traveler's insured cost, rounded up to the cent, ` +
    `with a minimum of ${money(p.min_premium_cents)}. Covers cancellation up to ${p.cancellation_percent}% and interruption up to ` +
    `${p.interruption_percent}% of the insured cost. Trip delay pays from a delay of ${hours(p.trip_delay.threshold_minutes)}, ` +
    `${money(p.trip_delay.daily_cents)} per started 24-hour period, up to ${money(p.trip_delay.max_cents)}. Baggage delay pays from a delay of ` +
    `${hours(p.baggage_delay.threshold_minutes)}, up to ${money(p.baggage_delay.max_cents)}. ${window}`;
}

function statements(r, zone) {
  return [
    ['time', `Every date window counts local dates in ${zone}. "Within N days after a date" runs to 23:59:59 local time on the Nth date after it. ` +
      'A trip starts at 00:00 local time on its departure date and ends at 23:59:59 local time on its return date. Hour limits count elapsed time. ' +
      'Amounts are whole US cents; other currencies are not supported.'],
    ...PLANS.map(id => ['plan_' + id, planText(r.plans[id])]),
    ['purchase', `A policy can be bought until ${r.purchase_days_before_departure} day before departure. A trip lasts at most ${r.max_trip_days} ` +
      `days, counting the departure and return dates, and each traveler insures at most ${money(r.max_insured_cents_per_traveler)}. ` +
      'The confirmed premium must equal the computed total. The pre-existing condition waiver is included automatically when the policy is bought ' +
      `within the plan's waiver period after the first trip deposit. Otherwise, sickness treated in the ${r.pre_existing_lookback_days} days ` +
      'before purchase is not covered.'],
    ['addon', `The cancel-for-any-reason add-on costs ${r.addon.premium_percent}% of the base premium, rounded up to the cent for each cost layer, ` +
      `and has the same window as the waiver. It covers cancellation for ${words(r.addon.reasons)}. It pays ${r.addon.payout_percent}% of the ` +
      `covered amount, rounded down to the cent, and only if the trip is cancelled at least ${r.addon.min_notice_hours} hours before departure.`],
    ['cost_layers', 'Each insured amount is a cost layer with its own deposit date and purchase time, priced like a traveler at purchase. ' +
      'A layer added later has the waiver, and the add-on when the policy has it, only if it is insured within the waiver period after its ' +
      'own deposit date; the add-on premium is then charged for that layer too. Dates can change and layers can be added only before departure ' +
      'and while no claim on the policy has been submitted.'],
    ['free_look', `A policy can be cancelled for a full refund of all premiums within ${r.free_look_days} days after purchase, before the trip ` +
      'starts and while no claim on the policy has been submitted. After that, cancelling is refused.'],
    ['covered_reasons', `Cancellation and interruption are covered only for the listed reasons: ${words(r.covered_reasons)}. ` +
      `${words(r.addon.reasons)} are covered only by the add-on, and only for cancellation. The reasons and expense categories allowed for each ` +
      'claim type are listed in claim_types.'],
    ['known_events', 'A loss caused by a known event is excluded for any cost layer insured after the insurer declared that event. ' +
      'A named storm claim names its known event, which must be a declared named storm for one of the policy\'s destination regions.'],
    ['sickness', 'A claim for sickness or injury states whether the condition was treated in the period before purchase (pre_existing). ' +
      'If it was, only cost layers with the waiver cover the claim.'],
    ['cancellation', 'Cancellation is covered for an incident after purchase and before departure; incident_at is when the trip was cancelled. ' +
      'For each traveler, the covered amount starts from the sum of that traveler\'s covering layers insured before the incident, limited by the ' +
      'plan\'s cancellation percentage. It is limited to the prepaid cost declared in prepaid_cost lines, and refund_or_credit lines are subtracted.'],
    ['interruption', 'Interruption is covered for an incident during the trip. It pays unused_prepaid_cost and return_transport lines, up to the ' +
      'plan\'s interruption percentage of the traveler\'s covering layers.'],
    ['trip_delay', 'Trip delay pays receipted lodging, meals and local transport dated on the local dates of the delay. For each traveler it is ' +
      'limited to the daily amount times the number of started 24-hour periods of the delay, and to the plan maximum. A delay shorter than the ' +
      'plan\'s threshold pays nothing. A verified carrier disruption limits the delay period to its own.'],
    ['baggage_delay', 'Baggage delay pays receipted essentials dated on the local dates of the delay, up to the plan maximum for each traveler. ' +
      'A delay shorter than the plan\'s threshold pays nothing.'],
    ['documents', 'Each claim type requires the document kinds in required_documents and documents_by_reason. Every expense line points to a ' +
      'document on the claim of the kind listed for its category in line_documents. An expense line is dated from the first trip deposit of its policy to today. A carrier disruption verified by the insurer for the same ' +
      'policy, matching kind and an overlapping period satisfies the carrier notice. One disruption can be verified for several policies on the same flight. Files are PDF, UTF-8 text, PNG or JPEG, 1 to 8 per call.'],
    ['deadlines', `A claim is submitted within ${r.claim_deadline_days} days after its incident date. A request for information is answered by ` +
      `its respond_by time, which the insurer sets within ${r.info_response_days} days; after that the claim reads closed_incomplete and is not ` +
      `reopened, though a new claim can be filed while the submission deadline allows. A decision can be appealed once, within ${r.appeal_days} ` +
      'days after it, unless it approved the claim in full.'],
    ['statuses', 'Policy: active or cancelled_free_look, which is final. Claim: draft, submitted, info_requested, under_review, decided (approved, ' +
      'partially_approved or denied), appealed, appeal_decided and withdrawn. withdrawn and appeal_decided are final, and so is decided once the ' +
      'appeal period has ended. Derived and never stored: a policy\'s phase (before_departure, on_trip, ended), a claim\'s closed_incomplete, ' +
      'a payout\'s scheduled or paid state (paid from 00:00 local time on payout_on) and whether the appeal period is open.'],
    ['decisions', 'The insurer decides a claim per expense category. The claimed amount of a category is the sum of its lines; refund_or_credit ' +
      'lines are subtracted from prepaid_cost and are never paid themselves. A decision is given either as a rule or per category. The rule ' +
      'pay_up_to_limit pays every claimed category in full, up to the most the claim can pay, in the order of categories in claim_types: ' +
      Object.entries(r.claim_types).map(([type, t]) => `${type}: ${t.categories.filter(x => x !== 'refund_or_credit').join(', ')}`).join('; ') + '. ' +
      'The first category that does not fit is paid in part with the reduction reason, and later ones get nothing. The rule deny pays nothing. ' +
      'Per category, pay pays the claimed amount, pay_up_to pays the smaller of the claimed amount and a given amount, and deny pays nothing; a ' +
      'claimed category the decision does not name is paid nothing, with the reason not_in_decision. The outcome follows from the amounts: ' +
      'approved when every claimed category is paid in full, denied when nothing is paid, and partially_approved otherwise. A revised appeal ' +
      'decision replaces the amounts and the payout and never pays less than the first decision.'],
    ['money', 'No money moves. Premium charges, refunds and payouts are records only.']
  ].map(([rule, text]) => ({rule, text}));
}
module.exports = {statements};
