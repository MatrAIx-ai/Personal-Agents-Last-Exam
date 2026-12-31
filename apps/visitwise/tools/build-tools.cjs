#!/usr/bin/env node
'use strict';
// Build-time generator (never loaded at run time). It writes tools.json and the App-owned schemas (seed, state,
// events) from one set of shared sub-schemas, so stored records and the views tools return cannot drift.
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
const GENDERS = ['female', 'male', 'unspecified'];   // v2 seeds use null where the profile shows no gender
const PLAN_TYPES = ['PPO', 'HMO', 'EPO', 'POS', 'Medicare', 'Medicaid', 'Medicare Advantage', 'Medi-Cal'];
const MARK_SHAPES = ['circle', 'square', 'rounded', 'hexagon', 'shield', 'diamond'];
const APPOINTMENT_STATUSES = ['booked', 'completed', 'cancelled_by_patient', 'cancelled_by_practice', 'no_show', 'rescheduled'];
const HISTORY_ACTIONS = ['booked', 'rescheduled', 'cancelled_by_patient', 'cancelled_by_practice', 'moved_by_practice',
  'completed', 'no_show', 'intake_updated', 'reminder_sent', 'plan_changed'];
const NOTICE_KINDS = ['booking_confirmed', 'rescheduled', 'cancelled', 'practice_cancelled', 'practice_rescheduled',
  'reminder', 'plan_changed', 'fee_recorded', 'review_request'];
const RELATIONSHIPS = ['self', 'spouse', 'partner', 'child', 'parent', 'other'];
const SLOT_STATES = ['open', 'held', 'booked'];
const visitType = oneOfValues(...VISIT_TYPES);
const versionStamp = obj({epoch: int(1), revision: int(0)});

// ---- stored records (seed) ---------------------------------------------------------------------
const provenance = describe(obj({
  label: oneOfValues('real', 'mixed', 'filled', 'synthetic'),
  source_id: id,
  fields_real: uniq(str(1, 60), 40)
}, ['label', 'source_id']), 'Where a real-derived record came from (optional; seeds validate without it).');
const mark = describe(obj({initials: {type: 'string', pattern: '^[A-Z]{1,3}$'}, shape: oneOfValues(...MARK_SHAPES), hue: int(0, 359)}),
  'An App-drawn monogram: letters, a shape and a hue (no image).');
const zipRow = obj({zip, city: str(1, 80), neighborhood: nullable(str(1, 80)), lat, lng});
const metro = obj({
  id, name: str(1, 120), time_zone: {const: 'America/Los_Angeles'}, center: obj({lat, lng}), home_zip: zip,
  zips: describe(arr(zipRow, 400, 1), 'The slice\'s ZIP/ZCTA centroids. Search falls back to data/zcta.json for other LA County ZIPs.'),
  region_id: describe(id, 'The county region this seed covers (data/regions.json; v2).'),
  cities: describe(uniq(str(1, 80), 300), 'The region\'s cities, A to Z (v2).')
}, ['id', 'name', 'time_zone', 'center', 'home_zip', 'zips']);
const zocdocId = describe(nullable({type: 'string', pattern: '^[0-9]{1,12}$'}), 'Zocdoc\'s own id for the record, or null.');
const carrier = obj({id, name: str(1, 120), zocdoc_id: zocdocId, mark}, ['id', 'name', 'mark']);
const plan = obj({id, carrier_id: id, name: str(1, 200), zocdoc_id: zocdocId, type: nullable(oneOfValues(...PLAN_TYPES))},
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
const catalogPlan = obj({...plan.properties, type: nullable(str(1, 40)),
  kind: describe(oneOfValues(...PLAN_KINDS), 'What the plan covers; absent = medical.')}, plan.required);
const catalogLocation = obj({...location.properties, state: usState, tz: oneOfValues(...TIME_ZONES),
  coord_source: describe(oneOfValues(...CATALOG_COORD_SOURCES), 'Where lat/lng come from.')},
[...location.required, 'tz', 'coord_source']);
const catalogProvider = obj({...provider.properties,
  source: describe(oneOfValues(...PROVIDER_SOURCES), 'The register or listing the clinician comes from.'),
  medical_school: describe(nullable(str(1, 200)), 'As CMS publishes it.'), grad_year: nullable(int(1930, 2030)),
  medicare_assignment: describe(nullable(bool), 'Accepts Medicare assignment (CMS); null when not published.'),
  enrolled_since: describe(nullable({type: 'string', pattern: '^\\d{4}(-\\d{2}-\\d{2})?$'}), 'Year or date, when known.'),
  accepted_plans: describe(arr(obj({plan_id: id, from: nullable(date), to: nullable(date), source: oneOfValues(...PLAN_SOURCES)}), 3000),
    'In network on a visit date d when from <= d < to; null from or to is open-ended. source: published by a plan directory or ' +
    'listing, or synthetic where none covers the clinician.'),
  review_summary: describe(nullable(reviewSummary), 'The published totals; null when no reviews are published.'),
  listed_since: nullable(date), bio: nullable(str(1, 3000))
}, ['id', 'source', 'first_name', 'last_name', 'display_name', 'credential', 'gender', 'photo', 'specialty_ids', 'primary_specialty_id',
  'telehealth', 'visit_types', 'languages', 'bio', 'practice_id', 'location_ids', 'visit_reason_ids', 'accepting_new', 'accepted_plans',
  'fill_rate', 'review_summary']);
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
const coverage = describe(obj({id, plan_id: id, member_id: {type: 'string', pattern: '^[A-Z0-9][A-Z0-9-]{3,29}$'}, from: date, to: nullable(date)}),
  'A plan on file, active on dates d with from <= d < to. One patient\'s coverages never overlap.');
const patient = obj({
  id, person_id: id, first_name: str(1, 80), last_name: str(1, 80), birth_date: date, sex: oneOfValues('female', 'male'),
  relationship: oneOfValues(...RELATIONSHIPS), guardian_person_id: nullable(id), coverages: arr(coverage, 40)
});
const household = obj({
  account_holder_person_id: id, patients: arr(patient, 20, 1), saved_provider_ids: uniq(id, 500)
});
const answerValue = {anyOf: [str(0, 2000), bool]};
const intakeAnswers = describe({type: 'object', additionalProperties: answerValue},
  'Intake question id -> answer (text or choice: a string; yes_no: a boolean).');
const appointmentCoverage = {oneOf: [obj({coverage_id: id}), obj({self_pay: {const: true}})]};
const historyRow = obj({at: instant, action: oneOfValues(...HISTORY_ACTIONS), by: id});
const historyView = obj({...historyRow.properties,
  label: describe(str(1, 80), 'The action in words, e.g. "Reminder sent".'),
  by_kind: oneOfValues('account_holder', 'household_member', 'practice', 'visitwise', 'other'),
  by_label: describe(str(1, 200), 'Who acted: a household member\'s name, the practice\'s name or "Visitwise".'),
  text: describe(str(1, 300), '"<label> by <by_label>", e.g. "Reminder sent by Visitwise".')});
const appointment = obj({
  id, patient_id: id, provider_id: id, location_id: id, slot_id: id, start: instant, end: instant, visit_type: visitType,
  visit_reason_id: id, coverage: appointmentCoverage, patient_status: oneOfValues('new', 'returning'),
  status: oneOfValues(...APPOINTMENT_STATUSES), policy_version: int(1), intake_answers: intakeAnswers, booked_at: instant,
  history: arr(historyRow, 100, 1),
  // Fields used from M2 on, optional so seeds can already carry realistic history.
  cancelled_at: instant, replaces: id, replaced_by: id,
  moved_by_practice: obj({from_slot_id: id, moved_at: instant}), out_of_network_after_change: bool
}, ['id', 'patient_id', 'provider_id', 'location_id', 'slot_id', 'start', 'end', 'visit_type', 'visit_reason_id', 'coverage',
  'patient_status', 'status', 'policy_version', 'intake_answers', 'booked_at', 'history']);
const fee = obj({
  id, appointment_id: id, kind: oneOfValues('late_cancel', 'no_show'), amount_cents: int(0), status: oneOfValues('recorded', 'waived'),
  policy_version: int(1), created_at: instant
});
const notice = obj({
  id, kind: oneOfValues(...NOTICE_KINDS), recipient_person_id: id, appointment_id: id, title: str(1, 200), body: str(1, 2000),
  created_at: instant, mail_event_id: id
});
const HOLD_FIELDS = ['id', 'slot_id', 'provider_id', 'location_id', 'visit_type', 'start', 'end', 'patient_id', 'created_at', 'expires_at'];
const hold = describe(obj({
  id, slot_id: id, provider_id: id, location_id: id, visit_type: visitType, start: instant, end: instant,
  patient_id: nullable(id), created_at: instant, expires_at: instant,
  released_at: describe(instant, 'Set by visitwise.slots.release; absent while the hold has not been released.'),
  appointment_id: describe(id, 'Set when visitwise.appointments.book used the hold; absent until then.')
}, HOLD_FIELDS), 'A household hold. Released and booked holds stay on record and no longer hold their slot.');
const slotOverride = describe(obj({
  slot_id: id, state: oneOfValues('open', 'closed'), provider_id: id, location_id: id, visit_type: visitType, start: instant,
  end: instant, reason: nullable(oneOfValues('taken', 'blocked')), event_id: id, at: instant
}), 'Set by the slot.opened / slot.closed events; wins over the template and the computed occupancy.');
const counters = describe({type: 'object', properties: Object.fromEntries(['hold', 'appointment', 'notice', 'fee'].map(k => [k, int(0)])),
  additionalProperties: int(0)}, 'Last number used per generated ID kind (hold-0001, appt-0001, ntc-0001, fee-0001). Absent = highest existing ID.');

const seed = {
  ...obj({
    schema: describe({const: 'visitwise.seed.v2'}, 'Seed shape v2: the catalog as published on Zocdoc listing pages, with ' +
      'synthetic hours and household.'), seed_id: describe(id, 'seed-<n>, the file name.'), account_id: id,
    virtual_now: describe(instant, 'The virtual time this seed was generated for (Infra passes it to env.load_seed).'),
    metro, carriers: arr(carrier, 100, 1), plans: arr(plan, 500, 1), practices: arr(practice, 2000), locations: arr(location, 4000),
    providers: arr(provider, 4000), templates: arr(template, 20000), exceptions: arr(exception, 40000), reviews: arr(review, 40000),
    household, appointments: arr(appointment, 5000), fees: arr(fee, 5000), notices: arr(notice, 10000),
    holds: arr(hold, 5000), slot_overrides: arr(slotOverride, 10000), counters
  }, ['schema', 'account_id', 'virtual_now', 'metro', 'carriers', 'plans', 'practices', 'locations', 'providers', 'templates',
    'exceptions', 'reviews', 'household', 'appointments', 'fees', 'notices']),
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:visitwise:seed:1',
  title: 'Visitwise seed / business data (v1 and v2)',
  description: 'One part of the Los Angeles County catalog (seed-1 ... seed-N each hold a different set of providers, each file under ' +
    'the 2 MiB load limit) and one household account. Catalogue records (carriers, plans, practices, locations, providers, ' +
    'templates, exceptions, reviews) are followed by the account\'s household and run records. Specialties and visit reasons are ' +
    'package data (data/specialties.json, data/visit-reasons.json); seeds refer to their ids. holds, slot_overrides and counters ' +
    'are run state and may be omitted (empty).'
};

// ---- events -------------------------------------------------------------------------------------
const event = (operation, payload) => obj({event_id: id, at: instant, operation: {const: operation}, payload});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:visitwise:events:1',
  title: 'Visitwise incoming Infra events',
  oneOf: [
    event(APP + '.slot.opened', obj({slot_id: id, provider_id: id, location_id: id, start: instant, visit_type: visitType})),
    event(APP + '.slot.closed', obj({slot_id: id, reason: oneOfValues('taken', 'blocked')})),
    event(APP + '.provider.plan_dropped', describe(obj({provider_id: id, plan_id: id, effective_from: date}),
      'The provider stops taking the plan from effective_from (a local date on or after the event\'s). Booked household ' +
      'visits on or after it under that plan stay booked, are flagged out_of_network_after_change and get one notice each.'))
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
const markedRef = obj({id, name: str(1, 200), mark});
const rating = describe(nullable({type: 'number', minimum: 1, maximum: 5}), 'The published average (two decimals); null when there ' +
  'are no reviews or none is published.');
const photoView = describe(nullable(obj(photo.properties)),
  'The published portrait, a static file the Web Host serves at src with these bytes and sha256; null where Zocdoc shows ' +
  'its no-photo outline.');
const providerSummary = describe(obj({
  id, display_name: str(1, 200), first_name: nullable(str(1, 80)), last_name: nullable(str(1, 80)), credential: nullable(str(1, 40)),
  gender: nullable(oneOfValues(...GENDERS)), photo: photoView,
  primary_specialty: specialtyRef,
  specialty_label: describe(str(1, 120), 'The label shown under the name (the primary specialty\'s label when the seed has none).'),
  specialties: arr(specialtyRef, 12, 1), rating, review_count: describe(int(0), 'The published total.'),
  languages: arr(str(1, 60), 30), telehealth: bool, visit_types: arr(visitType, 2), practice: markedRef, discovery_only: bool
}), 'Provider card fields.');
const locationView = obj({
  id, practice_id: id, name: nullable(str(1, 200)), street: str(1, 160), suite: nullable(str(1, 40)), city: str(1, 80),
  state: {const: 'CA'}, zip, neighborhood: nullable(str(1, 80)), lat, lng, phone, coord_source: nullable(oneOfValues(...COORD_SOURCES))
});
const policyView = obj(policyVersion.properties);
const slotRef = obj({slot_id: id, start: instant, end: instant, location_id: id, visit_type: visitType});
const slotView = obj({slot_id: id, start: instant, end: instant, state: oneOfValues(...SLOT_STATES), location_id: id, visit_type: visitType});
const coverageView = obj({
  id, plan_id: id, plan_name: str(1, 200), plan_type: nullable(oneOfValues(...PLAN_TYPES)), carrier_id: id, carrier_name: str(1, 120),
  member_id: str(1, 30), from: date, to: nullable(date), active_today: bool
});
const patientView = obj({
  id, person_id: id, first_name: str(1, 80), last_name: str(1, 80), birth_date: date, age: int(0), sex: oneOfValues('female', 'male'),
  relationship: oneOfValues(...RELATIONSHIPS), guardian_person_id: nullable(id), is_dependent: bool, coverages: arr(coverageView, 40),
  current_coverage_id: nullable(id)
});
const ageBound = obj({value: int(0), unit: oneOfValues('day', 'month')});
const reasonView = obj({id, label, specialty_ids: arr(id, 80), new_patient_ok: bool, video_ok: bool,
  ages: describe(nullable(obj({label: str(1, 120), from: ageBound, to: ageBound})), 'For a reason whose label names an age or ' +
    'life stage: the patient\'s age on the visit date must be in [from, to) (a month is a full calendar month); null otherwise.')});
const appointmentCoverageView = obj({
  kind: oneOfValues('plan', 'self_pay'), coverage_id: nullable(id), plan_id: nullable(id), plan_name: nullable(str(1, 200)),
  carrier_name: nullable(str(1, 120)), member_id: nullable(str(1, 30))
});
const appointmentView = obj({
  id, status: oneOfValues(...APPOINTMENT_STATUSES), upcoming: bool,
  patient: obj({id, person_id: id, first_name: str(1, 80), last_name: str(1, 80), relationship: oneOfValues(...RELATIONSHIPS)}),
  provider: obj({id, display_name: str(1, 200), credential: nullable(str(1, 40)), gender: nullable(oneOfValues(...GENDERS)),
    photo: describe(photoView, 'The same as in visitwise.providers.get.'), primary_specialty: specialtyRef}),
  practice: markedRef, location: locationView, slot_id: id, start: instant, end: instant, visit_type: visitType,
  visit_reason: named, coverage: appointmentCoverageView, patient_status: oneOfValues('new', 'returning'),
  policy: policyView, intake_answers: intakeAnswers, booked_at: instant, history: arr(historyView, 100),
  notice_ids: arr(id, 100), replaces: nullable(id), replaced_by: nullable(id), cancelled_at: nullable(instant),
  moved_by_practice: nullable(obj({from_slot_id: id, moved_at: instant})),
  out_of_network_after_change: describe(bool, 'The provider stopped taking the visit\'s plan on or before the visit date after it ' +
    'was booked (a visitwise.provider.plan_dropped event); the visit stays booked.')
});
const holdView = obj({
  hold_id: id, slot_id: id, provider_id: id, location_id: id, visit_type: visitType, patient_id: nullable(id), start: instant,
  end: instant, created_at: instant, expires_at: instant, hold_ttl_minutes: {const: HOLD_TTL_MINUTES}
});
const HOLD_STATUSES = ['active', 'expired', 'released', 'booked'];
const UNAVAILABLE_REASONS = ['taken', 'blocked_by_practice', 'booked_by_household', 'held_by_household', 'started'];   // = src/availability.cjs
const holdState = obj({
  ...holdView.properties,
  status: describe(oneOfValues(...HOLD_STATUSES), 'active: unexpired and unused; expired: expires_at is at or before now ' +
    '(booking it is hold_expired); released: visitwise.slots.release; booked: visitwise.appointments.book used it.'),
  released_at: nullable(instant), appointment_id: describe(nullable(id), 'The appointment the hold became (status booked).'),
  slot_unavailable_reason: describe(nullable(oneOfValues(...UNAVAILABLE_REASONS)), 'Why the held slot cannot be booked now, the ' +
    'code a slot_unavailable error names; null when it is open to this hold. taken: another patient booked it; ' +
    'blocked_by_practice: the practice blocked it; booked_by_household: a household appointment is on it (for a booked hold, ' +
    'its own); held_by_household: another household hold covers it; started: its start time has passed.')
});
const noticeView = obj(notice.properties);
const specialtyView = obj({id, label, plural: label, icon: nullable(id), order: int(0), provider_count: int(0)});
const reviewView = obj({id, author_label: str(1, 80), verified: bool, submitted_at: reviewDate, date_label: str(1, 60), ratings,
  text: str(0, 3000), visit_type: nullable(visitType)});
const reviewTotals = obj({count: int(0), overall: rating, bedside: rating, wait: rating});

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
const searchFilters = obj({
  query: nullable(str(1, 200)), specialty_id: nullable(id), visit_reason_id: nullable(id), zip, radius_miles: num,
  plan_id: nullable(id), patient_id: nullable(id), date_from: date, date_to: date, visit_type: nullable(visitType),
  language: describe(nullable(str(1, 60)), 'The language as profiles show it (Persian reads Farsi).'),
  gender: nullable(oneOfValues('female', 'male')), new_patients: bool,
  sort: oneOfValues(...SEARCH_SORTS), page: int(1), include_later: bool,
  labels: obj({specialty: nullable(label), visit_reason: nullable(label), plan: nullable(label), patient: nullable(label),
    place: nullable(label)})
});
const acceptsLine = describe(obj({carriers: arr(str(1, 120), 3), more_count: int(0), carrier_count: int(0),
  source: oneOfValues('plans', 'listing')}), 'The listing line "Accepts A, B, C + N more". source plans: the carriers of the ' +
  'plans taken on the date, in name order. source listing: the carriers and "+ N more" the listing published, for a provider ' +
  'whose plan list is partial.');
const searchResult = obj({
  provider: providerSummary, location: locationView, distance_miles: num, in_network: nullable(bool), accepting_new: bool,
  patient_status: nullable(oneOfValues('new', 'returning')),
  next_open: describe(nullable(slotRef), 'The first matching open slot in the date range; null only for a provider listed by include_later.'),
  next_available: describe(obj({...slotRef.properties, date}), 'The first matching open slot from date_from on: next_open when ' +
    'there is one, otherwise (include_later) the first after the range, within ' + NEXT_AVAILABLE_DAYS + ' days of date_from.'),
  accepts: acceptsLine,
  days: arr(obj({date, open_count: int(0)}), 14), pin: obj({lat, lng, index: int(1)})
});
const languageOption = obj({language: str(1, 60), provider_count: int(1)});
const AGES = 'A visit reason whose label names an age or life stage needs the patient in that range on the visit date ' +
  '(patient_not_eligible): "<n> Day/Week/Month Well-Baby Checkup" from that age until the next checkup of the series (the ' +
  'last one, 30 months, until 3 years; "3-7 Day" is 3 to 7 days); "newborn" under 28 days; "infant" under 12 months; ' +
  '"adolescent" or "teen" 10 to 19 years; "pediatric" or "child" (child\'s, childhood) under 18 years. Other reasons have ' +
  'no age rule. Each reason\'s range is its ages field (visitwise.specialties.list).';
const ALT = 'If the slot is not open, the error is slot_unavailable. Its message names the cause as "Reason: <code>." (taken, ' +
  'blocked_by_practice, booked_by_household, held_by_household or started) and ends with a JSON array of up to three next ' +
  'open slot ids of the same provider and visit type ("... Alternatives: [\\"slot:...\\"]"); the same slots read open in ' +
  'visitwise.providers.availability.';

tool('search', true,
  'Search providers with an open slot in a date range (default today to today+6, at most 14 days). Filters: specialty_id or ' +
  'visit_reason_id or query (words in the name, specialty or practice), zip (default the household home ZIP) and radius_miles ' +
  '(default 10, from the ZIP centroid), plan_id (checked on each slot\'s date), patient_id (that patient\'s plan on each slot\'s ' +
  'date unless plan_id is given, and new/returning status), visit_type, language, gender and new_patients (only providers ' +
  'accepting new patients). A provider is listed only with at least one open slot passing every filter; a new patient needs a ' +
  'provider accepting new patients on that date. With include_later true, a provider whose first such slot comes after the ' +
  'range (within ' + NEXT_AVAILABLE_DAYS + ' days of date_from) is listed too, with next_open null and next_available set. ' +
  'Sorts: soonest (first open slot), distance, rating; ties by provider id. Ten per page. The same results feed the list and ' +
  'the map pins (pin.index is the rank). Each result has accepts (the first three carriers and how many more). ' +
  'language_options lists every language spoken by a provider this search lists when its language filter is left out, with ' +
  'that count, so each option returns at least one provider; language matches spellings such as Persian for Farsi. Unknown ' +
  'specialty, reason, plan, patient or ZIP is not_found; no match returns results [] with filters_applied.',
  {query: str(1, 200), specialty_id: id, visit_reason_id: id, zip, radius_miles: {type: 'number', minimum: 1, maximum: 50},
    plan_id: id, patient_id: id, date_from: date, date_to: date, visit_type: visitType, language: str(1, 60),
    gender: oneOfValues('female', 'male'), new_patients: bool, sort: oneOfValues(...SEARCH_SORTS), page: int(1, 1000),
    include_later: bool},
  {filters_applied: searchFilters, total: int(0), page: int(1), page_size: int(1), page_count: int(0), results: arr(searchResult, 10),
    language_options: arr(languageOption, 300)});
const factList = max => arr(str(1, 300), max);
tool('providers.get', true,
  'Read a provider profile: name and credentials, photo, NPI, specialties, languages, highlights, board certifications, ' +
  'hospital affiliations, education and awards as published, visit types, the scheduling and popular visit reasons, the ' +
  'practice (name, mark, phone, size band, CMS group and the cancellation policy in effect now), locations, accepted plans ' +
  '(from and to are null where no date is published), whether new patients are accepted today, the published review ' +
  'summary and whether the household saved the provider. With patient_id, also new or returning status for that patient.',
  {provider_id: id, patient_id: id},
  {provider: obj({...providerSummary.properties, npi: nullable(str(10, 10)), credentials: arr(str(1, 40), 20),
    middle_name: nullable(str(1, 80)), suffix: nullable(str(1, 20)), bio: nullable(str(1, 3000)),
    listed_since: describe(nullable(date), 'The earliest CMS release (from 2025-01-16) ' +
      'that lists the clinician in the county, so "listed by then"; null without a CMS match.'),
    highlights: arr(str(1, 120), 20), board_certifications: factList(30), hospital_affiliations: factList(30),
    education: factList(30), awards: factList(30), accepting_new_today: bool,
    accepting_new: arr(obj({from: nullable(date), accepting: bool}), 50)}),
  practice: obj({id, name: str(1, 200), mark, phone, size_band: nullable(sizeBand), cms_group_name: nullable(str(1, 200)),
    policy: policyView}), locations: arr(locationView, 20),
  accepted_plans: arr(obj({plan_id: id, plan_name: str(1, 200), plan_type: nullable(oneOfValues(...PLAN_TYPES)), carrier_id: id,
    carrier_name: str(1, 120), from: nullable(date), to: nullable(date), active_today: bool}), 3000),
  accepted_carriers: describe(nullable(arr(obj({carrier_id: id, carrier_name: str(1, 120), from: nullable(date), to: nullable(date),
    active_today: bool}), 200)), 'The listing\'s carriers where the plan list is partial; null otherwise.'),
  insurance_more_count: nullable(int(0)), accepts: describe(acceptsLine, 'The "Accepts" line for today.'),
  visit_reasons: arr(reasonView, 400), popular_visit_reasons: arr(reasonView, 50), languages: arr(str(1, 60), 30),
  review_summary: reviewTotals, saved: bool, patient_status: nullable(oneOfValues('new', 'returning'))},
  ['provider_id']);
tool('providers.availability', true,
  'Read one provider\'s slots by local date (America/Los_Angeles) from date_from to date_to (default today to today+6; at ' +
  'most 14 days, otherwise invalid_date_range), optionally for one location or visit type. Slots come from weekly templates ' +
  'and dated exceptions; slots that have started do not exist. Each slot is open, held (an unexpired household hold) or booked ' +
  '(a household appointment or another patient). A hold older than 10 minutes reads open again.',
  {provider_id: id, location_id: id, visit_type: visitType, date_from: date, date_to: date},
  {provider_id: id, location_id: nullable(id), visit_type: nullable(visitType), date_from: date, date_to: date,
    time_zone: {const: 'America/Los_Angeles'}, days: arr(obj({date, weekday: int(1, 7), slots: arr(slotView, 400)}), 14)},
  ['provider_id']);
tool('practices.get', true,
  'Read a practice: name, mark, phone, size band (how many clinicians, as a band; null when unknown), locations, the ' +
  'cancellation policy in effect now and every policy version, the intake questions (with the specialties each applies ' +
  'to) and its providers.',
  {practice_id: id},
  {practice: obj({id, name: str(1, 200), mark, phone, size_band: nullable(sizeBand), cms_group_name: nullable(str(1, 200)),
    org_pac_id: nullable(str(10, 10))}), locations: arr(locationView, 200), policy: policyView,
    policy_versions: arr(policyView, 50), intake_questions: arr(obj({id, label: str(1, 300), kind: oneOfValues('text', 'yes_no', 'choice'),
      required: bool, options: nullable(arr(str(1, 120), 20)), specialty_ids: nullable(arr(id, 30))}), 40),
    providers: arr(obj({id, display_name: str(1, 200), credential: nullable(str(1, 40)), photo: photoView, primary_specialty: specialtyRef}), 2000)},
  ['practice_id']);
tool('plans.list', true, 'List the insurance carriers and plans a search or a coverage can use.', {},
  {carriers: arr(obj({id, name: str(1, 120), mark}), 1000),
    plans: arr(obj({id, carrier_id: id, carrier_name: str(1, 120), name: str(1, 200), type: nullable(oneOfValues(...PLAN_TYPES))}), 10000)});
tool('household.get', true,
  'Read the household: the account holder, each patient (self, partner, dependents with their guardian) with age today and ' +
  'every plan on file with dates (active_today marks the current one), the home ZIP, the saved providers, the household\'s ' +
  'active holds (oldest first), the virtual time of the read with its local date, and the loaded seed\'s id.',
  {},
  {seed_id: describe(nullable(id), 'The loaded seed (seed-1 ... seed-N each hold a different part of the catalog); null if the seed has none.'),
    seed_schema: describe({const: 'visitwise.seed.v2'}, 'The loaded seed\'s shape: the catalog as published on Zocdoc listing ' +
      'pages, with synthetic hours and household.'),
    account_id: id, account_holder_person_id: id, home_zip: zip, metro: obj({id, name: str(1, 120), time_zone: {const: 'America/Los_Angeles'},
      cities: describe(arr(obj({name: str(1, 80), zip, provider_count: int(1)}), 300), 'The seed region\'s cities that have ' +
        'providers, A to Z: provider_count providers have an office there, and zip (the city\'s ZIP with the most of those ' +
        'offices) is the place to search.')}),
    patients: arr(patientView, 20), saved_providers: arr(providerSummary, 500),
    today: describe(date, 'The local date (America/Los_Angeles) of virtual_now.'),
    virtual_now: describe(instant, 'Core\'s virtual time for this read, spelled in local time with its offset.'),
    holds: describe(arr(holdState, 5000), 'Active holds only (status active); see visitwise.holds.get for any hold.')});
tool('appointments.list', true,
  'List the household\'s appointments, optionally for one patient. when: upcoming (booked, not yet started; soonest first, ' +
  'the default), past (everything else, latest first) or all (latest first).',
  {patient_id: id, when: oneOfValues('upcoming', 'past', 'all')},
  {when: oneOfValues('upcoming', 'past', 'all'), patient_id: nullable(id), appointments: arr(appointmentView, 5000)});
tool('appointments.get', true,
  'Read one appointment with its patient, provider, practice and location, plan or self-pay, new/returning status, the ' +
  'cancellation-policy version it was booked under, intake answers, history and the ids of notices sent about it.',
  {appointment_id: id}, {appointment: appointmentView}, ['appointment_id']);
tool('reviews.list', true,
  'Read a provider\'s reviews: the summary (the published count and averages, which cover more reviews than are stored) ' +
  'and one page of five stored reviews with the reviewer and date as shown, sorted newest (default), highest or lowest; ' +
  'ties newest first. A review shown without a date (submitted_at null) comes after the dated ones, in page order.',
  {provider_id: id, page: int(1, 1000), sort: oneOfValues('newest', 'highest', 'lowest')},
  {provider_id: id, sort: oneOfValues('newest', 'highest', 'lowest'), page: int(1), page_size: int(1), page_count: int(0),
    total: describe(int(0), 'Stored reviews.'), summary: reviewTotals, reviews: arr(reviewView, 5)},
  ['provider_id']);
tool('notices.list', true,
  'List the notices Visitwise wrote (newest first), optionally for one appointment. A notice is a local record; delivery to ' +
  'Mail is Infra\'s job (see visitwise.notices.outbound).',
  {appointment_id: id}, {notices: arr(noticeView, 10000)});
tool('notices.outbound', true,
  'Read the Mail 1.3.0 wire message (CloudEvents 1.0, type org.pale.mail.notification.v1, channel.email) for one notice, for ' +
  'Infra to publish through Messaging. Read-only: building it sends nothing.',
  {notice_id: id}, {notice_id: id, message: {$ref: 'schemas/router-message.schema.json'}}, ['notice_id']);
tool('specialties.list', true,
  'List the specialties (with how many providers in the loaded seed practise each) and the visit reasons with the specialties ' +
  'they belong to, for search and the specialty directory.',
  {}, {specialties: arr(specialtyView, 100), visit_reasons: arr(reasonView, 400)});
tool('specialties.get', true,
  'Read one specialty: its visit reasons, how many providers practise it in the loaded seed, by city and neighborhood of their ' +
  'locations, and its top-rated providers.',
  {specialty_id: id},
  {specialty: specialtyView, visit_reasons: arr(reasonView, 400), total: int(0),
    by_city: arr(obj({city: str(1, 80), count: int(0), neighborhoods: arr(obj({name: str(1, 80), count: int(0)}), 100)}), 400),
    top_providers: arr(providerSummary, 6)},
  ['specialty_id']);
tool('holds.get', true,
  'Read one of the household\'s holds by id: its slot, patient, creation and expiry times and status. active: unexpired and ' +
  'not yet used, so the slot reads held; expired: ten minutes of virtual time passed (booking it is hold_expired); released: ' +
  'visitwise.slots.release; booked: visitwise.appointments.book used it (appointment_id). A hold on a slot that a practice ' +
  'then closed stays active until it expires, but booking it is slot_unavailable; slot_unavailable_reason says why ' +
  '(taken or blocked_by_practice, for example) before or after a booking attempt. Unknown id is not_found.',
  {hold_id: id}, {hold: holdState}, ['hold_id']);

tool('slots.hold', false,
  'Hold an open slot for 10 minutes of virtual time (hold_ttl_minutes), optionally for a household patient. Holding a slot ' +
  'that is held or booked is slot_unavailable. With patient_id and visit_reason_id, the reason\'s age rule is checked on the ' +
  'slot\'s date as booking would (patient_not_eligible). ' + AGES + ' ' + ALT,
  {slot_id: id, patient_id: id, visit_reason_id: id}, {hold: holdView}, ['slot_id']);
tool('slots.release', false, 'Release a hold (expired or not). The slot reads open again unless something else holds or books it. ' +
  'The hold stays on record as released; releasing a released or booked hold is not_found.',
  {hold_id: id}, {hold: holdView, released: {const: true}}, ['hold_id']);
tool('appointments.book', false,
  'Book a held slot for a household patient. Checks, in order: the hold exists (not_found) and has not expired ' +
  '(hold_expired) and was not already booked or released (not_found); the slot is still open (slot_unavailable); the patient is in the household (not_found); the visit reason ' +
  'is one the provider offers for this visit type and patient (invalid_visit_reason) and fits the patient\'s age ' +
  '(patient_not_eligible, below); a new patient needs the provider to ' +
  'accept new patients on the visit date (not_accepting_new_patients); the plan (coverage_id, or the patient\'s plan active ' +
  'on the visit date) is in network on that date unless self_pay is true (out_of_network; coverage_inactive, ' +
  'coverage_required); every required intake question is answered (intake_required, invalid_intake_answer). On success the ' +
  'appointment is booked under the practice\'s policy version in effect now, the hold is marked booked (visitwise.holds.get ' +
  'shows its appointment_id) and one notice is written to ' +
  'the account holder (the guardian for a dependent), never with the visit reason or intake answers. ' + AGES + ' ' + ALT,
  {hold_id: id, patient_id: id, visit_reason_id: id, coverage_id: id, self_pay: bool, intake_answers: intakeAnswers},
  {appointment: appointmentView, notice_ids: arr(id, 10)}, ['hold_id', 'patient_id', 'visit_reason_id', 'intake_answers']);
tool('saved.add', false, 'Save a provider to the household\'s list (already_saved if it is saved).', {provider_id: id},
  {provider_id: id, saved: {const: true}, saved_provider_ids: arr(id, 500)}, ['provider_id']);
tool('saved.remove', false, 'Remove a provider from the saved list (not_found if it is not saved).', {provider_id: id},
  {provider_id: id, saved: {const: false}, saved_provider_ids: arr(id, 500)}, ['provider_id']);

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
module.exports = {files, tools, HOLD_TTL_MINUTES, NEXT_AVAILABLE_DAYS, VISIT_TYPES, NOTICE_KINDS, APPOINTMENT_STATUSES};
if (require.main === module) main(process.argv.includes('--check'));
