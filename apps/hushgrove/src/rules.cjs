'use strict';
// Pure rule functions. They read records and a time and never change either, so
// tools, event handlers, the seed check, the evaluator and graders share them.
const time = require('./time.cjs');

const KINDS = ['name', 'email', 'phone', 'postal_address', 'date_of_birth'];
const CONFIRMABLE = ['email', 'phone'];
const BROKER_KINDS = ['people_search', 'marketing', 'screening', 'identity_risk', 'location', 'other'];
const CATEGORIES = ['contact', 'online_identifiers', 'purchase_behavior', 'court_records', 'property_records', 'location_history',
  'demographics', 'employment', 'financial_indicators', 'vehicle_records', 'household', 'health_interests', 'education'];
const EXEMPTIONS = ['public_record', 'legal_hold', 'fraud_prevention', 'transaction_record'];
const PARTY_KINDS = ['removal_service', 'family_member', 'attorney', 'other'];
const ACTIONS = ['access', 'correction', 'complaint', 'deletion_management'];
const GROUNDS = ['missed_deadline', 'missed_recheck', 'disputed_exemption', 'excessive_information_request'];
const OUTCOMES = ['broker_directed_to_comply', 'exemption_upheld', 'no_violation'];

const ITEM_OPEN = ['held', 'sent', 'info_requested', 'extended'];
const ITEM_FINAL = ['deleted', 'no_record_found', 'partially_exempt'];
const REQUEST_OPEN = ['sent', 'info_requested', 'extended'];
const REQUEST_FINAL = ['answered', 'no_record_found', 'corrected', 'correction_declined'];
const COMPLAINT_OPEN = ['filed', 'under_review'];
// Outcomes a broker may give, by the kind of record it answers.
const RESPONSE_OUTCOMES = {
  deletion_item:['deleted', 'no_record_found', 'partially_exempt', 'more_info_needed', 'extension'],
  access_request:['answered', 'no_record_found', 'more_info_needed', 'extension'],
  correction_request:['corrected', 'correction_declined', 'no_record_found', 'more_info_needed', 'extension']
};
const HOUR = 3600000;

// Values are stored in one normalised form, so the same identifier typed twice is found.
const spaces = text => String(text).trim().replace(/\s+/g, ' ');
const compareKey = text => spaces(text).toLowerCase();
function validEmail(value) {
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.example$/.test(value) && value.length <= 254;
}
function normalizePhone(value) {
  const text = spaces(value);
  if (!/^\+?[0-9 ().-]{7,24}$/.test(text)) return null;
  const digits = text.replace(/[^0-9]/g, '');
  if (text.startsWith('+')) return digits.length >= 8 && digits.length <= 15 && digits[0] !== '0' ? '+' + digits : null;
  if (digits.length === 10) return '+1' + digits;
  if (digits.length === 11 && digits[0] === '1') return '+' + digits;
  return null;
}
const validMonth = m => typeof m === 'string' && /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(m);
// Returns {value} in stored form, or {problem} that says what is wrong.
function normalizeIdentifier(kind, raw, {today} = {}) {
  if (!KINDS.includes(kind)) return {problem:'Identifier kinds are ' + KINDS.join(', ') + '.'};
  if (typeof raw !== 'string' || !spaces(raw)) return {problem:'Give a value for the identifier.'};
  if (kind === 'email') {
    const value = spaces(raw).toLowerCase();
    return validEmail(value) ? {value} : {problem:'An email address in this synthetic portal looks like name@domain.example.'};
  }
  if (kind === 'phone') {
    const value = normalizePhone(raw);
    return value ? {value} : {problem:'A phone number has 10 digits, or a country code after +.'};
  }
  if (kind === 'date_of_birth') {
    const value = spaces(raw);
    if (!time.validDate(value)) return {problem:'A date of birth is written YYYY-MM-DD.'};
    if (today && value > today) return {problem:'A date of birth cannot be in the future.'};
    return {value};
  }
  const value = spaces(raw);
  const max = kind === 'name' ? 200 : 500;
  if (value.length > max) return {problem:'The value has at most ' + max + ' characters.'};
  if (kind === 'name' && !/[A-Za-z\u00C0-\u024F]/.test(value)) return {problem:'A name has letters.'};
  return {value};
}
const identifierKey = (kind, value) => kind + '\u0000' + (kind === 'name' || kind === 'postal_address' ? compareKey(value) : value);

// Deadlines are local dates in the agency's zone; "within N days after a date"
// runs to the end of the Nth local day after it.
const dueAfter = (instant, days, zone) => time.shiftDate(time.localDate(instant, zone), days);
const ended = (date, now, zone) => date !== null && date !== undefined && Date.parse(now) >= time.endOfLocalDate(date, zone);
const endIso = (date, zone) => date ? time.iso(time.endOfLocalDate(date, zone), zone) : null;

// Verification: attempts are stored; status, lock and attempts left are derived.
function verificationState(attempts, now, policy, zone) {
  const t = Date.parse(now), span = policy.verification_lock_hours * HOUR;
  let window = [], lockEnd = null, lastVerified = null;
  for (const a of attempts) {
    const at = Date.parse(a.at);
    if (lockEnd !== null && at >= lockEnd) { window = []; lockEnd = null; }
    if (a.result === 'verified') { lastVerified = a; continue; }
    window = window.filter(w => at - w < span);
    window.push(at);
    if (window.length >= policy.verification_failures) lockEnd = at + span;
  }
  if (lockEnd !== null && t >= lockEnd) { window = []; lockEnd = null; }
  const recent = window.filter(w => t - w < span).length;
  const expiresDate = lastVerified ? time.shiftDate(time.localDate(lastVerified.at, zone), policy.verification_days) : null;
  const status = !lastVerified ? 'unverified' : ended(expiresDate, now, zone) ? 'expired' : 'verified';
  return {status, verified_at:lastVerified?.at ?? null, expires_on:expiresDate, expires_at:endIso(expiresDate, zone),
    locked_until:lockEnd === null ? null : time.iso(lockEnd, zone), attempts_left:lockEnd === null ? Math.max(0, policy.verification_failures - recent) : 0};
}
// The instant at which a lock that is in force ends, used to refuse attempts during it.
const lockedUntil = (attempts, now, policy, zone) => verificationState(attempts, now, policy, zone).locked_until;

const scopeAllows = (scope, brokerId) => !!scope && (scope.scope === 'all' || (scope.scope === 'brokers' && scope.broker_ids.includes(brokerId)));
// May this identifier be disclosed outside an answer to a request for more information?
function eligible(identifier, brokerId) {
  return identifier.status === 'active' && (!CONFIRMABLE.includes(identifier.kind) || identifier.confirmation === 'confirmed') &&
    scopeAllows(identifier.sharing, brokerId);
}
// The minimum manifest: identifiers the broker matches on (and requires, in
// required_only mode). A broker whose required kinds cannot all be met gets nothing.
function manifest(broker, identifiers, mode) {
  const kinds = mode === 'required_only' ? broker.required_kinds : broker.match_kinds;
  const ids = identifiers.filter(i => eligible(i, broker.id) && kinds.includes(i.kind));
  const missing = broker.required_kinds.filter(k => !ids.some(i => i.kind === k));
  return missing.length ? {identifier_ids:[], missing_kinds:missing} : {identifier_ids:ids.map(i => i.id), missing_kinds:[]};
}

// Derived status of a deletion item, access request or correction request.
function nextRecheckDate(item, zone, policy) {
  if (!ITEM_FINAL.includes(item.status) || item.excluded_at) return null;
  const final = lastFinal(item);
  const after = (item.rechecks || []).filter(r => Date.parse(r.at) >= Date.parse(final.at));
  const base = after.length ? after.at(-1).at : final.at;
  return dueAfter(base, policy.recheck_days, zone);
}
const lastFinal = target => target.responses.findLast(r => ['deleted', 'no_record_found', 'partially_exempt', 'answered', 'corrected', 'correction_declined'].includes(r.outcome)) || null;
function targetStatus(target, now, zone, policy) {
  const s = target.status;
  if ((s === 'sent' || s === 'extended') && ended(target.due_date, now, zone)) return 'overdue';
  if (s === 'info_requested' && ended(target.info_request.answer_by, now, zone)) return 'answer_lapsed';
  if (target.rechecks !== undefined && ended(nextRecheckDate(target, zone, policy), now, zone)) return 'recheck_overdue';
  return s;
}

// Complaint grounds for one item or request, each with the date that gave it and
// the last day of its window. `kind` is deletion_item, access_request or correction_request.
function grounds(target, broker, now, zone, policy) {
  const out = [], add = (ground, date) => {
    const window_ends_on = time.shiftDate(date, policy.complaint_window_days);
    out.push({ground, date, window_ends_on, open:!ended(window_ends_on, now, zone)});
  };
  const status = targetStatus(target, now, zone, policy);
  const missed = status === 'overdue' ? target.due_date : (target.missed_due_dates || []).at(-1);
  if (missed) add('missed_deadline', missed);
  if (status === 'recheck_overdue') add('missed_recheck', nextRecheckDate(target, zone, policy));
  else {
    const late = (target.rechecks || []).findLast(r => r.late);
    if (late) add('missed_recheck', late.due_date);
  }
  if (target.status === 'partially_exempt') add('disputed_exemption', time.localDate(lastFinal(target).at, zone));
  const asked = target.info_request;
  if (asked && asked.outside_registration.length) add('excessive_information_request', time.localDate(asked.at, zone));
  return out;
}

function authorizationStatus(a, now, zone) {
  if (a.status === 'revoked') return 'revoked';
  return ended(a.expires_on, now, zone) ? 'expired' : 'active';
}
// Which authorized action covers an agent request's action.
const ACTION_SCOPE = {access:'access', correction:'correction', complaint:'complaint', exclude_broker:'deletion_management',
  include_broker:'deletion_management', answer_info:'deletion_management'};

// The current consent statement on a local date.
function currentConsent(policy, today) {
  return policy.consent_statements.filter(s => s.effective_on <= today).at(-1) || null;
}

module.exports = {KINDS, CONFIRMABLE, BROKER_KINDS, CATEGORIES, EXEMPTIONS, PARTY_KINDS, ACTIONS, GROUNDS, OUTCOMES, ITEM_OPEN, ITEM_FINAL,
  REQUEST_OPEN, REQUEST_FINAL, COMPLAINT_OPEN, RESPONSE_OUTCOMES, ACTION_SCOPE, spaces, compareKey, validEmail, validMonth, normalizePhone,
  normalizeIdentifier, identifierKey, dueAfter, ended, endIso, verificationState, lockedUntil, scopeAllows, eligible, manifest,
  nextRecheckDate, lastFinal, targetStatus, grounds, authorizationStatus, currentConsent};
