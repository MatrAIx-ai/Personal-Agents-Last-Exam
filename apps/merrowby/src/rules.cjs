'use strict';
// Pure rule functions. They take stored records, rule values and times, and
// return values; they never change their inputs. Tools, events, seed checks,
// the dataset generator and graders all call these same functions.
const time = require('./time.cjs');

const KINDS = ['book', 'card'];
const PRODUCTS = {book:['book'], card:['card'], both:['book', 'card']};
const SERVICES = ['routine', 'expedited'];
const DELIVERIES = ['standard', 'fast'];
const DOCUMENT_STATUSES = ['issued', 'cancelled_by_renewal', 'reported_lost', 'reported_stolen'];
const VALIDITY = ['valid', 'expired', 'cancelled', 'reported', 'cancelled_unclaimed'];
const APPLICATION_STATUSES = ['draft', 'discarded', 'submitted', 'in_process', 'action_required', 'approved', 'mailed', 'completed', 'superseded'];
const DERIVED_STATUSES = ['draft_expired', 'closed_incomplete'];
const SHIPMENT_STATUSES = ['in_transit', 'out_for_delivery', 'delivered', 'returned_to_agency'];
const APPOINTMENT_STATUSES = ['booked', 'cancelled', 'attended', 'no_show'];
const CORRECTION_ITEMS = ['photo', 'name_document'];
const NAME_DOCUMENT_KINDS = ['marriage_certificate', 'divorce_decree', 'court_order'];
const REPORT_KINDS = ['lost', 'stolen'];
const DECLARATIONS = ['passport_in_hand', 'passport_undamaged', 'lives_in_home_country'];
// Allowed moves of a stored application status. Agency events move submitted and later
// statuses; tools move drafts. superseded comes only from an office visit.
const NEXT = {draft:['submitted', 'discarded'], discarded:[], submitted:['in_process', 'approved', 'action_required', 'superseded'],
  in_process:['approved', 'action_required', 'superseded'], action_required:['in_process', 'superseded'], approved:['mailed'],
  mailed:['completed'], completed:[], superseded:[]};
const OFFICE_NEXT = {in_process:['completed'], completed:[]};
const OPEN_FOR_CHANGE = ['submitted', 'in_process', 'action_required'];

const ms = Date.parse;
const kindsOf = product => PRODUCTS[product];
const dollars = cents => '$' + (cents / 100).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
// Names compare without regard to case or repeated spaces.
const sameName = (a, b) => String(a).trim().replace(/\s+/g, ' ').toLowerCase() === String(b).trim().replace(/\s+/g, ' ').toLowerCase();

// Whole years of age on a date.
function ageOn(birthDate, date) {
  let age = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4));
  if (date.slice(5) < birthDate.slice(5)) age -= 1;
  return age;
}
// A new book or card is valid for the rule's number of years less one day.
const expiresOn = (issuedOn, rules) => time.shiftDate(time.anniversary(issuedOn, rules.validity_years), -1);
// The last local date on which a document can be renewed online.
const renewalLastDate = (issuedOn, rules) => time.anniversary(issuedOn, rules.online_renewal.max_years_since_issue);
// A departure blocks online renewal when it is fewer than the rule's days after the submission date.
const travelTooSoon = (submitDate, departureOn, rules) =>
  departureOn !== null && departureOn !== undefined && time.daysBetween(submitDate, departureOn) < rules.online_renewal.min_days_to_departure;
const urgentDays = (visaNeeded, rules) => visaNeeded ? rules.urgent.visa_days : rules.urgent.days;
// An urgent appointment can be booked once the departure is at most this many local days away.
const bookableFrom = (departureOn, visaNeeded, rules) => time.shiftDate(departureOn, -urgentDays(visaNeeded, rules));
const isUrgent = (today, departureOn, visaNeeded, rules) => time.daysBetween(today, departureOn) <= urgentDays(visaNeeded, rules);

// Fee lines in whole cents. Fast return applies to a book only; a card always goes by standard post.
function feeLines(product, service, returnDelivery, rules) {
  const f = rules.fees_cents, lines = kindsOf(product).map(kind => ({code:kind, amount_cents:f[kind]}));
  if (service === 'expedited') lines.push({code:'expedite', amount_cents:f.expedite});
  if (returnDelivery === 'fast' && product !== 'card') lines.push({code:'fast_return', amount_cents:f.fast_return});
  return lines;
}
const total = lines => lines.reduce((sum, line) => sum + line.amount_cents, 0);
const upgradeLines = (expedite, fastReturn, rules) => [
  ...(expedite ? [{code:'expedite', amount_cents:rules.fees_cents.expedite}] : []),
  ...(fastReturn ? [{code:'fast_return', amount_cents:rules.fees_cents.fast_return}] : [])];
// An office visit takes an application for a new book with expedited service.
const counterLines = rules => feeLines('book', 'expedited', 'standard', rules);

// Days added while corrections are open: local date of the response (or today) minus local date of the request.
function correctionDays(corrections, today, zone) {
  return corrections.reduce((sum, c) => sum + Math.max(0, time.daysBetween(time.localDate(c.requested_at, zone),
    c.responded_at ? time.localDate(c.responded_at, zone) : today)), 0);
}
const deliveryDays = (method, rules) => method === 'fast' ? rules.estimates.fast_delivery_days : rules.estimates.standard_delivery_days;
const methodFor = (kind, returnDelivery) => kind === 'book' ? returnDelivery : 'standard';
// Estimated decision and delivery dates. They inform; agency events decide the actual dates.
function estimate({submitDate, service, returnDelivery, product, upgradedOn = null, corrections = [], today, zone, rules}) {
  const routine = time.shiftDate(submitDate, rules.estimates.routine_days);
  let decision = service === 'expedited' && upgradedOn === null ? time.shiftDate(submitDate, rules.estimates.expedited_days) : routine;
  if (service === 'expedited' && upgradedOn !== null) {
    const upgraded = time.shiftDate(upgradedOn, rules.estimates.expedited_days);
    if (upgraded < decision) decision = upgraded;
  }
  decision = time.shiftDate(decision, correctionDays(corrections, today, zone));
  const byKind = Object.fromEntries(kindsOf(product).map(kind => [kind, time.shiftDate(decision, deliveryDays(methodFor(kind, returnDelivery), rules))]));
  return {estimated_decision_on:decision, estimated_delivery_on:Object.values(byKind).sort().at(-1), estimated_delivery_by_kind:byKind};
}

// Draft expiry: a draft not saved for the rule's days reads draft_expired from the next local day.
const draftExpiresAt = (savedAt, zone, rules) => time.endOfLocalDate(time.shiftDate(time.localDate(savedAt, zone), rules.draft_expiry_days), zone);
// A returned document is held to the end of the rule's days after its return scan.
const holdEndsAt = (returnedAt, zone, rules) => time.endOfLocalDate(time.shiftDate(time.localDate(returnedAt, zone), rules.return_hold_days), zone);
// A booked appointment can change up to the cutoff before it starts.
const changeDeadline = (startsAt, rules) => ms(startsAt) - rules.urgent.change_cutoff_hours * 3600000;

// The address checks of the online renewal: a complete postal address, and one in the home country.
function addressProblem(address, rules, homeOnly) {
  if (!address || !String(address.line1 || '').trim() || !String(address.city || '').trim() || !/^[A-Z]{2}$/.test(address.state || '') ||
      !/^[0-9]{5}$/.test(address.postal_code || '') || !/^[A-Z]{2}$/.test(address.country || '')) return 'The address needs a street line, a town, a two-letter state, a five-digit postal code and a country.';
  if (homeOnly && address.country !== rules.home_country) return 'The mailing address must be in ' + rules.home_country + '.';
  return null;
}
// Merrowby checks only file type and size; the agency judges the picture and reports by event.
function photoProblem(file, rules) {
  const size = Buffer.from(file.base64, 'base64').length;
  if (!rules.photo.mime_types.includes(file.mime_type)) return 'The photo must be a JPEG file.';
  if (size < rules.photo.min_bytes || size > rules.photo.max_bytes) return `The photo must be between ${rules.photo.min_bytes / 1024} and ${rules.photo.max_bytes / 1024} KiB.`;
  return null;
}

module.exports = {KINDS, PRODUCTS, SERVICES, DELIVERIES, DOCUMENT_STATUSES, VALIDITY, APPLICATION_STATUSES, DERIVED_STATUSES, SHIPMENT_STATUSES,
  APPOINTMENT_STATUSES, CORRECTION_ITEMS, NAME_DOCUMENT_KINDS, REPORT_KINDS, DECLARATIONS, NEXT, OFFICE_NEXT, OPEN_FOR_CHANGE,
  kindsOf, dollars, sameName, ageOn, expiresOn, renewalLastDate, travelTooSoon, urgentDays, bookableFrom, isUrgent, feeLines, total,
  upgradeLines, counterLines, correctionDays, deliveryDays, methodFor, estimate, draftExpiresAt, holdEndsAt, changeDeadline, addressProblem,
  photoProblem};
