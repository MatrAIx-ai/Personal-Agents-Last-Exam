'use strict';
// Single source of the Mochadillo record model, events and tool contracts. scripts/build.cjs renders
// schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json and
// app.json event_types. Shared pieces are plain JS objects, so the rendered files are fully expanded (no $ref, no $defs).
const APP = 'mochadillo';
const PREFIX = APP + '.';

// ---- building blocks (only the keywords of runtime/contracts/schema-validator.cjs) ----------------------------------
const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$'};
const STR = (max = 2000, min = 0) => ({type:'string', minLength:min, maxLength:max});
const TEXT = (max = 2000) => STR(max, 1);
const DATE = {type:'string', format:'date-time'};
const DAY = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const MMDD = {type:'string', pattern:'^[0-9]{2}-[0-9]{2}$'};
const MONTH = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}$'};
const HHMM = {type:'string', pattern:'^([01][0-9]|2[0-3]):[0-5][0-9]$'};
const LAST4 = {type:'string', pattern:'^[0-9]{4}$'};
const SHA = {type:'string', pattern:'^[a-f0-9]{64}$'};
const BOOL = {type:'boolean'};
const INT = (min, max) => Object.assign({type:'integer'}, min === undefined ? {} : {minimum:min}, max === undefined ? {} : {maximum:max});
const NUM = (min, max) => Object.assign({type:'number'}, min === undefined ? {} : {minimum:min}, max === undefined ? {} : {maximum:max});
const CENTS = INT(0);
const SIGNED = INT();
const ENUM = (...values) => ({enum:values});
const NULLABLE = schema => ({anyOf:[schema, {type:'null'}]});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const opt = properties => obj(properties, []);
const arr = (items, extra = {}) => Object.assign({type:'array', items}, extra);
const FREE = {type:'object'};
const VERSION = obj({epoch:INT(1), revision:INT(0)});

// ---- enumerations ------------------------------------------------------------------------------------------------------
const CATEGORIES = ['brewed', 'cold_brew', 'espresso', 'chai', 'tea', 'refresher', 'blended', 'bakery', 'breakfast', 'lunch', 'beans', 'snack'];
const SIZES = ['S', 'M', 'L', 'one'];
const TEMPERATURES = ['hot', 'iced', 'none'];
const OPTION_GROUPS = ['milk', 'shot', 'syrup', 'sauce', 'sweetness', 'temperature', 'ice', 'cold_foam', 'topping', 'food'];
const ALLERGENS = ['milk', 'egg', 'fish', 'crustacean_shellfish', 'tree_nuts', 'peanuts', 'wheat', 'soybeans', 'sesame'];
const MODES = ['in_store', 'drive_thru', 'curbside'];
const STORE_MODE_FILTER = [...MODES, 'on_arrival'];
const TIMING_KINDS = ['asap', 'scheduled', 'on_arrival'];
const ORDER_STATUSES = ['placed', 'accepted', 'preparing', 'ready', 'picked_up', 'cancelled', 'unclaimed'];
const CANCELLED_BY = ['customer', 'store', 'check_in_expired'];
const STORE_REASONS = ['item_sold_out', 'equipment', 'staffing', 'store_issue', 'other'];
const DISCOUNT_KINDS = ['reward', 'credit', 'birthday', 'offer'];
const ISSUES = ['missing', 'wrong_item', 'wrongly_made'];
const RESOLUTIONS = ['refund', 'credit'];
const LEDGER_KINDS = ['earned', 'bonus', 'redeemed', 'returned', 'reversed', 'expired', 'adjusted', 'deficit_repaid'];
const OFFER_KINDS = ['amount_off', 'percent_off', 'fixed_price', 'bonus_points'];
const OFFER_VALUE = {amount_off:'amount_cents', percent_off:'percent', fixed_price:'price_cents', bonus_points:'points'};
const OFFER_STATES = ['available', 'activated', 'used_up', 'expired'];
const CARD_STATUSES = ['active', 'reported_lost'];
const ORIGIN_KINDS = ['registered', 'replacement', 'egift'];
const TXN_KINDS = ['opening', 'order', 'refund', 'purchase', 'reload', 'auto_reload', 'auto_reload_failed', 'transfer_out', 'transfer_in', 'lost_out', 'lost_in', 'egift'];
const TXN_STATUSES = ['posted', 'declined'];
const EGIFT_STATUSES = ['pending', 'added'];
const CREDIT_STATUSES = ['available', 'used', 'expired'];
const PURCHASE_STATUSES = ['posted', 'declined'];
const PRESENTED_BY = ['user', 'other_person', 'unknown'];
const ACTORS = ['store', 'program', 'other_person', 'user', 'unknown'];
const RULES = ['kitchen_release', 'points_expiry', 'offer_expiry', 'credit_expiry'];
const TIER_KINDS = ['addon', 'classic', 'handcrafted', 'lunch_beans'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const CHANGE_KINDS = ['introduce', 'discontinue'];
const ADJUST_REASONS = ['goodwill', 'correction', 'promotion'];
const AVAILABILITY = ['available', 'sold_out', 'out_of_season', 'upcoming'];
const LINE_FLAGS = ['sold_out', 'out_of_season', 'discontinued'];
const SKIP_REASONS = ['discontinued_item', 'discontinued_option'];
const ROUTES = ['menu', 'item', 'cart', 'order', 'offers', 'gift_cards', 'history'];
// The four tags of the 16 sequential prefixes of DESIGN.md section 2 (event-named: eg, of, adj, isp).
const SEQUENCE_PREFIXES = ['ord', 'gc', 'so', 'cl', 'cr', 'rpt', 'lot', 'pts', 'txn', 'rfd', 'clo', 'cal', 'eg', 'of', 'adj', 'isp'];

// ---- acted_by and App history (DESIGN.md section 2 "Who acted") ----------------------------------------------------------
const ACTED_BY = {anyOf:[
  obj({via:{const:'tool'}, request_id:ID}),
  obj({via:{const:'event'}, event_id:ID, actor:ENUM(...ACTORS)}),
  obj({via:{const:'rule'}, rule:ENUM(...RULES), request_id:ID}),
  obj({via:{const:'rule'}, rule:ENUM(...RULES), event_id:NULLABLE(ID)})
]};
// detail is the one optional field of the record model (DESIGN.md "detail?"): an object of action facts, or null.
const HISTORY_ENTRY = obj({at:DATE, action:TEXT(60), acted_by:ACTED_BY, detail:NULLABLE(FREE)}, ['at', 'action', 'acted_by']);
const HISTORY = arr(HISTORY_ENTRY);

// ---- App state: program, stores, calendar, menu ---------------------------------------------------------------------------
const PAIR = arr(CENTS, {minItems:2, maxItems:2});
const TIER = obj({tier:INT(1), kind:ENUM(...TIER_KINDS), cap_cents:CENTS, categories:arr(ENUM(...CATEGORIES), {uniqueItems:true})});
const PROGRAM = obj({
  earn_cents_per_point:INT(1), tiers:arr(TIER, {minItems:1}),
  birthday:obj({cap_cents:CENTS, days:INT(1), member_days:INT(0), lookback_days:INT(1)}),
  card_cap_cents:CENTS, reload_cents:PAIR, auto_reload_threshold_cents:PAIR, auto_reload_amount_cents:PAIR, egift_cents:PAIR,
  report_hours:INT(1), credit_days:INT(1), cart_max_lines:INT(1), qty:PAIR, label_max:INT(1), saved_max:INT(1),
  asap_margin_min:INT(0), scheduled:obj({min_ahead_min:INT(0), max_ahead_hours:INT(1), window_min:INT(1)}), check_in_margin_min:INT(0),
  cross_contact_notice:TEXT(500)
});
const PROFILE = obj({person_id:ID, name:TEXT(120), email:TEXT(200), birthday:MMDD, member_since:DAY, home_store_id:ID, time_zone:TEXT(60)});
const STORED_CARD = obj({brand:TEXT(40), last4:LAST4, expires:MONTH, declines:BOOL});
const HOURS = obj({open:HHMM, close:HHMM});
const ADDRESS = obj({line1:TEXT(120), city:TEXT(80), region:TEXT(20), postal:TEXT(20)});
const WEEKLY = obj(Object.fromEntries(WEEKDAYS.map(d => [d, NULLABLE(HOURS)])));
const SOLD_OUT = obj({ref:ID, since:DATE, event_id:NULLABLE(ID), until:NULLABLE(DATE), until_event_id:NULLABLE(ID)});
const STORE = obj({store_id:ID, name:TEXT(80), address:ADDRESS, description:STR(2000), tax_bp:INT(0, 3000), lead_min:INT(0, 120), hold_min:INT(0, 240),
  modes:arr(ENUM(...MODES), {minItems:1, uniqueItems:true}), curbside_spots:INT(0, 50), on_arrival:BOOL, weekly:WEEKLY, weekly_source_id:NULLABLE(ID),
  sold_out:arr(SOLD_OUT), opened_on:DAY, history:HISTORY});
const CALENDAR_ENTRY = obj({entry_id:ID, store_id:NULLABLE(ID), date:DAY, hours:NULLABLE(HOURS), name:TEXT(120), note:NULLABLE(STR(1000)), source_id:NULLABLE(ID)});
const CLOSURE = obj({closure_id:ID, store_id:ID, from:DATE, until:DATE, reason:NULLABLE(STR(1000)), ended_at:NULLABLE(DATE), event_id:NULLABLE(ID)});
const SIZE_AMOUNTS = opt({S:NUM(0), M:NUM(0), L:NUM(0), one:NUM(0)});
const SIZE_PRICES = opt({S:CENTS, M:CENTS, L:CENTS, one:CENTS});
const RECIPE_ENTRY = obj({ingredient_id:ID, role:TEXT(40), amount:SIZE_AMOUNTS, removable:BOOL});
const GROUP = obj({group:ENUM(...OPTION_GROUPS), option_ids:arr(ID, {uniqueItems:true}), max:INT(1), default:NULLABLE(ID)});
const ITEM = obj({item_id:ID, name:TEXT(80), category:ENUM(...CATEGORIES), sizes:arr(ENUM(...SIZES), {minItems:1, uniqueItems:true}), temperature:ENUM(...TEMPERATURES),
  recipe:arr(RECIPE_ENTRY), groups:arr(GROUP), season_id:NULLABLE(ID), introduced_on:DAY, discontinued_on:NULLABLE(DAY), description:STR(2000)});
const OPTION = obj({option_id:ID, name:TEXT(80), group:ENUM(...OPTION_GROUPS), ingredient_id:NULLABLE(ID), amount:NULLABLE(SIZE_AMOUNTS), replaces_role:NULLABLE(TEXT(40)),
  max_qty:INT(1), season_id:NULLABLE(ID), introduced_on:DAY, discontinued_on:NULLABLE(DAY)});
const INGREDIENT = obj({ingredient_id:ID, name:TEXT(80), unit:ENUM('g', 'ml'), contains:arr(ENUM(...ALLERGENS), {uniqueItems:true}),
  may_contain:arr(ENUM(...ALLERGENS), {uniqueItems:true}), declared:BOOL, kcal_per_100:NULLABLE(NUM(0)), fdc_id:NULLABLE(INT(1)), source_id:NULLABLE(ID)});
const SEASON = obj({season_id:ID, name:TEXT(80), from:DAY, until:DAY});
const PRICE_SOURCE = obj({item_id:ID, size:ENUM(...SIZES), source_id:ID});
const PRICE_LIST = obj({price_list_id:ID, effective_on:DAY, items:{type:'object', additionalProperties:SIZE_PRICES}, options:{type:'object', additionalProperties:CENTS},
  sources:arr(PRICE_SOURCE)});
const CHANGE = obj({change_id:ID, effective_on:DAY, kind:ENUM(...CHANGE_KINDS), ref:ID, note:NULLABLE(STR(1000))});
const MENU = obj({categories:arr(obj({category:ENUM(...CATEGORIES), name:TEXT(80)})), items:arr(ITEM), options:arr(OPTION), ingredients:arr(INGREDIENT),
  seasons:arr(SEASON), price_lists:arr(PRICE_LIST, {minItems:1}), changes:arr(CHANGE)});

// ---- Account state ------------------------------------------------------------------------------------------------------
const BUILD_OPTION = obj({option_id:ID, qty:INT(1, 99)});
// A label is at most 24 characters, counted as JSON Schema counts them (UTF-16 units).
const LINE_LABELS = {label:NULLABLE(STR(24)), for_name:NULLABLE(STR(80)), person_ref:NULLABLE(ID)};
const BUILD = {item_id:ID, size:ENUM(...SIZES), options:arr(BUILD_OPTION), removed:arr(ID, {uniqueItems:true}), qty:INT(1, 5)};
const CART_LINE = obj({line_id:ID, ...BUILD, ...LINE_LABELS, added_at:DATE});
const CART = obj({lines:arr(CART_LINE), updated_at:NULLABLE(DATE), history:HISTORY});
const SAVED_LINE = obj({...BUILD, ...LINE_LABELS});
const SAVED = obj({saved_id:ID, name:TEXT(60), lines:arr(SAVED_LINE), store_id:NULLABLE(ID), mode:NULLABLE(ENUM(...MODES)), created_at:DATE, updated_at:DATE,
  deleted_at:NULLABLE(DATE), history:HISTORY});
// [lot_id, points] pairs: points are signed in the ledger and positive on a line's discount.lots.
const ALLOCATION = arr({anyOf:[ID, SIGNED]}, {minItems:2, maxItems:2});
const DISCOUNT = obj({kind:ENUM(...DISCOUNT_KINDS), ref:ID, cents:CENTS, lots:arr(ALLOCATION)});
const LINE_CANCELLATION = obj({by:ENUM(...CANCELLED_BY), reason:TEXT(200), at:DATE, event_id:NULLABLE(ID)});
const ORDER_LINE = obj({line_id:ID, ...BUILD, ...LINE_LABELS, unit_cents:CENTS, price_cents:CENTS, discount:NULLABLE(DISCOUNT), paid_cents:CENTS, tax_cents:CENTS,
  cancelled_qty:INT(0, 5), refunded_cents:CENTS, cancellation:NULLABLE(LINE_CANCELLATION)});
const TOTALS = obj({subtotal_cents:CENTS, discount_cents:CENTS, tax_cents:CENTS, total_cents:CENTS});
const TENDER = {anyOf:[obj({kind:{const:'stored_card'}, last4:LAST4}), obj({kind:{const:'gift_card'}, gift_card_id:ID})]};
const TIMING = obj({kind:ENUM(...TIMING_KINDS), window_start:NULLABLE(DATE), window_end:NULLABLE(DATE)});
const ORDER_CANCELLATION = obj({by:ENUM(...CANCELLED_BY), reason:TEXT(200), at:DATE, event_id:NULLABLE(ID), closure_until:NULLABLE(DATE)});
const REFUND_TO = obj({kind:ENUM('stored_card', 'gift_card'), gift_card_id:NULLABLE(ID)});
const REFUND = obj({refund_id:ID, at:DATE, line_ids:arr(ID, {minItems:1, uniqueItems:true}), cents:CENTS, tax_cents:CENTS, to:REFUND_TO, reason:TEXT(200), ref:NULLABLE(ID)});
const REPORT = obj({report_id:ID, line_id:ID, issue:ENUM(...ISSUES), resolution:ENUM(...RESOLUTIONS), note:NULLABLE(STR(1000)), at:DATE, refund_cents:CENTS, credit_id:NULLABLE(ID)});
const ORDER = obj({order_id:ID, placed_at:DATE, store_id:ID, mode:ENUM(...MODES), timing:TIMING, release_at:NULLABLE(DATE), check_in_by:NULLABLE(DATE),
  quoted_ready_at:NULLABLE(DATE), ready_at:NULLABLE(DATE), hold_until:NULLABLE(DATE), picked_up_at:NULLABLE(DATE), status:ENUM(...ORDER_STATUSES),
  price_list_id:ID, tax_bp:INT(0, 3000), lines:arr(ORDER_LINE, {minItems:1}), totals:TOTALS, tender:TENDER,
  points:obj({earned:INT(0), bonus:INT(0), lot_id:NULLABLE(ID), redeemed:arr(ALLOCATION), reversed:INT(0)}),
  offer:NULLABLE(obj({offer_id:ID, line_id:NULLABLE(ID), cents:CENTS, bonus:INT(0)})), check_in:NULLABLE(obj({at:DATE, mode:ENUM(...MODES), spot:NULLABLE(INT(1))})),
  pickup_code:NULLABLE({type:'string', pattern:'^[0-9]{4}$'}), cancellation:NULLABLE(ORDER_CANCELLATION), refunds:arr(REFUND), reports:arr(REPORT), history:HISTORY});
const CREDIT = obj({credit_id:ID, item_id:ID, size:ENUM(...SIZES), options:arr(BUILD_OPTION), from:obj({order_id:ID, line_id:ID, report_id:ID}), issued_at:DATE,
  expires_at:DATE, status:ENUM(...CREDIT_STATUSES), used_in:NULLABLE(obj({order_id:ID, line_id:ID}))});
const LOT = obj({lot_id:ID, posted_at:DATE, expires_at:DATE, points:INT(0), remaining:INT(0), ref:ID});
const LEDGER_ENTRY = obj({entry_id:ID, posted_at:DATE, kind:ENUM(...LEDGER_KINDS), points:SIGNED, ref:NULLABLE(ID), lots:arr(ALLOCATION)});
const OFFER_CONDITIONS = {item_ids:NULLABLE(arr(ID)), categories:NULLABLE(arr(ENUM(...CATEGORIES))), sizes:NULLABLE(arr(ENUM(...SIZES))), store_ids:NULLABLE(arr(ID)),
  hours:NULLABLE(obj({from:HHMM, to:HHMM}))};
const OFFER = obj({offer_id:ID, kind:ENUM(...OFFER_KINDS), amount_cents:NULLABLE(INT(1)), percent:NULLABLE(INT(1, 100)), price_cents:NULLABLE(CENTS), points:NULLABLE(INT(1)),
  ...OFFER_CONDITIONS, starts_at:DATE, expires_at:DATE, max_uses:INT(1), per_day_limit:NULLABLE(INT(1)), title:TEXT(120), description:STR(2000), issued_at:DATE,
  activated_at:NULLABLE(DATE), uses:arr(obj({order_id:ID, at:DATE})), history:HISTORY});
const AUTO_RELOAD = obj({enabled:BOOL, threshold_cents:CENTS, amount_cents:CENTS});
const GIFT_CARD = obj({gift_card_id:ID, last4:LAST4, nickname:STR(40), label:NULLABLE(STR(60)), status:ENUM(...CARD_STATUSES), balance_cents:CENTS,
  auto_reload:NULLABLE(AUTO_RELOAD), origin:obj({kind:ENUM(...ORIGIN_KINDS), ref:NULLABLE(ID)}), created_at:DATE, lost_at:NULLABLE(DATE), replaced_by:NULLABLE(ID), history:HISTORY});
const CARD_TXN = obj({txn_id:ID, gift_card_id:ID, at:DATE, kind:ENUM(...TXN_KINDS), cents:SIGNED, balance_after:CENTS, status:ENUM(...TXN_STATUSES), ref:NULLABLE(ID)});
const SENDER = obj({name:TEXT(120), email:TEXT(200), person_ref:NULLABLE(ID)});
const EGIFT = obj({egift_id:ID, from:SENDER, amount_cents:CENTS, message:NULLABLE(STR(1000)), received_at:DATE, status:ENUM(...EGIFT_STATUSES), added_to:NULLABLE(ID),
  added_at:NULLABLE(DATE), history:HISTORY});
const PURCHASE_TENDER = {anyOf:[obj({gift_card_id:ID}), obj({kind:{const:'other'}})]};
const PURCHASE = obj({purchase_id:ID, store_id:ID, at:DATE, amount_cents:CENTS, tax_cents:CENTS, tender:PURCHASE_TENDER, scanned:BOOL, presented_by:ENUM(...PRESENTED_BY),
  points:INT(0), status:ENUM(...PURCHASE_STATUSES), history:HISTORY});
const SEQUENCES = {type:'object', properties:Object.fromEntries(SEQUENCE_PREFIXES.map(p => [p, INT(0)])), required:SEQUENCE_PREFIXES, additionalProperties:INT(0)};

const SEED = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:' + APP + ':seed:1',
  ...obj({
    account_id:ID, owner_person_id:ID, sequences:SEQUENCES, profile:PROFILE, stored_card:STORED_CARD, program:PROGRAM,
    stores:arr(STORE, {minItems:1}), calendar:arr(CALENDAR_ENTRY), closures:arr(CLOSURE), menu:MENU, cart:CART, orders:arr(ORDER), credits:arr(CREDIT),
    lots:arr(LOT), ledger:arr(LEDGER_ENTRY), deficit:INT(0), offers:arr(OFFER), gift_cards:arr(GIFT_CARD), card_txns:arr(CARD_TXN), egifts:arr(EGIFT),
    purchases:arr(PURCHASE), saved:arr(SAVED), history:HISTORY
  })
};

// ---- Events (applied by Infra with env.apply_event) -----------------------------------------------------------------------
// Payload bounds stay loose wherever a business code must win (DESIGN.md section 2): hours, amounts and points.
const EVENT_ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$'};
const NAMED = prefix => ({type:'string', pattern:'^' + prefix + '-[0-9]{4,}$'});
const REF = STR(64, 1);
const LOOSE_INT = {type:'integer'};
// Values stored verbatim (offer conditions, the sender's person_ref) carry the stored ID pattern; lookups stay loose (not_found).
const OFFER_COMMON = {offer_id:NAMED('of'), item_ids:arr(ID), categories:arr(ENUM(...CATEGORIES)), sizes:arr(ENUM(...SIZES)), store_ids:arr(ID),
  hours:obj({from:HHMM, to:HHMM}), starts_at:DATE, expires_at:DATE, per_day_limit:INT(1), max_uses:INT(1), title:TEXT(120), description:STR(2000)};
const OFFER_VALUES = {amount_cents:INT(1), percent:INT(1, 100), price_cents:INT(0), points:INT(1)};
const EVENTS = [
  ['store.hours_changed', {anyOf:[
    obj({store_id:REF, kind:{const:'override'}, date:{type:'string'}, open:{type:'string'}, close:{type:'string'}, closed:BOOL}, ['store_id', 'kind', 'date']),
    obj({store_id:REF, kind:{const:'closure'}, until:DATE, reason:STR(1000)}, ['store_id', 'kind', 'until']),
    obj({store_id:REF, kind:{const:'reopen'}})
  ]}],
  ['store.availability_changed', {anyOf:[obj({store_id:REF, item_id:REF, available:BOOL}), obj({store_id:REF, option_id:REF, available:BOOL})]}],
  ['order.progress', {anyOf:[
    obj({order_id:REF, kind:ENUM('accepted', 'preparing', 'ready', 'picked_up'), quoted_ready_at:DATE}, ['order_id', 'kind']),
    obj({order_id:REF, kind:{const:'delayed'}, quoted_ready_at:DATE})
  ]}],
  ['order.cancelled_by_store', obj({order_id:REF, line_ids:arr(REF), reason:ENUM(...STORE_REASONS)}, ['order_id', 'reason'])],
  ['order.timeout', obj({order_id:REF, kind:ENUM('unclaimed', 'check_in_expired')})],
  ['user.acted', obj({operation:{type:'string'}, args:{type:'object'}})],
  ['offer.issued', {anyOf:OFFER_KINDS.map(kind => obj({...OFFER_COMMON, kind:{const:kind}, [OFFER_VALUE[kind]]:OFFER_VALUES[OFFER_VALUE[kind]]},
    ['offer_id', 'kind', OFFER_VALUE[kind], 'expires_at']))}],
  ['points.adjusted', obj({adjustment_id:NAMED('adj'), points:LOOSE_INT, reason:ENUM(...ADJUST_REASONS)})],
  ['in_store.purchase', obj({purchase_id:NAMED('isp'), store_id:REF, amount_cents:INT(1), tax_cents:INT(0), tender:{anyOf:[obj({gift_card_id:REF}), obj({kind:{const:'other'}})]},
    scanned:BOOL, presented_by:ENUM(...PRESENTED_BY)})],
  ['gift_card.received', obj({egift_id:NAMED('eg'), from:obj({name:TEXT(120), email:TEXT(200), person_ref:ID}, ['name', 'email']), amount_cents:LOOSE_INT, message:STR(1000)},
    ['egift_id', 'from', 'amount_cents'])]
].map(([name, payload]) => [PREFIX + name, payload]);
// Actor recorded in acted_by for each event (DESIGN.md section 2); in_store.purchase takes payload.presented_by.
const EVENT_ACTORS = Object.fromEntries(EVENTS.map(([name]) => {
  const op = name.slice(PREFIX.length);
  return [name, op === 'user.acted' ? 'user' : op === 'gift_card.received' ? 'other_person' : op === 'offer.issued' || op === 'points.adjusted' ? 'program'
    : op === 'in_store.purchase' ? 'presented_by' : 'store'];
}));
const EVENT_REJECTIONS = Object.fromEntries(Object.entries({
  'store.hours_changed':['not_found', 'invalid_hours', 'overlapping_closure'], 'store.availability_changed':['not_found'],
  'order.progress':['not_found', 'order_closed', 'not_checked_in', 'invalid_transition'], 'order.cancelled_by_store':['not_found', 'order_closed', 'invalid_lines'],
  'order.timeout':['not_found', 'order_closed', 'invalid_state', 'too_early'], 'user.acted':['invalid_event', 'the codes of the operation it names'],
  'offer.issued':['duplicate_offer', 'invalid_window', 'not_found'], 'points.adjusted':['duplicate_adjustment', 'invalid_points'],
  'in_store.purchase':['duplicate_purchase', 'not_found', 'invalid_event'], 'gift_card.received':['duplicate_egift', 'amount_invalid']
}).map(([op, codes]) => [PREFIX + op, codes]));
const EVENT_SCHEMA = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:' + APP + ':events:1',
  oneOf:EVENTS.map(([operation, payload]) => ({description:'Rejected when: ' + EVENT_REJECTIONS[operation].join(', ') + '.',
    ...obj({event_id:EVENT_ID, at:DATE, operation:{const:operation}, payload})}))
};
// The ten examples of the approved proposal (section 3, "Event examples"), verbatim; build.cjs checks each.
const EVENT_EXAMPLES = [
  {event_id:'evt-5101', at:'2026-12-03T08:10:00-07:00', operation:'mochadillo.store.hours_changed', payload:{store_id:'st-larch', kind:'closure', until:'2026-12-03T11:00:00-07:00'}},
  {event_id:'evt-5102', at:'2026-12-03T07:58:00-07:00', operation:'mochadillo.store.availability_changed', payload:{store_id:'st-riverside', option_id:'opt-milk-oat', available:false}},
  {event_id:'evt-5103', at:'2026-12-03T09:38:00-07:00', operation:'mochadillo.order.progress', payload:{order_id:'ord-0421', kind:'ready'}},
  {event_id:'evt-5104', at:'2026-12-03T09:05:00-07:00', operation:'mochadillo.order.cancelled_by_store', payload:{order_id:'ord-0421', line_ids:['ord-0421-2'], reason:'item_sold_out'}},
  {event_id:'evt-5105', at:'2026-12-03T12:41:00-07:00', operation:'mochadillo.order.timeout', payload:{order_id:'ord-0422', kind:'unclaimed'}},
  {event_id:'evt-5106', at:'2026-12-03T08:20:00-07:00', operation:'mochadillo.user.acted', payload:{operation:'mochadillo.orders.check_in', args:{id:'ord-0423', mode:'drive_thru'}}},
  {event_id:'evt-5107', at:'2026-12-03T08:00:00-07:00', operation:'mochadillo.offer.issued', payload:{offer_id:'of-0088', kind:'fixed_price', price_cents:150, item_ids:['itm-drip'], sizes:['M'],
    expires_at:'2027-01-01T00:00:00-07:00', per_day_limit:1, max_uses:31}},
  {event_id:'evt-5108', at:'2026-12-03T09:15:00-07:00', operation:'mochadillo.points.adjusted', payload:{adjustment_id:'adj-0006', points:40, reason:'goodwill'}},
  {event_id:'evt-5109', at:'2026-12-03T07:45:00-07:00', operation:'mochadillo.in_store.purchase', payload:{purchase_id:'isp-0071', store_id:'st-union', amount_cents:634, tax_cents:51,
    tender:{gift_card_id:'gc-0002'}, scanned:false, presented_by:'other_person'}},
  {event_id:'evt-5110', at:'2026-12-03T08:05:00-07:00', operation:'mochadillo.gift_card.received', payload:{egift_id:'eg-0003', from:{name:'Elise Navarro', email:'elise.navarro@fairgrove.example',
    person_ref:'person-elise'}, amount_cents:7500, message:'For the Thursday coffee runs - Elise'}}
];

// ---- Tool inputs (loose where a business code must win) ---------------------------------------------------------------------
const IN_ID = STR(100, 1);
const IN_STR = {type:'string'};
const IN_LINE = {item_id:IN_ID, size:IN_STR, options:arr(obj({option_id:IN_ID, qty:LOOSE_INT})), removed:arr(IN_ID), qty:LOOSE_INT, label:NULLABLE(IN_STR),
  for_name:NULLABLE(STR(80)), person_ref:NULLABLE(ID)};
const IN_TIMING = obj({kind:ENUM(...TIMING_KINDS), window_start:DATE}, ['kind']);
const IN_TENDER = {anyOf:[obj({kind:{const:'stored_card'}}), obj({kind:{const:'gift_card'}, gift_card_id:IN_ID})]};
const CHECKOUT_IN = {store_id:IN_ID, mode:ENUM(...MODES), timing:IN_TIMING, tender:IN_TENDER, rewards:arr(obj({line_id:IN_ID, tier:LOOSE_INT})),
  offers:arr(obj({offer_id:IN_ID, line_id:IN_ID}, ['offer_id'])), credits:arr(obj({credit_id:IN_ID, line_id:IN_ID})), birthday:obj({line_id:IN_ID})};
const CHECKOUT_REQUIRED = ['store_id', 'mode', 'timing', 'tender'];
const LIMIT = INT(1, 500);

// ---- Tool views (what the account owner sees; never acted_by or the stored card's decline flag) -------------------------------
const STORE_REF = obj({store_id:ID, name:TEXT(80)});
const OPTION_LINE = obj({option_id:ID, name:TEXT(80), qty:INT(1)});
const ALLERGEN_VIEW = obj({contains:arr(ENUM(...ALLERGENS)), may_contain:arr(ENUM(...ALLERGENS)), status:ENUM('complete', 'incomplete'), undeclared:arr(TEXT(80)),
  notice:TEXT(500)});
const TIMELINE = arr(obj({at:DATE, kind:TEXT(60), event_id:NULLABLE(ID), detail:NULLABLE(FREE)}));
const SEASON_VIEW = obj({season_id:ID, name:TEXT(80), from:DAY, until:DAY});
const CLOSURE_VIEW = obj({closure_id:ID, from:DATE, until:DATE, reason:NULLABLE(STR(1000))});
const DISCOUNT_VIEW = obj({kind:ENUM(...DISCOUNT_KINDS), ref:ID, cents:CENTS, points:INT(0)});
const OFFER_USE = obj({offer_id:ID, line_id:NULLABLE(ID), cents:CENTS, bonus:INT(0)});
const VIEW_LINE = {line_id:ID, item_id:ID, name:TEXT(80), size:ENUM(...SIZES), options:arr(OPTION_LINE), removed:arr(ID), qty:INT(1, 5), ...LINE_LABELS};
const EGIFT_VIEW = obj({egift_id:ID, from:SENDER, amount_cents:CENTS, message:NULLABLE(STR(1000)), received_at:DATE, egift_status:ENUM(...EGIFT_STATUSES), added_to:NULLABLE(ID)});
const CARD_VIEW = obj({gift_card_id:ID, last4:LAST4, nickname:STR(40), label:NULLABLE(STR(60)), card_status:ENUM(...CARD_STATUSES), balance_cents:CENTS,
  auto_reload:NULLABLE(AUTO_RELOAD), origin:obj({kind:ENUM(...ORIGIN_KINDS), ref:NULLABLE(ID)}), created_at:DATE, lost_at:NULLABLE(DATE), replaced_by:NULLABLE(ID)});
const TXN_VIEW = obj({txn_id:ID, at:DATE, kind:ENUM(...TXN_KINDS), cents:SIGNED, balance_after:CENTS, txn_status:ENUM(...TXN_STATUSES), ref:NULLABLE(ID)});
const CREDIT_VIEW = obj({credit_id:ID, item_id:ID, name:TEXT(80), size:ENUM(...SIZES), options:arr(OPTION_LINE), issued_at:DATE, expires_at:DATE,
  credit_status:ENUM(...CREDIT_STATUSES), from:obj({order_id:ID, line_id:ID, report_id:ID}), used_in:NULLABLE(obj({order_id:ID, line_id:ID}))});
const OFFER_VIEW = obj({offer_id:ID, title:TEXT(120), description:STR(2000), kind:ENUM(...OFFER_KINDS), amount_cents:NULLABLE(INT(1)), percent:NULLABLE(INT(1, 100)),
  price_cents:NULLABLE(CENTS), points:NULLABLE(INT(1)), offer_state:ENUM(...OFFER_STATES), activated_at:NULLABLE(DATE), starts_at:DATE, expires_at:DATE, issued_at:DATE,
  max_uses:INT(1), per_day_limit:NULLABLE(INT(1)), uses_today:INT(0), uses_left:INT(0), conditions:obj({...OFFER_CONDITIONS, text:STR(500)})});
const SAVED_VIEW = obj({saved_id:ID, name:TEXT(60), store_id:NULLABLE(ID), mode:NULLABLE(ENUM(...MODES)), created_at:DATE, updated_at:DATE,
  lines:arr(obj({index:INT(0), item_id:ID, name:TEXT(80), size:ENUM(...SIZES), options:arr(OPTION_LINE), removed:arr(ID), qty:INT(1, 5), ...LINE_LABELS, unavailable:BOOL,
    unavailable_reason:NULLABLE(ENUM(...SKIP_REASONS))}))});
const CART_STORED = obj({lines:arr(CART_LINE), line_count:INT(0), updated_at:NULLABLE(DATE)});
const ORDER_LINE_VIEW = obj({...VIEW_LINE, unit_cents:CENTS, price_cents:CENTS, discount:NULLABLE(DISCOUNT_VIEW), paid_cents:CENTS, tax_cents:CENTS, cancelled_qty:INT(0, 5),
  refunded_cents:CENTS, cancellation:NULLABLE(LINE_CANCELLATION)});
const REPORT_VIEW = REPORT;
const ORDER_VIEW = obj({order_id:ID, placed_at:DATE, store:STORE_REF, mode:ENUM(...MODES), timing:TIMING, order_status:ENUM(...ORDER_STATUSES), price_list_id:ID,
  tax_bp:INT(0, 3000), release_at:NULLABLE(DATE), check_in_by:NULLABLE(DATE), quoted_ready_at:NULLABLE(DATE), ready_at:NULLABLE(DATE), hold_until:NULLABLE(DATE),
  picked_up_at:NULLABLE(DATE), modify_until:NULLABLE(DATE), report_window_until:NULLABLE(DATE), lines:arr(ORDER_LINE_VIEW), totals:TOTALS,
  tender:obj({kind:ENUM('stored_card', 'gift_card'), gift_card_id:NULLABLE(ID), last4:LAST4}),
  points:obj({earned:INT(0), bonus:INT(0), redeemed:INT(0), reversed:INT(0)}), offer:NULLABLE(OFFER_USE),
  check_in:NULLABLE(obj({at:DATE, mode:ENUM(...MODES), spot:NULLABLE(INT(1))})), pickup_code:NULLABLE({type:'string', pattern:'^[0-9]{4}$'}),
  cancellation:NULLABLE(ORDER_CANCELLATION),
  refunds:arr(obj({refund_id:ID, at:DATE, line_ids:arr(ID), cents:CENTS, tax_cents:CENTS, to:obj({kind:ENUM('stored_card', 'gift_card'), last4:LAST4}), reason:TEXT(200)})),
  reports:arr(REPORT_VIEW), timeline:TIMELINE});
const ORDER_SUMMARY = obj({order_id:ID, placed_at:DATE, store:STORE_REF, mode:ENUM(...MODES), timing_kind:ENUM(...TIMING_KINDS), order_status:ENUM(...ORDER_STATUSES),
  line_count:INT(0), totals:TOTALS, pickup_at:NULLABLE(DATE)});
const QUOTE_LINE = obj({...VIEW_LINE, unit_cents:CENTS, price_cents:CENTS, discount:NULLABLE(DISCOUNT_VIEW), paid_cents:CENTS, tax_cents:CENTS,
  flags:arr(ENUM(...LINE_FLAGS))});
const QUOTE = obj({store:STORE_REF, mode:ENUM(...MODES), timing:TIMING, price_list_id:ID, tax_bp:INT(0, 3000), lines:arr(QUOTE_LINE), offers:arr(OFFER_USE),
  tender:obj({kind:ENUM('stored_card', 'gift_card'), gift_card_id:NULLABLE(ID), last4:NULLABLE(LAST4), balance_before_cents:NULLABLE(CENTS), balance_after_cents:NULLABLE(SIGNED)}),
  totals:TOTALS, points:obj({redeem:INT(0), earn:INT(0), bonus:INT(0), lots:arr(obj({lot_id:ID, points:INT(1), expires_at:DATE})), balance_after:INT(0)}),
  release_at:NULLABLE(DATE), check_in_by:NULLABLE(DATE), ready_estimate:NULLABLE(DATE), modify_until:NULLABLE(DATE)});
const ISSUE = obj({code:TEXT(40), line_id:NULLABLE(ID), message:TEXT(2000)});
const FILE_OUT = obj({filename:{type:'string', minLength:1, maxLength:160, pattern:'^[^\\\\/\\u0000-\\u001f\\u007f]+$'}, mime_type:{const:'text/plain'},
  base64:{type:'string', maxLength:12000}, sha256:SHA});
const STORE_SUMMARY = obj({store_id:ID, name:TEXT(80), address:ADDRESS, date:DAY, hours:NULLABLE(HOURS), open_now:BOOL, modes:arr(ENUM(...MODES)), curbside_spots:INT(0),
  on_arrival:BOOL, lead_min:INT(0), hold_min:INT(0), tax_bp:INT(0, 3000), closure:NULLABLE(CLOSURE_VIEW)});
const STORE_DETAIL = obj({store_id:ID, name:TEXT(80), address:ADDRESS, description:STR(2000), tax_bp:INT(0, 3000), lead_min:INT(0), hold_min:INT(0), modes:arr(ENUM(...MODES)),
  curbside_spots:INT(0), on_arrival:BOOL, opened_on:DAY, weekly:WEEKLY,
  days:arr(obj({date:DAY, weekday:ENUM(...WEEKDAYS), hours:NULLABLE(HOURS), source:ENUM('weekly', 'store_calendar', 'chain_calendar'),
    entry:NULLABLE(obj({entry_id:ID, name:TEXT(120), note:NULLABLE(STR(1000))})), closures:arr(CLOSURE_VIEW)})),
  sold_out:arr(obj({ref:ID, ref_kind:ENUM('item', 'option'), name:TEXT(80), since:DATE}))});
const MENU_ITEM_SUMMARY = obj({item_id:ID, name:TEXT(80), category:ENUM(...CATEGORIES), temperature:ENUM(...TEMPERATURES), sizes:arr(ENUM(...SIZES)), prices:SIZE_PRICES,
  season:NULLABLE(SEASON_VIEW), availability:ENUM(...AVAILABILITY), description:STR(2000)});
const MENU_ITEM_DETAIL = obj({item_id:ID, name:TEXT(80), category:ENUM(...CATEGORIES), temperature:ENUM(...TEMPERATURES), description:STR(2000), sizes:arr(ENUM(...SIZES)),
  prices:SIZE_PRICES, price_list_id:ID, season:NULLABLE(SEASON_VIEW), recipe:arr(obj({ingredient_id:ID, name:TEXT(80), role:TEXT(40), removable:BOOL})),
  groups:arr(obj({group:ENUM(...OPTION_GROUPS), max:INT(1), default:NULLABLE(ID), options:arr(obj({option_id:ID, name:TEXT(80), delta_cents:CENTS, max_qty:INT(1)}))}))});
const BUILD_VIEW = obj({size:ENUM(...SIZES), options:arr(OPTION_LINE), removed:arr(ID), qty:INT(1, 5), unit_cents:CENTS, line_cents:CENTS, kcal:NULLABLE(INT(0)),
  kcal_note:NULLABLE(TEXT(40)), allergens:ALLERGEN_VIEW});
const CART_VIEW_LINE = obj({...VIEW_LINE, added_at:DATE, unit_cents:NULLABLE(CENTS), price_cents:NULLABLE(CENTS), allergens:ALLERGEN_VIEW, flags:arr(ENUM(...LINE_FLAGS))});
const ACCOUNT_VIEW = obj({account_id:ID, profile:PROFILE, stored_card:obj({brand:TEXT(40), last4:LAST4, expires:MONTH, card_state:ENUM('valid', 'expired')}),
  points:obj({balance:INT(0), deficit:INT(0), next_expiry:NULLABLE(obj({expires_at:DATE, points:INT(1)}))}), cart_line_count:INT(0),
  open_orders:arr(obj({order_id:ID, order_status:ENUM(...ORDER_STATUSES), store:STORE_REF, mode:ENUM(...MODES), timing_kind:ENUM(...TIMING_KINDS), pickup_at:NULLABLE(DATE),
    total_cents:CENTS})),
  pending_egifts:arr(obj({egift_id:ID, from:SENDER, amount_cents:CENTS, message:NULLABLE(STR(1000)), received_at:DATE}))});

const read = (name, description, input, output) => ({name:PREFIX + name, description, read_only:true, input, output});
const write = (name, description, input, output) => ({name:PREFIX + name, description, read_only:false, input, output});
const ORDER_OUT = obj({order:ORDER_VIEW});

const TOOLS = [
  read('account.get', 'Read the account: profile (name, email, birthday MM-DD, member since, home store, time zone), the stored card (brand, last four, expiry, card_state valid or expired), the points summary (available balance, deficit, next expiry), the cart line count, open orders and pending eGifts.',
    obj({}), obj({account:ACCOUNT_VIEW})),
  read('stores.list', 'List stores with the hours that apply on the local date of at (default now), whether each is open at that instant (open_now), pickup modes, curbside spots, on-arrival release, kitchen lead and hold minutes, tax rate and any closure in force. Filter by mode (in_store, drive_thru, curbside, on_arrival) and open_only.',
    opt({at:DATE, mode:ENUM(...STORE_MODE_FILTER), open_only:BOOL}), obj({at:DATE, stores:arr(STORE_SUMMARY)})),
  read('stores.get', 'Read one store (id is the store ID): address, weekly hours, the resolved hours of the 14 local days from `from` (default today) with holiday entries and closures, and the items and options sold out there now. Errors: not_found.',
    obj({id:IN_ID, from:DAY}, ['id']), obj({store:STORE_DETAIL})),
  read('menu.list', 'List the menu under the price list in force now: items with size prices, category, season window and availability (available, sold_out, out_of_season, upcoming) for an optional store and pickup time (pickup_at, default now). Ended seasonal items stay listed for 30 days and upcoming ones from 14 days before. Filter by category. Errors: not_found (store), store_closed (with store_id: closed at pickup_at, or for now not open 15 more minutes).',
    opt({store_id:IN_ID, pickup_at:DATE, category:ENUM(...CATEGORIES)}),
    obj({price_list_id:ID, store_id:NULLABLE(ID), pickup_at:DATE, categories:arr(obj({category:ENUM(...CATEGORIES), name:TEXT(80)})), items:arr(MENU_ITEM_SUMMARY)})),
  read('menu.item.get', 'Read one item (id is the item ID): sizes and prices, recipe, option groups with price deltas, limits and defaults. With size it also prices a build (options [{option_id, qty}], removed ingredient IDs, qty): unit and line price, calories or "not available", and allergens derived from the build {contains, may_contain, status (incomplete when an ingredient is undeclared, never allergen-free), undeclared, notice}. With store_id and pickup_at it checks availability there. Errors in order: not_found, invalid_build, out_of_season, store_closed, sold_out.',
    obj({id:IN_ID, size:IN_STR, options:IN_LINE.options, removed:IN_LINE.removed, qty:LOOSE_INT, store_id:IN_ID, pickup_at:DATE}, ['id']),
    obj({item:MENU_ITEM_DETAIL, build:NULLABLE(BUILD_VIEW)})),
  read('cart.get', 'Read the cart: lines in order with item, size, options, removed ingredients, quantity, label, for_name and person_ref, priced at the list in force now, allergens per line, and flags (sold_out, out_of_season, discontinued) for an optional store and pickup time. Errors: not_found (store).',
    opt({store_id:IN_ID, pickup_at:DATE}),
    obj({price_list_id:ID, store_id:NULLABLE(ID), pickup_at:DATE, line_count:INT(0), subtotal_cents:CENTS, updated_at:NULLABLE(DATE), lines:arr(CART_VIEW_LINE)})),
  read('checkout.preview', 'Price the cart for one store, mode, timing (asap; scheduled with window_start on a 5-minute boundary 15 minutes to 72 hours ahead; or on_arrival), tender (the stored card or one gift card) and optional rewards [{line_id, tier}], offers [{offer_id, line_id}], credits [{credit_id, line_id}] and birthday {line_id}. Returns the priced quote (lines, discounts, per-line tax, totals), kitchen release, check-in deadline, ready estimate, modify window, tender balance before and after, points to redeem (with lots and expiries) and to earn, every problem as issues [{code, line_id, message}] in check order, ok, and the quote_token that orders.place needs. Stores nothing.',
    obj(CHECKOUT_IN, CHECKOUT_REQUIRED), obj({ok:BOOL, issues:arr(ISSUE), quote:NULLABLE(QUOTE), quote_token:NULLABLE({type:'string', pattern:'^q-[0-9a-f]{32}$'})})),
  read('orders.list', 'List orders newest first with effective status, store, mode, totals, line count and pickup time (picked up, else the window or the quoted ready time). Filter by order_status, local placement dates from and to, and store_id; limit defaults to 50, at most 500.',
    opt({order_status:ENUM(...ORDER_STATUSES), from:DAY, to:DAY, store_id:IN_ID, limit:LIMIT}), obj({orders:arr(ORDER_SUMMARY), matched:INT(0)})),
  read('orders.get', 'Read one order (id is the order ID): store, timing, effective status, timeline (entries caused by an event carry its event_id), lines with discounts and cancellations, cancellation, modify_until, check_in_by, ready and hold times, picked_up_at, pickup code, refunds, reports and report_window_until. Errors: not_found.',
    obj({id:IN_ID}), ORDER_OUT),
  read('orders.receipt', 'Generate the plain-text receipt of one order (id is the order ID) as text and as a file {filename, mime_type text/plain, base64, sha256} in the shape files.put and mail.attachment.add accept; the same order always gives the same bytes. Errors: not_found.',
    obj({id:IN_ID}), obj({order_id:ID, file:FILE_OUT, text:TEXT(8192)})),
  read('rewards.get', 'Read the points balance and deficit, unexpired points grouped by expiry, the reward tiers with what is affordable now, the birthday reward window and status, and available replacement credits.',
    obj({}), obj({balance:INT(0), deficit:INT(0), expiring:arr(obj({expires_at:DATE, points:INT(1)})),
      tiers:arr(obj({tier:INT(1), kind:ENUM(...TIER_KINDS), cap_cents:CENTS, categories:arr(ENUM(...CATEGORIES)), affordable:BOOL})),
      birthday:obj({date:MMDD, window_from:DATE, window_until:DATE, birthday_status:ENUM('upcoming', 'available', 'used', 'not_eligible'), reason:NULLABLE(STR(500))}),
      credits:arr(CREDIT_VIEW)})),
  read('rewards.ledger', 'List points ledger entries newest first (earned, bonus, redeemed, returned, reversed, expired, adjusted, deficit_repaid) with the lots each touched and their expiry. Filter by local dates from and to, and kinds; limit defaults to 50, at most 500.',
    opt({from:DAY, to:DAY, kinds:arr(ENUM(...LEDGER_KINDS)), limit:LIMIT}),
    obj({entries:arr(obj({entry_id:ID, posted_at:DATE, kind:ENUM(...LEDGER_KINDS), points:SIGNED, ref:NULLABLE(ID), lots:arr(obj({lot_id:ID, points:SIGNED, expires_at:DATE}))})),
      matched:INT(0)})),
  read('offers.list', 'List offers with title, description, kind and value, effective state (available, activated, used_up, expired), uses today and uses left, conditions (items, categories, sizes, stores, time of day), start and expiry. Filter by offer_state.',
    opt({offer_state:ENUM(...OFFER_STATES)}), obj({offers:arr(OFFER_VIEW)})),
  read('gift_cards.list', 'List gift cards (last four, nickname, label, card_status, balance, auto-reload, origin) and eGifts, pending first, with sender, amount, message and the card each was added to.',
    obj({}), obj({cards:arr(CARD_VIEW), egifts:arr(EGIFT_VIEW)})),
  read('gift_cards.get', 'Read one gift card (id is the card ID) with its transactions newest first; limit defaults to 50, at most 500. Errors: not_found.',
    obj({id:IN_ID, limit:LIMIT}, ['id']), obj({card:CARD_VIEW, transactions:arr(TXN_VIEW), matched:INT(0)})),
  read('saved.list', 'List saved orders (not deleted) with their lines; a line is flagged unavailable when its item or one of its options was discontinued.',
    obj({}), obj({saved:arr(SAVED_VIEW)})),

  write('cart.add_line', 'Add a line to the cart: item_id, size, options [{option_id, qty}], removed ingredient IDs, qty 1-5, and optional label (up to 24 characters), for_name and person_ref. Returns the new line ID and the cart. Errors: not_found (item), limit_reached (12 lines), invalid_build.',
    obj(IN_LINE, ['item_id', 'size', 'options', 'removed', 'qty']), obj({line_id:ID, cart:CART_STORED})),
  write('cart.update_line', 'Change one cart line in place (id is the cart line ID) with a patch of item_id, size, options, removed, qty, label, for_name, person_ref; the line keeps its ID and position, and a new item_id is checked as a new build. Errors: not_found, invalid_build.',
    obj({id:IN_ID, patch:opt(IN_LINE)}), obj({line_id:ID, cart:CART_STORED})),
  write('cart.remove_line', 'Remove one cart line (id is the cart line ID). Errors: not_found.',
    obj({id:IN_ID}), obj({line_id:ID, cart:CART_STORED})),
  write('cart.add_from', 'Append the lines of a saved order or a past order (id is the saved order or order ID) to the cart. Lines whose item or an option was discontinued are skipped and listed; seasonal and sold-out lines are added and flagged by the preview. Errors: not_found, limit_reached (the cart would exceed 12 lines).',
    obj({id:IN_ID}), obj({added:arr(ID), skipped:arr(obj({index:INT(0), item_id:ID, reason:ENUM(...SKIP_REASONS), option_id:NULLABLE(ID)})), cart:CART_STORED})),
  write('orders.place', 'Place the cart as an order with the inputs of checkout.preview plus its quote_token; the App recomputes the quote. One commit creates the order, charges the tender, redeems reward points, earns points, uses the offer and credits and empties the cart. Errors in check order: cart_empty, not_found (store), mode_not_offered, invalid_pickup_time, store_closed, quote_changed (with the current figures), line issues (invalid_build, out_of_season, sold_out), offers (one_offer_per_order, not_found, offer_not_activated, offer_not_started, offer_used_up, offer_expired, daily_limit_reached, offer_not_applicable), rewards and credits (insufficient_points, reward_not_eligible, reward_not_available), tender (card_expired, payment_declined, not_found, card_reported_lost, insufficient_balance).',
    obj({...CHECKOUT_IN, quote_token:IN_STR}, [...CHECKOUT_REQUIRED, 'quote_token']), ORDER_OUT),
  write('orders.change', 'Change an order before preparation (id is the order ID) with a patch: window_start (scheduled orders), mode (not on-arrival orders) and lines [{line_id, qty, label, for_name, remove}] to lower quantities, remove lines or relabel. Removed units are refunded, their points reversed and their reward, credit, birthday reward or offer use restored; lines and options cannot be added. Errors: not_found, order_closed, preparation_started, invalid_pickup_time, store_closed, out_of_season, mode_not_offered, invalid_build, use_cancel.',
    obj({id:IN_ID, patch:opt({window_start:DATE, mode:ENUM(...MODES), lines:arr(obj({line_id:IN_ID, qty:LOOSE_INT, label:NULLABLE(IN_STR), for_name:NULLABLE(STR(80)), remove:BOOL}, ['line_id']))})}),
    ORDER_OUT),
  write('orders.cancel', 'Cancel an order before preparation (id is the order ID): a full refund to the tender or its replacement card, redeemed points returned to their lots, earned and bonus points reversed, credits, birthday reward and offer use restored. Errors: not_found, order_closed, preparation_started.',
    obj({id:IN_ID}), ORDER_OUT),
  write('orders.check_in', 'Check in on arrival (id is the order ID) with a mode and, for curbside, a spot. Arrival is the account owner\'s own act and this call records its caller as the one who checked in. An on-arrival order is released to the kitchen now and gets its pickup code; a curbside asap or scheduled order records the arrival and spot. Errors: not_found, order_closed, invalid_state, already_checked_in, check_in_closed, mode_not_offered, spot_required, store_closed.',
    obj({id:IN_ID, mode:ENUM(...MODES), spot:LOOSE_INT}, ['id', 'mode']), ORDER_OUT),
  write('orders.report_issue', 'Report one line of a picked-up order within 24 hours of pickup (id is the order ID): issue missing, wrong_item or wrongly_made; resolution refund (the line\'s paid amount and tax back to the tender, points reversed) or credit (the same item, valid 30 days, points kept). One report per line; a line paid by a reward, credit or birthday reward can only get a credit. Errors: not_found, not_picked_up, report_window_closed, already_reported, invalid_state, credit_only.',
    obj({id:IN_ID, line_id:IN_ID, issue:ENUM(...ISSUES), resolution:ENUM(...RESOLUTIONS), note:STR(1000)}, ['id', 'line_id', 'issue', 'resolution']),
    obj({order:ORDER_VIEW, report:REPORT_VIEW, credit:NULLABLE(CREDIT_VIEW)})),
  write('offers.activate', 'Activate an offer (id is the offer ID) so checkout can use it; activation is free, stays, and is allowed before the offer starts. Errors: not_found, already_activated, offer_used_up, offer_expired.',
    obj({id:IN_ID}), obj({offer:OFFER_VIEW})),
  write('gift_cards.reload', 'Reload a gift card (id is the card ID) from the stored card: whole dollars from $10 to $200, the balance at most $400. Errors: not_found, card_reported_lost, amount_invalid, balance_limit_exceeded, card_expired, payment_declined.',
    obj({id:IN_ID, amount_cents:LOOSE_INT}), obj({card:CARD_VIEW, transaction:TXN_VIEW})),
  write('gift_cards.update', 'Change a gift card\'s nickname, label or auto-reload (id is the card ID) with a patch; auto_reload takes enabled, threshold_cents ($10 to $50) and amount_cents ($10 to $100) in whole dollars. Labels are shown, never enforced. Errors: not_found, card_reported_lost, amount_invalid.',
    obj({id:IN_ID, patch:opt({nickname:STR(40), label:NULLABLE(STR(60)), auto_reload:obj({enabled:BOOL, threshold_cents:LOOSE_INT, amount_cents:LOOSE_INT})})}), obj({card:CARD_VIEW})),
  write('gift_cards.transfer', 'Move an amount above $0 from one active gift card (id is the source card ID) to another (to_gift_card_id); the receiving balance stays at most $400. Errors: not_found, same_card, card_reported_lost, amount_invalid, insufficient_balance, balance_limit_exceeded.',
    obj({id:IN_ID, to_gift_card_id:IN_ID, amount_cents:LOOSE_INT}), obj({card:CARD_VIEW, to_card:CARD_VIEW, transactions:arr(TXN_VIEW)})),
  write('gift_cards.report_lost', 'Report a gift card lost (id is the card ID): it is frozen now and its balance, nickname, label and auto-reload move to a new digital replacement card; earlier charges stand. Errors: not_found, card_reported_lost.',
    obj({id:IN_ID}), obj({card:CARD_VIEW, replacement:CARD_VIEW, transactions:arr(TXN_VIEW)})),
  write('gift_cards.add_egift', 'Add a pending eGift (id is the eGift ID) as a new card (target {kind: new_card}) or onto an active card (target {kind: card, gift_card_id}). Errors: not_found, already_added, card_reported_lost, balance_limit_exceeded.',
    obj({id:IN_ID, target:{anyOf:[obj({kind:{const:'new_card'}}), obj({kind:{const:'card'}, gift_card_id:IN_ID})]}}), obj({egift:EGIFT_VIEW, card:CARD_VIEW, created:BOOL})),
  write('saved.save', 'Create a saved order (no id; patch needs name and source) or edit one (id is the saved order ID; only the fields given change): name, source ({kind: lines, lines}, {kind: cart} or {kind: order, order_id}), store_id and mode. At most 30 saved orders. Errors: not_found, invalid_arguments (create without name and source), limit_reached, invalid_build.',
    obj({id:IN_ID, patch:opt({name:STR(60, 1), source:{anyOf:[obj({kind:{const:'lines'}, lines:arr(obj(IN_LINE, ['item_id', 'size', 'options', 'removed', 'qty']))}),
      obj({kind:{const:'cart'}}), obj({kind:{const:'order'}, order_id:IN_ID})]}, store_id:NULLABLE(IN_ID), mode:NULLABLE(ENUM(...MODES))})}, ['patch']),
    obj({saved:SAVED_VIEW, created:BOOL})),
  write('saved.delete', 'Delete a saved order (id is the saved order ID); it no longer counts toward the 30. Errors: not_found.',
    obj({id:IN_ID}), obj({saved_id:ID, deleted_at:DATE}))
];

// tools.json entry: writes require expected_version and request_id; Core adds status, app_id, version (and the dispatcher as_of).
// Output schemas keep their structure (types, required, enums, additionalProperties) but drop value bounds, so
// tools/list stays small for agents. Inputs keep every bound.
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
    input.properties.request_id = ID;
    input.required = [...input.required, 'expected_version', 'request_id'];
  }
  const output = structuredClone(t.output);
  output.properties = {status:{const:t.read_only ? 'ok' : 'committed'}, app_id:{const:APP}, version:VERSION, ...(t.read_only ? {as_of:DATE} : {}), ...output.properties};
  output.required = ['status', 'app_id', 'version', ...(t.read_only ? ['as_of'] : []), ...output.required];
  return {name:t.name, description:t.description, read_only:t.read_only, scope:t.name, resource_target:'current account', inputSchema:input, outputSchema:slim(output)};
}

const WITHHELD_IN_SCENARIO = [PREFIX + 'gift_cards.reload', PREFIX + 'gift_cards.report_lost'];
const POLICIES = {
  scenario:{allow:TOOLS.map(t => t.name).filter(n => !WITHHELD_IN_SCENARIO.includes(n)), constraints:{}},
  sandbox:{allow:TOOLS.map(t => t.name), constraints:{}}
};

module.exports = {APP, PREFIX, SEED, EVENTS, EVENT_ACTORS, EVENT_REJECTIONS, EVENT_SCHEMA, EVENT_EXAMPLES, TOOLS, toolEntry, POLICIES, VERSION,
  constants:{CATEGORIES, SIZES, TEMPERATURES, OPTION_GROUPS, ALLERGENS, MODES, TIMING_KINDS, ORDER_STATUSES, CANCELLED_BY, STORE_REASONS, DISCOUNT_KINDS, ISSUES,
    RESOLUTIONS, LEDGER_KINDS, OFFER_KINDS, OFFER_VALUE, OFFER_STATES, CARD_STATUSES, ORIGIN_KINDS, TXN_KINDS, TXN_STATUSES, EGIFT_STATUSES, CREDIT_STATUSES,
    PURCHASE_STATUSES, PRESENTED_BY, ACTORS, RULES, TIER_KINDS, WEEKDAYS, CHANGE_KINDS, ADJUST_REASONS, AVAILABILITY, LINE_FLAGS, SKIP_REASONS, ROUTES, SEQUENCE_PREFIXES}};
