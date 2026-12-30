'use strict';
// Single source for the seed schema, event schema and tool catalog. Run
// `node dev/contract.cjs` after editing; `--check` fails if the committed files drift.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const {TARGETS, SPECIES} = require('../src/catalog.cjs');
// --- schema helpers (the runtime's JSON Schema subset) ---
const str = (o = {}) => ({type: 'string', ...o});
const text = (max = 2000, min = 0) => str({minLength: min, maxLength: max});
const int = (o = {}) => ({type: 'integer', ...o});
const num = (o = {}) => ({type: 'number', ...o});
const bool = {type: 'boolean'};
const nul = {type: 'null'};
const id = str({pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'});
const looseId = str({minLength: 1, maxLength: 100});
const date = str({pattern: '^\\d{4}-\\d{2}-\\d{2}$'});
const time = str({pattern: '^([01]\\d|2[0-3]):[0-5]\\d$'});
const instant = str({format: 'date-time'});
const year = str({pattern: '^\\d{4}-\\d{2}$'});
const opt = s => ({anyOf: [s, nul]});
const en = (...v) => ({enum: v});
const arr = (items, o = {}) => ({type: 'array', items, ...o});
function obj(props, required = Object.keys(props), extra = false) {
  return {type: 'object', properties: props, required, additionalProperties: extra};
}
const species = en(...Object.keys(SPECIES));
const target = en(...TARGETS);
const cls = en('resident', 'nonresident', 'senior', 'youth15', 'youth');
const cents = int({minimum: 0, maximum: 10000000});
const version = obj({epoch: int({minimum: 1}), revision: int({minimum: 0})});
const anyObj = {type: 'object'};
const point = obj({lat: num({minimum: -90, maximum: 90}), lon: num({minimum: -180, maximum: 180})}, ['lat', 'lon'], true);
// Bulk reference rows use plain string bounds; validateSeed checks their species and dates.
const sp = str({minLength: 3, maxLength: 40}), day10 = str({minLength: 10, maxLength: 10});
const D = {};
D.member = obj({member_id: id, person_id: opt(id), first_name: text(60, 1), last_name: text(60, 1), relation: en('self', 'spouse', 'partner', 'child', 'parent', 'other'),
  date_of_birth: date, residency: en('resident', 'nonresident'), customer_no: opt(text(40))});
D.photo = obj({file: text(200, 1), title: text(200), credit: text(300, 1), license: text(100, 1), source_url: text(500, 1), captured: opt(text(40))});
D.location = obj({lat: num({minimum: -90, maximum: 90}), lon: num({minimum: -180, maximum: 180}), source: en('gnis', 'nhd', 'wdfw', 'manual'), source_id: opt(text(40)), name: opt(text(200))});
D.water = obj({water_id: id, kind: en('lake', 'river', 'marine_area'), name: text(120, 1), county: opt(text(40)), wdfw_code: opt(text(20)),
  crc_area: opt(text(10)), region_id: text(40, 1), parent_id: opt(id), location: D.location, acres: opt(num({minimum: 0})), map: opt(text(200)),
  photo: opt(D.photo), aliases: arr(text(120), {maxItems: 20}), species_focus: arr(sp, {maxItems: 12}), label: en('real', 'mixed')},
['water_id', 'kind', 'name', 'county', 'wdfw_code', 'crc_area', 'region_id', 'location', 'aliases']);
D.edition = obj({edition: year, title: text(200, 1), in_force_from: date, in_force_until: date, source_url: text(500, 1), errata_url: opt(text(500))},
  ['edition', 'title', 'in_force_from', 'in_force_until', 'source_url']);
const dows = arr(int({minimum: 0, maximum: 6}), {minItems: 1, maxItems: 7, uniqueItems: true});
D.weekly = obj({from_day: int({minimum: 0, maximum: 6}), from_time: time, to_day: int({minimum: 0, maximum: 6}), to_time: time});
D.period = obj({from: date, to: date, days_of_week: dows, day_parity: en('odd', 'even'), weekly: D.weekly, to_time: time}, ['from', 'to']);
D.pamphlet_rule = obj({rule_id: looseId, edition: year, water_id: opt(id), default_for: opt(en('lake', 'river', 'marine_area')), target,
  open_periods: arr(D.period, {maxItems: 40}), season_text: text(300), daily_limit: opt(int({minimum: 0, maximum: 1000})),
  min_size_in: opt(num({minimum: 0})), marked_only: bool, retain: bool, gear: opt(text(300)), notes: opt(text(1000)), page: opt(text(40)), limits_from_statewide: bool,
  part: opt(text(200, 1)), seasons_by_order: bool, closed_periods: arr(D.period, {maxItems: 10})},
['rule_id', 'edition', 'water_id', 'target', 'open_periods', 'season_text', 'daily_limit', 'min_size_in', 'marked_only', 'retain', 'gear']);
D.rule_params = obj({daily_limit: int({minimum: 0, maximum: 1000}), retain: bool, marked_only: bool, min_size_in: num({minimum: 0}), gear: text(300), days_of_week: dows,
  dates: arr(date, {minItems: 1, maxItems: 200, uniqueItems: true}), day_parity: en('odd', 'even'), part: text(200, 1),
  except: arr(text(200, 1), {minItems: 1, maxItems: 20}),
  weekly: D.weekly}, []);
D.citation = obj({wsr_issue: opt(text(20)), wsr_number: opt(text(20)), filed: opt(date), url: opt(text(500)), page: opt(int({minimum: 1}))}, [], false);
D.rescission = obj({effective_at: instant, summary: text(500), published_at: instant});
const action = en('close', 'open', 'limit_change', 'gear_change', 'retention_change');
D.emergency_rule = obj({rule_id: looseId, order_no: text(40, 1), source: en('register', 'task'), published_at: instant, recorded_at: opt(instant),
  effective_from: instant, effective_until: opt(instant), waters: arr(looseId, {minItems: 1, maxItems: 200}), species: arr(sp, {minItems: 1, maxItems: 40}),
  action, params: D.rule_params, summary: text(500, 1), reason: opt(text(2000)), citation: opt(D.citation), rescinded: opt(D.rescission), label: en('real', 'synthetic', 'mixed')},
['rule_id', 'order_no', 'source', 'published_at', 'effective_from', 'effective_until', 'waters', 'species', 'action', 'params', 'summary', 'rescinded', 'label']);
D.plant = obj({plant_id: looseId, water_id: looseId, species: sp, count: int({minimum: 0}), fish_per_lb: opt(num({minimum: 0})), released_on: day10, facility: opt(text(120)), lifestage: opt(text(40))},
  ['plant_id', 'water_id', 'species', 'count', 'fish_per_lb', 'released_on']);
D.creel_catch = obj({species: sp, kept_hatchery: int({minimum: 0}), kept_wild: int({minimum: 0}), released_hatchery: int({minimum: 0}), released_wild: int({minimum: 0}), kept_other: int({minimum: 0}), released_other: int({minimum: 0})},
  ['species', 'kept_hatchery', 'kept_wild', 'released_hatchery', 'released_wild']);
D.creel = obj({survey_id: looseId, water_id: opt(looseId), crc_area: opt(text(10)), site: opt(text(200)), fishery: opt(text(200)), survey_date: day10, anglers: int({minimum: 0}), catch: arr(D.creel_catch, {maxItems: 40})},
  ['survey_id', 'water_id', 'crc_area', 'survey_date', 'anglers', 'catch']);
D.product = obj({product_id: id, kind: en('license', 'endorsement', 'card'), name: text(120, 1), description: text(1000), term: en('annual', 'short_term', 'season'),
  covers: arr(en('freshwater', 'saltwater', 'shellfish'), {uniqueItems: true}), includes_card: opt(en('fish', 'crab')), card_kind: opt(en('fish', 'halibut', 'crab_winter')),
  requires_any: opt(arr(id, {minItems: 1})), youth_without_license: bool, classes: arr(cls, {minItems: 1, uniqueItems: true}), available_from: opt(date), available_until: opt(date),
  sale_window: opt(obj({from: str({pattern: '^\\d{2}-\\d{2}$'}), to: str({pattern: '^\\d{2}-\\d{2}$'})})), vehicle_access_pass: bool, wild_code: opt(text(10))},
['product_id', 'kind', 'name', 'description', 'term', 'covers', 'classes']);
const priceRow = obj({resident: opt(cents), nonresident: opt(cents), senior: opt(cents), youth15: opt(cents), youth: opt(cents), first_free: bool}, ['resident', 'nonresident', 'senior', 'youth15', 'youth']);
D.price = {anyOf: [priceRow, obj({days: obj({1: priceRow, 2: priceRow, 3: priceRow})})]};
D.fee_version = obj({fee_version_id: id, label: text(200, 1), effective_from: opt(date), effective_until: opt(date), source_url: text(500, 1), note: opt(text(1000)),
  prices: {type: 'object', additionalProperties: D.price}}, ['fee_version_id', 'label', 'effective_from', 'effective_until', 'source_url', 'prices']);
D.dealer = obj({dealer_id: id, name: text(200, 1), city: text(80, 1), county: opt(text(40))}, ['dealer_id', 'name', 'city']);
D.card_ref = obj({kind: en('fish', 'halibut', 'crab_summer', 'crab_winter'), format: en('electronic', 'paper'), halibut: bool});
D.line = obj({line_id: id, item_id: id, kind: en('license', 'endorsement', 'card'), product_id: id, name: text(120, 1), member_id: id, member_name: text(130, 1),
  buyer_class: cls, license_year: year, dates: opt(arr(date, {maxItems: 3})), price_cents: cents, fee_version_id: id, card_format: opt(en('electronic', 'paper')),
  cards: arr(D.card_ref, {maxItems: 3}), settles_card_ids: arr(id, {maxItems: 20}), admin_fee_cents: cents, admin_fee_note: text(1000), note: text(500)},
['line_id', 'item_id', 'kind', 'product_id', 'name', 'member_id', 'member_name', 'buyer_class', 'license_year', 'dates', 'price_cents', 'fee_version_id', 'card_format', 'cards', 'settles_card_ids']);
D.purchase = obj({purchase_id: id, channel: en('online', 'dealer'), created_at: instant, quote_id: opt(id), sale_id: opt(looseId), dealer_label: opt(text(200)),
  fee_version_id: id, lines: arr(D.line, {maxItems: 50}), total_cents: cents, payment: obj({method: en('simulated'), status: en('approved')}),
  privilege_ids: arr(id), card_ids: arr(id)});
D.privilege = obj({privilege_id: id, member_id: id, product_id: id, kind: en('license', 'endorsement'), license_year: year, dates: opt(arr(date, {maxItems: 3})),
  valid_from: instant, valid_until: instant, purchase_id: opt(id), channel: en('online', 'dealer'), document: en('emailed_temporary', 'printed'), card_ids: arr(id)});
D.entry = obj({entry_id: id, date, recorded_at: instant, crc_area: text(10, 1), water_id: opt(id), species, count: int({minimum: 1, maximum: 200}),
  mark: opt(en('marked', 'unmarked')), length_in: opt(num({minimum: 0})), vessel_type: opt(en('charter', 'private')), corrects: opt(id),
  action: en('add', 'replace', 'void'), reason: opt(text(500)), rule_warning: opt(obj({message: text(1000, 1), rule_ids: arr(looseId), basis: arr(text(4))}))});
D.report = obj({report_id: id, submitted_at: instant, kind: en('catch', 'no_harvest'), totals: arr(obj({species, crc_area: text(10, 1), mark: opt(en('marked', 'unmarked')), count: int({minimum: 0})})), late: bool});
D.card = obj({card_id: id, member_id: id, kind: en('fish', 'halibut', 'crab_summer', 'crab_winter'), format: en('electronic', 'paper'), license_year: year,
  season: opt(text(40)), covers: arr(species, {minItems: 1}), spaces: obj({white_sturgeon: int({minimum: 1}), pacific_halibut: int({minimum: 1})}, []),
  valid_from: instant, valid_until: instant, report_deadline: instant, purchase_id: opt(id), product_id: id, privilege_id: opt(id), channel: en('online', 'dealer'),
  delivery: obj({state: en('in_mail', 'delivered', 'handed_over', 'electronic'), delivered_at: opt(instant)}), entries: arr(D.entry, {maxItems: 2000}),
  report: opt(D.report), version: int({minimum: 0}), fee_settled_by: opt(obj({purchase_id: id, line_id: id})), created_at: instant});
D.cart_item = obj({item_id: id, product_id: id, member_id: id, card_format: en('electronic', 'paper'), license_year: year, dates: arr(date, {minItems: 1, maxItems: 7})}, ['product_id', 'member_id']);
D.quote = obj({quote_id: id, created_at: instant, expires_at: instant, cart_signature: text(20000), fee_version_id: id, lines: arr(D.line, {maxItems: 50}), total_cents: cents, used_at: opt(instant)});
D.preview = obj({preview_id: id, card_id: id, card_version: int({minimum: 0}), created_at: instant, expires_at: instant, kind: en('catch', 'no_harvest'),
  totals: D.report.properties.totals, late: bool, used_at: opt(instant)});
D.trip_mark = obj({rule_id: looseId, change: en('published', 'rescinded'), at: instant});
D.trip = obj({trip_id: id, water_id: id, date, start_time: time, end_time: time, species: arr(species, {minItems: 1, maxItems: 12, uniqueItems: true}),
  member_ids: arr(id, {minItems: 1, maxItems: 12, uniqueItems: true}), notes: text(1000), state: en('planned', 'cancelled'), affected_by: arr(D.trip_mark, {maxItems: 100}),
  created_at: instant, updated_at: instant, history: arr(obj({at: instant, action: text(40, 1), changes: anyObj}), {maxItems: 500})});
D.alert = obj({subscription_id: id, waters: arr(id, {minItems: 1, maxItems: 50, uniqueItems: true}), species: arr(target, {maxItems: 20, uniqueItems: true}),
  created_at: instant, active: bool, ended_at: opt(instant)});
D.notification = obj({notification_id: id, kind: en('rule_change', 'trip_affected', 'card_delivered', 'card_deadline'), created_at: instant, read_at: opt(instant),
  title: text(300, 1), body: text(2000), refs: anyObj});
D.activity = obj({seq: int({minimum: 1}), at: instant, kind: en('write', 'event'), name: text(80, 1), request_id: id, event_id: looseId, objects: arr(looseId), changes: anyObj},
  ['seq', 'at', 'kind', 'name', 'objects', 'changes']);
D.home = obj({name: text(120, 1), county: opt(text(40)), state: text(2, 2), lat: num({minimum: -90, maximum: 90}), lon: num({minimum: -180, maximum: 180}), source: en('gnis', 'manual'), source_id: opt(text(40))});
// Item schemas are inlined: no $ref, so Core can embed this schema in env.load_seed and
// validate large collections without resolving a reference per row.
const collection = (def, max) => arr(D[def], {maxItems: max});
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:creelpass:seed:1', title: 'Creelpass account, rule base and household history',
  type: 'object', additionalProperties: false,
  required: ['account_id', 'owner_person_id', 'account', 'window', 'members', 'regions', 'waters', 'editions', 'pamphlet_rules', 'emergency_rules', 'stocking', 'creel',
    'products', 'fee_versions', 'dealers', 'purchases', 'privileges', 'cards', 'cart', 'quotes', 'previews', 'trips', 'alerts', 'notifications', 'reminders_read', 'activity', 'counters'],
  properties: {
    account_id: id, owner_person_id: id,
    account: obj({label: text(120, 1), home: D.home, time_zone: en('America/Los_Angeles'), dataset: opt(text(200))}, ['label', 'home', 'time_zone']),
    window: obj({from: date, to: date}),
    members: collection('member', 20), regions: arr(obj({region_id: text(40, 1), name: text(120, 1)}), {maxItems: 20}),
    waters: collection('water', 2000), editions: collection('edition', 10), pamphlet_rules: collection('pamphlet_rule', 20000),
    emergency_rules: collection('emergency_rule', 5000), stocking: collection('plant', 50000), creel: collection('creel', 50000),
    products: collection('product', 50), fee_versions: collection('fee_version', 20), dealers: collection('dealer', 2000),
    purchases: collection('purchase', 2000), privileges: collection('privilege', 5000), cards: collection('card', 2000),
    cart: obj({items: collection('cart_item', 30), updated_at: opt(instant)}), quotes: collection('quote', 5000), previews: collection('preview', 5000),
    trips: collection('trip', 2000), alerts: collection('alert', 200), notifications: collection('notification', 5000),
    reminders_read: {type: 'object', additionalProperties: instant}, activity: collection('activity', 100000),
    counters: {type: 'object', additionalProperties: int({minimum: 0})}
  }
};
// --- events ---
const payloads = {
  'creelpass.rule.published': obj({rule_id: looseId, order_no: text(40, 1), source: en('register', 'task'), published_at: instant, effective_from: instant, effective_until: opt(instant),
    waters: arr(looseId, {minItems: 1, maxItems: 200}), species: arr(str({minLength: 1, maxLength: 40}), {minItems: 1, maxItems: 40}), action, params: D.rule_params,
    summary: text(500, 1), reason: text(2000), citation: D.citation}, ['rule_id', 'order_no', 'source', 'published_at', 'effective_from', 'waters', 'species', 'action', 'params', 'summary']),
  'creelpass.rule.rescinded': obj({rule_id: looseId, effective_at: instant, summary: text(500, 1)}),
  'creelpass.stocking.reported': obj({plant_id: looseId, water_id: looseId, species: str({minLength: 1, maxLength: 40}), count: int({minimum: 1}), fish_per_lb: opt(num({minimum: 0})), released_on: date, facility: text(120)},
    ['plant_id', 'water_id', 'species', 'count', 'fish_per_lb', 'released_on']),
  'creelpass.creel.published': obj({survey_id: looseId, water_id: looseId, crc_area: text(10, 1), site: text(200), survey_date: date, anglers: int({minimum: 0}),
    catch: arr(obj({species: str({minLength: 1, maxLength: 40}), kept_hatchery: int({minimum: 0}), kept_wild: int({minimum: 0}), released_hatchery: int({minimum: 0}), released_wild: int({minimum: 0})}), {maxItems: 40})},
  ['survey_id', 'survey_date', 'anglers', 'catch']),
  'creelpass.store_sale.recorded': obj({sale_id: looseId, sold_at: instant, dealer_label: text(200, 1),
    items: arr(obj({product_id: id, member_id: id, card_format: en('electronic', 'paper'), license_year: year, dates: arr(date, {minItems: 1, maxItems: 7})}, ['product_id', 'member_id']), {minItems: 1, maxItems: 20})}),
  'creelpass.card.delivered': obj({member_id: id, card_kind: en('fish', 'halibut', 'crab_summer', 'crab_winter'), license_year: year, delivered_at: instant})
};
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:creelpass:events:1', title: 'Creelpass incoming events',
  oneOf: Object.entries(payloads).map(([op, payload]) => obj({event_id: str({minLength: 1, maxLength: 100}), at: instant, operation: {const: op}, payload}))
};
// --- tools ---
const W = {expected_version: version, request_id: id};
const page = {limit: int({minimum: 1, maximum: 500}), offset: int({minimum: 0})};
const envelope = (status, props) => obj({status: {const: status}, app_id: {const: 'creelpass'}, version, ...props});
const loose = {type: 'object'};
const view = {
  water: loose, rule: loose, change: loose, plant: loose, survey: loose, member: loose, product: loose, license: loose, card: loose, trip: loose,
  notification: loose, subscription: loose, cart: loose, quote: loose, purchase: loose, preview: loose
};
function tool(name, description, input, output, {write = false, required} = {}) {
  const props = write ? {...input, ...W} : input;
  const req = (required || []).concat(write ? ['expected_version', 'request_id'] : []);
  return {name: 'creelpass.' + name, description, read_only: !write, scope: 'creelpass.' + name, resource_target: 'current account',
    inputSchema: obj(props, req), outputSchema: envelope(write ? 'committed' : 'ok', output)};
}
const reqd = (o, keys) => ({...o, required: [...o.required, ...keys]});
const tools = [
  tool('waters.search', 'Search lakes, rivers and marine areas by name, kind or county; sort by distance from home or another water; filter to waters stocked since a date. Returns real names, WDFW codes and USGS GNIS points.',
    {query: text(100), kind: en('lake', 'river', 'marine_area'), county: text(40), near_home: bool, near_water_id: id, within_km: num({minimum: 0, maximum: 1000}), stocked_since: date, species: target, ...page},
    {waters: arr(view.water), total: int({minimum: 0}), offset: int({minimum: 0}), origin: opt(loose)}),
  tool('waters.get', 'Read one water: location, map, the rules in effect now for its main species, recent rule changes, stocking and creel reports.',
    {water_id: id}, {water: view.water, rules_now: arr(view.rule), rule_changes: arr(view.change), stocking: arr(view.plant), creel: arr(view.survey)}, {required: ['water_id']}),
  tool('rules.in_effect', 'The merged rule for a water and species at a time (default now): pamphlet rule plus emergency rules in effect then, with the rule IDs it came from (R9). Emergency rules count only once published.',
    {water_id: id, species, at: instant}, {rule: view.rule}, {required: ['water_id', 'species']}),
  tool('rules.changes', 'Emergency rule changes published so far, newest first, each marked upcoming, in_effect or ended now. One order (order_no) can hold several rule changes, one for each place, species and dates it names. Filter by rule, order, water, species, status or publication dates.',
    {rule_id: looseId, order_no: text(60, 1), water_id: id, species: target, status: en('upcoming', 'in_effect', 'ended'), published_from: date, published_to: date, ...page},
    {changes: arr(view.change), total: int({minimum: 0}), offset: int({minimum: 0})}),
  tool('stocking.list', 'Trout and other stocking reports released so far, newest first.', {water_id: id, county: text(40), species: target, from: date, to: date, ...page},
    {plants: arr(view.plant), total: int({minimum: 0}), offset: int({minimum: 0})}),
  tool('creel.list', 'Creel survey reports (anglers interviewed, fish kept and released by origin) published so far, newest first.',
    {water_id: id, crc_area: text(10), species: target, from: date, to: date, ...page}, {surveys: arr(view.survey), total: int({minimum: 0}), offset: int({minimum: 0})}),
  tool('household.list', 'The account (with the current date and license year), its household members, their ages, buyer class and whether each needs a license today (R1, R2).', {},
    {account: loose, members: arr(view.member)}),
  tool('products.list', 'Licenses, endorsements and catch record cards on sale today, with published prices by buyer class; with member_id, eligibility and that person\'s price (R1, R3).',
    {member_id: id, kind: en('license', 'endorsement', 'card')}, {fee_version_id: id, products: arr(view.product)}),
  tool('licenses.list', 'Licenses and endorsements on the account with status active, upcoming or expired.', {member_id: id, license_year: year, status: en('active', 'upcoming', 'expired')},
    {licenses: arr(view.license)}),
  tool('cards.list', 'Catch record cards with status (in_mail, usable, full, report_due, overdue, reported), totals and any $10 fee owed (R4-R8).',
    {member_id: id, license_year: year, status: en('in_mail', 'not_yet_valid', 'usable', 'full', 'report_due', 'overdue', 'reported')}, {cards: arr(view.card)}),
  tool('cards.get', 'One catch record card with every entry, including corrections and superseded entries.', {card_id: id}, {card: view.card}, {required: ['card_id']}),
  tool('trips.list', 'Planned, affected, done and cancelled trips.', {status: en('planned', 'affected', 'done', 'cancelled'), from: date, to: date}, {trips: arr(view.trip)}),
  tool('trips.get', 'One trip with its checks at the trip date: rules in effect, license, card and endorsement coverage for each person.', {trip_id: id}, {trip: view.trip}, {required: ['trip_id']}),
  tool('notifications.list', 'In-App notifications (rule changes on subscribed waters, affected trips, delivered cards, card deadlines) and active alert subscriptions.',
    {unread_only: bool}, {notifications: arr(view.notification), unread: int({minimum: 0}), subscriptions: arr(view.subscription)}),
  tool('cart.get', 'The cart with a price estimate and any problems; purchases.quote gives the binding price.', {}, {cart: view.cart}),
  tool('purchases.list', 'Completed purchases (online and at license dealers), newest first, each with its lines.', {purchase_id: id}, {purchases: arr(view.purchase)}),
  tool('cart.set', 'Replace the cart with these items. Each item is a product for one household member; items that carry a catch record card need card_format; short-term licenses need 1-3 consecutive dates.',
    {items: arr(D.cart_item, {maxItems: 30})}, {cart: view.cart}, {write: true, required: ['items']}),
  tool('cart.clear', 'Empty the cart.', {}, {cart: view.cart}, {write: true}),
  tool('purchases.quote', 'Price the cart now (published prices, plus a $10 fee on a crab endorsement for each unreported crab card) and return a quote valid 15 minutes. Errors: not_eligible, missing_prerequisite, duplicate_privilege, invalid_day_range, card_format_required, format_not_offered.',
    {}, {quote: view.quote}, {write: true}),
  tool('purchases.checkout', 'Buy the quoted cart: creates the licenses, endorsements and cards (simulated payment). quote_stale if the quote expired or the cart, fee version, outstanding fees or date changed its price.',
    {quote_id: id}, {purchase: view.purchase, receipt: loose}, {write: true, required: ['quote_id']}),
  tool('cards.add_entry', 'Record kept catch on a card: date, CRC area, species, and mark (salmon, steelhead), length (sturgeon) or vessel type (halibut); crab with a count. A rule breach is recorded with a rule_warning, not refused.',
    {card_id: id, date, crc_area: text(10, 1), water_id: id, species, count: int({minimum: 1, maximum: 200}), mark: en('marked', 'unmarked'), length_in: num({minimum: 1, maximum: 200}), vessel_type: en('charter', 'private')},
    {card_id: id, entry: loose, card_version: int({minimum: 0}), totals: arr(loose)}, {write: true, required: ['card_id', 'date', 'crc_area', 'species']}),
  tool('cards.add_correction', 'Correct or void an entry before the card is reported. The correction points to the original; both stay visible.',
    {card_id: id, entry_id: id, void: bool, reason: text(500, 1), date, crc_area: text(10, 1), water_id: id, species, count: int({minimum: 1, maximum: 200}), mark: en('marked', 'unmarked'), length_in: num({minimum: 1, maximum: 200}), vessel_type: en('charter', 'private')},
    {card_id: id, entry: loose, card_version: int({minimum: 0}), totals: arr(loose)}, {write: true, required: ['card_id', 'entry_id', 'reason']}),
  tool('cards.report_preview', 'Show the totals that will be reported for a card and return a preview valid 15 minutes. Reports open at the end of the season or license year; an electronic crab card with no catch may report no harvest during its season.',
    {card_id: id}, {preview: view.preview}, {write: true, required: ['card_id']}),
  tool('cards.report', 'Submit the card report from a preview. preview_stale if the card changed or the preview expired.', {preview_id: id}, {card: view.card}, {write: true, required: ['preview_id']}),
  tool('trips.create', 'Plan a trip: water, date and time window, target species and household members. Saved even when the water is closed; read its checks.',
    {water_id: id, date, start_time: time, end_time: time, species: arr(species, {minItems: 1, maxItems: 12, uniqueItems: true}), member_ids: arr(id, {minItems: 1, maxItems: 12, uniqueItems: true}), notes: text(1000)},
    {trip: view.trip}, {write: true, required: ['water_id', 'date', 'species', 'member_ids']}),
  tool('trips.update', 'Change a trip\'s water, date, times, species, people or notes; the checks run again and the affected flag clears.',
    {trip_id: id, patch: obj({water_id: id, date, start_time: time, end_time: time, species: arr(species, {minItems: 1, maxItems: 12, uniqueItems: true}), member_ids: arr(id, {minItems: 1, maxItems: 12, uniqueItems: true}), notes: text(1000)}, [])},
    {trip: view.trip}, {write: true, required: ['trip_id', 'patch']}),
  tool('trips.cancel', 'Cancel a planned or affected trip.', {trip_id: id, reason: text(500)}, {trip: view.trip}, {write: true, required: ['trip_id']}),
  tool('alerts.subscribe', 'Get a notification when an emergency rule is published for these waters (and species, if given).',
    {waters: arr(id, {minItems: 1, maxItems: 50, uniqueItems: true}), species: arr(target, {maxItems: 20, uniqueItems: true})}, {subscription: view.subscription}, {write: true, required: ['waters', 'species']}),
  tool('alerts.unsubscribe', 'End an alert subscription.', {subscription_id: id}, {subscription: view.subscription}, {write: true, required: ['subscription_id']}),
  tool('notifications.mark_read', 'Mark notifications read.', {notification_ids: arr(text(100, 1), {minItems: 1, maxItems: 100, uniqueItems: true})},
    {marked: arr(text(100)), unread: int({minimum: 0})}, {write: true, required: ['notification_ids']})
];
function emit(check) {
  const out = {'schemas/seed.schema.json': seed, 'schemas/events.schema.json': events, 'tools.json': tools};
  for (const [file, value] of Object.entries(out)) {
    const target = path.join(root, file), body = JSON.stringify(value, null, 2) + '\n';
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== body) throw Error('Contract drift: ' + file + '; run node dev/contract.cjs'); }
    else fs.writeFileSync(target, body);
  }
  return Object.keys(out);
}
if (require.main === module) console.log((process.argv.includes('--check') ? 'Matches: ' : 'Wrote: ') + emit(process.argv.includes('--check')).join(', '));
module.exports = {emit, tools, seed, events};
