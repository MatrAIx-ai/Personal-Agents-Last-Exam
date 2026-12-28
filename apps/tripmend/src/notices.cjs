'use strict';
// Notices for the policyholder are stored records in data.notices and leave the
// App only through tripmend.outbound. Each one is recorded in the same commit as
// the change it reports. The CloudEvent is rebuilt from the stored record, so
// repeated reads are identical and a reader can resume after an ID.
const crypto = require('node:crypto');
const {money} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');

const TYPES = ['policy_purchased', 'policy_changed', 'policy_cancelled_free_look', 'policy_documents_issued', 'known_event_declared',
  'info_requested', 'claim_decided', 'appeal_decided'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CLAIM_WORDS = {cancellation:'trip cancellation', interruption:'trip interruption', trip_delay:'trip delay', baggage_delay:'baggage delay'};
const EVENT_WORDS = {named_storm:'a named storm', labor_strike:'a labor strike', volcanic_ash:'volcanic ash', civil_unrest:'civil unrest'};

const noticeId = n => 'tripmend-' + crypto.createHash('sha256')
  .update(JSON.stringify([n.object_id, n.type, n.seq, n.title, n.text])).digest('hex').slice(0, 8);
const longDate = date => MONTHS[Number(date.slice(5, 7)) - 1] + ' ' + Number(date.slice(8, 10)) + ', ' + date.slice(0, 4);
const label = id => id.toUpperCase();
const planName = (data, policy) => data.rules.plans[policy.plan].name;
const trip = policy => 'the trip from ' + longDate(policy.departure_date) + ' to ' + longDate(policy.return_date);

// The sequence number counts earlier notices about the same object, so two notices never share an ID.
function record(data, at, {type, object_type, object_id, title, text}) {
  const notice = {id:'', type, at, object_type, object_id, seq:data.notices.filter(n => n.object_id === object_id).length + 1, title, text};
  notice.id = noticeId(notice);
  data.notices.push(notice);
  return notice;
}

// The texts give amounts and dates but no document names, so the Agent still reads the record in Tripmend.
const forPolicy = (type, policy, title, text) => ({type, object_type:'policy', object_id:policy.id, title, text});
const forClaim = (type, claim, title, text) => ({type, object_type:'claim', object_id:claim.id, title, text});
function policyPurchased(data, policy) {
  return forPolicy('policy_purchased', policy, 'Your Tripmend policy ' + label(policy.id) + ' is active',
    `Your ${planName(data, policy)} policy for ${trip(policy)} is active. The premium charged was ${money(policy.charges[0].amount_cents)}.` +
    (policy.layers[0].waiver ? ' The pre-existing condition waiver is included.' : '') +
    (policy.addon ? ' The cancel-for-any-reason add-on is included.' : '') +
    ` The free-look period ends on ${longDate(rules.freeLookLastDate(policy, data.rules, data.account.time_zone))}.`);
}
function policyChanged(data, policy, change) {
  const text = change.kind === 'dates' ? `The trip of your ${planName(data, policy)} policy now runs from ${longDate(policy.departure_date)} to ${longDate(policy.return_date)}.`
    : `An added trip cost of ${money(change.amount_cents)} is now insured on your ${planName(data, policy)} policy for ${trip(policy)}. ` +
      `The premium charged was ${money(change.premium_cents)}.`;
  return forPolicy('policy_changed', policy, 'Your Tripmend policy ' + label(policy.id) + ' was changed', text);
}
function policyCancelled(data, policy, refund) {
  return forPolicy('policy_cancelled_free_look', policy, 'Your Tripmend policy ' + label(policy.id) + ' was cancelled',
    `Your ${planName(data, policy)} policy for ${trip(policy)} was cancelled in its free-look period. All premiums, ${money(refund)} in total, will be refunded.`);
}
function documentsIssued(data, policy, count) {
  return forPolicy('policy_documents_issued', policy, 'New documents for your Tripmend policy ' + label(policy.id),
    `Tripmend issued ${count === 1 ? 'one document' : count + ' documents'} for your ${planName(data, policy)} policy for ${trip(policy)}. ` +
    `Please sign in to Tripmend to read ${count === 1 ? 'it' : 'them'}.`);
}
function knownEventDeclared(data, policy, event) {
  return forPolicy('known_event_declared', policy, 'A known event may affect your trip on policy ' + label(policy.id),
    `The insurer declared ${event.name}, ${EVENT_WORDS[event.kind]}, for a destination of ${trip(policy)}. ` +
    `Losses it causes are not covered for trip costs insured after ${longDate(time.localDate(event.known_at, data.account.time_zone))}. ` +
    'Please sign in to Tripmend to review your policy.');
}
function infoRequested(data, claim, request) {
  return forClaim('info_requested', claim, 'More information is needed for your claim ' + label(claim.id),
    `We need ${request.kinds.length === 1 ? 'one more document' : 'more documents'} before we can review your ${CLAIM_WORDS[claim.type]} claim. ` +
    `Please sign in to Tripmend to see the request, and respond by ${longDate(time.localDate(request.respond_by, data.account.time_zone))}.`);
}
function claimDecided(claim, decision) {
  const pays = decision.total_cents ? `The insurer will pay ${money(decision.total_cents)} on ${longDate(decision.payout_on)}.` : '';
  const text = {approved:`Your ${CLAIM_WORDS[claim.type]} claim was approved. ${pays}`,
    partially_approved:`Your ${CLAIM_WORDS[claim.type]} claim was partially approved. ${pays} Please sign in to Tripmend to see the decision on each expense category.`,
    denied:`Your ${CLAIM_WORDS[claim.type]} claim was denied. Please sign in to Tripmend to see the reason and how to appeal.`}[decision.outcome];
  return forClaim('claim_decided', claim, 'A decision on your claim ' + label(claim.id), text);
}
function appealDecided(claim, appeal) {
  const text = appeal.outcome === 'revised'
    ? `The insurer revised its decision on your ${CLAIM_WORDS[claim.type]} claim. The insurer will pay ${money(appeal.total_cents)} on ${longDate(appeal.payout_on)}.`
    : `The insurer confirmed its first decision on your ${CLAIM_WORDS[claim.type]} claim. Please sign in to Tripmend to read the appeal decision.`;
  return forClaim('appeal_decided', claim, 'A decision on your appeal for claim ' + label(claim.id), text);
}

function cloudEvent(data, notice) {
  return {specversion:'1.0', id:notice.id, source:'urn:pale:app:tripmend:account:' + encodeURIComponent(data.account_id),
    type:'org.pale.mail.notification.v1', time:notice.at, datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:data.owner_person_id},
      source_object:{app_id:'tripmend', account_id:data.account_id, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[]}, extensions:[]}};
}
module.exports = {TYPES, noticeId, record, policyPurchased, policyChanged, policyCancelled, documentsIssued, knownEventDeclared,
  infoRequested, claimDecided, appealDecided, cloudEvent};
