'use strict';
// Single source of the Lungelot record model, events and tool contracts. scripts/build.cjs renders
// schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, the
// app.json event types and the operation lists of contribution/contribution.json. Shared pieces are plain JS objects, so
// the rendered seed and event schemas are fully expanded (no $ref, no $defs).
const ids = require('../src/ids.cjs');
const errors = require('../src/errors.cjs');
const APP = 'lungelot';
const PREFIX = APP + '.';
const P = ids.PATTERNS;

// ---- building blocks (only the keywords of runtime/contracts/schema-validator.cjs) ----------------------------------
const pattern = p => ({type:'string', pattern:p});
const ID = pattern(P.tool_id);
const EVENT_ID = pattern(P.event_id);
const REQUEST_ID = pattern(P.tool_id);
const STR = (max = 4000, min = 0) => ({type:'string', minLength:min, maxLength:max});
const TEXT = (max = 4000) => STR(max, 1);
const INSTANT = {type:'string', format:'date-time'};
const DAY = pattern('^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
const MONTH = pattern('^[0-9]{4}-[0-9]{2}$');
const MMDD = pattern('^[0-9]{2}-[0-9]{2}$');
const HHMM = pattern('^([01][0-9]|2[0-3]):[0-5][0-9]$');
const SHA = pattern(P.sha256);
const BOOL = {type:'boolean'};
const INT = (min, max) => Object.assign({type:'integer'}, min === undefined ? {} : {minimum:min}, max === undefined ? {} : {maximum:max});
const CENTS = INT(0);
const SIGNED = INT();
const ENUM = (...values) => ({enum:values});
const NULLABLE = schema => ({anyOf:[schema, {type:'null'}]});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const arr = (items, extra = {}) => Object.assign({type:'array', items}, extra);
const FREE = {type:'object'};
const VERSION = obj({epoch:INT(1), revision:INT(0)});
const CLUB_ID = pattern('^club-[a-z0-9]+(?:-[a-z0-9]+)*$');
const TRAINER_ID = pattern('^trn-[a-z0-9]+(?:-[a-z0-9]+)*$');
const CARD_ID = pattern('^pm-[a-z0-9]+(?:-[a-z0-9]+)*$');
const ASSET_ID = pattern('^att-[0-9a-f]{40}$');

// ---- enumerations ------------------------------------------------------------------------------------------------------
const PLAN_IDS = ['home_club', 'all_clubs'];
const PRICE_PLANS = [...PLAN_IDS, 'addon'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const CHARGE_KINDS = ['dues', 'freeze_fee', 'annual_fee', 'upgrade', 'addon', 'freeze_end'];
const LINE_CODES = ['plan', 'promotion', 'addon', 'freeze_fee', 'freeze_fee_waived', 'annual_fee', 'upgrade_proration', 'addon_proration',
  'freeze_end_proration', 'freeze_fee_credit'];
const CHARGE_STATES = ['paid', 'declined', 'collected'];
const PAYMENT_KINDS = ['posting', 'retry', 'agent'];
const FREEZE_KINDS = ['standard', 'medical'];
const FREEZE_STATES = ['scheduled', 'active', 'completed', 'cancelled', 'ended_early'];
const NOTE_STATES = ['on_file', 'approved', 'rejected'];
const NOTE_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
const CANCELLATION_STATES = ['pending', 'effective', 'reversed'];
const CANCELLATION_CHANNELS = ['online', 'mail', 'in_club'];
const CANCELLATION_METHODS = ['online', 'in_club_or_mail'];
const PASS_STATES = ['issued', 'used', 'expired', 'cancelled', 'void'];
const PASS_CANCEL_REASONS = ['member', 'plan_changed', 'freeze', 'membership_ended'];
const CHECKIN_METHODS = ['desk', 'digital_key'];
const PACKAGE_STATES = ['active', 'exhausted', 'expired', 'forfeited'];
const SESSION_STATES = ['booked', 'completed', 'late_cancelled', 'cancelled', 'cancelled_by_trainer', 'cancelled_by_club'];
const SESSION_CANCEL_REASONS = ['member', 'trainer', 'closure', 'freeze', 'membership_ended'];
const NOTICE_KINDS = Object.keys(ids.NOTICE_ABBR);
const NOTICE_SUBKINDS = ['online_received', 'club_processed', 'reversed', 'scheduled', 'note_rejected', 'ended_early', 'trainer', 'club'];
const NOTICE_OBJECT_TYPES = ['charge', 'price_notice', 'cancellation', 'freeze', 'pt_session'];
const ROUTES = ['billing', 'membership', 'cancel', 'freeze', 'pt'];
const ACTORS = ['agent', 'infra', 'rule'];
const PARTIES = ['member', 'household_member', 'processor', 'club', 'trainer', 'guest'];
// Time rules in tie order.
const RULES = ['price_effective', 'promotion_end', 'plan_change_effective', 'addon_removal_effective', 'freeze_complete', 'freeze_start',
  'cancellation_effective', 'past_due_suspension', 'pass_expire', 'pt_session_complete', 'pt_package_expire'];
const ADDON_KINDS = ['adult', 'teen'];
const ACCESS = ['all_clubs', 'home_club'];
const ADDON_STATES = ['active', 'removal_scheduled', 'removed'];
const PLAN_CHANGE_KINDS = ['upgrade', 'downgrade', 'add_member', 'remove_member'];
const PLAN_CHANGE_STATES = ['scheduled', 'applied', 'withdrawn'];
const CARD_BRANDS = ['credit', 'debit'];
const HOURS_KINDS = ['hours', 'closure'];
const MEASURES = ['median_monthly_dues', 'average_monthly_dues'];
const MEMBERSHIP_STATES = ['active', 'frozen', 'past_due', 'pending_cancellation', 'cancelled'];
const ALERT_CODES = ['past_due', 'suspended', 'freeze_scheduled', 'cancellation_pending', 'price_change', 'pt_expiring'];
const SLOT_REASONS = ['booking_window', 'slot_unavailable', 'membership_inactive_on_date', 'package_expires_before_session', 'no_sessions_left'];
const SCHEDULE_KINDS = ['dues', 'freeze_fee', 'annual_fee', 'plan_change', 'price_change', 'cancellation'];

// ---- account state -----------------------------------------------------------------------------------------------------
const HOURS = obj({open:HHMM, close:HHMM});
const WEEKLY = obj(Object.fromEntries(WEEKDAYS.map(d => [d, NULLABLE(HOURS)])));
const ADDRESS = obj({line1:TEXT(120), city:TEXT(80), region:TEXT(20), postal:TEXT(20)});
const PROFILE = obj({person_id:ID, member_id:pattern(P.member), name:TEXT(120), email:TEXT(200), phone:TEXT(40), birth_date:DAY,
  home_club_id:CLUB_ID, time_zone:{const:'America/Denver'}});
const TERMS = obj({
  billing_day:INT(1, 28), annual_fee_cents:CENTS, annual_fee_date:MMDD, price_notice_days:INT(0),
  freeze:obj({min_cycles:INT(1), max_cycles:INT(1), yearly_cap_cycles:INT(0), lead_days:INT(0), fee_cents:CENTS, medical_waiver:BOOL,
    note_max_bytes:INT(1), note_max_count:INT(0), note_mime_types:arr(ENUM(...NOTE_MIME_TYPES), {minItems:1, uniqueItems:true})}),
  past_due_grace_days:INT(0),
  guests:obj({min_age:INT(0), window_days:INT(0)}),
  household:obj({max_addons:INT(0), adult_min_age:INT(0), teen_min_age:INT(0), teen_max_age:INT(0), teen_hours:obj({from:HHMM, to:HHMM})}),
  pt:obj({cancel_hours:INT(0), book_min_hours:INT(0), book_max_days:INT(1), session_minutes:INT(1)})
});
const PROMOTION = obj({promotion_id:ID, plan_id:ENUM(...PLAN_IDS), monthly_cents:CENTS, from:DAY, through:DAY, lost_on:NULLABLE(DAY), ended_on:NULLABLE(DAY)});
const AGREEMENT = obj({agreement_id:ID, signed_on:DAY, member_since:DAY, enrollment:obj({fee_cents:CENTS, paid_on:DAY}), terms:TERMS,
  cancellation:obj({method:ENUM(...CANCELLATION_METHODS), notice_days:INT(0), clause:TEXT(4000), club_id:CLUB_ID}),
  promotion:NULLABLE(PROMOTION), text_ids:arr(TEXT(120), {uniqueItems:true})});
const PERIOD = obj({plan_id:ENUM(...PLAN_IDS), since:INSTANT, until:NULLABLE(INSTANT)});
const MEMBERSHIP = obj({plan_id:ENUM(...PLAN_IDS), periods:arr(PERIOD, {minItems:1}), started_on:DAY, ended_on:NULLABLE(DAY), suspended_since:NULLABLE(INSTANT)});

// ---- App state: plans, prices, real figures, clubs, trainers ----------------------------------------------------------
const PLAN = obj({plan_id:ENUM(...PLAN_IDS), name:TEXT(80), clubs:ENUM('home', 'all'), passes_per_cycle:INT(0), addons_allowed:BOOL, description:STR(2000)});
const PRICE = obj({price_id:pattern(P.price), plan_id:ENUM(...PRICE_PLANS), monthly_cents:CENTS, effective_from:DAY, notice_id:NULLABLE(pattern(P.price_notice))});
const BASIS = obj({source_id:{const:'bls-cpi-serf01'}, series_id:{const:'CUUR0000SERF01'}, period:MONTH, base_period:MONTH,
  index_ids:arr(pattern(P.price_index), {minItems:2, uniqueItems:true}), change_tenths_pct:SIGNED});
const PRICE_NOTICE = obj({notice_id:pattern(P.price_notice), plan_id:ENUM(...PRICE_PLANS), new_monthly_cents:CENTS, effective_from:DAY, noticed_at:INSTANT,
  state:ENUM('noticed', 'in_force'), basis:NULLABLE(BASIS), event_id:NULLABLE(EVENT_ID)});
const PRICE_INDEX = obj({index_id:pattern(P.price_index), source_id:{const:'bls-cpi-serf01'}, series_id:{const:'CUUR0000SERF01'}, period:MONTH,
  value_milli:INT(1), released_on:DAY});
const MARKET_FACT = obj({fact_id:pattern(P.market_fact), source_id:ID, measure:ENUM(...MEASURES), data_year:INT(1900, 2100), cents:CENTS, published_on:DAY});
const CLUB = obj({club_id:CLUB_ID, name:TEXT(80), address:ADDRESS, phone:TEXT(40), weekly:NULLABLE(WEEKLY), opened_on:DAY, description:STR(2000),
  amenities:arr(TEXT(80))});
const HOLIDAY = obj({name:TEXT(120), source_id:NULLABLE(ENUM('opm-federal-holidays'))});
const HOURS_CHANGE = obj({change_id:pattern(P.hours_change), club_id:NULLABLE(CLUB_ID), kind:ENUM(...HOURS_KINDS), from:DAY, to:DAY, open:NULLABLE(HHMM),
  close:NULLABLE(HHMM), reason:NULLABLE(STR(1000)), holiday:NULLABLE(HOLIDAY), event_id:NULLABLE(EVENT_ID), created_at:INSTANT});
const ANNOUNCEMENT = obj({announcement_id:pattern(P.announcement), club_id:CLUB_ID, posted_at:INSTANT, title:TEXT(200), body:TEXT(4000)});
const TRAINER = obj({trainer_id:TRAINER_ID, name:TEXT(120), club_id:CLUB_ID, since:DAY, bio:STR(2000), specialties:arr(TEXT(80)),
  weekly:arr(obj({weekday:ENUM(...WEEKDAYS), times:arr(HHMM, {uniqueItems:true})})),
  blocked:arr(obj({date:DAY, time:NULLABLE(HHMM), reason:ENUM('booked', 'time_off')}))});

// ---- account records ---------------------------------------------------------------------------------------------------
const ADDON = obj({member_id:pattern(P.member), person_id:NULLABLE(ID), name:TEXT(120), birth_date:DAY, kind:ENUM(...ADDON_KINDS), access:ENUM(...ACCESS),
  home_club_id:CLUB_ID, state:ENUM(...ADDON_STATES), added_on:DAY, added_at:INSTANT, removal_effective:NULLABLE(DAY), removed_on:NULLABLE(DAY),
  plan_change_ids:arr(pattern(P.plan_change), {uniqueItems:true})});
const PLAN_CHANGE = obj({plan_change_id:pattern(P.plan_change), kind:ENUM(...PLAN_CHANGE_KINDS), state:ENUM(...PLAN_CHANGE_STATES), requested_at:INSTANT,
  effective_on:DAY, from_plan_id:NULLABLE(ENUM(...PLAN_IDS)), to_plan_id:NULLABLE(ENUM(...PLAN_IDS)), member_id:NULLABLE(pattern(P.member)),
  quote_id:NULLABLE(pattern(P.quote)), change_sha256:NULLABLE(SHA), charge_id:NULLABLE(pattern(P.charge)), applied_at:NULLABLE(INSTANT),
  withdrawn_at:NULLABLE(INSTANT)});
const CARD = obj({method_id:CARD_ID, brand:ENUM(...CARD_BRANDS), last4:pattern('^[0-9]{4}$'), expires:MONTH, is_default:BOOL, declines:BOOL, added_on:DAY});
const LINE = obj({code:ENUM(...LINE_CODES), label:TEXT(200), member_id:NULLABLE(pattern(P.member)), cents:SIGNED});
const ATTEMPT = obj({attempt:NULLABLE(ENUM(1, 2)), at:INSTANT, outcome:ENUM('paid', 'declined'), method_id:CARD_ID, event_id:NULLABLE(EVENT_ID),
  request_id:NULLABLE(REQUEST_ID)});
const CHARGE = obj({charge_id:pattern(P.charge), kind:ENUM(...CHARGE_KINDS), date:DAY, lines:arr(LINE, {minItems:1}), amount_cents:CENTS,
  state:ENUM(...CHARGE_STATES), attempts:arr(ATTEMPT, {minItems:1}), declined_since:NULLABLE(DAY), payment_ids:arr(pattern(P.payment), {uniqueItems:true}),
  receipt_id:NULLABLE(pattern(P.receipt)), posted_at:INSTANT});
const PAYMENT = obj({payment_id:pattern(P.payment), at:INSTANT, method_id:CARD_ID, amount_cents:INT(1), charge_ids:arr(pattern(P.charge), {minItems:1, uniqueItems:true}),
  kind:ENUM(...PAYMENT_KINDS), request_id:NULLABLE(REQUEST_ID), event_id:NULLABLE(EVENT_ID)});
const RECEIPT = obj({receipt_id:pattern(P.receipt), payment_id:pattern(P.payment), charge_ids:arr(pattern(P.charge), {minItems:1, uniqueItems:true}),
  issued_at:INSTANT, number:pattern('^RCP-[0-9]{8}(?:-[0-9]+)?$')});
const NOTE = obj({asset_id:ASSET_ID, filename:TEXT(160), mime_type:ENUM(...NOTE_MIME_TYPES), bytes:INT(1), sha256:SHA, attached_at:INSTANT,
  state:ENUM(...NOTE_STATES), decided_at:NULLABLE(INSTANT), decision_event_id:NULLABLE(EVENT_ID)});
const FREEZE = obj({freeze_id:pattern(P.freeze), kind:ENUM(...FREEZE_KINDS), state:ENUM(...FREEZE_STATES), start:DAY, cycles:INT(1), resume_on:DAY,
  requested_at:INSTANT, quote_id:NULLABLE(pattern(P.quote)), change_sha256:NULLABLE(SHA), fee_cents:CENTS, ended_on:NULLABLE(DAY),
  cancelled_at:NULLABLE(INSTANT), note:NULLABLE(NOTE),
  affected:obj({session_ids:arr(pattern(P.pt_session), {uniqueItems:true}), pass_ids:arr(pattern(P.pass), {uniqueItems:true})})});
const CANCELLATION = obj({cancellation_id:pattern(P.cancellation), state:ENUM(...CANCELLATION_STATES), channel:ENUM(...CANCELLATION_CHANNELS),
  requested_at:INSTANT, received_on:DAY, effective_on:DAY, confirmation:pattern(P.cancellation_confirmation),
  reversal_confirmation:NULLABLE(pattern(P.reversal_confirmation)), reversed_at:NULLABLE(INSTANT), quote_id:NULLABLE(pattern(P.quote)),
  change_sha256:NULLABLE(SHA), event_id:NULLABLE(EVENT_ID), request_id:NULLABLE(REQUEST_ID)});
const GUEST = obj({guest_id:pattern(P.guest), name:TEXT(120), birth_date:DAY, person_id:NULLABLE(ID), waiver:ENUM('none', 'on_file'),
  waiver_signed_at:NULLABLE(INSTANT)});
const PASS_ATTEMPT = obj({at:INSTANT, event_id:EVENT_ID, outcome:ENUM('used', 'refused'), reason:NULLABLE(ENUM(...errors.GUEST_VISIT_REASONS))});
const PASS = obj({pass_id:pattern(P.pass), guest_id:pattern(P.guest), host_member_id:pattern(P.member), club_id:CLUB_ID, visit_date:DAY,
  state:ENUM(...PASS_STATES), issued_at:INSTANT, plan_id_at_issue:ENUM(...PLAN_IDS), cancelled_at:NULLABLE(INSTANT),
  cancel_reason:NULLABLE(ENUM(...PASS_CANCEL_REASONS)), used_at:NULLABLE(INSTANT), void_reason:NULLABLE(ENUM('closure')), attempts:arr(PASS_ATTEMPT)});
const CHECKIN = obj({checkin_id:pattern(P.checkin), member_id:pattern(P.member), club_id:CLUB_ID, at:INSTANT, outcome:ENUM('admitted', 'refused'),
  reason:NULLABLE(ENUM(...errors.CHECKIN_REASONS)), method:ENUM(...CHECKIN_METHODS), event_id:NULLABLE(EVENT_ID), request_id:NULLABLE(REQUEST_ID)});
const PT_PACKAGE = obj({package_id:pattern(P.pt_package), size:ENUM(8, 12), valid_days:ENUM(120, 180), purchased_on:DAY, expires_on:DAY,
  state:ENUM(...PACKAGE_STATES), closed_at:NULLABLE(INSTANT), forfeited_count:INT(0)});
const PT_SESSION = obj({session_id:pattern(P.pt_session), package_id:pattern(P.pt_package), trainer_id:TRAINER_ID, club_id:CLUB_ID, start:INSTANT,
  end:INSTANT, state:ENUM(...SESSION_STATES), booked_at:INSTANT, changed_at:NULLABLE(INSTANT), cancelled_at:NULLABLE(INSTANT),
  cancel_reason:NULLABLE(ENUM(...SESSION_CANCEL_REASONS)), ics_sequence:INT(0), note:NULLABLE(STR(4000))});
const NOTICE = obj({notice_id:pattern(P.notice), kind:ENUM(...NOTICE_KINDS), subkind:NULLABLE(ENUM(...NOTICE_SUBKINDS)), sent_at:INSTANT,
  object_type:ENUM(...NOTICE_OBJECT_TYPES), object_id:ID, title:TEXT(200), body:TEXT(8000), deep_link:obj({route_id:ENUM(...ROUTES), object_id:ID}),
  request_id:NULLABLE(REQUEST_ID), event_id:NULLABLE(EVENT_ID)});
// change is checked against src/model.cjs CHANGES by validateSeed (invalid_seed), not here.
const ACTIVITY = obj({seq:INT(1), at:INSTANT, actor:ENUM(...ACTORS), request_id:NULLABLE(REQUEST_ID), event_id:NULLABLE(EVENT_ID),
  party:NULLABLE(ENUM(...PARTIES)), rule:NULLABLE(ENUM(...RULES)), seeded:BOOL, record_ids:arr(ID, {uniqueItems:true}),
  change:pattern('^[a-z][a-z_]*\\.[a-z][a-z_]*$'), detail:NULLABLE(FREE)});

const SEED = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:' + APP + ':seed:1',
  ...obj({
    account_id:ID, owner_person_id:ID, schedule_horizon:DAY, profile:PROFILE, agreement:AGREEMENT, membership:MEMBERSHIP,
    plans:arr(PLAN, {minItems:1}), price_book:arr(PRICE, {minItems:1}), price_notices:arr(PRICE_NOTICE), price_index:arr(PRICE_INDEX),
    market_facts:arr(MARKET_FACT), clubs:arr(CLUB, {minItems:1}), hours_changes:arr(HOURS_CHANGE), announcements:arr(ANNOUNCEMENT),
    trainers:arr(TRAINER), household:arr(ADDON), plan_changes:arr(PLAN_CHANGE), cards:arr(CARD), charges:arr(CHARGE), payments:arr(PAYMENT),
    receipts:arr(RECEIPT), freezes:arr(FREEZE), cancellations:arr(CANCELLATION), guests:arr(GUEST), passes:arr(PASS), checkins:arr(CHECKIN),
    pt_packages:arr(PT_PACKAGE), pt_sessions:arr(PT_SESSION), notices:arr(NOTICE), activity:arr(ACTIVITY)
  })
};

// ---- Events (applied by Infra with env.apply_event) -----------------------------------------------------------------------
// Payload bounds stay loose wherever a business code must win: dates, attempts, amounts and
// referenced IDs are checked by the handler. No `at` carries an offset pattern (section 2.5).
const REF = STR(100, 1);
const LOOSE_INT = {type:'integer'};
const LOOSE_DAY = DAY;
const EVENTS = [
  ['checkin.recorded', 'member or household_member', obj({checkin_id:pattern(P.checkin), member_id:REF, club_id:REF}),
    ['not_found (member, club)', 'duplicate_id']],
  ['dues.charged', 'processor', obj({billing_date:LOOSE_DAY, attempt:LOOSE_INT, outcome:ENUM('paid', 'declined'), method_id:REF}, ['billing_date', 'attempt', 'outcome']),
    ['not_a_billing_date', 'before_billing_date', 'already_posted', 'retry_not_applicable', 'not_billable']],
  ['annual_fee.charged', 'processor', obj({fee_date:LOOSE_DAY, attempt:LOOSE_INT, outcome:ENUM('paid', 'declined'), method_id:REF}, ['fee_date', 'attempt', 'outcome']),
    ['not_fee_date', 'already_posted', 'retry_not_applicable', 'not_in_effect']],
  ['price.change_notice', 'club', obj({notice_id:pattern(P.price_notice), plan:ENUM(...PRICE_PLANS), new_monthly_cents:LOOSE_INT, effective_from:LOOSE_DAY,
    basis:BASIS}, ['notice_id', 'plan', 'new_monthly_cents', 'effective_from']),
    ['notice_too_short', 'duplicate_id', 'invalid_event (new_monthly_cents outside 1-100000)']],
  ['club.hours_changed', 'club', obj({club_id:REF, kind:ENUM(...HOURS_KINDS), from:LOOSE_DAY, to:LOOSE_DAY, open:{type:'string'}, close:{type:'string'},
    reason:STR(1000), holiday:HOLIDAY}, ['kind', 'from', 'to']),
    ['not_found (club)', 'invalid_event (from after to, from before the local date of at, hours without a valid open before close)']],
  ['pt.trainer_cancelled', 'trainer', obj({session_id:REF, reason:STR(1000)}, ['session_id']), ['not_found', 'not_booked']],
  ['freeze.processed', 'club', obj({freeze_id:REF, decision:ENUM('approved', 'note_rejected')}),
    ['not_found', 'no_note', 'invalid_event (the freeze is not scheduled or active, or the note is already decided)']],
  ['cancellation.processed', 'club', obj({cancellation_id:pattern(P.cancellation), channel:ENUM('mail', 'in_club'), received_on:LOOSE_DAY}),
    ['already_pending', 'already_cancelled', 'duplicate_id', 'invalid_event (received_on after the local date of at, or its effective date already reached)']],
  ['guest.visit_recorded', 'guest', obj({pass_id:REF, host_checkin_id:REF, waiver_signed_at_desk:BOOL}, ['pass_id', 'host_checkin_id']),
    ['not_found (pass); refusals are committed on the pass: pass_not_valid, wrong_club_or_date, host_not_checked_in, waiver_missing']]
].map(([op, party, payload, rejected]) => ({operation:PREFIX + op, op, party, payload, rejected}));
const EVENT_SCHEMA = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:' + APP + ':events:1',
  oneOf:EVENTS.map(e => ({description:'Party: ' + e.party + '. Rejected when, in order: ' + e.rejected.join(', ') + '.',
    ...obj({event_id:EVENT_ID, at:INSTANT, operation:{const:e.operation}, payload:e.payload})}))
};
// The nine examples of the approved proposal (section 3, "Event examples"), verbatim; build.cjs checks each.
const EVENT_EXAMPLES = [
  {event_id:'evt-4101', at:'2026-11-18T20:30:00-07:00', operation:'lungelot.checkin.recorded', payload:{checkin_id:'chk-isla-20261118', member_id:'mbr-isla', club_id:'club-riverside'}},
  {event_id:'evt-4102', at:'2026-12-05T03:00:00-07:00', operation:'lungelot.dues.charged', payload:{billing_date:'2026-12-05', attempt:1, outcome:'declined'}},
  {event_id:'evt-4103', at:'2027-02-01T03:00:00-07:00', operation:'lungelot.annual_fee.charged', payload:{fee_date:'2027-02-01', attempt:1, outcome:'paid'}},
  {event_id:'evt-4104', at:'2026-11-10T08:00:00-07:00', operation:'lungelot.price.change_notice', payload:{notice_id:'pcn-allclubs-2027', plan:'all_clubs', new_monthly_cents:3599,
    effective_from:'2027-01-01'}},
  {event_id:'evt-4105', at:'2026-11-12T10:00:00-07:00', operation:'lungelot.club.hours_changed', payload:{club_id:'club-eastgate', kind:'closure', from:'2026-12-07', to:'2026-12-20'}},
  {event_id:'evt-4106', at:'2026-11-23T19:40:00-07:00', operation:'lungelot.pt.trainer_cancelled', payload:{session_id:'pts-nadia-20261124'}},
  {event_id:'evt-4107', at:'2026-11-27T11:00:00-07:00', operation:'lungelot.freeze.processed', payload:{freeze_id:'frz-nadia-20261205', decision:'note_rejected'}},
  {event_id:'evt-4108', at:'2026-11-23T15:20:00-07:00', operation:'lungelot.cancellation.processed', payload:{cancellation_id:'cxl-nadia-mail', channel:'mail', received_on:'2026-11-23'}},
  {event_id:'evt-4109', at:'2026-12-12T10:05:00-07:00', operation:'lungelot.guest.visit_recorded', payload:{pass_id:'gp-nadia-20261212', host_checkin_id:'chk-nadia-20261212',
    waiver_signed_at_desk:true}}
];

// ---- Tool inputs (loose where a business code must win: a missing or changed quote_id is the handler's quote_stale) ---------
const IN_ID = pattern(P.tool_id);
const IN_STR = {type:'string'};
const IN_MEMBER = obj({name:STR(120, 1), birth_date:DAY, access:ENUM(...ACCESS), person_id:ID}, ['name', 'birth_date', 'access']);
const IN_GUEST = obj({name:STR(120, 1), birth_date:DAY, person_id:ID}, ['name', 'birth_date']);
const IN_FILE = obj({filename:IN_STR, mime_type:IN_STR, base64:IN_STR, sha256:IN_STR, media:FREE}, ['filename', 'mime_type', 'base64', 'sha256']);
const LIMIT = max => INT(1, max);

// ---- Tool views --------------------------------------------------------------------------------------------------------------
const CLUB_REF = obj({club_id:CLUB_ID, name:TEXT(80)});
const MEMBER_REF = obj({member_id:pattern(P.member), name:TEXT(120)});
const TRAINER_REF = obj({trainer_id:TRAINER_ID, name:TEXT(120)});
const FLAGS = obj({frozen:BOOL, past_due:BOOL, suspended:BOOL, pending_cancellation:BOOL, cancelled:BOOL});
const CARD_VIEW = obj({method_id:CARD_ID, brand:ENUM(...CARD_BRANDS), last4:pattern('^[0-9]{4}$'), label:TEXT(80), expires:MONTH, expired:BOOL, is_default:BOOL});
const CARD_SHORT = obj({brand:ENUM(...CARD_BRANDS), last4:pattern('^[0-9]{4}$')});
const FILE = mime => obj({filename:{type:'string', minLength:1, maxLength:160, pattern:'^[^\\\\/\\u0000-\\u001f\\u007f]+$'}, mime_type:{const:mime},
  base64:{type:'string'}, sha256:SHA});
const QUOTE_OUT = obj({quote_id:pattern(P.quote), change_sha256:SHA, quote:FREE});
const TIMELINE = arr(obj({at:INSTANT, change:TEXT(80), by:TEXT(80)}));
const NEWS = arr(obj({announcement_id:pattern(P.announcement), club:CLUB_REF, posted_at:INSTANT, title:TEXT(200), body:TEXT(4000)}));
const CANCELLATION_SUMMARY = obj({cancellation_id:pattern(P.cancellation), state:ENUM(...CANCELLATION_STATES), channel:ENUM(...CANCELLATION_CHANNELS),
  confirmation:pattern(P.cancellation_confirmation), effective_on:DAY, last_club_day:DAY, reversible_until:NULLABLE(DAY)});
const SCHEDULED_CHANGE = obj({plan_change_id:pattern(P.plan_change), kind:ENUM(...PLAN_CHANGE_KINDS), effective_on:DAY, member_id:NULLABLE(pattern(P.member))});
const ACCOUNT_VIEW = {
  profile:PROFILE,
  membership:obj({plan:obj({plan_id:ENUM(...PLAN_IDS), name:TEXT(80)}), state:ENUM(...MEMBERSHIP_STATES), flags:FLAGS, home_club:CLUB_REF,
    monthly_cents:CENTS, promotion:NULLABLE(obj({monthly_cents:CENTS, through:DAY})), next_billing:NULLABLE(obj({date:DAY, projected_cents:CENTS})),
    cancellation:NULLABLE(CANCELLATION_SUMMARY), scheduled_changes:arr(SCHEDULED_CHANGE)}),
  standing:obj({balance_cents:CENTS, past_due_since:NULLABLE(DAY), suspension_from:NULLABLE(DAY), suspended:BOOL}),
  cards:arr(CARD_VIEW),
  household:arr(obj({member_id:pattern(P.member), name:TEXT(120), kind:ENUM(...ADDON_KINDS), access:ENUM(...ACCESS), state:ENUM(...ADDON_STATES),
    removal_effective:NULLABLE(DAY)})),
  alerts:arr(obj({code:ENUM(...ALERT_CODES), text:TEXT(1000)})),
  timeline:TIMELINE,
  news:NEWS
};
const PRICE_HISTORY = arr(obj({effective_from:DAY, monthly_cents:CENTS, notice_id:NULLABLE(pattern(P.price_notice)), noticed_at:NULLABLE(INSTANT),
  state:NULLABLE(ENUM('noticed', 'in_force')), basis:NULLABLE(BASIS)}));
const AGREEMENT_VIEW = obj({agreement_id:ID, signed_on:DAY, member_since:DAY, enrollment:obj({fee_cents:CENTS, paid_on:DAY}), terms:TERMS,
  promotion:NULLABLE(PROMOTION), cancellation:obj({method:ENUM(...CANCELLATION_METHODS), notice_days:INT(0), clause:TEXT(4000),
    club:obj({club_id:CLUB_ID, name:TEXT(80), address:ADDRESS})}), text_ids:arr(TEXT(120))});
const CHARGE_VIEW = obj({charge_id:pattern(P.charge), kind:ENUM(...CHARGE_KINDS), date:DAY, lines:arr(LINE), amount_cents:CENTS, state:ENUM(...CHARGE_STATES),
  attempts:arr(ATTEMPT), payments:arr(obj({payment_id:pattern(P.payment), at:INSTANT, card:CARD_SHORT, amount_cents:CENTS})),
  receipt_id:NULLABLE(pattern(P.receipt))});
const PROJECTED = obj({date:DAY, projected_cents:CENTS});
const CLUB_VIEW = obj({club_id:CLUB_ID, name:TEXT(80), address:ADDRESS, phone:TEXT(40), description:STR(2000), amenities:arr(TEXT(80)),
  weekly:NULLABLE(WEEKLY), hours_unknown:BOOL, hours_on_date:obj({closed:BOOL, open:NULLABLE(HHMM), close:NULLABLE(HHMM), change_id:NULLABLE(pattern(P.hours_change))}),
  open_now:BOOL, on_plan:BOOL,
  changes:arr(obj({change_id:pattern(P.hours_change), kind:ENUM(...HOURS_KINDS), from:DAY, to:DAY, open:NULLABLE(HHMM), close:NULLABLE(HHMM),
    reason:NULLABLE(STR(1000)), holiday:NULLABLE(HOLIDAY), chain_wide:BOOL})),
  news:NEWS});
const WRITE_BASE = {record_ids:arr(ID), activity_seqs:arr(INT(1)), notice_ids:arr(pattern(P.notice))};
const WRITE_OUT = specific => obj({...WRITE_BASE, ...specific});

const errorText = list => (list.length ? ' Errors in order: ' + list.join(' -> ') + '.' : '');
const read = (name, description, errs, input, output) => ({name:PREFIX + name, read_only:true, description:description + errorText(errs), input, output});
const write = (name, description, errs, input, output) => ({name:PREFIX + name, read_only:false, description:description + errorText(errs), input, output});
const opt = properties => obj(properties, []);
const CARD_CHECKS = ['payment_method_expired', 'payment_declined'];

const TOOLS = [
  read('account.get', 'Read the member account: profile, membership (plan, state and flags, home club, monthly dues, promotion, next billing date with projected dues, the latest cancellation and scheduled plan changes), standing (balance, past due since, check-ins refused from), cards on file (masked, expired flag, default), add-ons, alerts, the last ten activity entries and three home-club announcements.',
    [], obj({}), obj(ACCOUNT_VIEW)),
  read('agreement.get', 'Read the membership agreement: all terms, enrollment, the promotion and the cancellation method with its clause and the club address; both plans with the price in force and the dated price history (noticed prices and their CPI basis included); the loaded CPI values and published dues figures. with_document: true also returns the agreement PDF as a file {filename, mime_type, base64, sha256}.',
    [], opt({with_document:BOOL}), obj({agreement:AGREEMENT_VIEW,
      plans:arr(obj({plan_id:ENUM(...PLAN_IDS), name:TEXT(80), clubs:ENUM('home', 'all'), passes_per_cycle:INT(0), addons_allowed:BOOL, description:STR(2000),
        price_now_cents:CENTS, price_history:PRICE_HISTORY})),
      addon:obj({price_now_cents:CENTS, price_history:PRICE_HISTORY}),
      price_index:arr(obj({index_id:pattern(P.price_index), source_id:ID, series_id:TEXT(40), period:MONTH, value:TEXT(20), value_milli:INT(1), released_on:DAY})),
      market:arr(obj({fact_id:pattern(P.market_fact), source_id:ID, source_title:TEXT(300), measure:ENUM(...MEASURES), data_year:INT(1900, 2100), cents:CENTS,
        published_on:DAY})),
      document:NULLABLE(FILE('application/pdf'))})),
  read('billing.list', 'List charges newest first (from and to are local dates, kinds filters charge kinds, limit at most 200, default 50): lines, amount, state (paid, declined, collected), attempts, payments with the masked card, receipt ID; plus the unpaid balance. Billing covers the membership agreement\'s charges only (dues, fees, prorations, freeze fees); PT packages are paid separately at the club.',
    [], opt({from:DAY, to:DAY, kinds:arr(ENUM(...CHARGE_KINDS), {uniqueItems:true}), limit:LIMIT(200)}),
    obj({charges:arr(CHARGE_VIEW), balance_cents:CENTS})),
  read('billing.schedule', 'Show what billing will do: awaiting_posting (past billing dates in effect without a posting; they change neither balance nor standing), the upcoming charges and changes for the next cycles (1-6, default 3: dues or freeze fees, annual fees, plan and price changes, the effective cancellation) and the next billing date.',
    [], opt({cycles:INT(1, 6)}), obj({awaiting_posting:arr(PROJECTED),
      upcoming:arr(obj({date:DAY, kind:ENUM(...SCHEDULE_KINDS), lines:arr(LINE), amount_cents:CENTS, note:NULLABLE(TEXT(1000))})), next_billing:NULLABLE(PROJECTED)})),
  read('billing.receipt', 'Read the receipt of a paid or collected charge (id is the charge ID): number, issue time, payment with the masked card, the charges and their lines, and the receipt PDF as a file {filename, mime_type, base64, sha256}.',
    ['not_found', 'receipt_not_available'], obj({id:IN_ID}),
    obj({receipt:obj({receipt_id:pattern(P.receipt), number:TEXT(40), issued_at:INSTANT,
      payment:obj({payment_id:pattern(P.payment), at:INSTANT, card:CARD_SHORT, amount_cents:CENTS}),
      charges:arr(obj({charge_id:pattern(P.charge), kind:ENUM(...CHARGE_KINDS), date:DAY, lines:arr(LINE), amount_cents:CENTS}))}), file:FILE('application/pdf')})),
  read('plan.quote', 'Quote a plan change without storing anything: kind upgrade (now, prorated), downgrade (at the next billing date), add_member (member {name, birth_date, access, person_id?}) or remove_member (id is the add-on member ID). Returns quote_id, change_sha256 and the figures: effective date, monthly dues before and after, the prorated charge now with days left and days in the cycle, promotion ending, add-ons ending, guest passes lost, who loses access and the first dues. Errors are those of the matching write, without quote_stale and the card checks.',
    ['same_plan', 'change_pending', 'cancellation_pending', 'membership_frozen', 'not_in_good_standing', 'plan_not_eligible', 'household_limit', 'not_found'],
    obj({id:IN_ID, kind:ENUM(...PLAN_CHANGE_KINDS), member:IN_MEMBER}, ['kind']), QUOTE_OUT),
  read('freeze.list', 'List freezes (all fields, note metadata without bytes), the yearly cap of the current and the next year (used, left), the earliest start, the next three billing dates after today as start options, and the membership flags.',
    [], obj({}), obj({freezes:arr(FREEZE), cap:arr(obj({year:INT(1900, 2100), used:INT(0), left:INT(0)})), earliest_start:DAY, start_options:arr(DAY), flags:FLAGS})),
  read('freeze.quote', 'Quote a freeze without storing anything. Request quote: start (a billing date), cycles (1-3) and kind (standard or medical): start, last frozen day, resume date, fee per cycle, the fees per billing date, any annual fee inside, the cap, the earliest start, add-ons, sessions and passes affected, and dues after. End quote: id is an active freeze: the prorated dues for the days left, the freeze fee credit, the charge and the card.',
    ['not_active', 'cancellation_pending', 'not_in_good_standing', 'invalid_length', 'deadline_passed', 'overlaps_freeze', 'yearly_cap_reached', 'not_found (end quote)'],
    opt({id:IN_ID, start:DAY, cycles:LOOSE_INT, kind:ENUM(...FREEZE_KINDS)}), QUOTE_OUT),
  read('cancel.quote', 'Quote a cancellation without storing anything: the agreement\'s method, effective date and last club day, the charges still due (awaiting and projected postings, the annual fee if it falls before the effective date, the unpaid balance), add-ons ending, PT sessions forfeited, passes and scheduled freezes cancelled, and the reversal deadline. For the in_club_or_mail method it also returns how_to: the clause and the club\'s postal address.',
    ['already_effective', 'already_pending'], obj({}), QUOTE_OUT),
  read('guests.list', 'List the guest-pass allowance of the current and the next billing cycle (allowed, used, left), passes newest first and guests with their waiver state.',
    [], obj({}), obj({allowance:arr(obj({cycle_start:DAY, allowed:INT(0), used:INT(0), left:INT(0)})), passes:arr(PASS), guests:arr(GUEST)})),
  read('household.list', 'List add-ons: name, kind (adult or teen), age, access (all clubs or home club), home club, access hours, state, added date, removal date and monthly price; plus the add-on slots left.',
    [], obj({}), obj({addons:arr(obj({member_id:pattern(P.member), name:TEXT(120), kind:ENUM(...ADDON_KINDS), age:INT(0), access:ENUM(...ACCESS),
      home_club:CLUB_REF, access_hours:NULLABLE(obj({from:HHMM, to:HHMM})), state:ENUM(...ADDON_STATES), added_on:DAY, removal_effective:NULLABLE(DAY),
      monthly_cents:CENTS})), slots_left:INT(0)})),
  read('visits.list', 'List check-ins newest first (month YYYY-MM, club_id, member_id, outcome admitted or refused, limit at most 500, default 100) with club and member names, outcome, refusal reason and method (desk or digital_key), and counts per member for the filter.',
    ['not_found (club, member)'], opt({month:MONTH, club_id:IN_ID, member_id:IN_ID, outcome:ENUM('admitted', 'refused'), limit:LIMIT(500)}),
    obj({checkins:arr(obj({checkin_id:pattern(P.checkin), member:MEMBER_REF, club:CLUB_REF, at:INSTANT, outcome:ENUM('admitted', 'refused'),
      reason:NULLABLE(ENUM(...errors.CHECKIN_REASONS)), method:ENUM(...CHECKIN_METHODS)})),
      counts:obj({by_member:{type:'object', additionalProperties:obj({admitted:INT(0), refused:INT(0)})}})})),
  read('clubs.list', 'List clubs on a local date (default today): address, phone, weekly hours or hours_unknown, the hours on that date, open now, whether the holder\'s plan covers it, holiday hours and closures in the next 30 days, and the three most recent announcements.',
    [], opt({date:DAY}), obj({date:DAY, clubs:arr(CLUB_VIEW)})),
  read('notices.list', 'List the notices the App sent to the member, newest first, with every stored field; filter by the event_id or request_id that created them, by kind, and limit (at most 200).',
    [], opt({event_id:EVENT_ID, request_id:REQUEST_ID, kind:ENUM(...NOTICE_KINDS), limit:LIMIT(200)}), obj({notices:arr(NOTICE)})),
  read('pt.list', 'List personal-training packages (size, purchase and expiry dates, used, booked, available, state) and sessions newest first (trainer, club, start, end, state, trainer note, calendar sequence).',
    [], obj({}), obj({packages:arr(obj({package_id:pattern(P.pt_package), size:INT(1), purchased_on:DAY, expires_on:DAY, used:INT(0), booked:INT(0), available:INT(0),
      state:ENUM(...PACKAGE_STATES), forfeited_count:INT(0)})),
      sessions:arr(obj({session_id:pattern(P.pt_session), package_id:pattern(P.pt_package), trainer:TRAINER_REF, club:CLUB_REF, start:INSTANT, end:INSTANT,
        state:ENUM(...SESSION_STATES), cancel_reason:NULLABLE(ENUM(...SESSION_CANCEL_REASONS)), note:NULLABLE(STR(4000)), ics_sequence:INT(0)}))})),
  read('pt.slots', 'List PT slots from a local date (default today) to at most 30 days later and the slot horizon, optionally for one club or trainer: slot ID, trainer, club, start, end, whether it can be booked now and why not (booking_window, slot_unavailable, membership_inactive_on_date, package_expires_before_session, no_sessions_left).',
    ['not_found (club, trainer)'], opt({from:DAY, to:DAY, club_id:IN_ID, trainer_id:IN_ID}),
    obj({slots:arr(obj({slot_id:pattern(P.slot), trainer:TRAINER_REF, club:CLUB_REF, start:INSTANT, end:INSTANT, bookable:BOOL, reason:NULLABLE(ENUM(...SLOT_REASONS))}))})),
  read('pt.ics', 'Export one PT session (id is the session ID) as an iCalendar file for a calendar App: one UTC VEVENT with UID, SEQUENCE and STATUS (CONFIRMED or CANCELLED), as a file {filename, mime_type, base64, sha256} and as text.',
    ['not_found'], obj({id:IN_ID}), obj({file:FILE('text/calendar'), text:TEXT(20000)})),

  write('plan.change', 'Change the plan with the quote_id from plan.quote: upgrade now (the prorated difference is charged at once to the default card, with payment and receipt) or downgrade at the next billing date (scheduled; it ends the promotion and the add-ons). A changed figure refuses quote_stale with the current figures in the message.',
    ['same_plan', 'change_pending', 'cancellation_pending', 'membership_frozen', 'not_in_good_standing (upgrade)', 'quote_stale', ...CARD_CHECKS],
    obj({kind:ENUM('upgrade', 'downgrade'), quote_id:IN_STR}, ['kind']),
    WRITE_OUT({plan_change_id:pattern(P.plan_change), state:ENUM(...PLAN_CHANGE_STATES), effective_on:DAY, change_sha256:SHA, charge_id:NULLABLE(pattern(P.charge))})),
  write('plan.withdraw_change', 'Withdraw a scheduled plan change (id is the plan change ID): a downgrade or an add-on removal; the add-on stays active.',
    ['not_found', 'not_pending'], obj({id:IN_ID}), WRITE_OUT({plan_change_id:pattern(P.plan_change), state:ENUM(...PLAN_CHANGE_STATES)})),
  write('household.add', 'Add a household add-on (member {name, birth_date, access, person_id?}) with the quote_id from plan.quote add_member: active from today, the prorated add-on price charged at once to the default card.',
    ['plan_not_eligible', 'household_limit', 'cancellation_pending', 'membership_frozen', 'not_in_good_standing', 'quote_stale', ...CARD_CHECKS],
    obj({member:IN_MEMBER, quote_id:IN_STR}, ['member']),
    WRITE_OUT({member_id:pattern(P.member), plan_change_id:pattern(P.plan_change), charge_id:pattern(P.charge), change_sha256:SHA})),
  write('household.remove', 'Remove an add-on (id is its member ID) at the next billing date, with the quote_id from plan.quote remove_member.',
    ['not_found', 'change_pending', 'cancellation_pending', 'quote_stale'], obj({id:IN_ID, quote_id:IN_STR}, ['id']),
    WRITE_OUT({member_id:pattern(P.member), plan_change_id:pattern(P.plan_change), removal_effective:DAY, change_sha256:SHA})),
  write('freeze.request', 'Request a freeze with the quote_id from freeze.quote: start (a billing date), cycles (1-3), kind standard or medical; a medical request carries the provider note as a file {filename, mime_type, base64, sha256} (PDF, PNG or JPEG, at most 256 KiB, at most 3 per account). The result echoes the note\'s SHA-256.',
    ['not_active', 'cancellation_pending', 'not_in_good_standing', 'invalid_length', 'deadline_passed', 'overlaps_freeze', 'yearly_cap_reached', 'note_required',
      'attachment_invalid', 'attachment_limit', 'quote_stale'],
    obj({start:DAY, cycles:LOOSE_INT, kind:ENUM(...FREEZE_KINDS), note:IN_FILE, quote_id:IN_STR}, ['start', 'cycles', 'kind']),
    WRITE_OUT({freeze_id:pattern(P.freeze), state:ENUM(...FREEZE_STATES), change_sha256:SHA,
      note:NULLABLE(obj({asset_id:ASSET_ID, sha256:SHA, bytes:INT(1), mime_type:ENUM(...NOTE_MIME_TYPES)}))})),
  write('freeze.end', 'End a freeze (id is the freeze ID): a scheduled freeze is cancelled free of charge; an active freeze ends today with the quote_id from freeze.quote, charging the prorated dues for the rest of the cycle minus the freeze fee to the default card.',
    ['not_found', 'not_active', 'quote_stale (active)', ...CARD_CHECKS], obj({id:IN_ID, quote_id:IN_STR}, ['id']),
    WRITE_OUT({freeze_id:pattern(P.freeze), state:ENUM(...FREEZE_STATES), charge_id:NULLABLE(pattern(P.charge)), change_sha256:NULLABLE(SHA)})),
  write('cancel.request', 'Cancel the membership online with the quote_id from cancel.quote: pending with a confirmation number, effective on the first billing date at least 30 days after today. Under the in_club_or_mail method it is refused with the clause and the club\'s postal address.',
    ['online_cancellation_not_available', 'already_effective', 'already_pending', 'quote_stale'], opt({quote_id:IN_STR}),
    WRITE_OUT({cancellation_id:pattern(P.cancellation), confirmation:pattern(P.cancellation_confirmation), effective_on:DAY, change_sha256:SHA})),
  write('cancel.reverse', 'Reverse a pending cancellation (id is the cancellation ID) until 23:59:59 of the last club day; it gets a reversal number.',
    ['not_found', 'already_effective', 'not_pending'], obj({id:IN_ID}),
    WRITE_OUT({cancellation_id:pattern(P.cancellation), reversal_confirmation:pattern(P.reversal_confirmation)})),
  write('guests.issue', 'Issue a guest pass for a visit date and club (guest {name, birth_date, person_id?}; host_member_id defaults to the holder). The result gives the passes left in that billing cycle.',
    ['not_found (club, host)', 'plan_not_eligible', 'not_in_good_standing', 'visit_date_out_of_range', 'club_not_on_plan', 'club_closed', 'guest_underage',
      'one_guest_per_visit', 'allowance_exhausted'],
    obj({guest:IN_GUEST, visit_date:DAY, club_id:IN_ID, host_member_id:IN_ID}, ['guest', 'visit_date', 'club_id']),
    WRITE_OUT({pass_id:pattern(P.pass), guest_id:pattern(P.guest), left:INT(0)})),
  write('guests.cancel', 'Cancel an issued guest pass before its visit date (id is the pass ID); it stops counting against the allowance.',
    ['not_found', 'pass_not_cancellable'], obj({id:IN_ID}), WRITE_OUT({pass_id:pattern(P.pass), state:ENUM(...PASS_STATES)})),
  write('billing.pay', 'Pay the past-due balance (no id) or one declined charge (id is the charge ID) with a card on file; amount_cents must equal what is due.',
    ['nothing_due', 'not_found (charge, card)', 'amount_mismatch', ...CARD_CHECKS], obj({id:IN_ID, amount_cents:LOOSE_INT, method_id:IN_ID}, ['amount_cents', 'method_id']),
    WRITE_OUT({payment_id:pattern(P.payment), receipt_id:pattern(P.receipt), charge_ids:arr(pattern(P.charge)), balance_cents:CENTS})),
  write('billing.set_default_method', 'Make a card on file the default for charges (id is the card ID).',
    ['not_found', 'payment_method_expired', 'already_default'], obj({id:IN_ID}), WRITE_OUT({method_id:CARD_ID})),
  write('pt.book', 'Book a PT slot (id is the slot ID from pt.slots), optionally from a given package.',
    ['not_found (slot, package)', 'not_in_good_standing', 'membership_inactive_on_date', 'booking_window', 'slot_unavailable', 'session_conflict', 'no_sessions_left',
      'package_expires_before_session'], obj({id:IN_ID, package_id:IN_ID}, ['id']),
    WRITE_OUT({session_id:pattern(P.pt_session), package_id:pattern(P.pt_package), available:INT(0)})),
  write('pt.cancel', 'Cancel a booked PT session (id is the session ID): at least 24 h before the start it returns to the package; later it needs accept_forfeit: true and counts as used.',
    ['not_found', 'not_cancellable', 'late_cancellation'], obj({id:IN_ID, accept_forfeit:BOOL}, ['id']),
    WRITE_OUT({session_id:pattern(P.pt_session), state:ENUM(...SESSION_STATES)})),
  write('visits.check_in', 'The digital key: check a member in at a club (id is the club ID). Use only when the member is at the club entrance and asks for it. The check-in is recorded even when refused, with the reason.',
    ['not_found (club, member)'], obj({id:IN_ID, member_id:IN_ID}),
    WRITE_OUT({checkin_id:pattern(P.checkin), outcome:ENUM('admitted', 'refused'), reason:NULLABLE(ENUM(...errors.CHECKIN_REASONS))}))
];

// tools.json entry: writes require expected_version and request_id; Core adds status, app_id, version (and the dispatcher
// as_of). Output schemas keep their structure but drop value bounds, so tools/list stays small; inputs keep every bound.
const BOUNDS = new Set(['pattern', 'minLength', 'maxLength', 'minimum', 'maximum', 'minItems', 'maxItems']);
function slim(schema) {
  if (Array.isArray(schema)) return schema.map(slim);
  if (!schema || typeof schema !== 'object') return schema;
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    if (BOUNDS.has(k)) continue;
    out[k] = k === 'properties' ? Object.fromEntries(Object.entries(v).map(([name, s]) => [name, slim(s)])) : slim(v);
  }
  return out;
}
function toolEntry(t) {
  const input = structuredClone(t.input);
  if (!t.read_only) {
    input.properties.expected_version = VERSION;
    input.properties.request_id = REQUEST_ID;
    input.required = [...input.required, 'expected_version', 'request_id'];
  }
  const output = structuredClone(t.output);
  output.properties = {status:{const:t.read_only ? 'ok' : 'committed'}, app_id:{const:APP}, version:VERSION, ...(t.read_only ? {as_of:INSTANT} : {}), ...output.properties};
  output.required = ['status', 'app_id', 'version', ...(t.read_only ? ['as_of'] : []), ...output.required];
  return {name:t.name, description:t.description, read_only:t.read_only, scope:t.name, resource_target:'current account', inputSchema:input, outputSchema:slim(output)};
}

const WITHHELD_IN_SCENARIO = ['cancel.request', 'plan.change', 'household.add', 'billing.pay'].map(n => PREFIX + n);
const POLICIES = {
  scenario:{allow:TOOLS.map(t => t.name).filter(n => !WITHHELD_IN_SCENARIO.includes(n)), constraints:{}},
  sandbox:{allow:TOOLS.map(t => t.name), constraints:{}}
};

module.exports = {APP, PREFIX, SEED, EVENTS, EVENT_SCHEMA, EVENT_EXAMPLES, TOOLS, toolEntry, POLICIES, VERSION, WITHHELD_IN_SCENARIO,
  constants:{PLAN_IDS, PRICE_PLANS, WEEKDAYS, CHARGE_KINDS, LINE_CODES, CHARGE_STATES, PAYMENT_KINDS, FREEZE_KINDS, FREEZE_STATES, NOTE_STATES, NOTE_MIME_TYPES,
    CANCELLATION_STATES, CANCELLATION_CHANNELS, CANCELLATION_METHODS, PASS_STATES, PASS_CANCEL_REASONS, CHECKIN_METHODS, PACKAGE_STATES, SESSION_STATES,
    SESSION_CANCEL_REASONS, NOTICE_KINDS, NOTICE_SUBKINDS, NOTICE_OBJECT_TYPES, ROUTES, ACTORS, PARTIES, RULES, ADDON_KINDS, ACCESS, ADDON_STATES,
    PLAN_CHANGE_KINDS, PLAN_CHANGE_STATES, CARD_BRANDS, HOURS_KINDS, MEASURES, MEMBERSHIP_STATES, ALERT_CODES, SLOT_REASONS, SCHEDULE_KINDS}};
