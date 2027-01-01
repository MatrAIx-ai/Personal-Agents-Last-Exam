'use strict';
// Online renewal eligibility. The check returns every failed condition, not
// only the first, together with the fee lines, the estimates and the documents
// that a submission on the same day would cancel.
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {documentToRenew} = require('./derive.cjs');

const MESSAGES = {
  no_book_to_renew:'There is no passport book on file to renew.',
  no_card_to_renew:'A card alone can be renewed only when a card is on file. A first card can be added together with a book.',
  issued_under_16:'The document was issued before its holder turned 16.',
  issued_too_long_ago:'The document was issued more than the allowed number of years ago.',
  not_in_hand:'The document is not in the applicant\'s hands.',
  damaged:'The document is damaged.',
  reported_lost_or_stolen:'The document was reported lost or stolen.',
  declaration_missing:'Every declaration must be answered.',
  lives_abroad:'Online renewal is only for applicants who live in the home country.',
  address_abroad:'The mailing address must be in the home country.',
  travel_too_soon:'The next international departure is too close for an online renewal.',
  fast_return_not_available:'Fast return delivery applies to a book only.'
};
const failure = (code, documentId = null, detail = '') => ({code, message:MESSAGES[code] + detail, document_id:documentId});

// Tests on the stored documents alone. application.start runs only these.
function documentTests(data, d, product) {
  const failed = [], kinds = {};
  for (const kind of rules.kindsOf(product)) {
    const doc = documentToRenew(data, d, kind);
    if (!doc) {
      if (kind === 'card' && product === 'both') kinds.card = {document_id:null, first:true};
      else failed.push(failure(kind === 'book' ? 'no_book_to_renew' : 'no_card_to_renew'));
      continue;
    }
    kinds[kind] = {document_id:doc.id, first:false};
    const derived = d.documents.get(doc.id);
    if (rules.ageOn(data.account.date_of_birth, doc.issued_on) < d.rules.online_renewal.min_age_at_issue) failed.push(failure('issued_under_16', doc.id));
    const last = rules.renewalLastDate(doc.issued_on, d.rules);
    if (d.today > last) failed.push(failure('issued_too_long_ago', doc.id, ' The last date to renew it online was ' + last + '.'));
    if (doc.status.startsWith('reported_')) failed.push(failure('reported_lost_or_stolen', doc.id));
    else if (!derived.in_hand) failed.push(failure('not_in_hand', doc.id));
  }
  return {failed, kinds};
}

// The full check, with the declarations, the mailing address and the next departure.
function check(data, d, {product, service, return_delivery, declarations, departure_on, visa_needed, address}) {
  const {failed, kinds} = documentTests(data, d, product);
  if (rules.DECLARATIONS.some(k => typeof declarations[k] !== 'boolean')) failed.push(failure('declaration_missing'));
  if (declarations.passport_in_hand === false && !failed.some(f => f.code === 'not_in_hand')) failed.push(failure('not_in_hand'));
  if (declarations.passport_undamaged === false) failed.push(failure('damaged'));
  if (declarations.lives_in_home_country === false) failed.push(failure('lives_abroad'));
  if (rules.addressProblem(address, d.rules, true)) failed.push(failure('address_abroad'));
  if (rules.travelTooSoon(d.today, departure_on, d.rules)) {
    failed.push(failure('travel_too_soon', null, ' A renewal submitted today needs a departure on or after ' +
      time.shiftDate(d.today, d.rules.online_renewal.min_days_to_departure) + '. Renew after the trip, or book an urgent travel appointment.'));
  }
  if (product === 'card' && return_delivery === 'fast') failed.push(failure('fast_return_not_available'));
  const lines = rules.feeLines(product, service, return_delivery, d.rules);
  const estimates = rules.estimate({submitDate:d.today, service, returnDelivery:return_delivery, product, today:d.today, zone:d.zone, rules:d.rules});
  const cancels = Object.values(kinds).map(k => k.document_id).filter(id => id && data.documents.find(x => x.id === id).status === 'issued');
  return {eligible:failed.length === 0, failed, renews:{book:kinds.book?.document_id ?? null, card:kinds.card?.document_id ?? null},
    first_card:Boolean(kinds.card?.first), fee_lines:lines, total_cents:rules.total(lines), ...estimates, cancels_document_ids:cancels,
    urgent_bookable_from:departure_on ? rules.bookableFrom(departure_on, Boolean(visa_needed), d.rules) : null};
}
module.exports = {documentTests, check, MESSAGES};
