#!/usr/bin/env node
'use strict';
// Build-time generator (never loaded at run time). It writes tools.json and the App-owned schemas (seed, state,
// events, and the two of the package catalog) from one set of shared sub-schemas, so stored records and the views tools
// return cannot drift.
//
//   node tools/build-tools.cjs           write the generated files
//   node tools/build-tools.cjs --check   fail if a committed file differs from what this script generates
//
// The shared contract copies in schemas/ (asset-catalog, bundle, dataset, ...) come from runtime/build-contracts.cjs,
// and schemas/router-message.schema.json is Mail 1.3.0's wire schema, vendored unchanged (tests/mcp checks the bytes).
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const APP = manifest.app_id;
const HOLD_TTL_MINUTES = 10;   // keep equal to src/common.cjs (a business test checks it)
const NEXT_AVAILABLE_DAYS = 90; // keep equal to src/search.cjs (a business test checks it)

// ---- primitives -------------------------------------------------------------------------------
const ID = '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$';
const id = {type: 'string', pattern: ID};
const date = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const hhmm = {type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$'};
const instant = {type: 'string', format: 'date-time'};
const zip = {type: 'string', pattern: '^\\d{5}$'};
const num = {type: 'number'};
const bool = {type: 'boolean'};
const int = (minimum = 0, maximum) => ({type: 'integer', minimum, ...(maximum === undefined ? {} : {maximum})});
const str = (minLength, maxLength) => ({type: 'string', minLength, maxLength});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const oneOfValues = (...values) => ({enum: values});
const obj = (properties, required = Object.keys(properties)) =>
  ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems, minItems) => ({type: 'array', items, ...(minItems ? {minItems} : {}), maxItems});
const uniq = (items, maxItems, minItems) => ({...arr(items, maxItems, minItems), uniqueItems: true});
const describe = (schema, description) => ({...schema, description});
const phone = describe(nullable({type: 'string', pattern: '^\\(\\d{3}\\) \\d{3}-\\d{4}$'}), 'A published business phone, e.g. (310) 828-4200; null when none is published.');
const lat = {type: 'number', minimum: -90, maximum: 90};
const lng = {type: 'number', minimum: -180, maximum: 180};

const VISIT_TYPES = ['in_person', 'video'];
const GENDERS = ['female', 'male', 'unspecified'];   // null where none is published
const MARK_SHAPES = ['circle', 'square', 'rounded', 'hexagon', 'shield', 'diamond'];
const APPOINTMENT_STATUSES = ['booked', 'completed', 'cancelled_by_patient', 'cancelled_by_practice', 'no_show', 'rescheduled'];
const HISTORY_ACTIONS = ['booked', 'rescheduled', 'cancelled_by_patient', 'cancelled_by_practice', 'moved_by_practice',
  'completed', 'no_show', 'intake_updated', 'coverage_updated', 'reminder_sent', 'plan_changed'];
const NOTICE_KINDS = ['booking_confirmed', 'rescheduled', 'cancelled', 'practice_cancelled', 'practice_rescheduled',
  'reminder', 'plan_changed', 'fee_recorded', 'review_request', 'password_reset'];
const NOTICE_CATEGORIES = ['visits', 'reminders', 'insurance', 'fees', 'reviews', 'account'];
const CANCEL_REASONS = ['schedule_conflict', 'feeling_better', 'found_another_provider', 'cost_or_insurance', 'booked_by_mistake', 'other'];
const PRACTICE_REASONS = ['provider_unavailable', 'office_closed', 'emergency', 'weather', 'scheduling_error', 'other'];
const RELATIONSHIPS = ['self', 'spouse', 'partner', 'child', 'parent', 'other'];
const SLOT_STATES = ['open', 'held', 'booked'];
const visitType = oneOfValues(...VISIT_TYPES);
const versionStamp = obj({epoch: int(1), revision: int(0)});

// ---- catalog records ----------------------------------------------------------------------------
const provenance = describe(obj({
  label: oneOfValues('real', 'mixed', 'filled', 'synthetic'),
  source_id: id,
  fields_real: uniq(str(1, 60), 40)
}, ['label', 'source_id']), 'Where a real-derived record came from (optional; seeds validate without it).');
const mark = describe(obj({initials: {type: 'string', pattern: '^[A-Z]{1,3}$'}, shape: oneOfValues(...MARK_SHAPES), hue: int(0, 359)}),
  'An App-drawn monogram: letters, a shape and a hue (no image).');
const zocdocId = describe(nullable({type: 'string', pattern: '^[0-9]{1,12}$'}), 'Zocdoc\'s own id for the record, or null.');
const carrier = obj({id, name: str(1, 120), zocdoc_id: zocdocId, mark}, ['id', 'name', 'mark']);
const plan = obj({id, carrier_id: id, name: str(1, 200), zocdoc_id: zocdocId, type: nullable(str(1, 40))},
  ['id', 'carrier_id', 'name', 'type']);
const policyVersion = describe(obj({
  version: int(1), from: instant, cancel_window_hours: int(0, 168), late_cancel_fee_cents: int(0),
  no_show_fee_cents: int(0), intake_cutoff_hours: int(0, 168)
}), 'A cancellation-policy version. The version in effect at a moment is the latest whose `from` is at or before it.');
const intakeQuestion = obj({
  id, label: str(1, 300), kind: oneOfValues('text', 'yes_no', 'choice'), required: bool,
  options: uniq(str(1, 120), 20, 1),
  specialty_ids: describe(uniq(id, 30, 1), 'Asked only for visits with a provider in one of these specialties; absent = every visit.')
}, ['id', 'label', 'kind', 'required']);
const SIZE_BANDS = ['1', '2-5', '6-20', '21-100', '100+'];
const sizeBand = describe(oneOfValues(...SIZE_BANDS), 'How many clinicians the practice has, as a band only (never an exact count).');
const practice = obj({
  id, name: str(1, 200), mark, location_ids: uniq(id, 200, 1), phone,
  cms_group_name: describe(nullable(str(1, 200)), 'The CMS group the practice\'s clinicians bill under, as published (v2).'),
  org_pac_id: describe(nullable({type: 'string', pattern: '^[0-9]{10}$'}), 'The CMS group\'s PAC id (v2).'),
  policy_versions: arr(policyVersion, 50, 1), intake_questions: arr(intakeQuestion, 40), provenance,
  size_band: describe(sizeBand, sizeBand.description + ' Optional; reads return null without it.')
}, ['id', 'name', 'mark', 'location_ids', 'phone', 'policy_versions', 'intake_questions']);
const COORD_SOURCES = ['zocdoc', 'census-geocoder'];
const location = obj({
  id, practice_id: id, name: describe(str(1, 200), 'The office\'s title as published (v2).'), street: str(1, 160),
  suite: nullable(str(1, 40)), city: str(1, 80), state: {const: 'CA'}, zip, lat, lng, phone,
  coord_source: describe(oneOfValues(...COORD_SOURCES), 'Where lat/lng come from: the published map marker or the Census Geocoder (v2).'),
  provenance
}, ['id', 'practice_id', 'street', 'city', 'state', 'zip', 'lat', 'lng', 'phone']);
const ratingAverage = nullable({type: 'number', minimum: 1, maximum: 5});
const reviewSummary = describe(obj({count: int(0), overall: ratingAverage, bedside: ratingAverage, wait: ratingAverage}),
  'v2: the published totals (all reviews, of which seeds store some in detail); bedside and wait are null where none is ' +
  'published. v1: reviews not stored in detail, which reads combine with the detailed ones.');
const photo = describe(obj({
  src: {type: 'string', pattern: '^/photos/[a-z0-9-]{1,40}\\.webp$'}, width: int(1, 4000), height: int(1, 4000), bytes: int(1),
  sha256: {type: 'string', pattern: '^[0-9a-f]{64}$'}
}), 'The provider\'s published portrait: a static GUI file the Web Host serves at src.');
const facts = max => uniq(str(1, 300), max);
const provider = obj({
  id, zocdoc_slug: describe(str(1, 200), 'The profile\'s URL slug (v2).'), npi: describe(nullable({type: 'string', pattern: '^[0-9]{10}$'}), 'v2'),
  first_name: nullable(str(1, 80)), middle_name: nullable(str(1, 80)), last_name: nullable(str(1, 80)), suffix: nullable(str(1, 20)),
  display_name: str(1, 200), credential: nullable(str(1, 40)), credentials: describe(uniq(str(1, 40), 20), 'Every credential as shown (v2).'),
  gender: nullable(oneOfValues(...GENDERS)), specialty_ids: uniq(id, 12, 1), primary_specialty_id: id,
  specialty_label: describe(str(1, 120), 'The label shown under the name, which can be finer than the specialty (v2).'),
  telehealth: bool,
  visit_types: uniq(visitType, 2, 1), languages: uniq(str(1, 60), 30), bio: nullable(str(1, 3000)), photo: nullable(photo),
  practice_id: id, location_ids: uniq(id, 20, 1), visit_reason_ids: uniq(id, 400),
  popular_visit_reason_ids: describe(uniq(id, 50), 'The profile\'s "Popular visit reasons" (v2).'),
  accepting_new: describe(arr(obj({from: nullable(date), accepting: bool}), 50, 1), 'Dated changes in ascending `from` order; ' +
    'the latest at or before a date applies. from null: as of collection, before every dated entry.'),
  accepted_plans: describe(arr(obj({plan_id: id, from: nullable(date), to: nullable(date)}), 3000),
    'In network on a visit date d when from <= d < to; null from or to is open-ended (Zocdoc publishes no dates).'),
  accepted_carriers: describe(arr(obj({carrier_id: id, from: nullable(date), to: nullable(date)}), 200),
    'The listing\'s "Accepts A, B, C" carriers in their listed order, set only where the plan list is partial (a provider ' +
    'seen on a results page); the "Accepts" line then comes from here instead of the plans. Network checks stay plan-level.'),
  insurance_more_count: describe(nullable(int(0)), 'The listing\'s "+ N more" (carriers), with accepted_carriers.'),
  fill_rate: {type: 'number', minimum: 0, maximum: 1}, listed_since: nullable(date), review_summary: reviewSummary,
  highlights: describe(uniq(str(1, 120), 20), 'Badge labels as shown (v2).'), board_certifications: facts(30),
  hospital_affiliations: facts(30), education: facts(30), awards: facts(30),
  discovery_only: describe(bool, 'Seen only on a results page: no reasons, reviews or full plan list (v2).'), provenance
}, ['id', 'first_name', 'last_name', 'display_name', 'credential', 'gender', 'specialty_ids', 'primary_specialty_id',
  'telehealth', 'visit_types', 'languages', 'bio', 'practice_id', 'location_ids', 'visit_reason_ids',
  'accepting_new', 'accepted_plans', 'fill_rate', 'listed_since', 'review_summary']);
const block = obj({start: hhmm, end: hhmm});
const slotMinutes = oneOfValues(10, 15, 20, 30, 40, 45, 60);
const template = describe(obj({
  id, provider_id: id, location_id: id, visit_type: visitType,
  weekdays: describe(uniq(int(1, 7), 7, 1), 'ISO weekdays: 1 = Monday ... 7 = Sunday.'),
  blocks: arr(block, 12, 1), slot_minutes: slotMinutes, from: date, to: nullable(date), provenance
}, ['id', 'provider_id', 'location_id', 'visit_type', 'weekdays', 'blocks', 'slot_minutes', 'from', 'to']),
'Weekly hours. A template applies on local dates d with from <= d < to; each block yields slots of slot_minutes that fit in it.');
const reason = {type: 'string', pattern: '^[a-z][a-z_]{0,39}$'};
const closedException = obj({
  id, provider_id: id, location_id: nullable(id), date, kind: {const: 'closed'},
  blocks: describe(arr(block, 12, 1), 'Absent = the whole day (at that location, or every location when location_id is null).'),
  reason, provenance
}, ['id', 'provider_id', 'location_id', 'date', 'kind', 'reason']);
const extraException = obj({
  id, provider_id: id, location_id: id, date, kind: {const: 'extra'}, visit_type: visitType, slot_minutes: slotMinutes,
  blocks: arr(block, 12, 1), reason, provenance
}, ['id', 'provider_id', 'location_id', 'date', 'kind', 'visit_type', 'slot_minutes', 'blocks', 'reason']);
const exception = {oneOf: [closedException, extraException]};
const ratings = obj({overall: int(1, 5), bedside: nullable(int(1, 5)), wait: nullable(int(1, 5))});
const reviewDate = describe(nullable(date), 'The published date; null where the page shows only a range ("More than 1 year ago").');
const review = obj({
  id, provider_id: id, author_label: describe(str(1, 80), 'The reviewer exactly as shown ("Verified patient", "Maya S.").'),
  verified: describe(bool, '"Verified patient" is shown.'), submitted_at: reviewDate,
  date_label: describe(str(1, 60), 'The date as shown ("September 29, 2026", "More than 1 year ago").'),
  ratings, text: str(0, 3000), visit_type: nullable(visitType), provenance
}, ['id', 'provider_id', 'author_label', 'verified', 'submitted_at', 'date_label', 'ratings', 'text']);
// ---- package catalog (data/catalog/, read-only at run time) --------------------------------------
// data/catalog/index.json names the metros, carriers and plans; data/catalog/<metro>.json holds one metro's practices,
// offices, clinicians, weekly hours, closures and published reviews. An id appears in one metro file only.
const TIME_ZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles'];
const CATALOG_COORD_SOURCES = [...COORD_SOURCES, 'census-tiger'];
const PROVIDER_SOURCES = ['cms', 'nppes', 'zocdoc'];
const PLAN_SOURCES = ['published', 'synthetic'];
const PLAN_KINDS = ['medical', 'dental', 'vision'];
const usState = {type: 'string', pattern: '^[A-Z]{2}$'};
const metroId = {type: 'string', pattern: '^[a-z][a-z0-9-]{1,30}$'};
const point = obj({lat, lng});
const catalogPlan = obj({...plan.properties,
  kind: describe(oneOfValues(...PLAN_KINDS), 'What the plan covers; absent = medical.')}, plan.required);
const catalogLocation = obj({...location.properties, state: usState, tz: oneOfValues(...TIME_ZONES),
  coord_source: describe(oneOfValues(...CATALOG_COORD_SOURCES), 'Where lat/lng come from.')},
[...location.required, 'tz', 'coord_source']);
const catalogProvider = obj({...provider.properties,
  source: describe(oneOfValues(...PROVIDER_SOURCES), 'The register or listing the clinician comes from.'),
  medical_school: describe(nullable(str(1, 200)), 'As CMS publishes it.'), grad_year: nullable(int(1930, 2030)),
  medicare_assignment: describe(nullable(bool), 'CMS: true, accepts Medicare assignment; false, may accept it; null when not published.'),
  enrolled_since: describe(nullable({type: 'string', pattern: '^\\d{4}(-\\d{2}-\\d{2})?$'}), 'Year or date, when known.'),
  accepted_plans: describe(arr(obj({plan_id: id, from: nullable(date), to: nullable(date), source: oneOfValues(...PLAN_SOURCES)}), 3000),
    'In network on a visit date d when from <= d < to; null from or to is open-ended. source: published by a plan directory or ' +
    'listing, or synthetic where none covers the clinician.'),
  review_summary: describe(nullable(reviewSummary), 'The published totals; null when no reviews are published.'),
  sees_children: describe({enum: [true, null]}, 'true: the record itself has a pediatric specialty. null: no source says so, which is not a no.'),
  listed_since: nullable(date), bio: nullable(str(1, 3000))
}, ['id', 'source', 'first_name', 'last_name', 'display_name', 'credential', 'gender', 'photo', 'specialty_ids', 'primary_specialty_id',
  'telehealth', 'visit_types', 'languages', 'bio', 'practice_id', 'location_ids', 'visit_reason_ids', 'accepting_new', 'accepted_plans',
  'fill_rate', 'review_summary', 'sees_children']);
const catalogException = {oneOf: [obj({...closedException.properties,
  provider_id: describe(nullable(id), 'null = every clinician of the metro (a public holiday).')}, closedException.required), extraException]};
const catalogMetro = {
  ...obj({metro_id: metroId, practices: arr(practice, 10000), locations: arr(catalogLocation, 20000), providers: arr(catalogProvider, 10000),
    templates: arr(template, 50000), exceptions: arr(catalogException, 100000), reviews: arr(review, 50000)}),
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:visitwise:catalog:3',
  title: 'Visitwise package catalog: one metro (data/catalog/<metro>.json)',
  description: 'Practices, offices and clinicians as published; weekly hours, closures, cancellation policies and intake ' +
    'questions are synthetic. Every reference stays inside the file; plan and carrier ids are those of index.json.'
};
const catalogIndex = {
  ...obj({
    schema: {const: 'visitwise.catalog.v3'}, version: str(1, 40), built_at: str(4, 40), note: str(1, 2000),
    metros: arr(obj({id: metroId, name: str(1, 80), state: usState, tz: oneOfValues(...TIME_ZONES), center: point, home_zip: zip,
      file: describe({type: 'string', pattern: '^[a-z][a-z0-9-]{1,30}\\.json$'}, 'File name in data/catalog/.'),
      sha256: {type: 'string', pattern: '^[0-9a-f]{64}$'},
      counts: {type: 'object', additionalProperties: int(0)}}), 40, 1),
    carriers: arr(carrier, 1000, 1), plans: arr(catalogPlan, 10000, 1)
  }, ['schema', 'version', 'built_at', 'metros', 'carriers', 'plans']),
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:visitwise:catalog-index:3',
  title: 'Visitwise package catalog: the metros, insurance carriers and plans (data/catalog/index.json)'
};
// ---- the account's records (seed and run state) -----------------------------------------------------
const memberId = {type: 'string', pattern: '^[A-Z0-9][A-Z0-9-]{3,29}$'};
const groupNumber = {type: 'string', pattern: '^[A-Z0-9][A-Z0-9-]{1,19}$'};
const personName = str(1, 80);
const sex = oneOfValues('female', 'male');
const coverage = describe(obj({id, plan_id: id, member_id: memberId, group_number: nullable(groupNumber), from: date, to: nullable(date), added_at: instant},
  ['id', 'plan_id', 'member_id', 'from', 'to']),
'A plan on file, active on dates d with from <= d < to. A patient has at most one plan of each kind (medical, dental, vision) at a time.');
const patient = obj({
  id, person_id: id, first_name: personName, last_name: personName, birth_date: date, sex,
  relationship: oneOfValues(...RELATIONSHIPS), guardian_person_id: nullable(id), coverages: arr(coverage, 40),
  added_at: instant, archived_at: describe(instant, 'Set when the person was removed from the household; their visits stay.')
}, ['id', 'person_id', 'first_name', 'last_name', 'birth_date', 'sex', 'relationship', 'guardian_person_id', 'coverages']);
const household = obj({account_holder_person_id: id, patients: describe(arr(patient, 30), 'Empty only while the account is not registered.')});
const answerValue = {anyOf: [str(0, 2000), bool]};
const intakeAnswers = describe({type: 'object', additionalProperties: answerValue},
  'Intake question id -> answer (text or choice: a string; yes_no: a boolean).');
const appointmentCoverage = {oneOf: [obj({coverage_id: id}), obj({self_pay: {const: true}})]};
const historyRow = obj({at: instant, action: oneOfValues(...HISTORY_ACTIONS), by: id});
const historyView = obj({...historyRow.properties,
  label: describe(str(1, 80), 'The action in words, e.g. "Reminder sent".'),
  by_kind: describe(oneOfValues('account_holder', 'household_member', 'practice', 'visitwise', 'record', 'other'),
    'record: a change Visitwise has on record; nobody is named as its author.'),
  by_label: describe(str(1, 200), 'Who acted: a household member\'s name, the practice\'s name, "Visitwise" or "Visitwise records".'),
  text: describe(str(1, 300), 'The sentence to show, e.g. "Reminder sent by Visitwise".')});
const visitNote = str(1, 500);
const appointment = obj({
  id, patient_id: id, provider_id: id, location_id: id, slot_id: id,
  start: describe(instant, 'Spelled in the office\'s local time.'), end: instant, visit_type: visitType,
  visit_reason_id: id, coverage: appointmentCoverage, patient_status: oneOfValues('new', 'returning'),
  status: oneOfValues(...APPOINTMENT_STATUSES), policy_version: int(1), intake_answers: intakeAnswers, note: visitNote, booked_at: instant,
  history: arr(historyRow, 100, 1), cancelled_at: instant, cancel_reason: oneOfValues(...CANCEL_REASONS), replaces: id, replaced_by: id,
  moved_by_practice: obj({from_slot_id: id, from_start: instant, moved_at: instant}, ['from_slot_id', 'moved_at']), out_of_network_after_change: bool
}, ['id', 'patient_id', 'provider_id', 'location_id', 'slot_id', 'start', 'end', 'visit_type', 'visit_reason_id', 'coverage',
  'patient_status', 'status', 'policy_version', 'intake_answers', 'booked_at', 'history']);
const fee = describe(obj({
  id, appointment_id: id, kind: oneOfValues('late_cancel', 'no_show'), amount_cents: int(1), status: oneOfValues('recorded', 'waived'),
  policy_version: int(1), created_at: instant
}), 'A record at the booked policy version\'s amount; nothing is collected. The terms are Visitwise\'s own.');
const notice = obj({
  id, kind: oneOfValues(...NOTICE_KINDS), recipient_person_id: id, appointment_id: describe(nullable(id), 'null for an account notice (password_reset).'),
  title: str(1, 200), body: str(1, 2000), created_at: instant, mail_event_id: describe(nullable(id), 'null: the account turned this kind of email off, so the notice stays in Visitwise.'),
  read_at: nullable(instant)
}, ['id', 'kind', 'recipient_person_id', 'appointment_id', 'title', 'body', 'created_at', 'mail_event_id']);
const score = int(1, 5);
const ownRatings = obj({overall: score, bedside: score, wait: score});
const ownReview = describe(obj({id, appointment_id: id, provider_id: id, patient_id: id, ratings: ownRatings, text: str(0, 2000), submitted_at: instant, updated_at: instant,
  revisions: arr(obj({ratings: ownRatings, text: str(0, 2000), at: instant}), 50)}, ['id', 'appointment_id', 'provider_id', 'patient_id', 'ratings', 'text', 'submitted_at']),
'The household\'s review of a completed visit. It is shown as theirs and never changes the clinician\'s published rating or count.');
const savedRecord = obj({id, provider_id: id, saved_at: instant});
const HOLD_FIELDS = ['id', 'slot_id', 'provider_id', 'location_id', 'visit_type', 'start', 'end', 'patient_id', 'created_at', 'expires_at'];
const hold = describe(obj({
  id, slot_id: id, provider_id: id, location_id: id, visit_type: visitType, start: instant, end: instant,
  patient_id: nullable(id), created_at: instant, expires_at: instant,
  released_at: describe(instant, 'Set by visitwise.slots.release; absent while the hold has not been released.'),
  appointment_id: describe(id, 'Set when a booking or a reschedule used the hold; absent until then.')
}, HOLD_FIELDS), 'A household hold. Released and booked holds stay on record and no longer hold their slot.');
const slotOverride = describe(obj({
  slot_id: id, state: oneOfValues('open', 'closed'), provider_id: id, location_id: id, visit_type: visitType, start: instant,
  end: instant, reason: nullable(oneOfValues('taken', 'blocked')), event_id: describe(id, 'The event, or the visit whose slot was freed.'), at: instant
}), 'Wins over the hours and the computed occupancy. Set by the slot events, by an event that cancels or moves a visit (the old slot is withdrawn), and when the household cancels or moves one (it opens again).');
const providerChange = describe(obj({id, kind: oneOfValues('plan_dropped', 'plan_added', 'new_patients'), provider_id: id, plan_id: nullable(id), accepting: nullable(bool),
  effective_from: date, event_id: id, at: instant}), 'What a scenario event changed about a clinician, laid over the package record from effective_from on.');
const simulatedReview = describe(obj({id, provider_id: id, ratings: obj({overall: score, bedside: nullable(score), wait: nullable(score)}), text: str(0, 3000),
  visit_month: {type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$'}, submitted_at: date, event_id: id}),
'From a visitwise.review.published event. Shown as simulated and outside the published count. Shipped seeds have none.');
const passwordReset = obj({id, requested_at: instant, expires_at: instant, used_at: nullable(instant)});
const email = {type: 'string', pattern: '^[^\\s@]{1,64}@[^\\s@]{1,100}\\.[^\\s@.]{2,24}$'};
const address = obj({street: str(1, 160), city: str(1, 80), state: usState, zip});
const account = obj({
  registered: describe(bool, 'false: the person has no Visitwise account yet; visitwise.session.sign_up makes it.'),
  email: nullable(email), phone, address: nullable(address), preferred_language: nullable(str(1, 60)), created_at: nullable(instant),
  password_updated_at: describe(nullable(instant), 'When the password was last set. No password is stored.')
});
const session = describe(obj({signed_in: bool, since: nullable(instant)}), 'Signing in is page state. No tool checks it.');
const PREFERENCES = ['reminders_email', 'reminders_text', 'review_requests_email', 'news_email'];
const preferences = describe(obj(Object.fromEntries(PREFERENCES.map(k => [k, bool]))), 'reminders_email and review_requests_email decide whether those notices also go to Mail. ' +
  'reminders_text and news_email are kept and send nothing: there are no text messages or newsletters. Other notices always go out.');
const COUNTERS = ['hold', 'appointment', 'notice', 'fee', 'review', 'saved', 'patient', 'coverage', 'change', 'reset'];
const counters = describe(obj(Object.fromEntries(COUNTERS.map(k => [k, int(0)])), []), 'Last number used per generated ID kind (hold-0001, appt-0001, ...). Absent = highest existing ID.');

const seed = {
  ...obj({
    schema: describe({const: 'visitwise.seed.v3'}, 'Seed shape v3: one account and its records. The clinician catalog is package data.'),
    seed_id: describe(id, 'A name for the seed, usually its file name.'), account_id: id,
    virtual_now: describe(instant, 'The virtual time this seed was made for (Infra passes it to env.load_seed).'),
    home_metro: describe(metroId, 'The account\'s city (data/catalog/index.json). Its zone is the account\'s clock: today, and the spelling of record times.'),
    home_zip: zip, account, session, preferences, household, saved: arr(savedRecord, 500),
    appointments: arr(appointment, 5000), fees: arr(fee, 5000), notices: arr(notice, 10000), reviews: arr(ownReview, 5000),
    holds: arr(hold, 5000), slot_overrides: arr(slotOverride, 10000), provider_changes: arr(providerChange, 5000), simulated_reviews: arr(simulatedReview, 5000),
    password_resets: arr(passwordReset, 1000), counters
  }, ['schema', 'account_id', 'virtual_now', 'home_metro', 'home_zip', 'account', 'household', 'saved', 'appointments', 'fees', 'notices', 'reviews']),
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:visitwise:seed:3',
  title: 'Visitwise seed / business data (v3)',
  description: 'One account: its household with plans on file, visits, fees, notices, own reviews and saved clinicians. Clinicians, offices, plans, specialties and visit ' +
    'reasons are package data (data/), referred to by id. holds, slot_overrides, provider_changes, simulated_reviews, password_resets and counters are run state and may be omitted.'
};

// ---- events -------------------------------------------------------------------------------------
const event = (operation, payload) => obj({event_id: id, at: instant, operation: {const: APP + '.' + operation}, payload});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:visitwise:events:2',
  title: 'Visitwise incoming Infra events',
  description: 'Simulated scenario events. Dates (effective_from) are local to the clinician\'s office.',
  oneOf: [
    event('slot.opened', obj({slot_id: id, provider_id: id, location_id: id, start: instant, visit_type: visitType})),
    event('slot.closed', obj({slot_id: id, reason: oneOfValues('taken', 'blocked')})),
    event('appointment.practice_cancelled', describe(obj({appointment_id: id, reason_code: oneOfValues(...PRACTICE_REASONS)}),
      'A booked visit becomes cancelled_by_practice; its slot is withdrawn, no fee is recorded, one notice.')),
    event('appointment.practice_rescheduled', describe(obj({appointment_id: id, new_slot_id: id, reason_code: oneOfValues(...PRACTICE_REASONS)}),
      'A booked visit moves to an open slot of the same clinician and stays booked with moved_by_practice; it can be cancelled without a fee until it starts. One notice.')),
    event('appointment.completed', describe(obj({appointment_id: id}), 'A started visit is completed: the patient is returning there and may write one review. One notice.')),
    event('appointment.no_show', describe(obj({appointment_id: id}), 'A started visit was missed: the booked policy version\'s fee is recorded. One notice.')),
    event('appointment.reminder_due', describe(obj({appointment_id: id, lead_hours: int(1, 720)}), 'One reminder for a booked visit.')),
    event('provider.plan_dropped', describe(obj({provider_id: id, plan_id: id, effective_from: date}),
      'The plan is out of network from effective_from. Booked household visits on or after it under that plan stay booked, are flagged out_of_network_after_change and get one notice each.')),
    event('provider.plan_added', describe(obj({provider_id: id, plan_id: id, effective_from: date}), 'The plan is in network from effective_from. No notice.')),
    event('provider.new_patients_changed', describe(obj({provider_id: id, accepting: bool, effective_from: date}), 'New patients are accepted, or not, from effective_from. No notice.')),
    event('review.published', describe(obj({review_id: id, provider_id: id, ratings: obj({overall: score, bedside: nullable(score), wait: nullable(score)}), text: str(0, 3000),
      visit_month: {type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$'}}), 'A simulated review by another patient. The published rating and count do not change. No notice.'))
  ]
};

// ---- state (Core-owned envelope around App data) ------------------------------------------------
const state = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  properties: {
    schema: {const: 'pale.app-state.v1'}, schema_version: {const: 1}, package_version: {const: manifest.version},
    core_api_version: {const: manifest.core_api_version}, app_id: {const: APP},
    run_id: {type: 'string', pattern: '^[-a-zA-Z0-9_]{1,80}$'}, epoch: int(1), revision: int(0), profile: {type: 'string'},
    next_id: int(1), virtual_now: instant,
    binding: obj({
      people: {type: 'array', items: obj({person_id: {type: 'string'}, name: {type: 'string'}}, ['person_id'])},
      accounts: {type: 'array', items: obj({app_id: {type: 'string'}, account_id: {type: 'string'}, owner_person_id: {type: 'string'}})},
      objects: {type: 'object', additionalProperties: {type: 'array', items: {type: 'string'}}}
    }),
    policies: {type: 'object', additionalProperties: obj({
      allow: {type: 'array', items: {type: 'string'}, uniqueItems: true},
      constraints: {type: 'object', additionalProperties: obj({ids: {type: 'array', items: {type: 'string'}},
        fields: {type: 'array', items: {type: 'string'}}}, [])}
    })},
    initial_data: {$ref: 'seed.schema.json'}, data: {$ref: 'seed.schema.json'}, receipts: {type: 'object'},
    audit: {type: 'array', items: {type: 'object'}}, resources: {$ref: 'resources.schema.json'},
    initial_resources: {$ref: 'resources.schema.json'}, initial_virtual_now: instant
  },
  required: ['schema', 'schema_version', 'package_version', 'core_api_version', 'app_id', 'run_id', 'epoch', 'revision', 'profile',
    'next_id', 'virtual_now', 'binding', 'policies', 'initial_data', 'data', 'receipts', 'audit', 'resources', 'initial_resources'],
  additionalProperties: false
};

// ---- views returned by tools --------------------------------------------------------------------
const label = str(1, 300);
const named = obj({id, label});
const specialtyRef = obj({id, label});
const specialtyCount = obj({id, label, count: int(0)});
const markedRef = obj({id, name: str(1, 200), mark});
const tz = describe(oneOfValues(...TIME_ZONES), 'The office\'s IANA zone.');
const tzLabel = describe(str(1, 40), 'How to name the zone after a time: PT, MST, CT, ET.');
const metroRef = obj({id: metroId, name: str(1, 80), state: usState, tz: oneOfValues(...TIME_ZONES), tz_label: tzLabel});
const rating = describe(nullable({type: 'number', minimum: 1, maximum: 5}), 'The published average (two decimals); null when there ' +
  'are no reviews or none is published.');
const photoView = describe(nullable(obj(photo.properties)),
  'The published portrait, a static file the Web Host serves at src with these bytes and sha256; null when none is published.');
const providerSummary = describe(obj({
  id, display_name: str(1, 200), first_name: nullable(str(1, 80)), last_name: nullable(str(1, 80)), credential: nullable(str(1, 40)),
  gender: nullable(oneOfValues(...GENDERS)), photo: photoView,
  primary_specialty: specialtyRef,
  specialty_label: describe(str(1, 120), 'The label shown under the name (the primary specialty\'s label when the catalog has none).'),
  specialties: arr(specialtyRef, 12, 1), rating, review_count: describe(int(0), 'The published total.'),
  languages: describe(arr(str(1, 60), 30), 'Empty when none is published.'), telehealth: bool, visit_types: arr(visitType, 2), practice: markedRef, discovery_only: bool,
  metro_id: metroId, source: oneOfValues(...PROVIDER_SOURCES), sees_children: describe({enum: [true, null]}, 'true: the record itself has a pediatric specialty. null: no source says so, which is not a no.'),
  patients_up_to: describe(nullable(int(1)), 'A provider of a pediatric specialty is booked for patients up to this age in years, which is Visitwise\'s own rule; null: no limit.')
}), 'Provider card fields.');
const providerRow = obj({id, display_name: str(1, 200), credential: nullable(str(1, 40)), specialty_label: str(1, 120), primary_specialty: specialtyRef, practice_name: str(1, 200),
  city: str(1, 80), state: usState, photo: photoView, rating, review_count: int(0)});
const locationView = obj({
  id, practice_id: id, name: nullable(str(1, 200)), street: str(1, 160), suite: nullable(str(1, 40)), city: str(1, 80),
  state: usState, zip, neighborhood: nullable(str(1, 80)), lat, lng, phone, coord_source: nullable(oneOfValues(...CATALOG_COORD_SOURCES)), metro_id: metroId, tz, tz_label: tzLabel
});
const policyView = describe(obj(policyVersion.properties), 'Visitwise\'s own booking terms, not a policy the office publishes.');
const slotRef = obj({slot_id: id, start: instant, end: instant, location_id: id, visit_type: visitType});
const slotView = obj({slot_id: id, start: instant, end: instant, state: oneOfValues(...SLOT_STATES), location_id: id, visit_type: visitType});
const planKind = oneOfValues(...PLAN_KINDS);
const coverageView = obj({
  id, plan_id: id, plan_name: str(1, 200), plan_type: nullable(str(1, 40)), kind: planKind, carrier_id: id, carrier_name: str(1, 120),
  member_id: str(1, 30), group_number: nullable(str(1, 20)), from: date, to: describe(nullable(date), 'Exclusive.'), last_day: describe(nullable(date), 'The last covered day.'), active_today: bool
});
const patientView = obj({
  id, person_id: id, first_name: personName, last_name: personName, birth_date: date, age: int(0), sex,
  relationship: oneOfValues(...RELATIONSHIPS), guardian_person_id: nullable(id), is_dependent: bool, coverages: arr(coverageView, 40),
  current_coverage_id: describe(nullable(id), 'The plan active today, medical first.')
});
const ageBound = obj({value: int(0), unit: oneOfValues('day', 'month')});
const REASON_KINDS = ['condition', 'procedure', 'treatment'];
const reasonView = obj({id, label, specialty_ids: arr(id, 80), new_patient_ok: bool, video_ok: bool,
  ages: describe(nullable(obj({label: str(1, 120), from: ageBound, to: ageBound})), 'For a reason whose label names an age or ' +
    'life stage: the patient\'s age on the visit date must be in [from, to) (a month is a full calendar month); null otherwise.'),
  kind: describe(oneOfValues(...REASON_KINDS), 'The directory it is listed in.')});
const appointmentCoverageView = obj({
  kind: oneOfValues('plan', 'self_pay'), coverage_id: nullable(id), plan_id: nullable(id), plan_name: nullable(str(1, 200)),
  carrier_name: nullable(str(1, 120)), member_id: nullable(str(1, 30))
});
const feeView = obj({id, kind: oneOfValues('late_cancel', 'no_show'), amount_cents: int(1), status: oneOfValues('recorded', 'waived'), created_at: instant});
const appointmentView = obj({
  id, status: oneOfValues(...APPOINTMENT_STATUSES), upcoming: bool,
  patient: obj({id, person_id: id, first_name: personName, last_name: personName, relationship: oneOfValues(...RELATIONSHIPS)}),
  provider: obj({id, display_name: str(1, 200), credential: nullable(str(1, 40)), gender: nullable(oneOfValues(...GENDERS)),
    photo: photoView, primary_specialty: specialtyRef}),
  practice: markedRef, location: locationView, slot_id: id, start: instant, end: instant, tz, tz_label: tzLabel, visit_type: visitType,
  visit_reason: named, coverage: appointmentCoverageView,
  coverage_check: describe(nullable(oneOfValues('ok', 'out_of_network', 'coverage_not_active', 'self_pay')), 'How the plan stands now for the visit date; null once the visit is over.'),
  patient_status: oneOfValues('new', 'returning'),
  policy: describe(policyView, 'The version the visit was booked under. Visitwise\'s own booking terms, not a policy the office publishes.'), intake_answers: intakeAnswers, note: nullable(visitNote),
  booked_at: instant, first_booked_at: describe(instant, 'When the visit was first booked; earlier than booked_at for a visit that was moved.'),
  history: describe(arr(historyView, 400), 'From the first booking on: a moved visit keeps the history of the times it left.'),
  notice_ids: arr(id, 100), replaces: nullable(id), replaced_by: nullable(id), cancelled_at: nullable(instant),
  cancel_reason: nullable(obj({code: oneOfValues(...CANCEL_REASONS), label: str(1, 60)})),
  moved_by_practice: nullable(obj({from_slot_id: id, from_start: nullable(instant), moved_at: instant})),
  out_of_network_after_change: describe(bool, 'The provider stopped taking the visit\'s plan on or before the visit date after it ' +
    'was booked (a visitwise.provider.plan_dropped event); the visit stays booked.'),
  fee: nullable(feeView),
  cancellation: describe(obj({can_cancel: bool, can_reschedule: bool, free_until: instant, inside_window: bool, fee_if_cancelled_now_cents: int(0), fee_waived: bool}),
    'What cancelling now would cost. free_until included is free; later the booked policy version\'s late fee is recorded, or waived when the visit was moved by the office.'),
  intake: obj({can_update: bool, cutoff_at: instant, missing: arr(id, 40)}), review: obj({can_review: bool, review_id: nullable(id)}),
  book_again: describe(nullable(obj({provider_id: id, location_id: id, visit_type: visitType, visit_reason_id: id, patient_id: id,
    next_available: nullable(obj({slot_id: id, start: instant, end: instant}))})), 'visitwise.appointments.get only, for a visit that is over: the same visit again, with the next open time within 28 days.')
});
const holdView = obj({
  hold_id: id, slot_id: id, provider_id: id, location_id: id, visit_type: visitType, patient_id: nullable(id), start: instant,
  end: instant, tz, tz_label: tzLabel, created_at: instant, expires_at: instant, hold_ttl_minutes: {const: HOLD_TTL_MINUTES}
});
const HOLD_STATUSES = ['active', 'expired', 'released', 'booked'];
const UNAVAILABLE_REASONS = ['taken', 'blocked_by_practice', 'booked_by_household', 'held_by_household', 'started'];   // = src/availability.cjs
const holdState = obj({
  ...holdView.properties,
  status: describe(oneOfValues(...HOLD_STATUSES), 'active: unexpired and unused; expired: expires_at is at or before now ' +
    '(booking it is hold_expired); released: visitwise.slots.release; booked: a booking or a reschedule used it.'),
  released_at: nullable(instant), appointment_id: describe(nullable(id), 'The appointment the hold became (status booked).'),
  slot_unavailable_reason: describe(nullable(oneOfValues(...UNAVAILABLE_REASONS)), 'Why the held slot cannot be booked now, the ' +
    'code a slot_unavailable error names; null when it is open to this hold. taken: another patient booked it; ' +
    'blocked_by_practice: it is no longer offered; booked_by_household: a household appointment is on it (for a booked hold, ' +
    'its own); held_by_household: another household hold covers it; started: its start time has passed.')
});
const noticeView = obj({id, kind: oneOfValues(...NOTICE_KINDS), category: oneOfValues(...NOTICE_CATEGORIES), recipient_person_id: id, appointment_id: nullable(id), title: str(1, 200), body: str(1, 2000),
  created_at: instant, read_at: nullable(instant), delivery: describe(oneOfValues('email', 'in_app'), 'in_app: the account turned this kind of email off.'), mail_event_id: nullable(id)});
const specialtyView = obj({id, label, plural: label, icon: nullable(id), order: int(0), provider_count: int(0)});
const ownReviewView = obj({id, appointment_id: id, provider_id: id, provider_name: str(1, 200), patient_id: id, ratings: ownRatings, text: str(0, 2000), submitted_at: instant,
  updated_at: nullable(instant), revision_count: int(0), visit_start: instant});
const reviewView = obj({id, author_label: str(1, 80), verified: bool, submitted_at: reviewDate, date_label: str(1, 60), ratings,
  text: str(0, 3000), visit_type: nullable(visitType), origin: describe(oneOfValues('published', 'simulated'), 'simulated: from a scenario event, outside the published count.')});
const reviewTotals = describe(obj({count: int(0), overall: rating, bedside: rating, wait: rating}), 'The published totals; nothing in a run changes them.');
const cityView = obj({name: str(1, 80), state: usState, zip, lat, lng, provider_count: int(1)});
const accountView = obj({account_id: id, registered: bool, email: nullable(email), phone, address: nullable(address), preferred_language: nullable(str(1, 60)), created_at: nullable(instant),
  password_updated_at: nullable(instant)});
const holderView = nullable(obj({patient_id: id, first_name: personName, last_name: personName, birth_date: date, sex}));
const homeView = obj({metro: metroRef, zip, city: nullable(str(1, 80))});
const sessionView = describe(obj({signed_in: bool, email: nullable(email), since: nullable(instant)}), 'Signing in is page state; it restricts no tool.');
const resetView = obj({reset_id: id, requested_at: instant, expires_at: instant});

// ---- tools ----------------------------------------------------------------------------------------
const writeInput = {request_id: id, expected_version: versionStamp};
function output(readOnly, props) {
  const base = {status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version: versionStamp};
  const schema = obj({...base, ...props});
  if (!readOnly) schema.properties.duplicate = {const: true};   // present only on a retried request_id (Core receipt)
  return schema;
}
const tools = [];
function tool(name, readOnly, description, input, out, requiredInput = []) {
  const props = readOnly ? input : {...input, ...writeInput};
  const required = [...requiredInput, ...(readOnly ? [] : ['request_id', 'expected_version'])];
  tools.push({name: APP + '.' + name, description, read_only: readOnly, scope: APP + '.' + name,
    resource_target: 'current household account', inputSchema: obj(props, required), outputSchema: output(readOnly, out)});
}
const SEARCH_SORTS = ['soonest', 'distance', 'rating'];
const isoDays = uniq(int(1, 7), 7, 1);
const metroArg = describe(metroId, 'A city id from visitwise.locations.list; default the account\'s home.');
const page = int(1, 1000);
const searchFilters = obj({
  query: nullable(str(1, 200)), specialty_id: nullable(id), visit_reason_id: nullable(id), metro: metroId, city: nullable(str(1, 80)), city_only: bool, zip: nullable(zip), radius_miles: nullable(num),
  plan_id: nullable(id), carrier_id: nullable(id), patient_id: nullable(id), date_from: date, date_to: date, visit_type: nullable(visitType),
  language: describe(nullable(str(1, 60)), 'The language as profiles show it (Persian reads Farsi).'),
  gender: nullable(oneOfValues('female', 'male')), new_patients: bool, before_10am: bool, after_5pm: bool, weekdays: nullable(isoDays), sees_children: bool,
  hospital_id: nullable(id), practice_id: nullable(id), sort: oneOfValues(...SEARCH_SORTS), page: int(1), include_later: bool,
  labels: obj({specialty: nullable(label), visit_reason: nullable(label), plan: nullable(label), patient: nullable(label),
    place: nullable(label), carrier: nullable(label), hospital: nullable(label), practice: nullable(label)})
});
const acceptsLine = describe(obj({carriers: arr(str(1, 120), 3), more_count: int(0), carrier_count: int(0),
  source: oneOfValues('plans', 'listing'), unconfirmed: describe(int(0), 'How many of these carriers no plan directory or listing confirms: the network is Visitwise\'s own.')}), 'The listing line "Accepts A, B, C + N more". source plans: the carriers of the ' +
  'plans taken on the date, in name order. source listing: the carriers and "+ N more" the listing published, for a provider ' +
  'whose plan list is partial.');
const searchResult = obj({
  provider: providerSummary, location: locationView, distance_miles: num, in_network: describe(nullable(bool), 'null when no plan was checked.'),
  network_confirmed: describe(nullable(bool), 'true: a plan directory or listing publishes that this provider takes the plan; false: the network is Visitwise\'s own and the insurer has not confirmed it; null when no plan was checked or it is out of network.'), accepting_new: bool,
  patient_status: nullable(oneOfValues('new', 'returning')),
  next_open: describe(nullable(slotRef), 'The first matching open slot in the date range; null only for a provider listed by include_later.'),
  next_available: describe(obj({...slotRef.properties, date}), 'The first matching open slot from date_from on: next_open when ' +
    'there is one, otherwise (include_later) the first after the range, within ' + NEXT_AVAILABLE_DAYS + ' days of date_from.'),
  accepts: acceptsLine,
  days: arr(obj({date, open_count: int(0), hidden_count: describe(int(0), 'Open times of that day that a filter of this search leaves out.')}), 14), pin: obj({lat, lng, index: int(1)})
});
const languageOption = obj({language: str(1, 60), provider_count: int(1)});
const option = value => arr(obj({value, count: int(1)}), 300);
const metroCount = obj({metro_id: metroId, name: str(1, 80), state: usState, provider_count: int(1)});
const NONE_BECAUSE = ['nobody_here', 'unknown_words', 'children_only', 'older_only', 'plan', 'place', 'language', 'gender', 'children', 'new_patients', 'no_open_time', 'visit_type', 'hours'];
const noneFound = describe(nullable(obj({because: oneOfValues(...NONE_BECAUSE), before: describe(int(0), 'How many providers the filters before this one had left.'),
  next_date: describe(nullable(date), 'For no_open_time, visit_type and hours: the first later day with a time for every filter, within ' + NEXT_AVAILABLE_DAYS + ' days. For plan: the first later day somebody takes it; null when nobody is listed as taking it at any time.'),
  other_cities: describe(arr(metroCount, 40), 'For nobody_here: the cities that have someone with this specialty or visit reason.')})),
'Why total is 0 (null otherwise): the filters are applied in this order and the first that leaves nobody is named. nobody_here: no one in the city has the specialty, visit reason, practice or hospital; unknown_words: no name here has the words; children_only: those left see only children and teens; older_only: those left are geriatric specialists, and the patient is under 65; plan; place: no office in the place or distance; ' +
'language, gender, children, new_patients; no_open_time: none on these dates; visit_type: none in person, or none by video; hours: none on these weekdays or times of day.');
const placeView = obj({metro: metroRef, city: nullable(str(1, 80)), state: usState, zip: nullable(zip), lat, lng, radius_miles: nullable(num),
  city_only: describe(bool, 'Only offices inside the place count (a borough, a metro\'s main city, or city_only asked for).'), label,
  others: describe(arr(obj({label, city: str(1, 80), metro_id: metroId, zip: nullable(zip)}), 40), 'Other places of the same name: the one nearest to home was taken. Search one with its city and metro_id or, when it has a zip (two of one name in one metro), with that. A metro or a state narrows them.'),
  outside: describe(bool, 'The place lies outside the area Visitwise covers; the distance around it may still reach an office.'),
  nearest: describe(nullable(obj({label, city: str(1, 80), metro_id: metroId, miles: int(0)})), 'For a place outside: the nearest town with an office.')});
const filterOptions = describe(obj({languages: option(str(1, 60)), genders: option(oneOfValues('female', 'male')), visit_types: option(visitType),
  times: option(oneOfValues('before_10am', 'after_5pm')), weekdays: option(int(1, 7)), hospitals: arr(obj({id, name: str(1, 200), count: int(1)}), 100), new_patients: int(0), sees_children: int(0)}),
'For each filter value, how many providers this search lists with that value in place of the filter\'s own and every other filter kept. Values that list no one are left out.');
const AGES = 'A visit reason whose label names an age or life stage needs the patient in that range on the visit date ' +
  '(patient_not_eligible): "<n> Day/Week/Month Well-Baby Checkup" from that age until the next checkup of the series (the ' +
  'last one, 30 months, until 3 years; "3-7 Day" is 3 to 7 days); "newborn" under 28 days; "infant" under 12 months; ' +
  '"adolescent" or "teen" 10 to 19 years; "pediatric" or "child" (child\'s, childhood) under 18 years. Other reasons have ' +
  'no age rule. Each reason\'s range is its ages field (visitwise.specialties.list). A provider of a pediatric specialty takes patients up to its patients_up_to, 21, which is Visitwise\'s own rule (patient_not_eligible too).';
const ALT = 'If the slot is not open, the error is slot_unavailable. Its message names the cause as "Reason: <code>." (taken, ' +
  'blocked_by_practice, booked_by_household, held_by_household or started) and ends with a JSON array of up to three next ' +
  'open slot ids of the same provider and visit type ("... Alternatives: [\\"slot:...\\"]"); the same slots read open in ' +
  'visitwise.providers.availability.';
const SESSION = 'Signing in is page state: it restricts no tool, and no password is ever sent or stored.';

tool('search', true,
  'Search providers with an open slot in a date range (default today to today+6, at most 14 days; dates are local to the city searched). Place: zip (any ZIP of the covered cities, within ' +
  'radius_miles of its centroid, default 10), or city (a town or neighborhood, as in "Santa Monica", "Park Slope" or "Glendale, AZ": within radius_miles of its center, default 10; with city_only true, and for a New York borough or a metro\'s main city, the offices inside it), or metro (the whole city area); default the household\'s home ZIP. ' +
  'A name that several places have means the one nearest to the household\'s home ZIP, and place.others names the rest; one of the ten cities or a borough keeps its name unless the other place is near home. A metro or a state settles it. Filters: specialty_id or ' +
  'visit_reason_id or query (an everyday word for either, such as "heart doctor" or "stomach ache", is searched as that and named in understood_as, and so are the known words of a longer phrase, such as "teen therapist"; anything else is words in the name, specialty or practice), plan_id (checked on each slot\'s date), carrier_id (any plan of an insurer), patient_id (that patient\'s plans on each slot\'s ' +
  'date unless plan_id is given, and new/returning status), visit_type, language, gender, new_patients (only providers accepting new patients), before_10am and after_5pm (start times; both = either), ' +
  'weekdays (ISO, 6 = Saturday), sees_children (the record has a pediatric specialty), hospital_id and practice_id. A provider is listed only with at least one open slot passing every filter; a new patient needs a ' +
  'provider accepting new patients on that date. With include_later true, a provider whose first such slot comes after the ' +
  'range (within ' + NEXT_AVAILABLE_DAYS + ' days of date_from) is listed too, with next_open null and next_available set. ' +
  'Unless patient_id or the words say a child, a provider of a pediatric specialty is listed only when asked for by specialty_id, by name or by a child\'s visit reason. A geriatric specialist is listed for a patient of 65 or more (without patient_id: when the account holder is), or when asked for in words ("geriatrician"). Sorts: soonest (first open slot; listed_first says who comes before the others), distance, rating (no rating last); ties by provider id. Ten per page. The same results feed the list and ' +
  'the map pins (pin.index is the rank). filter_options says what each other filter value would list (sees_children as a search for a child), so every value it offers finds someone; ' +
  'language matches spellings such as Persian for Farsi. Dates before today or more than a year ahead are invalid_date_range. Unknown specialty, reason, plan, patient or place is not_found; no match returns results [] and none_found says why.',
  {query: str(1, 200), specialty_id: id, visit_reason_id: id, metro: metroId, city: describe(str(1, 80), 'A town, neighborhood or borough, optionally with its state: "Brooklyn" or "Brooklyn, NY".'), city_only: describe(bool, 'With city: only offices inside it, not the distance around it.'), zip,
    radius_miles: {type: 'number', minimum: 1, maximum: 100},
    plan_id: id, carrier_id: id, patient_id: id, date_from: date, date_to: date, visit_type: visitType, language: str(1, 60),
    gender: oneOfValues('female', 'male'), new_patients: bool, before_10am: bool, after_5pm: bool, weekdays: isoDays, sees_children: bool, hospital_id: id, practice_id: id,
    sort: oneOfValues(...SEARCH_SORTS), page, include_later: bool},
  {filters_applied: searchFilters, place: placeView, understood_as: describe(nullable(obj({kind: oneOfValues('specialty', 'visit_reason'), id, label, age: nullable(oneOfValues('child', 'teen', 'older')), whole: bool})), 'What query was searched as; null for none or a name. whole false: only some of its words are known. age: a word for a child, a teen or an older person says who it is for.'), none_found: noneFound,
    meant_specialty: describe(nullable(specialtyRef), 'The specialty this search is about: the one asked for, or the one its visit reason starts with.'),
    listed_first: describe(nullable(oneOfValues('primary_care', 'children', 'older_people')), 'Who comes before the soonest time: primary care for a visit reason it sees people for, or pediatricians and the other pediatric clinicians for a child, or geriatric specialists when the words ask for them. null for another order.'),
    total: int(0), page: int(1), page_size: int(1), page_count: int(0), results: arr(searchResult, 10),
    language_options: arr(languageOption, 300), filter_options: filterOptions});
tool('search.suggest', true,
  'Suggestions for a search box: specialties, visit reasons, providers, practices, hospitals and insurers whose name matches every word typed (word starts, any case), at most five of each, in one city; and up to eight places (towns, neighborhoods, boroughs) of any city. ' +
  'Specialties and visit reasons are also found by everyday words ("heart doctor", "stomach ache"), and only those somebody in the city has are listed. best is what the words mean, or the first of these: what to search by; null when the words are a name or mean nothing here.',
  {query: str(1, 100), metro: metroArg},
  {query: str(1, 100), metro: metroRef, best: describe(nullable(obj({kind: oneOfValues('specialty', 'visit_reason'), id, label, age: nullable(oneOfValues('child', 'teen', 'older')), whole: bool})), 'What the words mean, as understood_as of visitwise.search: with whole false, search with query, which keeps who it is for.'), specialties: arr(named, 5), visit_reasons: arr(obj({id, label, kind: oneOfValues(...REASON_KINDS)}), 5),
    providers: arr(obj({id, display_name: str(1, 200), specialty_label: str(1, 120), city: str(1, 80), state: usState, photo: photoView}), 5),
    practices: arr(obj({id, name: str(1, 200), city: str(1, 80), state: usState}), 5), hospitals: arr(obj({id, name: str(1, 200)}), 5), carriers: arr(obj({id, name: str(1, 120)}), 5),
    places: arr(obj({name: str(1, 80), state: usState, metro_id: metroId, kind: oneOfValues('city', 'borough', 'neighborhood'), within: nullable(str(1, 80)), zip: nullable(zip), outside: describe(bool, 'Outside the area Visitwise covers.')}), 8)},
  ['query']);
const factList = max => arr(str(1, 300), max);
tool('providers.get', true,
  'Read a provider profile: name and credentials, photo, NPI, specialties, languages, highlights, board certifications, ' +
  'hospital affiliations, medical school, education and awards as published, visit types, the scheduling and popular visit reasons, the ' +
  'practice (name, mark, phone, size band, CMS group and the cancellation terms in effect now, which are Visitwise\'s own), locations, accepted plans ' +
  '(source says whether a plan directory published it, it is synthetic, or a scenario added it; from and to are null where no date is known), whether Visitwise books new patients today (not a published fact), the published review ' +
  'summary and what the household has had to do with the provider (care_team). A null or empty fact was not published. With patient_id, also new or returning status for that patient.',
  {provider_id: id, patient_id: id},
  {provider: obj({...providerSummary.properties, npi: nullable(str(10, 10)), credentials: arr(str(1, 40), 20),
    middle_name: nullable(str(1, 80)), suffix: nullable(str(1, 20)), bio: nullable(str(1, 3000)),
    listed_since: describe(nullable(date), 'The earliest CMS release (from 2025-01-16) ' +
      'that lists the clinician, so "listed by then"; null without one.'), enrolled_since: nullable(str(4, 10)), medical_school: nullable(str(1, 200)), grad_year: nullable(int(1930, 2030)),
    medicare_assignment: describe(nullable(bool), 'As CMS publishes it: true, the clinician accepts Medicare assignment; false, the clinician may accept it (not a refusal); null when not published.'),
    highlights: arr(str(1, 120), 20), board_certifications: factList(30), hospital_affiliations: factList(30), hospitals: arr(obj({id, name: str(1, 300)}), 30),
    education: factList(30), awards: factList(30), accepting_new_today: describe(bool, 'Visitwise\'s own booking rule, true unless changed; not a published fact.'),
    accepting_new: arr(obj({from: nullable(date), accepting: bool}), 50)}),
  metro: metroRef,
  practice: obj({id, name: str(1, 200), mark, phone, size_band: nullable(sizeBand), cms_group_name: nullable(str(1, 200)),
    policy: policyView}), locations: arr(locationView, 20),
  accepted_plans: arr(obj({plan_id: id, plan_name: str(1, 200), plan_type: nullable(str(1, 40)), kind: planKind, carrier_id: id,
    carrier_name: str(1, 120), from: nullable(date), to: nullable(date), active_today: bool, source: oneOfValues(...PLAN_SOURCES, 'simulated')}), 3000),
  accepted_carriers: describe(nullable(arr(obj({carrier_id: id, carrier_name: str(1, 120), from: nullable(date), to: nullable(date),
    active_today: bool}), 200)), 'The listing\'s carriers where the plan list is partial; null otherwise.'),
  insurance_more_count: nullable(int(0)), accepts: describe(acceptsLine, 'The "Accepts" line for today.'),
  visit_reasons: arr(reasonView, 1000), popular_visit_reasons: arr(reasonView, 50), languages: arr(str(1, 60), 30),
  review_summary: reviewTotals, saved: bool,
  care_team: obj({saved: bool, saved_at: nullable(instant), visit_count: int(0), last_visit_at: nullable(instant), next_visit_at: nullable(instant)}),
  patient_status: nullable(oneOfValues('new', 'returning'))},
  ['provider_id']);
tool('providers.availability', true,
  'Read one provider\'s slots by date from date_from to date_to, local to the office (default today to today+6; at ' +
  'most 14 days, from today up to a year ahead, otherwise invalid_date_range), optionally for one location or visit type. Slots come from weekly hours ' +
  'and dated exceptions; slots that have started do not exist. Each slot is open, held (an unexpired household hold) or booked ' +
  '(a household appointment or another patient). A hold older than 10 minutes reads open again.',
  {provider_id: id, location_id: id, visit_type: visitType, date_from: date, date_to: date},
  {provider_id: id, location_id: nullable(id), visit_type: nullable(visitType), date_from: date, date_to: date,
    time_zone: tz, tz_label: tzLabel, days: arr(obj({date, weekday: int(1, 7), slots: arr(slotView, 400)}), 14)},
  ['provider_id']);
const letter = {type: 'string', pattern: '^([A-Z]|#)$'};
const listHead = {metro: metroRef, letter: nullable(letter), letters: arr(obj({letter, count: int(1)}), 27), total: int(0), page: int(1), page_size: int(1), page_count: int(0)};
const cityArg = describe(str(1, 80), 'A city, neighborhood or New York borough of the metro, with or without its state. A city wins over a neighborhood of the same name; an unknown one is not_found.');
tool('providers.list', true, 'Browse every provider of a city A to Z by last name, 30 a page, with or without open times (visitwise.search finds times). practice_id lists one practice, in its own city unless metro is given. letters counts the rows per first letter.',
  {metro: metroArg, letter, query: str(1, 100), city: cityArg, specialty_id: id, practice_id: id, page}, {...listHead, providers: arr(providerRow, 30)});
tool('practices.get', true,
  'Read a practice: name, mark, phone, size band (how many clinicians, as a band; null when unknown), locations, Visitwise\'s own ' +
  'cancellation policy in effect now and every policy version, the intake questions (with the specialties each applies ' +
  'to), how many providers it has and the first 30 of them (providers.list with practice_id has them all).',
  {practice_id: id},
  {practice: obj({id, name: str(1, 200), mark, phone, size_band: nullable(sizeBand), cms_group_name: nullable(str(1, 200)),
    org_pac_id: nullable(str(10, 10))}), metro: metroRef, locations: arr(locationView, 200), policy: policyView,
    policy_versions: arr(policyView, 50), intake_questions: arr(obj({id, label: str(1, 300), kind: oneOfValues('text', 'yes_no', 'choice'),
      required: bool, options: nullable(arr(str(1, 120), 20)), specialty_ids: nullable(arr(id, 30))}), 40),
    provider_count: int(0), providers: arr(obj({id, display_name: str(1, 200), credential: nullable(str(1, 40)), photo: photoView, primary_specialty: specialtyRef}), 30)},
  ['practice_id']);
tool('practices.list', true, 'Browse the practices of a city A to Z, 30 a page, with their cities, clinician count and most common specialties.',
  {metro: metroArg, letter, query: str(1, 100), city: cityArg, page},
  {...listHead, practices: arr(obj({id, name: str(1, 200), mark, phone, cities: arr(str(1, 80), 60), provider_count: int(0), specialties: arr(specialtyRef, 3)}), 30)});
const hospitalName = str(1, 300);
tool('hospitals.list', true, 'List the hospitals a city\'s clinicians are affiliated with, as CMS or a listing publishes them, A to Z.', {metro: metroArg, query: str(1, 100)},
  {metro: metroRef, hospitals: arr(obj({id, name: hospitalName, provider_count: int(1), specialties: arr(specialtyCount, 3)}), 1000)});
tool('hospitals.get', true, 'Read one hospital: its affiliated clinicians in a city by specialty, and the first twelve A to Z. visitwise.search takes its id as hospital_id.',
  {hospital_id: id, metro: metroArg}, {hospital: obj({id, name: hospitalName}), metro: metroRef, provider_count: int(1), specialties: arr(specialtyCount, 100), providers: arr(providerRow, 12)}, ['hospital_id']);
tool('insurers.list', true, 'List the insurance carriers A to Z with their plans and how many of a city\'s clinicians take one.', {metro: metroArg},
  {metro: metroRef, carriers: arr(obj({...markedRef.properties, plan_count: int(0), provider_count: int(0)}), 1000)});
tool('insurers.get', true, 'Read one insurance carrier: its plans and the clinicians of a city that take them, by plan and by specialty.', {carrier_id: id, metro: metroArg},
  {carrier: markedRef, metro: metroRef, provider_count: int(0), specialties: arr(specialtyCount, 100),
    plans: arr(obj({id, name: str(1, 200), type: nullable(str(1, 40)), kind: planKind, provider_count: int(0)}), 10000)}, ['carrier_id']);
const takenCount = describe(nullable(int(0)), 'How many clinicians of the metro take it; null when no metro was given.');
tool('plans.list', true, 'List the insurance carriers and plans a search or a coverage can use, optionally of one carrier or matching a text. With metro, each says how many clinicians there take it, and those someone takes come first.', {carrier_id: id, query: str(1, 100), metro: metroId},
  {metro: nullable(metroRef), carriers: arr(obj({id, name: str(1, 120), mark, provider_count: takenCount}), 1000),
    plans: arr(obj({id, carrier_id: id, carrier_name: str(1, 120), name: str(1, 200), type: nullable(str(1, 40)), kind: planKind, provider_count: takenCount}), 10000)});
tool('specialties.list', true,
  'List the specialties (with how many of a city\'s providers practise each) and the visit reasons with the specialties ' +
  'they belong to, for search and the specialty directory.',
  {metro: metroArg}, {metro: metroRef, specialties: arr(specialtyView, 100), visit_reasons: arr(reasonView, 1000)});
tool('specialties.get', true,
  'Read one specialty in a city: its visit reasons, how many providers practise it, by city and neighborhood of their ' +
  'locations, and its top-rated providers.',
  {specialty_id: id, metro: metroArg},
  {metro: metroRef, specialty: specialtyView, visit_reasons: arr(reasonView, 1000), total: int(0),
    by_city: arr(obj({city: str(1, 80), count: int(0), neighborhoods: arr(obj({name: str(1, 80), count: int(0)}), 300)}), 400),
    top_providers: arr(providerSummary, 6)},
  ['specialty_id']);
tool('visit_reasons.list', true, 'List visit reasons A to Z as conditions, procedures or treatments, with how many of a city\'s providers offer each.',
  {kind: oneOfValues(...REASON_KINDS), query: str(1, 100), specialty_id: id, metro: metroArg}, {metro: metroRef, visit_reasons: arr(obj({...reasonView.properties, provider_count: int(0)}), 1000)});
tool('visit_reasons.get', true, 'Read one visit reason and which specialties of a city offer it.', {visit_reason_id: id, metro: metroArg},
  {visit_reason: reasonView, metro: metroRef, provider_count: int(0), specialties: arr(specialtyCount, 80)}, ['visit_reason_id']);
tool('locations.list', true, 'List the cities Visitwise covers, each with its zone, centre, the towns that have offices (cities) and the neighborhoods that do (in New York, the boroughs). Any of these names is a city for visitwise.search.', {},
  {home_metro_id: metroId, metros: arr(obj({...metroRef.properties, center: point, zip, provider_count: int(0), practice_count: int(0), cities: arr(cityView, 400), neighborhoods: arr(cityView, 400)}), 40)});
tool('locations.get', true, 'Read one covered city: its towns with their neighborhoods, its neighborhoods as a whole (in New York, the boroughs), and its specialties and hospitals with clinician counts.', {metro: metroId},
  {metro: metroRef, center: point, provider_count: int(0), cities: arr(obj({...cityView.properties, neighborhoods: arr(obj({name: str(1, 80), zip, provider_count: int(1)}), 300)}), 400), neighborhoods: arr(cityView, 400),
    specialties: arr(obj({...specialtyCount.properties, plural: label}), 100), hospitals: arr(obj({id, name: hospitalName, provider_count: int(1)}), 1000)}, ['metro']);
tool('household.get', true,
  'Read the household: the account holder, each patient (self, partner, dependents with their guardian) with age today and ' +
  'every plan on file with dates (active_today marks the current ones), the home city and ZIP, the saved providers, the household\'s ' +
  'active holds (oldest first), unread notices, and the virtual time of the read with its local date at home.',
  {},
  {seed_id: nullable(id), seed_schema: {const: 'visitwise.seed.v3'},
    account_id: id, account_holder_person_id: id, account: obj({registered: bool, email: nullable(email), first_name: nullable(personName), last_name: nullable(personName)}),
    session: describe(obj({signed_in: bool, email: nullable(email)}), SESSION), home_zip: zip,
    metro: obj({...metroRef.properties, time_zone: tz, cities: describe(arr(cityView, 400), 'The home city\'s towns that have offices, A to Z: zip is the one with the most of them, the place to search.')}),
    patients: arr(patientView, 30), saved_providers: arr(providerSummary, 500), unread_notices: int(0),
    today: describe(date, 'The local date of virtual_now in the home city.'),
    virtual_now: describe(instant, 'Core\'s virtual time for this read, spelled in the home city\'s time with its offset.'),
    holds: describe(arr(holdState, 5000), 'Active holds only (status active); see visitwise.holds.get for any hold.')});
const visitRef = nullable(obj({appointment_id: id, start: instant, tz_label: tzLabel, patient_id: id, visit_reason: label}));
tool('care_team.get', true, 'Read the care team: saved clinicians and those the household has seen or is about to see, saved first, then by the last visit. With patient_id, only that patient\'s clinicians.',
  {patient_id: id}, {patient_id: nullable(id), clinicians: arr(obj({provider: providerSummary, saved: bool, saved_at: nullable(instant), past: bool, upcoming: bool, patient_ids: arr(id, 30),
    visit_count: int(0), last_visit: visitRef, next_visit: visitRef}), 5500)});
tool('insurance.cards', true, 'Read the insurance cards on file, for the household or one patient: carrier, plan, member id and group number, with the current ones first.',
  {patient_id: id}, {cards: arr(obj({coverage_id: id, patient: obj({id, first_name: personName, last_name: personName}), carrier: markedRef, plan_id: id, plan_name: str(1, 200), plan_type: nullable(str(1, 40)),
    kind: planKind, member_id: str(1, 30), group_number: nullable(str(1, 20)), from: date, to: nullable(date), last_day: nullable(date), state: oneOfValues('active', 'upcoming', 'ended')}), 1200)});
tool('account.get', true, 'Read the account: contact details, home, notification preferences, an open password reset and the session. ' + SESSION, {},
  {account: accountView, holder: holderView, home: homeView, session: sessionView, preferences, password_reset: nullable(resetView)});
tool('appointments.list', true,
  'List the household\'s appointments, optionally for one patient or status. when: upcoming (booked, not yet started; soonest first, ' +
  'the default), past (everything else, latest first) or all (latest first).',
  {patient_id: id, when: oneOfValues('upcoming', 'past', 'all'), status: oneOfValues(...APPOINTMENT_STATUSES)},
  {when: oneOfValues('upcoming', 'past', 'all'), patient_id: nullable(id), status_filter: nullable(oneOfValues(...APPOINTMENT_STATUSES)), counts: obj({upcoming: int(0), past: int(0)}), appointments: arr(appointmentView, 5000)});
tool('appointments.get', true,
  'Read one appointment with its patient, provider, practice and location, plan or self-pay, new/returning status, the ' +
  'cancellation-policy version it was booked under, what cancelling now would cost, the intake answers and their cutoff, its fee, history and the ids of notices about it. ' +
  'For a visit that is over, book_again gives the same visit\'s next open time.',
  {appointment_id: id}, {appointment: appointmentView}, ['appointment_id']);
const icsFile = {filename: str(1, 150), text: str(1, 5000000)};
tool('appointments.export_ics', true,
  'Export visits as iCalendar text (default: every upcoming visit; or appointment_ids, or one patient\'s upcoming visits). files has one file per visit with one UTC event, as calendar.import_ics takes it; ' +
  'calendar holds them all. An event names the patient, clinician and place, never the visit reason. A canceled visit exports as canceled, with a higher sequence, so a re-import updates it.',
  {appointment_ids: uniq(id, 200, 1), patient_id: id}, {files: arr(obj({appointment_id: id, ...icsFile}), 5000), calendar: obj(icsFile)});
tool('fees.list', true, 'List fee records, latest first: late cancellations and missed visits at the booked policy version\'s amount, recorded or waived. Records only; Visitwise collects nothing, and the terms are its own.',
  {patient_id: id, status: oneOfValues('recorded', 'waived')},
  {fees: arr(obj({...feeView.properties, policy_version: int(1), appointment: obj({id, start: instant, tz_label: tzLabel, provider_name: str(1, 200), practice_name: str(1, 200), patient_id: id})}), 5000),
    totals: obj({recorded_cents: int(0), waived_cents: int(0)})});
const reviewSort = oneOfValues('relevant', 'newest', 'highest', 'lowest');
tool('reviews.list', true,
  'Read a provider\'s reviews: the published summary (count and averages, which cover more reviews than are stored), ' +
  'the household\'s own reviews of the provider (mine, outside the count), and one page of five others with the reviewer and date as shown, sorted relevant (default: those with text first, then newest), newest, highest or lowest; ' +
  'ties newest first. query keeps the reviews whose text has every word (a word may be the start of a longer one). keywords are the words found in the most published texts, each with the number a query for it finds among them: at most six, none under five texts. A review shown without a date (submitted_at null) comes after the dated ones, in page order. origin simulated marks one a scenario event added.',
  {provider_id: id, page, query: str(1, 100), sort: reviewSort},
  {provider_id: id, sort: reviewSort, query: nullable(str(1, 100)), page: int(1), page_size: int(1), page_count: int(0),
    total: describe(int(0), 'Stored reviews that match.'), summary: reviewTotals, keywords: arr(obj({word: str(1, 60), count: int(2)}), 6), mine: arr(ownReviewView, 5000), reviews: arr(reviewView, 5)},
  ['provider_id']);
tool('reviews.mine', true, 'List the household\'s own reviews, latest first, and the completed visits that have none yet.', {},
  {reviews: arr(ownReviewView, 5000), to_review: arr(obj({appointment_id: id, provider: providerSummary, patient_id: id, start: instant, tz_label: tzLabel}), 5000)});
tool('notices.list', true,
  'List the notices Visitwise wrote (newest first), optionally for one appointment, of one kind or unread only. A notice is a local record; delivery to ' +
  'Mail is Infra\'s job (see visitwise.notices.outbound).',
  {appointment_id: id, unread_only: bool, kind: oneOfValues(...NOTICE_KINDS)}, {notices: arr(noticeView, 10000), unread_count: int(0)});
tool('notices.outbound', true,
  'Read the Mail 1.3.0 wire message (CloudEvents 1.0, type org.pale.mail.notification.v1, channel.email) for one notice, for ' +
  'Infra to publish through Messaging. Read-only: building it sends nothing. A notice the account keeps in the App (delivery in_app) is email_off.',
  {notice_id: id}, {notice_id: id, message: {$ref: 'schemas/router-message.schema.json'}}, ['notice_id']);
tool('holds.get', true,
  'Read one of the household\'s holds by id: its slot, patient, creation and expiry times and status. active: unexpired and ' +
  'not yet used, so the slot reads held; expired: ten minutes of virtual time passed (booking it is hold_expired); released: ' +
  'visitwise.slots.release; booked: a booking or reschedule used it (appointment_id). A hold on a slot that was ' +
  'then closed stays active until it expires, but booking it is slot_unavailable; slot_unavailable_reason says why ' +
  '(taken or blocked_by_practice, for example) before or after a booking attempt. Unknown id is not_found.',
  {hold_id: id}, {hold: holdState}, ['hold_id']);

const overlapList = describe(arr(obj({appointment_id: id, provider_id: id, provider_name: str(1, 200), start: instant, end: instant}), 50), 'Other booked visits of the same patient that share time with this one.');
const allowOverlap = describe(bool, 'true: book although the patient has another visit at the same time.');
tool('slots.hold', false,
  'Hold an open slot for 10 minutes of virtual time (hold_ttl_minutes), optionally for a household patient. Holding a slot ' +
  'that is held or booked is slot_unavailable. With patient_id and visit_reason_id, the reason\'s age rule is checked on the ' +
  'slot\'s date as booking would (patient_not_eligible). overlaps names booked visits of that patient at the same time, which booking asks about. ' + AGES + ' ' + ALT,
  {slot_id: id, patient_id: id, visit_reason_id: id}, {hold: holdView, overlaps: overlapList}, ['slot_id']);
tool('slots.release', false, 'Release a hold (expired or not). The slot reads open again unless something else holds or books it. ' +
  'The hold stays on record as released; releasing a released or booked hold is not_found.',
  {hold_id: id}, {hold: holdView, released: {const: true}}, ['hold_id']);
const noticeIds = arr(id, 10);
tool('appointments.book', false,
  'Book a held slot for a household patient. Checks, in order: the hold exists (not_found) and has not expired ' +
  '(hold_expired) and was not already booked or released (not_found); the slot is still open (slot_unavailable); the patient is in the household (not_found); the visit reason ' +
  'is one the provider offers for this visit type and patient (invalid_visit_reason) and fits the patient\'s age ' +
  '(patient_not_eligible, below); a new patient needs the provider to ' +
  'accept new patients on the visit date (not_accepting_new_patients); the plan (coverage_id, or the patient\'s plan active ' +
  'on the visit date) is in network on that date unless self_pay is true (out_of_network; coverage_inactive, ' +
  'coverage_required); every required intake question is answered (intake_required, invalid_intake_answer); the patient has no other visit at the same time, unless allow_overlap is true (visit_overlap, which names it; ask the person first). note is for the office. On success the ' +
  'appointment is booked under the practice\'s policy version in effect now, the hold is marked booked (visitwise.holds.get ' +
  'shows its appointment_id) and one notice is written to ' +
  'the account holder (the guardian for a dependent), never with the visit reason, note or intake answers. ' + AGES + ' ' + ALT,
  {hold_id: id, patient_id: id, visit_reason_id: id, coverage_id: id, self_pay: bool, intake_answers: intakeAnswers, note: visitNote, allow_overlap: allowOverlap},
  {appointment: appointmentView, notice_ids: noticeIds, overlaps: overlapList}, ['hold_id', 'patient_id', 'visit_reason_id', 'intake_answers']);
const LIVE = 'The visit must be booked (not_booked) and not started (visit_started). ';
tool('appointments.reschedule', false,
  'Move a booked visit to a held slot of the same practice, in one step: hold the new time first. ' + LIVE + 'The hold must be for that patient or for no one (hold_patient_mismatch) and at the same practice (different_practice), ' +
  'and every booking check applies to the new date (visit_overlap too, unless allow_overlap is true; the time being left does not count). The visit keeps its reason, note and answers (intake_answers adds or changes some) and its plan while that still applies (or give coverage_id or self_pay). ' +
  'The result is a new appointment (replaces) under the current policy version; the old one is rescheduled (replaced_by), its slot opens again, no fee is recorded and one notice is written. ' + ALT,
  {appointment_id: id, hold_id: id, coverage_id: id, self_pay: bool, intake_answers: intakeAnswers, allow_overlap: allowOverlap},
  {appointment: appointmentView, previous: appointmentView, notice_ids: noticeIds, overlaps: overlapList}, ['appointment_id', 'hold_id']);
tool('appointments.cancel', false,
  'Cancel a booked visit. ' + LIVE + 'Up to cancellation.free_until it costs nothing; later the booked policy version\'s late fee is recorded (waived if the visit had been moved by the office). ' +
  'The slot opens again and one notice is written. Read cancellation in visitwise.appointments.get first to know the fee.',
  {appointment_id: id, reason_code: oneOfValues(...CANCEL_REASONS), note: visitNote}, {appointment: appointmentView, fee: nullable(feeView), notice_ids: noticeIds}, ['appointment_id']);
tool('appointments.update', false,
  'Change the plan a booked visit uses (coverage_id, in network and active on the visit date, or self_pay true) or its note to the office. ' + LIVE + 'Refused with coverage_inactive or out_of_network; an empty note removes it.',
  {appointment_id: id, coverage_id: id, self_pay: {const: true}, note: str(0, 500)}, {appointment: appointmentView}, ['appointment_id']);
tool('intake.update', false,
  'Change intake answers of a booked visit; answers not given stay. ' + LIVE + 'Closed from the policy\'s cutoff before the visit (intake_closed; intake.cutoff_at). The form must stay complete (intake_required, invalid_intake_answer).',
  {appointment_id: id, intake_answers: intakeAnswers}, {appointment: appointmentView}, ['appointment_id', 'intake_answers']);
tool('insurance.set', false,
  'Change a patient\'s plans on file. add: also_patient_ids?, plan_id, member_id, group_number?, start_date? (default today), end_date?. replace: coverage_id, plan_id, member_id, start_date, group_number?, end_date?; the old plan ends the day ' +
  'before. end: coverage_id and end_date, the last covered day. edit: coverage_id with member_id or group_number. remove: coverage_id, only when no visit was booked under it (coverage_in_use). ' +
  'Two plans of one kind (medical, dental, vision) may not share a date (plan_overlap); invalid_date_range when a plan would end before it starts. Booked visits are not changed: ' +
  'affected_appointments names those whose plan no longer fits the visit date (then use visitwise.appointments.update).',
  {patient_id: id, also_patient_ids: describe(uniq(id, 20, 1), 'With add: others of the household on the same card. All of them get it, or none.'), action: oneOfValues('add', 'replace', 'end', 'edit', 'remove'), coverage_id: id, plan_id: id, member_id: memberId, group_number: groupNumber, start_date: date, end_date: date},
  {patient: patientView, coverage: nullable(coverageView), also: describe(arr(obj({patient_id: id, coverage: coverageView}), 20), 'The plans also_patient_ids got.'), affected_appointments: arr(obj({appointment_id: id, reason: oneOfValues('coverage_not_active', 'out_of_network')}), 5000)}, ['patient_id', 'action']);
const personInput = {first_name: personName, last_name: personName, birth_date: date, sex, relationship: oneOfValues(...RELATIONSHIPS.filter(r => r !== 'self')), guardian_person_id: id};
tool('patients.add', false,
  'Add someone to the household. A child, or anyone under 18, needs guardian_person_id: another adult of the household (guardian_required, invalid_guardian). A household has one spouse or partner, an adult; a child is younger than the account holder and a parent older (invalid_relationship). The same name and birth date twice is patient_exists.',
  personInput, {patient: patientView}, ['first_name', 'last_name', 'birth_date', 'sex', 'relationship']);
tool('patients.update', false,
  'Change a patient\'s name, birth date, sex, relationship or guardian; fields not given stay. Refused as in visitwise.patients.add; the account holder has no relationship or guardian to change (account_holder).',
  {patient_id: id, ...personInput, guardian_person_id: nullable(id)}, {patient: patientView}, ['patient_id']);
tool('patients.remove', false, 'Take a patient off the household\'s lists; past visits stay on record. Refused for the account holder (account_holder), with an upcoming visit (has_upcoming_visits) or while a guardian (is_guardian).',
  {patient_id: id}, {patient_id: id, removed: {const: true}}, ['patient_id']);
tool('saved.add', false, 'Save a provider to the household\'s list (already_saved if it is saved).', {provider_id: id},
  {provider_id: id, saved: {const: true}, saved_provider_ids: arr(id, 500)}, ['provider_id']);
tool('saved.remove', false, 'Remove a provider from the saved list (not_found if it is not saved).', {provider_id: id},
  {provider_id: id, saved: {const: false}, saved_provider_ids: arr(id, 500)}, ['provider_id']);
tool('reviews.submit', false,
  'Review a completed visit once: overall, bedside manner and wait time, 1 to 5, and a text. Refused for a visit that was not completed (visit_not_completed) or has a review (already_reviewed). It is shown as the household\'s own and ' +
  'never changes the provider\'s published rating or count.',
  {appointment_id: id, ratings: ownRatings, text: str(0, 2000)}, {review: ownReviewView}, ['appointment_id', 'ratings']);
tool('reviews.update', false, 'Replace the ratings or text of one of the household\'s reviews; the earlier version is kept (revision_count).',
  {review_id: id, ratings: ownRatings, text: str(0, 2000)}, {review: ownReviewView}, ['review_id']);
tool('notices.mark_read', false, 'Mark notices as read: notice_ids, or all true.', {notice_ids: uniq(id, 1000, 1), all: {const: true}}, {marked: int(0), unread_count: int(0)});
tool('account.update', false, 'Change the account\'s email, phone, address, home ZIP (any ZIP of the covered cities; it sets the home city and its zone) or preferred language; null clears phone, address or language.',
  {email, phone, address: nullable(address), home_zip: zip, preferred_language: nullable(str(1, 60))}, {account: accountView, home: homeView});
tool('preferences.update', false, 'Turn notification preferences on or off. Off keeps reminders or review requests in Visitwise without an email. Notices about bookings, changes, plans and fees always go out; no text message or newsletter is ever sent.',
  Object.fromEntries(PREFERENCES.map(k => [k, bool])), {preferences});
tool('session.sign_up', false, 'Make the account of a person who has none yet (account.registered false), and sign in. The account holder is 18 or older (under_age): a parent or guardian signs up and adds a child with visitwise.patients.add. A household has one account: account_exists when this email address has it, one_account for another address. ' + SESSION,
  {first_name: personName, last_name: personName, email, birth_date: date, sex, home_zip: zip, phone}, {account: accountView, holder: holderView, home: homeView, session: sessionView},
  ['first_name', 'last_name', 'email', 'birth_date', 'sex', 'home_zip']);
tool('session.sign_in', false, 'Sign the pages in with the account\'s email address (unknown_email for another). ' + SESSION, {email}, {session: sessionView}, ['email']);
tool('session.sign_out', false, 'Sign the pages out. ' + SESSION, {}, {session: sessionView});
tool('session.request_password_reset', false, 'Ask for a password reset: one account notice with a link, valid for one hour (unknown_email for another address). ' + SESSION,
  {email}, {reset: resetView, notice_ids: noticeIds}, ['email']);
tool('session.reset_password', false, 'Finish a password reset and sign in: records only that and when a new password was chosen. reset_expired after an hour or a first use. ' + SESSION,
  {reset_id: id}, {session: sessionView, password_updated_at: instant}, ['reset_id']);

// ---- write or check -------------------------------------------------------------------------------
const files = {
  'tools.json': tools,
  'schemas/seed.schema.json': seed,
  'schemas/events.schema.json': events,
  'schemas/state.schema.json': state,
  'schemas/catalog.schema.json': catalogMetro,
  'schemas/catalog-index.schema.json': catalogIndex
};
function main(check, only) {
  const drift = [];
  for (const [file, value] of Object.entries(files)) {
    if (only && !only.includes(file)) continue;
    const target = path.join(root, file), text = JSON.stringify(value, null, 2) + '\n';
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) drift.push(file); }
    else fs.writeFileSync(target, text);
  }
  if (drift.length) { console.error('Generated file drift: ' + drift.join(', ') + '. Run node tools/build-tools.cjs.'); process.exitCode = 1; }
  else console.log((check ? 'Checked ' : 'Wrote ') + Object.keys(files).filter(f => !only || only.includes(f)).join(', ') + ' (' + tools.length + ' tools).');
}
module.exports = {files, tools, HOLD_TTL_MINUTES, NEXT_AVAILABLE_DAYS, VISIT_TYPES, NOTICE_KINDS, APPOINTMENT_STATUSES, HISTORY_ACTIONS, CANCEL_REASONS};
if (require.main === module) main(process.argv.includes('--check'));
