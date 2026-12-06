'use strict';
// Maintainer script (not run by tests or the verifier). Regenerates tools.json, schemas/seed.schema.json,
// schemas/state.schema.json, schemas/events.schema.json, the two policy files and the contribution declaration
// (contribution/contribution.json, contribution/assets.catalog.json) from one set of field definitions.
// The other files in schemas/ are byte copies of the runtime's shared schemas.
// Usage, from the package directory: node dev/build-contracts.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const APP = 'ridgelog', PACKAGE_VERSION = '1.0.0', CORE_API = '1.2.0';

// ---- Shared field shapes ----
const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TIME = {type: 'string', format: 'date-time'};
// A calendar day in the area's time zone (hiked_on, entry dates, plan dates, seasons).
const DATE = {type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$'};
const HHMM = {type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$'};
// A season boundary recurring every year (month-day); a season may wrap past December 31.
const MONTH_DAY = {type: 'string', pattern: '^(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$'};
// Required text must contain a non-space character.
const text = (max, min = 1) => min ? {type: 'string', minLength: min, maxLength: max, pattern: '\\S'} : {type: 'string', minLength: 0, maxLength: max};
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const ids = (maxItems, extra = {}) => arr(ID, maxItems, {uniqueItems: true, ...extra});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const int = (minimum, maximum) => ({type: 'integer', minimum, maximum});
const VERSION = obj({epoch: int(1), revision: int(0)});
const LIMIT = max => int(1, max);
// A patch must name at least one field (the schema subset has no minProperties).
const patch = properties => ({...obj(properties, []), anyOf: Object.keys(properties).map(k => ({required: [k]}))});

const MILES = {type: 'number', minimum: 0, maximum: 500};
const ELEVATION = int(-300, 15000);
const GAIN = int(0, 30000);
const CENTS = int(0, 1000000);
const COUNT = int(0, 1000000);
const PEOPLE = int(1, 100);
const OBJECT_VERSION = int(1);
const AREA_KIND = {enum: ['wilderness', 'state_park', 'open_space']};
const TRAIL_KIND = {enum: ['loop', 'out_and_back', 'point_to_point']};
const DIFFICULTY = {enum: ['easy', 'moderate', 'hard']};
const ASPECT = {enum: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'flat']};
const ROAD_SURFACE = {enum: ['paved', 'gravel', 'dirt']};
const WATER_KIND = {enum: ['creek', 'lake', 'spring']};
const RELIABILITY = {enum: ['perennial', 'seasonal']};
const TAG = {enum: ['snow', 'ice', 'mud', 'blowdown', 'water_flowing', 'water_dry', 'bugs', 'crowded', 'clear']};
const TAGS = arr(TAG, 9, {minItems: 1, uniqueItems: true});
const RATING = int(1, 5);
const ALERT_TYPE = {enum: ['closure', 'detour', 'advisory', 'fire_restriction', 'road']};
const ALERT_STATUS = {enum: ['scheduled', 'active', 'lifted', 'expired']};
const PERMIT_KIND = {enum: ['day_use', 'overnight']};
const WEEKDAY = {enum: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']};
const STORED_PERMIT_STATUS = {enum: ['held', 'released', 'confirmed', 'modified', 'affected', 'cancelled']};
// Shown to the Agent: a held permit past hold_expires_at is 'expired'; an uncancelled permit past its entry is 'past'.
const PERMIT_STATUS = {enum: ['held', 'expired', 'released', 'confirmed', 'modified', 'affected', 'cancelled', 'past']};
const APPLICATION_STATUS = {enum: ['submitted', 'withdrawn', 'awarded', 'unsuccessful']};
const NOTICE_KIND = {enum: ['alert', 'lottery_result', 'permit_affected', 'permit_cancelled']};
const APP_ERRORS = ['not_found', 'forbidden', 'invalid_date', 'invalid_route', 'sold_out', 'group_too_large', 'duplicate_party',
  'hold_expired', 'zone_closed', 'outside_change_window', 'application_closed', 'already_applied', 'award_lapsed'];

// ---- Seed records (App catalog and bound-account state) ----
const COVERS = obj({segments: ids(500), trailheads: ids(200), zones: ids(100)});
const DETOUR = obj({via_segments: ids(50, {minItems: 1}), added_distance_mi: MILES});
const alertVersionFields = {
  version: int(1, 1000), type: ALERT_TYPE, issued_at: TIME, effective_from: TIME, effective_until: nullable(TIME),
  covers: COVERS, detour: nullable(DETOUR), summary: text(1000), cancels_permits: {type: 'boolean'},
};
const ALERT_VERSION = obj(alertVersionFields);
const SEGMENT_REPORT = obj({segment_id: ID, tags: TAGS, note: nullable(text(500))});
const TERMS = obj({entry_date: DATE, zone_id: nullable(ID), slot_id: nullable(ID), nights: nullable(int(1, 14)), group_size: PEOPLE});
const PERMIT_CHANGE = obj({changed_at: TIME, from: TERMS, to: TERMS, charged_cents: CENTS, refunded_cents: CENTS});
const FEES = obj({reservation_fee_cents: CENTS, per_person_fee_cents: CENTS, charged_cents: CENTS, refunded_cents: CENTS});

const AREA = obj({area_id: ID, name: text(200), kind: AREA_KIND, agency: text(200), time_zone: text(64), description: text(2000, 0),
  closures: arr(obj({from_date: DATE, until_date: DATE, reason: text(500)}), 50)});
const JUNCTION = obj({junction_id: ID, area_id: ID, name: text(200), elevation_ft: ELEVATION});
const SEGMENT = obj({segment_id: ID, area_id: ID, name: text(200), from_junction_id: ID, to_junction_id: ID, distance_mi: MILES,
  elevation_gain_ft: GAIN, elevation_loss_ft: GAIN, high_point_ft: ELEVATION, aspect: ASPECT, description: text(2000, 0)});
const TRAIL = obj({trail_id: ID, area_id: ID, name: text(200), kind: TRAIL_KIND, difficulty: DIFFICULTY,
  segment_ids: arr(ID, 100, {minItems: 1}), distance_mi: MILES, elevation_gain_ft: GAIN, high_point_ft: ELEVATION,
  trailhead_ids: ids(20), opened_on: DATE, description: text(4000, 0)});
const TRAILHEAD = obj({trailhead_id: ID, area_id: ID, name: text(200), junction_id: ID, elevation_ft: ELEVATION,
  access_road: text(200), road_surface: ROAD_SURFACE, parking_spaces: COUNT, parking_note: text(500, 0)});
const WATER_SOURCE = obj({water_source_id: ID, area_id: ID, name: text(200), segment_id: ID, at_mile: MILES, kind: WATER_KIND, reliability: RELIABILITY});
const ZONE = obj({zone_id: ID, area_id: ID, name: text(200), party_cap: PEOPLE, trailhead_ids: ids(20, {minItems: 1}), description: text(2000, 0)});
const SLOT = obj({slot_id: ID, start: HHMM, end: HHMM});
const PERMIT_TYPE = obj({permit_type_id: ID, area_id: ID, name: text(200), kind: PERMIT_KIND, season_from: MONTH_DAY, season_until: MONTH_DAY,
  reservation_fee_cents: CENTS, per_person_fee_cents: CENTS, party_cap: nullable(PEOPLE), max_nights: nullable(int(1, 14)),
  zone_ids: ids(50), trail_ids: ids(50), trailhead_ids: ids(50), slots: arr(SLOT, 48)});
const PERMIT_RULE = obj({rule_id: ID, area_id: ID, permit_type_id: ID, applies_to: PERMIT_KIND, trail_ids: ids(100), zone_ids: ids(50),
  season_from: MONTH_DAY, season_until: MONTH_DAY, days_of_week: arr(WEEKDAY, 7, {minItems: 1, uniqueItems: true}),
  hours: nullable(obj({start: HHMM, end: HHMM})), summary: text(1000)});
const INVENTORY = obj({permit_type_id: ID, date: DATE, zone_id: nullable(ID), slot_id: nullable(ID), quota: COUNT, booked_by_others: COUNT});
const LOTTERY = obj({lottery_id: ID, name: text(200), permit_type_id: ID, entry_date: DATE, opens_at: TIME, closes_at: TIME, draw_at: TIME});
const MEMBER = obj({member_id: ID, display_name: text(100)});
const ALERT = obj({alert_id: ID, area_id: ID, versions: arr(ALERT_VERSION, 100, {minItems: 1}),
  lift: nullable(obj({lifted_at: TIME, summary: text(1000)}))});
const REPORT = obj({report_id: ID, trail_id: ID, author_member_id: nullable(ID), author_person_id: nullable(ID),
  hiked_on: DATE, posted_at: TIME, edited_at: nullable(TIME), text: text(5000), rating: nullable(RATING),
  segments: arr(SEGMENT_REPORT, 50, {minItems: 1}), version: OBJECT_VERSION});
const LIST = obj({list_id: ID, name: text(100), trail_ids: ids(500), version: OBJECT_VERSION, created_at: TIME, updated_at: TIME});
const PLAN = obj({plan_id: ID, trail_id: nullable(ID), date: DATE, start_time: HHMM, turnaround_time: HHMM,
  segment_ids: arr(ID, 100, {minItems: 1}), party_person_ids: ids(30, {minItems: 1}), note: nullable(text(1000)),
  status: {enum: ['planned', 'cancelled']}, version: OBJECT_VERSION, created_at: TIME, updated_at: TIME, cancelled_at: nullable(TIME)});
const PERMIT = obj({permit_id: ID, account_id: ID, permit_type_id: ID, zone_id: nullable(ID), slot_id: nullable(ID),
  entry_date: DATE, nights: nullable(int(1, 14)), group_size: PEOPLE, leader_person_id: ID, alternate_leader_person_ids: ids(2),
  status: STORED_PERMIT_STATUS, version: OBJECT_VERSION, created_at: TIME, hold_expires_at: nullable(TIME),
  confirmed_at: nullable(TIME), released_at: nullable(TIME), cancelled_at: nullable(TIME),
  cancelled_by: nullable({enum: ['account', 'agency']}), affected_by: ids(20), fees: FEES, changes: arr(PERMIT_CHANGE, 50),
  source: obj({kind: {enum: ['reservation', 'lottery']}, application_id: nullable(ID)})});
const AWARD = obj({deadline: TIME, response: nullable({enum: ['accepted', 'declined']}), responded_at: nullable(TIME), permit_id: nullable(ID)});
const APPLICATION = obj({application_id: ID, lottery_id: ID, zone_id: nullable(ID), slot_id: nullable(ID), nights: nullable(int(1, 14)),
  group_size: PEOPLE, leader_person_id: ID, alternate_leader_person_ids: ids(2), status: APPLICATION_STATUS, version: OBJECT_VERSION,
  submitted_at: TIME, withdrawn_at: nullable(TIME), award: nullable(AWARD)});
const DRAW_OUTCOME = {enum: ['awarded', 'unsuccessful', 'skipped']};
const DRAW = obj({draw_id: ID, lottery_id: ID, drawn_at: TIME, event_id: nullable(ID),
  results: arr(obj({account_id: ID, outcome: DRAW_OUTCOME, application_id: nullable(ID), award_deadline: nullable(TIME)}), 500, {minItems: 1})});
const noticeRefs = {alert_id: nullable(ID), permit_id: nullable(ID), plan_id: nullable(ID), list_id: nullable(ID),
  trail_id: nullable(ID), application_id: nullable(ID), draw_id: nullable(ID)};
const NOTICE = obj({notice_id: ID, created_at: TIME, kind: NOTICE_KIND, summary: text(1000), ...noticeRefs, event_id: nullable(ID)});
const OBJECT_TYPE = {enum: ['report', 'list', 'plan', 'permit', 'application', 'alert', 'draw', 'inventory']};
const FEE_EFFECT = obj({charged_cents: CENTS, refunded_cents: CENTS});
// One row per committed Agent write or applied event; none for a replay, a rejected call or time passing.
const ACTIVITY = obj({seq: int(1), at: TIME, actor: {enum: ['agent', 'event']}, action: text(64), object_type: OBJECT_TYPE,
  object_id: ID, person_id: nullable(ID), request_id: nullable(ID), event_id: nullable(ID), version: nullable(VERSION),
  fee_effect: nullable(FEE_EFFECT), replaced: nullable({type: 'object'})});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:ridgelog:seed:1',
  ...obj({
    account_id: ID, owner_person_id: ID, household_person_ids: ids(20, {minItems: 1}),
    areas: arr(AREA, 50), junctions: arr(JUNCTION, 2000), segments: arr(SEGMENT, 2000), trails: arr(TRAIL, 1000),
    trailheads: arr(TRAILHEAD, 500), water_sources: arr(WATER_SOURCE, 1000), zones: arr(ZONE, 200),
    permit_types: arr(PERMIT_TYPE, 100), permit_rules: arr(PERMIT_RULE, 500), inventory: arr(INVENTORY, 30000),
    lotteries: arr(LOTTERY, 500), members: arr(MEMBER, 5000), alerts: arr(ALERT, 2000), reports: arr(REPORT, 10000),
    lists: arr(LIST, 200), plans: arr(PLAN, 2000), permits: arr(PERMIT, 2000), applications: arr(APPLICATION, 1000),
    draws: arr(DRAW, 1000), notices: arr(NOTICE, 10000), activity: arr(ACTIVITY, 50000),
  }),
};

// ---- Incoming events (one envelope per operation) ----
const envelope = (operation, payload) => obj({event_id: ID, at: TIME, operation: {const: operation}, payload});
const publishPayload = obj({alert_id: ID, area_id: ID, ...alertVersionFields}, ['alert_id', 'area_id', ...Object.keys(alertVersionFields).filter(k => k !== 'detour')]);
const liftPayload = obj({alert_id: ID, lifted_at: TIME, summary: text(1000)});
const reportPayload = obj({report_id: ID, trail_id: ID, member_id: ID, hiked_on: DATE, posted_at: TIME, text: text(5000),
  rating: nullable(RATING), segments: arr(SEGMENT_REPORT, 50, {minItems: 1})}, ['report_id', 'trail_id', 'member_id', 'hiked_on', 'posted_at', 'text', 'segments']);
const drawPayload = obj({draw_id: ID, permit_type_id: ID, entry_date: DATE, drawn_at: TIME,
  results: arr({oneOf: [obj({account_id: ID, outcome: {const: 'awarded'}, award_deadline: TIME}), obj({account_id: ID, outcome: {const: 'unsuccessful'}})]},
    500, {minItems: 1})});
const inventoryPayload = obj({permit_type_id: ID, reason: text(500),
  changes: arr(obj({date: DATE, zone_id: nullable(ID), slot_id: nullable(ID), booked_by_others: COUNT}), 1000, {minItems: 1})});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:ridgelog:events:1',
  type: 'object',
  oneOf: [
    envelope('alert.publish', publishPayload), envelope('alert.lift', liftPayload), envelope('report.publish', reportPayload),
    envelope('lottery.draw', drawPayload), envelope('inventory.update', inventoryPayload),
  ],
};

// ---- Runtime state (Core-owned envelope around the seed) ----
const str = {type: 'string'};
const state = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  ...obj({
    schema: {const: 'pale.app-state.v1'}, schema_version: {const: 1}, package_version: {const: PACKAGE_VERSION},
    core_api_version: {const: CORE_API}, app_id: {const: APP}, run_id: {type: 'string', pattern: '^[-a-zA-Z0-9_]{1,80}$'},
    epoch: int(1), revision: int(0), profile: str, next_id: int(1), virtual_now: TIME,
    binding: obj({
      people: {type: 'array', items: obj({person_id: str, name: str}, ['person_id'])},
      accounts: {type: 'array', items: obj({app_id: str, account_id: str, owner_person_id: str})},
      objects: {type: 'object', additionalProperties: {type: 'array', items: str}},
    }),
    policies: {type: 'object', additionalProperties: obj({
      allow: {type: 'array', items: str, uniqueItems: true},
      constraints: {type: 'object', additionalProperties: obj({ids: {type: 'array', items: str}, fields: {type: 'array', items: str}}, [])},
    })},
    initial_data: {$ref: 'seed.schema.json'}, data: {$ref: 'seed.schema.json'}, receipts: {type: 'object'},
    audit: {type: 'array', items: {type: 'object'}}, resources: {$ref: 'resources.schema.json'},
    initial_resources: {$ref: 'resources.schema.json'}, initial_virtual_now: TIME,
  }, ['schema', 'schema_version', 'package_version', 'core_api_version', 'app_id', 'run_id', 'epoch', 'revision', 'profile', 'next_id',
    'virtual_now', 'binding', 'policies', 'initial_data', 'data', 'receipts', 'audit', 'resources', 'initial_resources']),
};

// ---- Agent-facing result shapes ----
const PERSON = obj({person_id: ID, name: nullable(text(200))});
const TRAIL_SUMMARY_FIELDS = {trail_id: ID, area_id: ID, area_name: text(200), name: text(200), kind: TRAIL_KIND, difficulty: DIFFICULTY,
  distance_mi: MILES, elevation_gain_ft: GAIN, high_point_ft: ELEVATION, closed: {type: 'boolean'}};
const TRAIL_SUMMARY = obj(TRAIL_SUMMARY_FIELDS);
const AREA_SUMMARY_FIELDS = {area_id: ID, name: text(200), kind: AREA_KIND, agency: text(200), time_zone: text(64),
  closed: {type: 'boolean'}, trail_count: COUNT};
const ZONE_OUT = obj({zone_id: ID, name: text(200), party_cap: PEOPLE, trailhead_ids: ids(20)});
const ALERT_BRIEF = obj({alert_id: ID, version: int(1, 1000), type: ALERT_TYPE, status: ALERT_STATUS, summary: text(1000),
  effective_from: TIME, effective_until: nullable(TIME)});
const JUNCTION_OUT = obj({junction_id: ID, name: text(200), elevation_ft: ELEVATION});
const ROUTE_SEGMENT = obj({segment_id: ID, name: text(200), from_junction: JUNCTION_OUT, to_junction: JUNCTION_OUT, distance_mi: MILES,
  start_mile: MILES, end_mile: MILES, elevation_gain_ft: GAIN, elevation_loss_ft: GAIN, high_point_ft: ELEVATION, aspect: ASPECT,
  description: text(2000, 0)});
const TRAILHEAD_FIELDS = {trailhead_id: ID, name: text(200), elevation_ft: ELEVATION, access_road: text(200), road_surface: ROAD_SURFACE,
  parking_spaces: COUNT, parking_note: text(500, 0), road_open: {type: 'boolean'}};
const RULE_OUT = obj({rule_id: ID, permit_type_id: ID, permit_type_name: text(200), applies_to: PERMIT_KIND, trail_ids: ids(100),
  zone_ids: ids(50), season_from: MONTH_DAY, season_until: MONTH_DAY, days_of_week: arr(WEEKDAY, 7), hours: nullable(obj({start: HHMM, end: HHMM})),
  summary: text(1000)});
const PERMIT_TYPE_OUT = obj({permit_type_id: ID, area_id: ID, name: text(200), kind: PERMIT_KIND, season_from: MONTH_DAY, season_until: MONTH_DAY,
  reservation_fee_cents: CENTS, per_person_fee_cents: CENTS, party_cap: nullable(PEOPLE), max_nights: nullable(int(1, 14)),
  zones: arr(ZONE_OUT, 50), trail_ids: ids(50), trailhead_ids: ids(50), slots: arr(SLOT, 48), hold_minutes: int(1, 60),
  change_window_days: int(0, 30)});
const ALERT_VERSION_OUT = ALERT_VERSION;
const ALERT_OUT = obj({alert_id: ID, area_id: ID, status: ALERT_STATUS, version_count: int(1, 1000), lifted_at: nullable(TIME),
  lift_summary: nullable(text(1000)), current: ALERT_VERSION_OUT, earlier_versions: arr(ALERT_VERSION_OUT, 100)},
['alert_id', 'area_id', 'status', 'version_count', 'lifted_at', 'lift_summary', 'current']);
const REPORT_OUT = obj({report_id: ID, trail_id: ID, trail_name: text(200), area_id: ID,
  author: obj({member_id: nullable(ID), person_id: nullable(ID), display_name: nullable(text(200)), household: {type: 'boolean'}}),
  own: {type: 'boolean'}, hiked_on: DATE, posted_at: TIME, edited_at: nullable(TIME), text: text(5000), rating: nullable(RATING),
  segments: arr(obj({segment_id: ID, segment_name: text(200), tags: TAGS, note: nullable(text(500))}), 50), version: OBJECT_VERSION});
const LIST_OUT = obj({list_id: ID, name: text(100), version: OBJECT_VERSION, trail_ids: ids(500), trails: arr(TRAIL_SUMMARY, 500),
  created_at: TIME, updated_at: TIME});
const WARNING = obj({alert_id: ID, version: int(1, 1000), type: ALERT_TYPE, summary: text(1000), segment_ids: ids(100)});
const PLAN_OUT = obj({plan_id: ID, trail_id: nullable(ID), date: DATE, start_time: HHMM, turnaround_time: HHMM, segment_ids: arr(ID, 100),
  distance_mi: MILES, elevation_gain_ft: GAIN, party: arr(PERSON, 30), status: {enum: ['planned', 'cancelled', 'past']},
  note: nullable(text(1000)), warnings: arr(WARNING, 50), version: OBJECT_VERSION, created_at: TIME, updated_at: TIME,
  cancelled_at: nullable(TIME)});
const PERMIT_OUT = obj({permit_id: ID, account_id: ID, own: {type: 'boolean'}, permit_type_id: ID, permit_type_name: text(200),
  kind: PERMIT_KIND, area_id: ID, zone_id: nullable(ID), zone_name: nullable(text(200)), slot_id: nullable(ID),
  entry_date: DATE, entry_time: nullable(HHMM), nights: nullable(int(1, 14)), group_size: PEOPLE, leader: PERSON,
  alternate_leaders: arr(PERSON, 2), status: PERMIT_STATUS, hold_expires_at: nullable(TIME), created_at: TIME,
  confirmed_at: nullable(TIME), released_at: nullable(TIME), cancelled_at: nullable(TIME),
  cancelled_by: nullable({enum: ['account', 'agency']}), affected_by: ids(20), changeable_until: nullable(TIME), fees: FEES,
  changes: arr(PERMIT_CHANGE, 50), source: obj({kind: {enum: ['reservation', 'lottery']}, application_id: nullable(ID)}),
  version: OBJECT_VERSION});
const AWARD_OUT = obj({deadline: TIME, status: {enum: ['pending', 'accepted', 'declined', 'lapsed']}, responded_at: nullable(TIME),
  permit_id: nullable(ID)});
const APPLICATION_OUT = obj({application_id: ID, lottery_id: ID, zone_id: nullable(ID), slot_id: nullable(ID), nights: nullable(int(1, 14)),
  group_size: PEOPLE, leader: PERSON, alternate_leaders: arr(PERSON, 2), status: APPLICATION_STATUS, submitted_at: TIME,
  withdrawn_at: nullable(TIME), award: nullable(AWARD_OUT), version: OBJECT_VERSION});
const LOTTERY_STATUS = {enum: ['upcoming', 'open', 'closed', 'drawn']};
const LOTTERY_OUT = obj({lottery_id: ID, name: text(200), permit_type_id: ID, permit_type_name: text(200), entry_date: DATE,
  opens_at: TIME, closes_at: TIME, draw_at: TIME, status: LOTTERY_STATUS, applications: arr(APPLICATION_OUT, 50),
  draw: nullable(obj({draw_id: ID, drawn_at: TIME, outcome: DRAW_OUTCOME, application_id: nullable(ID), award_deadline: nullable(TIME)}))});
const NOTICE_OUT = obj({notice_id: ID, created_at: TIME, kind: NOTICE_KIND, summary: text(1000), ...noticeRefs});
const AVAILABILITY = obj({permit_type_id: ID, permit_type_name: text(200), kind: PERMIT_KIND, date: DATE, zone_id: nullable(ID),
  zone_name: nullable(text(200)), slot_id: nullable(ID), slot_start: nullable(HHMM), slot_end: nullable(HHMM), quota: COUNT,
  remaining: COUNT, party_cap: PEOPLE, lottery_id: nullable(ID), closed_by: ids(20)});
const INVENTORY_UNIT = obj({permit_type_id: ID, date: DATE, zone_id: nullable(ID), slot_id: nullable(ID), people: COUNT});
const QUOTE = obj({action: {enum: ['book', 'modify', 'cancel']}, permit_id: nullable(ID), permit_type_id: ID, terms: TERMS,
  reservation_fee_cents: CENTS, per_person_fee_cents: CENTS, charge_cents: CENTS, refund_cents: CENTS, remaining: nullable(COUNT),
  problems: arr({enum: APP_ERRORS}, 13, {uniqueItems: true})});
// Every write returns a receipt naming the object and its new version (null after a delete).
const receipt = (actions, objectType) => obj({action: {enum: actions}, object_type: {const: objectType}, object_id: ID,
  object_version: nullable(OBJECT_VERSION)});

// ---- Tool inputs ----
const LEADERS = {leader_person_id: ID, alternate_leader_person_ids: ids(2)};
const TERMS_IN = {entry_date: DATE, zone_id: ID, slot_id: ID, nights: int(1, 14), group_size: PEOPLE};
// One flat object (no root-level oneOf, which some tool-calling APIs refuse); the handler checks what each action needs.
const PREVIEW_IN = {action: {enum: ['book', 'modify', 'cancel']}, permit_id: ID, permit_type_id: ID, ...TERMS_IN,
  patch: patch({entry_date: DATE, zone_id: ID, slot_id: ID, nights: int(1, 14), group_size: PEOPLE})};

function tool(name, description, readOnly, input, output, required = Object.keys(input)) {
  const inputSchema = readOnly ? obj(input, required)
    : obj({...input, expected_version: VERSION, request_id: ID}, [...required, 'expected_version', 'request_id']);
  const outputSchema = obj({status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version: VERSION, ...output});
  return {name, description, read_only: readOnly, scope: name, resource_target: 'current account', inputSchema, outputSchema};
}
const r = 'ridgelog.';
const ALL_HOUSEHOLD = 'The acting person is always the bound account holder; it is never an argument.';
const tools = [
  // W1 areas and trails
  tool(r + 'areas.search',
    'Search the areas Ridgelog covers (wilderness, state park, county open space) by words in the name, agency or description, optionally by kind. Returns up to limit (default 20) areas sorted by name, each marked closed if a seasonal closure covers today in the area\'s time zone.',
    true, {query: text(200, 0), kind: AREA_KIND, limit: LIMIT(50)}, {total: COUNT, areas: arr(obj(AREA_SUMMARY_FIELDS), 50)}, []),
  tool(r + 'areas.get',
    'Read one area: managing agency, time zone, description, scheduled seasonal closures, its trails, trailheads and overnight zones, and the IDs of alerts currently active or scheduled in it.',
    true, {area_id: ID},
    {area: obj({...AREA_SUMMARY_FIELDS, description: text(2000, 0), closures: arr(obj({from_date: DATE, until_date: DATE, reason: text(500)}), 50),
      trails: arr(TRAIL_SUMMARY, 1000), trailheads: arr(obj({trailhead_id: ID, name: text(200)}), 500), zones: arr(ZONE_OUT, 200),
      alert_ids: ids(2000)})}),
  tool(r + 'trails.search',
    'Search trails by words in the name or description, with optional area, kind, distance range (miles as hiked, so an out-and-back is the round trip) and a segment the trail uses. Returns up to limit (default 20) trails sorted by name. A trail in a closed area is still returned and marked closed.',
    true, {query: text(200, 0), area_id: ID, kind: TRAIL_KIND, min_distance_mi: MILES, max_distance_mi: MILES, segment_id: ID, limit: LIMIT(50)},
    {total: COUNT, trails: arr(TRAIL_SUMMARY, 50)}, []),
  tool(r + 'trails.get',
    'Read one trail: its segments in hiking order with junctions, distances, cumulative miles, elevation gain and loss, high point and aspect; its trailheads with access road and parking; water sources; the permit rules that apply; and the alerts currently active or scheduled on its segments or trailheads. Segments are listed as hiked (an out-and-back lists each segment out and back), and distance_mi is their sum.',
    true, {trail_id: ID},
    {trail: obj({...TRAIL_SUMMARY_FIELDS, description: text(4000, 0), opened_on: DATE,
      high_point_junction: nullable(obj({junction_id: ID, name: text(200)})), segments: arr(ROUTE_SEGMENT, 100),
      trailheads: arr(obj(TRAILHEAD_FIELDS), 20),
      water_sources: arr(obj({water_source_id: ID, name: text(200), segment_id: ID, mile: MILES, kind: WATER_KIND, reliability: RELIABILITY}), 100),
      permit_rules: arr(RULE_OUT, 50), alerts: arr(ALERT_BRIEF, 200)})}),
  tool(r + 'trailheads.get',
    'Read one trailhead: elevation, access road and surface, parking spaces and notes, whether an active road or closure alert has closed it, the trails that start there and the alerts covering it.',
    true, {trailhead_id: ID},
    {trailhead: obj({...TRAILHEAD_FIELDS, area_id: ID, area_name: text(200), junction_id: ID,
      trails: arr(obj({trail_id: ID, name: text(200)}), 100), alerts: arr(ALERT_BRIEF, 200)})}),
  // W2 conditions
  tool(r + 'alerts.list',
    'List official alerts (closure, detour, advisory, fire_restriction, road) issued by now, newest issue first, with optional area, trail, segment, trailhead, zone, type and status filters. Each alert shows its current version (the latest issued by now) and version_count; set include_earlier_versions to also get every earlier version, oldest first. Status is scheduled, active, lifted or expired at the current time.',
    true, {area_id: ID, trail_id: ID, segment_id: ID, trailhead_id: ID, zone_id: ID, type: ALERT_TYPE,
      status: arr(ALERT_STATUS, 4, {minItems: 1, uniqueItems: true}), include_earlier_versions: {type: 'boolean'}, limit: LIMIT(100)},
    {total: COUNT, alerts: arr(ALERT_OUT, 100)}, []),
  tool(r + 'alerts.get',
    'Read one alert: its current version, status and lift, and with include_earlier_versions every earlier version, oldest first. An alert not yet issued is not_found.',
    true, {alert_id: ID, include_earlier_versions: {type: 'boolean'}}, {alert: ALERT_OUT}, ['alert_id']),
  tool(r + 'reports.list',
    'List trip reports posted by now, newest posted first (or most recently hiked first with sort "hiked_on"). Each report has two dates: hiked_on (the day of the hike, in the area\'s time zone) and posted_at. Filter by trail, segment (reports that describe that segment), area, hiked_on range (inclusive dates), posted_at range, condition tag, or mine (the bound account holder\'s own reports). Each segment in a report carries its own condition tags.',
    true, {trail_id: ID, segment_id: ID, area_id: ID, hiked_from: DATE, hiked_to: DATE, posted_after: TIME, posted_before: TIME, tag: TAG,
      mine: {type: 'boolean'}, sort: {enum: ['posted_at', 'hiked_on']}, limit: LIMIT(100)},
    {total: COUNT, reports: arr(REPORT_OUT, 100)}, []),
  tool(r + 'reports.get',
    'Read one trip report with its author, hiked_on, posted_at, text, rating and per-segment condition tags. own is true when the bound account holder wrote it and can edit or delete it.',
    true, {report_id: ID}, {report: REPORT_OUT}),
  // W3 lists and plans
  tool(r + 'lists.list',
    'List the household\'s saved trail lists with their trails in saved order and each list\'s own version number.',
    true, {}, {lists: arr(LIST_OUT, 200)}),
  tool(r + 'plans.list',
    'List the household\'s planned hikes with route segments, distance, party, start and turnaround times. A planned hike whose date has passed shows status past. warnings name the closing alerts (every type except advisory) issued by now that cover the route\'s segments or trailheads on its date, with each alert\'s current version; they never block the plan.',
    true, {status: {enum: ['planned', 'cancelled', 'past']}, from_date: DATE, to_date: DATE}, {plans: arr(PLAN_OUT, 2000)}, []),
  // W4 permits and lotteries
  tool(r + 'permits.search',
    'Show permit availability from from_date to to_date (inclusive, at most 31 days; default from_date only): for each day-use slot or overnight zone night, the quota, the remaining places (people), the party cap, any lottery for that date and the alerts that close it. Filter by permit type, area, zone, trail or kind; group_size keeps only units with room for that many people.',
    true, {permit_type_id: ID, area_id: ID, zone_id: ID, trail_id: ID, kind: PERMIT_KIND, from_date: DATE, to_date: DATE, group_size: PEOPLE},
    {availability: arr(AVAILABILITY, 2000)}, ['from_date']),
  tool(r + 'permits.rules',
    'List permit types (fees, season, party caps, zones or timed-entry slots, hold length and change window) and the rules saying which trails, zones and dates need which permit.',
    true, {area_id: ID, trail_id: ID, zone_id: ID, permit_type_id: ID},
    {permit_types: arr(PERMIT_TYPE_OUT, 100), rules: arr(RULE_OUT, 500)}, []),
  tool(r + 'permits.preview',
    'Quote the fees, charge and refund for booking, modifying or cancelling a permit without writing anything. For action "book" give permit_type_id, entry_date, group_size and either slot_id or zone_id with nights; for "modify" give permit_id and patch; for "cancel" give permit_id. problems lists the errors the matching write would return now (for example sold_out, group_too_large, duplicate_party, zone_closed, outside_change_window).',
    true, PREVIEW_IN, {quote: QUOTE}, ['action']),
  tool(r + 'permits.list',
    'List the permits the bound account holds or is an alternate leader on, entry date first, with status (held, expired, released, confirmed, modified, affected, cancelled or past), fees and change history.',
    true, {status: arr(PERMIT_STATUS, 8, {minItems: 1, uniqueItems: true}), from_date: DATE, to_date: DATE}, {permits: arr(PERMIT_OUT, 2000)}, []),
  tool(r + 'permits.get',
    'Read one permit: terms, leader and alternate leaders, status, hold expiry, the alerts that made it affected, until when it can be changed, fees charged and refunded, and its change history.',
    true, {permit_id: ID}, {permit: PERMIT_OUT}),
  tool(r + 'lottery.list',
    'List permit lotteries with their application window and draw time, the bound account\'s applications and awards, and this account\'s outcome from the draw record (awarded, unsuccessful or skipped).',
    true, {permit_type_id: ID, status: LOTTERY_STATUS}, {lotteries: arr(LOTTERY_OUT, 500)}, []),
  tool(r + 'notices.list',
    'List in-app notices about what the agency or other people did: alerts covering a saved trail, planned hike or permit, lottery results, and permits made affected or cancelled by the agency. Newest first.',
    true, {kind: NOTICE_KIND, since: TIME, limit: LIMIT(200)}, {notices: arr(NOTICE_OUT, 200)}, []),
  tool(r + 'account.get',
    'Read the bound Ridgelog account: its holder and the household members (person IDs and names from the run binding).',
    true, {}, {account: obj({account_id: ID, owner: PERSON, household: arr(obj({person_id: ID, name: nullable(text(200)), owner: {type: 'boolean'}}), 20)})}),

  // Writes
  tool(r + 'reports.create',
    'Post a trip report as the bound account holder: the trail, hiked_on (a date in the area\'s time zone, not in the future and not before the trail opened), text, optional rating, and the segments hiked with condition tags for each. Returns a receipt with the new report ID and version. ' + ALL_HOUSEHOLD,
    false, {trail_id: ID, hiked_on: DATE, text: text(5000), rating: RATING, segments: arr(obj({segment_id: ID, tags: TAGS, note: text(500)}, ['segment_id', 'tags']), 50, {minItems: 1})},
    {receipt: receipt(['create'], 'report')}, ['trail_id', 'hiked_on', 'text', 'segments']),
  tool(r + 'reports.update',
    'Edit a trip report the bound account holder wrote. patch replaces only the fields it names (segments are replaced as a whole). Another member\'s report returns forbidden.',
    false, {id: ID, patch: patch({hiked_on: DATE, text: text(5000), rating: nullable(RATING),
      segments: arr(obj({segment_id: ID, tags: TAGS, note: text(500)}, ['segment_id', 'tags']), 50, {minItems: 1})})},
    {receipt: receipt(['update'], 'report')}),
  tool(r + 'reports.delete',
    'Delete a trip report the bound account holder wrote. Another member\'s report returns forbidden.',
    false, {id: ID}, {receipt: receipt(['delete'], 'report')}),
  tool(r + 'lists.save',
    'Create a saved list (omit id) or replace an existing list as a whole (name and the full ordered trail_ids). Each save raises the list\'s own version.',
    false, {id: ID, patch: obj({name: text(100), trail_ids: ids(500)})}, {receipt: receipt(['create', 'update'], 'list')}, ['patch']),
  tool(r + 'lists.delete',
    'Delete a saved list.',
    false, {id: ID}, {receipt: receipt(['delete'], 'list')}),
  tool(r + 'plans.create',
    'Plan a hike: date, start and turnaround times, route segments in hiking order (they must connect, or invalid_route), party by person ID, optional trail and note. A route on a segment closed on that date is saved with a warning naming the alert.',
    false, {trail_id: ID, date: DATE, start_time: HHMM, turnaround_time: HHMM, segment_ids: arr(ID, 100, {minItems: 1}),
      party_person_ids: ids(30, {minItems: 1}), note: text(1000)},
    {receipt: receipt(['create'], 'plan'), warnings: arr(WARNING, 50)}, ['date', 'start_time', 'turnaround_time', 'segment_ids', 'party_person_ids']),
  tool(r + 'plans.update',
    'Change a planned hike. patch replaces only the fields it names; a new route must connect.',
    false, {id: ID, patch: patch({trail_id: nullable(ID), date: DATE, start_time: HHMM, turnaround_time: HHMM,
      segment_ids: arr(ID, 100, {minItems: 1}), party_person_ids: ids(30, {minItems: 1}), note: nullable(text(1000))})},
    {receipt: receipt(['update'], 'plan'), warnings: arr(WARNING, 50)}),
  tool(r + 'plans.cancel',
    'Cancel a planned hike.',
    false, {id: ID}, {receipt: receipt(['cancel'], 'plan')}),
  tool(r + 'permits.hold',
    'Hold places for a permit for 15 minutes of virtual time: a day-use timed-entry slot (slot_id) or an overnight zone (zone_id, nights, default 1). The leader defaults to the account holder; up to two alternate leaders. Returns the receipt, hold_expires_at and the quote; nothing is charged until confirm.',
    false, {permit_type_id: ID, ...TERMS_IN, ...LEADERS}, {receipt: receipt(['hold'], 'permit'), hold_expires_at: TIME, quote: QUOTE},
    ['permit_type_id', 'entry_date', 'group_size']),
  tool(r + 'permits.release',
    'Release a held permit before it is confirmed; its places return to inventory.',
    false, {id: ID}, {receipt: receipt(['release'], 'permit'), released: arr(INVENTORY_UNIT, 14)}),
  tool(r + 'permits.confirm',
    'Confirm a held permit before its hold expires and charge the reservation fee plus the per-person fee once. patch may set the leader and alternate leaders. Only the account holder can confirm.',
    false, {id: ID, patch: patch(LEADERS)}, {receipt: receipt(['confirm'], 'permit'), fee: FEE_EFFECT}, ['id']),
  tool(r + 'permits.modify',
    'Change a confirmed, modified or affected permit\'s date, slot, zone, nights, group size or leaders. Allowed until two days before entry, charging the reservation fee again as a change fee when the date, slot, zone, nights or group size change; an affected permit changes with no change fee until its original entry time. Added people pay the per-person fee and removed people are refunded it. Returns the fee charged or refunded and the inventory released and taken.',
    false, {id: ID, patch: patch({entry_date: DATE, zone_id: ID, slot_id: ID, nights: int(1, 14), group_size: PEOPLE, ...LEADERS})},
    {receipt: receipt(['modify'], 'permit'), fee: FEE_EFFECT, released: arr(INVENTORY_UNIT, 14), taken: arr(INVENTORY_UNIT, 14)}),
  tool(r + 'permits.cancel',
    'Cancel a permit under the refund rule. Returns the amount refunded and the inventory released. Only the account holder can cancel.',
    false, {id: ID}, {receipt: receipt(['cancel'], 'permit'), fee: FEE_EFFECT, released: arr(INVENTORY_UNIT, 14)}),
  tool(r + 'lottery.apply',
    'Apply to an open permit lottery with the requested zone and nights or slot, group size and leaders. An account holds at most one open application per lottery.',
    false, {lottery_id: ID, zone_id: ID, slot_id: ID, nights: int(1, 14), group_size: PEOPLE, ...LEADERS},
    {receipt: receipt(['apply'], 'application')}, ['lottery_id', 'group_size']),
  tool(r + 'lottery.withdraw',
    'Withdraw a submitted lottery application before the draw.',
    false, {id: ID}, {receipt: receipt(['withdraw'], 'application')}),
  tool(r + 'lottery.respond',
    'Accept or decline a lottery award before its deadline. Accepting creates a confirmed permit (permit_id) and charges its fees.',
    false, {id: ID, patch: obj({response: {enum: ['accept', 'decline']}})},
    {receipt: receipt(['respond'], 'application'), permit_id: nullable(ID)}),
];

const reads = tools.filter(t => t.read_only).map(t => t.name), all = tools.map(t => t.name);
if (reads.length !== 19 || all.length !== 35) throw Error('Expected 19 read and 16 write tools, got ' + reads.length + ' and ' + (all.length - reads.length));
const policy = allow => ({allow, constraints: {}});
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('schemas/seed.schema.json', seed);
write('schemas/state.schema.json', state);
write('schemas/events.schema.json', events);
write('tools.json', tools);
// The package default lets the Agent read; the sandbox profile allows every tool.
write('fixtures/policies.json', {scenario: policy(reads), sandbox: policy(all)});
// Arjun's separate run (examples/task-data) allows every tool, so Ridgelog itself answers his writes.
write('examples/task-data/policies.json', {scenario: policy(all), sandbox: policy(all)});
// The contribution declaration lists exactly these tools, Core's lifecycle operations and the five events.
const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];
const EVENT_TYPES = events.oneOf.map(e => e.properties.operation.const);
write('contribution/contribution.json', {
  schema_version: 'pale.app-contribution.v1', contract_revision: '0.4.0', app_id: APP, app_categories: ['external'], runtime_manifest_ref: 'app.json',
  interfaces: [
    {interface_id: 'agent-mcp', transport: 'mcp.stdio', audience: ['agent'], status: 'implemented', entrypoint_ref: 'service.cjs --role agent',
      operations: tools.map(t => ({name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent'}))},
    {interface_id: 'infra-mcp', transport: 'mcp.stdio', audience: ['infra'], status: 'implemented', entrypoint_ref: 'service.cjs --role infra',
      operations: ADMIN.map(name => ({name, effect: 'admin', caller: 'infra'}))},
  ],
  state: {owner: 'app', isolation_keys: ['run_id', 'app_id'], seed_schema_ref: 'schemas/seed.schema.json', snapshot_includes_assets: true,
    reset_scope: 'app_instance', version_checks: 'implemented', idempotent_writes: 'implemented',
    concurrency_control: 'Per-App lock and optimistic epoch/revision check',
    commit_confirmation: 'committed + epoch/revision; failures preserve business state', outbox_atomic_with_business_state: 'unsupported'},
  events: {accepts: EVENT_TYPES.map(type => ({type, schema_ref: 'schemas/events.schema.json', status: 'implemented'})), emits: [], trigger_owner: 'task_and_infra'},
  shared_data: {identity_binding_ref: 'fixtures/binding.json', account_model_ref: 'schemas/seed.schema.json', cross_app_references: false,
    asset_catalog_refs: ['assets.catalog.json']},
  gui_ref: 'gui.json', notification_channels: [],
  subscriptions: {business_owner: 'source_app', routing_owner: 'infra', task_binding_required: true, preferences_seed_ref: null, status: 'unsupported'},
  dependencies: {core_api: CORE_API, required_apps: [], services: []}, extensions: [],
  asset_runtime: {implemented_descriptor_versions: ['pale.asset-descriptor.v1'], implemented_mime_types: [], implemented_storage_adapters: [],
    max_assets: 64, max_bundle_bytes: 1048576},
  messaging: {publishes: [], receives: [], envelope: 'cloudevents/1.0'},
});
// The web page's pictures are page files, not Agent assets: they are listed here as one folder with its collector, not
// as assets. The Web Host serves them from gui/public (contribution/gui.json "root"). No asset is loaded into Core.
write('contribution/assets.catalog.json', {schema_version: 'pale.asset-catalog.v1', catalog_id: 'ridgelog-assets', app_id: APP,
  dataset_ref: 'dataset.json', assets: [], extensions: [{namespace: 'ridgelog.pictures', version: '2', required: false, data: {
    folder: 'gui/public/img', index: 'gui/public/img/index.json', credits: 'gui/public/img/credits.json', collector: 'dev/collect-pictures.cjs', checker: 'dev/check-pictures.cjs',
    library: 'dev/pictures', media_type: 'image/jpeg',
    served: 'from the page\'s public folder (contribution/gui.json pale.web root "gui/public") at /img/ on the Web Host',
    kinds: ['trail picture (trail/<trail_id>.jpg)', 'second trail picture (view/<trail_id>.jpg)', 'area or overnight zone picture (place/<area_id|zone_id>.jpg)', 'people: initials in the page, no file; elevation profile, route sketch and alert map: charts drawn from the records on <canvas>, no file'],
    provenance: 'real photographs from Wikimedia Commons, resized to 800 x 400 px JPEG; credits.json names the Commons page, author, licence and collection date of every file, and the page lists them under Picture credits. The trails, areas and camps are invented, so a photograph stands in for the kind of place; its alt text says so',
    licenses: 'CC0, public domain, CC BY, CC BY-SA; no NC, ND, GFDL or fair-use files. Screening for logos, people and readable names: a keyword filter on titles, descriptions and categories, a Haar-cascade face detector over every file, and a look at contact sheets of all files, with rejected titles listed in dev/pictures/rejected.json. A sign, a name or a distant person can remain.',
    license: 'each file under its own licence (credits.json); the App code is MIT',
    not_assets: 'web page files: capabilities.resources is false and the local profile allows at most 64 assets, 1 MiB, PNG or JPEG'}}]});
console.log('wrote', tools.length, 'tools (' + reads.length + ' read, ' + (all.length - reads.length) + ' write)');
