'use strict';
// Single source of truth for the Nomnibus record model, events and tool contracts (DESIGN §1, §2, §10).
// scripts/build.cjs renders schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json,
// tools.json, fixtures/policies.json and app.json event_types.
const APP = 'nomnibus';
const PREFIX = APP + '.';

const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const INSTANT = {type:'string', format:'date-time'};
const DATE = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const HHMM = {type:'string', pattern:'^[0-2][0-9]:[0-5][0-9]$'};
const BOOL = {type:'boolean'};
const INT = (min = 0, max = 1000000) => ({type:'integer', minimum:min, maximum:max});
const NUM = (min = 0, max = 1000000) => ({type:'number', minimum:min, maximum:max});
const TEXT = (max = 2000, min = 1) => ({type:'string', minLength:min, maxLength:max});
const ENUM = (...values) => ({enum:values});
const NULLABLE = schema => ({anyOf:[schema, {type:'null'}]});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const opt = properties => obj(properties, []);
const arr = (items, extra = {}) => ({type:'array', items, ...extra});
const VERSION = obj({epoch:INT(1), revision:INT(0)});
const CENTS = INT(0, 10000000);
const EMAIL = {type:'string', minLength:3, maxLength:320, pattern:'^[^@\\s]+@[^@\\s]+\\.example$'};
// Loose inputs: the handler answers with the business code, not Core's invalid_arguments.
const LOOSE = {type:'string', maxLength:200};

// ---- Catalog vocabulary (BRIEF "Catalog shape", frozen) ----------------------------------
const ALLERGENS = ['milk', 'egg', 'fish', 'crustacean_shellfish', 'tree_nuts', 'peanuts', 'wheat', 'soy', 'sesame'];
const FLAGS = ['animal', 'meat_or_fish', 'gluten', 'spicy'];
const TAGS = ['vegan', 'vegetarian', 'gluten_free', 'dairy_free', 'spicy', 'low_carb', 'high_protein'];
const COURSES = ['main', 'side', 'drink', 'dessert'];
const COMPONENT_KINDS = ['sauce', 'dressing', 'side', 'base', 'topping', 'marinade'];
const OPTION_KINDS = ['swap', 'add', 'sauce_on_side', 'extra_portion'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const ACTORS = ['agent', 'employee', 'system', 'company', 'restaurant', 'courier', 'bank', 'support'];
const SYSTEM_RULES = ['autopilot', 'cutoff', 'replacement', 'closure'];
const LABELS = ['you', 'autopilot', 'company', 'restaurant', 'courier', 'bank', 'support'];
const DAY_STATUS = ['auto', 'picked', 'suggested', 'skipped', 'no_eligible_dish', 'ordered', 'not_ordered'];
const NOT_ORDERED = ['skipped', 'not_confirmed', 'no_eligible_dish', 'over_budget', 'company_closed', 'order_cancelled'];
const ORDER_STATUS = ['ordered', 'out_for_delivery', 'delivered', 'cancelled'];
const NOTICE_KINDS = ['week_published', 'meal_changed', 'order_delayed', 'payment_declined', 'report_decided', 'policy_changed'];
const ROUTES = ['week', 'menu', 'orders', 'budget', 'profile', 'ratings'];
const REPORT_KINDS = ['missing', 'wrong_item'];
const REPORT_REQUESTS = ['remake', 'refund', 'credit'];
const DECISIONS = ['remade', 'refunded', 'credited', 'declined'];

const ALLERGEN = ENUM(...ALLERGENS);
const CODES_LIST = arr(ALLERGEN, {uniqueItems:true, maxItems:9});
// [ingredient_id, grams]: the schema subset has no prefixItems, so validateSeed checks each position.
const PAIR = arr({anyOf:[{type:'string', maxLength:100}, {type:'number', minimum:0, maximum:5000}]}, {minItems:2, maxItems:2});
const INGREDIENT = obj({ingredient_id:ID, name:TEXT(120), fdc_id:NULLABLE(INT(1, 1e9)), kcal_per_100g:NULLABLE(NUM(0, 1000)), contains:CODES_LIST,
  may_contain:CODES_LIST, flags:arr(ENUM(...FLAGS), {uniqueItems:true, maxItems:4})});
const COMPONENT = obj({component_id:ID, restaurant_id:ID, name:TEXT(120), kind:ENUM(...COMPONENT_KINDS), ingredients:arr(PAIR, {minItems:1, maxItems:40})});
const RESTAURANT = obj({restaurant_id:ID, name:TEXT(120), cuisine:TEXT(80), kitchen_may_contain:CODES_LIST, offices:arr(ID, {minItems:1, maxItems:2, uniqueItems:true})});
// grams: optional [ingredient_id, grams] portion of each ingredient the option adds (a swap defaults to the removed one's grams).
const OPTION = obj({option_id:ID, kind:ENUM(...OPTION_KINDS), label:TEXT(120), price_delta_cents:INT(-100000, 100000), remove:arr(ID, {maxItems:20}), add:arr(ID, {maxItems:20}),
  grams:arr(PAIR, {maxItems:20})}, ['option_id', 'kind', 'label', 'price_delta_cents', 'remove', 'add']);
// declared_allergens: optional import cross-check (DESIGN §3); the delivered data never carries it.
const REVISION = obj({effective_date:DATE, course:ENUM(...COURSES), name:TEXT(120), price_cents:CENTS, description:TEXT(1000), ingredients:arr(PAIR, {maxItems:40}),
  components:arr(ID, {maxItems:10, uniqueItems:true}), tags:arr(ENUM(...TAGS), {uniqueItems:true, maxItems:7}), calories:NULLABLE(INT(0, 5000)),
  options:arr(OPTION, {maxItems:10}), available:BOOL, declared_allergens:CODES_LIST},
['effective_date', 'course', 'name', 'price_cents', 'description', 'ingredients', 'components', 'tags', 'calories', 'options', 'available']);
const DISH = obj({dish_id:ID, restaurant_id:ID, revisions:arr(REVISION, {minItems:1, maxItems:60})});

// ---- Company (App state) ------------------------------------------------------------------
const OFFICE = obj({office_id:ID, name:TEXT(80), window:obj({start:HHMM, end:HHMM})});
const TEAM = obj({team_id:ID, name:TEXT(80)});
const RULE = obj({team_id:ID, office_id:ID, amount_cents:CENTS}, ['amount_cents']);
const SUBSIDY = obj({type:ENUM('per_meal', 'per_week'), rules:arr(RULE, {minItems:1, maxItems:20})});
const CUTOFF = obj({business_days_before:INT(1, 5), time:HHMM});
const POLICY = obj({policy_id:ID, effective_from:DATE, announced_at:INSTANT, event_id:NULLABLE(ID), subsidy:SUBSIDY, overage_allowed:BOOL, cutoff:CUTOFF,
  closures:arr(DATE, {uniqueItems:true, maxItems:400}), office_id:ID, team_id:ID});
const SCHEDULE_DAY = obj({date:DATE, restaurant_ids:arr(ID, {minItems:1, maxItems:10})});
const SCHEDULE = obj({schedule_id:ID, office_id:ID, week_start:DATE, published_at:INSTANT, event_id:NULLABLE(ID), days:arr(SCHEDULE_DAY, {minItems:1, maxItems:5})});
const CANCELLATION = obj({cancellation_id:ID, restaurant_id:ID, office_id:ID, date:DATE, dish_ids:arr(ID, {maxItems:30}), locked_orders:ENUM('replace', 'cancel'),
  reason:TEXT(80), at:INSTANT, event_id:ID});

// ---- Account state --------------------------------------------------------------------------
const BY = obj({actor:ENUM(...ACTORS), id:ID, rule:ENUM(...SYSTEM_RULES)}, ['actor', 'id']);
const ENTRY = obj({at:INSTANT, action:TEXT(40), by:BY, detail:TEXT(300)}, ['at', 'action', 'by']);
const HISTORY = arr(ENTRY, {maxItems:200});
const EMPLOYEE = obj({person_id:ID, name:TEXT(120), email:EMAIL});
const PROFILE_FIELDS = {
  allergens:arr(obj({code:ALLERGEN, mode:ENUM('strict', 'contains_only')}), {maxItems:9}),
  diets:arr(ENUM(...TAGS), {uniqueItems:true, maxItems:7}),
  likes:obj({tags:arr(ENUM(...TAGS), {uniqueItems:true, maxItems:7}), cuisines:arr(TEXT(80), {uniqueItems:true, maxItems:40})}),
  dislikes:obj({ingredients:arr(ID, {uniqueItems:true, maxItems:100}), tags:arr(ENUM(...TAGS), {uniqueItems:true, maxItems:7})}),
  autopilot_off_weekdays:arr(ENUM(...WEEKDAYS), {uniqueItems:true, maxItems:5}),
  overage_tolerance_cents:INT(0, 5000)
};
const CHANGE = obj({from:{}, to:{}});
const PROFILE = obj({...PROFILE_FIELDS, history:arr(obj({at:INSTANT, by:BY, changes:{type:'object', additionalProperties:CHANGE}}), {maxItems:500})});
const CARD = obj({card_id:ID, brand:TEXT(40), last4:{type:'string', pattern:'^[0-9]{4}$'}, exp_month:INT(1, 12), exp_year:INT(2000, 2100)});
const LINE_CHOICE = obj({dish_id:ID, options:arr(ID, {maxItems:10, uniqueItems:true})});
const SELECTION = obj({lines:arr(LINE_CHOICE, {minItems:1, maxItems:3}), source:ENUM('autopilot', 'pick', 'confirm'), set_at:INSTANT, by:BY});
const SUGGESTION = obj({lines:arr(LINE_CHOICE, {minItems:1, maxItems:3}), set_at:INSTANT, by:BY});
const OUTCOME = obj({status:ENUM('ordered', 'not_ordered'), reason:ENUM(...NOT_ORDERED)}, ['status']);
const DAY = obj({day_id:ID, date:DATE, office_id:ID, cutoff_at:INSTANT, autopilot:BOOL, skipped:BOOL, note:NULLABLE(TEXT(500, 0)), selection:NULLABLE(SELECTION),
  suggestion:NULLABLE(SUGGESTION), outcome:NULLABLE(OUTCOME), history:HISTORY});
// revision: effective_date of the dish revision fixed at the cutoff (locked orders keep their revision).
const LINE = obj({line_id:ID, dish_id:ID, revision:DATE, options:arr(ID, {maxItems:10, uniqueItems:true}), price_cents:CENTS});
const PREVIOUS = obj({lines:arr(LINE, {minItems:1, maxItems:3}), total_cents:CENTS, subsidy_cents:CENTS, credit_cents:CENTS, at:INSTANT, event_id:ID});
const ORDER = obj({order_id:ID, date:DATE, office_id:ID, restaurant_id:ID, lines:arr(LINE, {minItems:1, maxItems:3}), total_cents:CENTS, subsidy_cents:CENTS,
  credit_cents:CENTS, charge_id:NULLABLE(ID), status:ENUM(...ORDER_STATUS), eta:NULLABLE(INSTANT), delivered_at:NULLABLE(INSTANT), previous:NULLABLE(PREVIOUS), history:HISTORY});
const CHARGE = obj({charge_id:ID, order_id:ID, card_id:ID, amount_cents:CENTS, at:INSTANT, status:ENUM('charged', 'declined'), refunded_cents:CENTS,
  declined:NULLABLE(obj({at:INSTANT, reason:TEXT(80), by:BY})), settled_by:NULLABLE(ID)});
const PAYMENT = obj({payment_id:ID, at:INSTANT, card_id:ID, amount_cents:CENTS, credit_cents:CENTS, charge_ids:arr(ID, {minItems:1, maxItems:200}), by:BY});
const DECISION = obj({kind:ENUM(...DECISIONS), amount_cents:CENTS, note:NULLABLE(TEXT(1000)), at:INSTANT, event_id:ID});
const REPORT = obj({report_id:ID, order_id:ID, line_ids:arr(ID, {minItems:1, maxItems:3, uniqueItems:true}), kind:ENUM(...REPORT_KINDS), request:ENUM(...REPORT_REQUESTS),
  note:NULLABLE(TEXT(1000, 0)), submitted_at:INSTANT, by:BY, decision:NULLABLE(DECISION)});
const RATING = obj({rating_id:ID, line_id:ID, stars:INT(1, 5), rated_at:INSTANT, by:BY, previous:arr(obj({stars:INT(1, 5), rated_at:INSTANT, by:BY}), {maxItems:50})});
const NOTICE = obj({notice_id:ID, kind:ENUM(...NOTICE_KINDS), created_at:INSTANT, event_id:ID, object_id:NULLABLE(ID), facts:{type:'object'}});

const SEED = {
  ...obj({
    account_id:ID, owner_person_id:ID, autopilot_seed:TEXT(80), company:obj({name:TEXT(120), email_domain:TEXT(120)}),
    offices:arr(OFFICE, {minItems:1, maxItems:10}), teams:arr(TEAM, {minItems:1, maxItems:20}),
    ingredients:arr(INGREDIENT, {maxItems:1000}), components:arr(COMPONENT, {maxItems:500}), restaurants:arr(RESTAURANT, {maxItems:100}), dishes:arr(DISH, {maxItems:2000}),
    policies:arr(POLICY, {minItems:1, maxItems:50}), schedules:arr(SCHEDULE, {maxItems:1000}), cancellations:arr(CANCELLATION, {maxItems:500}),
    employee:EMPLOYEE, profile:PROFILE, cards:arr(CARD, {minItems:1, maxItems:3}), default_card_id:ID,
    days:arr(DAY, {maxItems:1000}), orders:arr(ORDER, {maxItems:1000}), charges:arr(CHARGE, {maxItems:1000}), payments:arr(PAYMENT, {maxItems:200}),
    reports:arr(REPORT, {maxItems:500}), ratings:arr(RATING, {maxItems:2000}), notices:arr(NOTICE, {maxItems:2000})
  }),
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:' + APP + ':seed:1'
};

// ---- Views (strict tool outputs) ----------------------------------------------------------------
const LABEL = ENUM(...LABELS);
const NAMED = obj({restaurant_id:ID, name:TEXT(120), cuisine:TEXT(80)});
const OPTION_VIEW = obj({option_id:ID, label:TEXT(120), price_delta_cents:INT(-100000, 100000)});
const LINE_VIEW_FIELDS = {line_id:NULLABLE(ID), dish_id:ID, name:TEXT(120), description:TEXT(1000), course:ENUM(...COURSES), restaurant_id:ID, options:arr(OPTION_VIEW, {maxItems:10}),
  price_cents:CENTS, contains:CODES_LIST, may_contain:CODES_LIST, tags:arr(ENUM(...TAGS), {maxItems:7})};
const LINE_VIEW = obj(LINE_VIEW_FIELDS);
const CHOICE_VIEW = obj({lines:arr(LINE_VIEW, {maxItems:3}), total_cents:CENTS, source:NULLABLE(ENUM('autopilot', 'pick', 'confirm')), set_at:INSTANT, by:LABEL});
const PROJECTION = obj({subsidy_cents:CENTS, credit_cents:CENTS, personal_cents:CENTS, card_cents:CENTS, if_confirmed:BOOL});
const DAY_VIEW = obj({day_id:ID, date:DATE, weekday:TEXT(12), office_id:ID, office_name:TEXT(80), restaurants:arr(NAMED, {maxItems:10}), cutoff_at:INSTANT, locked:BOOL,
  autopilot:BOOL, status:ENUM(...DAY_STATUS), reason:NULLABLE(ENUM(...NOT_ORDERED)), note:NULLABLE(TEXT(500, 0)), selection:NULLABLE(CHOICE_VIEW),
  suggestion:NULLABLE(CHOICE_VIEW), projection:NULLABLE(PROJECTION), cap_cents:NULLABLE(CENTS),
  flags:obj({profile_conflicts:arr(TEXT(100), {maxItems:50}), over_allowance:BOOL}), order_id:NULLABLE(ID)});
const POLICY_VIEW = obj({policy_id:ID, effective_from:DATE, subsidy_type:ENUM('per_meal', 'per_week'), amount_cents:CENTS, overage_allowed:BOOL, cutoff_time:HHMM,
  home_office_id:ID, team_id:ID});
const BUDGET_DAY = obj({date:DATE, status:ENUM(...DAY_STATUS), subsidy_cents:NULLABLE(CENTS), personal_cents:NULLABLE(CENTS), fixed:BOOL});
const WEEK_BUDGET = obj({week_start:DATE, allowance_cents:NULLABLE(CENTS), fixed_cents:CENTS, projected_cents:CENTS, remaining_cents:NULLABLE(INT(-10000000, 10000000)),
  days:arr(BUDGET_DAY, {maxItems:5})});
const CARD_VIEW = obj({card_id:ID, brand:TEXT(40), last4:TEXT(4), exp_month:INT(1, 12), exp_year:INT(2000, 2100), expired:BOOL, is_default:BOOL});
const CHARGE_VIEW = obj({charge_id:ID, order_id:ID, date:DATE, card_id:ID, amount_cents:CENTS, at:INSTANT, status:ENUM('charged', 'declined', 'settled', 'refunded'),
  refunded_cents:CENTS, settled_by:NULLABLE(ID)});
const PAYMENT_ROW = obj({payment_id:ID, at:INSTANT, card_id:ID, amount_cents:CENTS, credit_cents:CENTS, charge_ids:arr(ID, {maxItems:200}), by:LABEL});
const PAYMENT_VIEW = obj({cards:arr(CARD_VIEW, {maxItems:3}), default_card_id:ID, credit_cents:CENTS, amount_due_cents:CENTS,
  charges:arr(CHARGE_VIEW, {maxItems:1000}), payments:arr(PAYMENT_ROW, {maxItems:200})});
const OFFICE_VIEW = obj({office_id:ID, name:TEXT(80), window_start:HHMM, window_end:HHMM});
const ACCOUNT_VIEW = obj({account_id:ID, employee:EMPLOYEE, company:TEXT(120), home_office:OFFICE_VIEW, team:TEAM, offices:arr(OFFICE_VIEW, {maxItems:10}),
  policy:POLICY_VIEW, cards:arr(CARD_VIEW, {maxItems:3}), default_card_id:ID, credit_cents:CENTS, amount_due_cents:CENTS});
const DISH_ROW = obj({dish_id:ID, name:TEXT(120), course:ENUM(...COURSES), price_cents:CENTS, description:TEXT(1000), tags:arr(ENUM(...TAGS), {maxItems:7}),
  contains:CODES_LIST, may_contain:CODES_LIST, calories:NULLABLE(INT(0, 5000)), available:BOOL, conflicts:arr(TEXT(100), {maxItems:50})});
const DISH_VIEW = obj({dish_id:ID, restaurant:NAMED, date:DATE, revision_date:DATE, name:TEXT(120), course:ENUM(...COURSES), description:TEXT(1000), price_cents:CENTS,
  base_price_cents:CENTS, calories:NULLABLE(INT(0, 5000)), available:BOOL,
  options:arr(obj({option_id:ID, kind:ENUM(...OPTION_KINDS), label:TEXT(120), price_delta_cents:INT(-100000, 100000), selected:BOOL}), {maxItems:10}),
  ingredients:arr(obj({ingredient_id:ID, name:TEXT(120), grams:NUM(0, 50000), via:NULLABLE(ID)}), {maxItems:200}),
  components:arr(obj({component_id:ID, name:TEXT(120), kind:ENUM(...COMPONENT_KINDS)}), {maxItems:20}),
  contains:CODES_LIST, may_contain:CODES_LIST, tags:arr(ENUM(...TAGS), {maxItems:7}), conflicts:arr(TEXT(100), {maxItems:50}),
  my_rating:obj({best:NULLABLE(INT(1, 5)), count:INT(0, 10000)})});
const ORDER_LINE_VIEW = obj({...LINE_VIEW_FIELDS, rating:NULLABLE(INT(1, 5)), report_id:NULLABLE(ID)});
const HISTORY_VIEW = arr(obj({at:INSTANT, action:TEXT(40), by:LABEL, detail:NULLABLE(TEXT(300))}), {maxItems:200});
const MONEY = {total_cents:CENTS, subsidy_cents:CENTS, credit_cents:CENTS, personal_cents:CENTS, card_cents:CENTS};
const ORDER_ROW = obj({order_id:ID, date:DATE, office_id:ID, restaurant_id:ID, restaurant_name:TEXT(120), status:ENUM(...ORDER_STATUS), late:BOOL, eta:NULLABLE(INSTANT), delivered_at:NULLABLE(INSTANT),
  dishes:arr(TEXT(120), {maxItems:3}), ...MONEY, charge_status:NULLABLE(ENUM('charged', 'declined', 'settled', 'refunded')), replaced:BOOL, stored:BOOL});
const ORDER_VIEW = obj({order_id:ID, date:DATE, office_id:ID, restaurant:NAMED, status:ENUM(...ORDER_STATUS), late:BOOL, eta:NULLABLE(INSTANT),
  delivered_at:NULLABLE(INSTANT), window:obj({start:INSTANT, end:INSTANT}), lines:arr(ORDER_LINE_VIEW, {maxItems:3}), ...MONEY, charge:NULLABLE(CHARGE_VIEW),
  previous:NULLABLE(obj({dishes:arr(TEXT(120), {maxItems:3}), total_cents:CENTS, at:INSTANT})), remake_until:INSTANT, report_closes_at:INSTANT,
  rating_closes_at:NULLABLE(INSTANT), reports:arr(ID, {maxItems:10}), history:HISTORY_VIEW, stored:BOOL});
const PROFILE_VIEW = obj({...PROFILE_FIELDS, dislikes:obj({ingredients:arr(obj({ingredient_id:ID, name:TEXT(120)}), {maxItems:100}), tags:arr(ENUM(...TAGS), {maxItems:7})}),
  effective_tolerance_cents:CENTS, history:arr(obj({at:INSTANT, by:LABEL, fields:arr(TEXT(40), {maxItems:10})}), {maxItems:500})});
const RATING_VIEW = obj({rating_id:ID, line_id:ID, order_id:ID, date:DATE, dish_id:ID, name:TEXT(120), stars:INT(1, 5), rated_at:INSTANT, by:LABEL, previous_count:INT(0, 50),
  closes_at:NULLABLE(INSTANT)});
const REPORT_VIEW = obj({report_id:ID, order_id:ID, date:DATE, line_ids:arr(ID, {maxItems:3}), dishes:arr(TEXT(120), {maxItems:3}), kind:ENUM(...REPORT_KINDS),
  request:ENUM(...REPORT_REQUESTS), note:NULLABLE(TEXT(1000, 0)), submitted_at:INSTANT, by:LABEL, status:ENUM('submitted', ...DECISIONS),
  amount_cents:NULLABLE(CENTS), decided_at:NULLABLE(INSTANT), decision_note:NULLABLE(TEXT(1000))});
const DEEP_LINK = obj({app_id:{const:APP}, route_id:ENUM(...ROUTES), object_id:NULLABLE(ID)});
const NOTICE_VIEW = obj({notice_id:ID, kind:ENUM(...NOTICE_KINDS), created_at:INSTANT, event_id:ID, title:TEXT(200), text:TEXT(4000), deep_link:DEEP_LINK});

// ---- Tools (DESIGN §2) -----------------------------------------------------------------------
const DAY_CODES = ['day_locked', 'company_closed', 'not_published'];
const TOOL_ERRORS = {
  'account.get':[], 'week.get':['invalid_arguments'], 'menu.get':['not_found', 'not_published', 'company_closed'],
  'dishes.get':['not_found', 'not_published', 'invalid_options'], 'orders.list':['invalid_arguments'], 'orders.get':['not_found'],
  'budget.get':['invalid_arguments'], 'profile.get':[], 'ratings.list':[], 'reports.list':[], 'notices.list':[],
  'days.pick':[...DAY_CODES, 'day_skipped', 'not_found', 'not_on_menu', 'dish_unavailable', 'invalid_lines', 'invalid_options', 'over_budget', 'payment_required'],
  'days.confirm':[...DAY_CODES, 'day_skipped', 'nothing_to_confirm', 'over_budget', 'payment_required'],
  'days.set_autopilot':[...DAY_CODES],
  'days.skip':[...DAY_CODES, 'already_skipped'],
  'days.unskip':[...DAY_CODES, 'not_skipped'],
  'days.set_office':[...DAY_CODES, 'day_skipped', 'same_office', 'not_found'],
  'profile.update':['invalid_arguments'],
  'orders.report':['not_found', 'not_delivered', 'report_window_closed', 'remake_too_late', 'already_reported', 'invalid_lines'],
  'ratings.set':['not_found', 'not_delivered', 'rating_window_closed', 'invalid_rating'],
  'payment.set_default':['not_found', 'card_expired'],
  'payment.pay_due':['nothing_due', 'card_expired', 'not_found']
};
const errors = name => TOOL_ERRORS[name].length ? ' Errors: ' + TOOL_ERRORS[name].join(', ') + '.' : '';
const read = (name, description, input, output) => ({name:PREFIX + name, description:description + errors(name), read_only:true, input, output});
const write = (name, description, input, output) => ({name:PREFIX + name, description:description + errors(name), read_only:false, input, output});
const DAY_OUT = obj({id:ID, day:DAY_VIEW});
const DAY_ID = {id:ID};
const PATCH = opt({allergens:arr(obj({code:LOOSE, mode:LOOSE}), {maxItems:20}), diets:arr(LOOSE, {maxItems:20}),
  likes:opt({tags:arr(LOOSE, {maxItems:20}), cuisines:arr(LOOSE, {maxItems:40})}), dislikes:opt({ingredients:arr(LOOSE, {maxItems:100}), tags:arr(LOOSE, {maxItems:20})}),
  autopilot_off_weekdays:arr(LOOSE, {maxItems:7}), overage_tolerance_cents:INT(-1000000, 1000000)});

const TOOLS = [
  read('account.get', 'Read her employee record, company, home office and team, both offices with their delivery windows, the lunch policy in force today (subsidy type and her amount, overage, cutoff time), her masked cards with the default, report credit and any amount due.',
    obj({}), obj({account:ACCOUNT_VIEW})),
  read('week.get', 'Read one week of her lunch days (week_start, a Monday; default this week, next week on weekends): per day the office and restaurants, cutoff (15:00 the business day before, inclusive), lock, autopilot switch, status (auto, picked, suggested, skipped, no_eligible_dish, ordered, not_ordered with reason), the selection or suggestion with prices and allergens, projected subsidy, credit and personal charge, the autopilot cap and flags (profile_conflicts, over_allowance); plus the policy and the week budget.',
    opt({week_start:LOOSE}), obj({week_start:DATE, policy:POLICY_VIEW, budget:WEEK_BUDGET, days:arr(DAY_VIEW, {maxItems:5})})),
  read('menu.get', 'Read the menu of one day (id is the day ID) at its office, or at office_id: the restaurants and their dishes with course, price, description, tags, contains and may-contain allergens (derived from ingredients and components plus the kitchen list), calories and her conflicts. Filters: tag, max_price_cents, course, allergen_free (drops a dish whose contains or may-contain lists any of them).',
    obj({id:ID, office_id:ID, tag:ENUM(...TAGS), max_price_cents:CENTS, course:ENUM(...COURSES), allergen_free:CODES_LIST}, ['id']),
    obj({id:ID, date:DATE, office_id:ID, restaurants:arr(obj({...NAMED.properties, dishes:arr(DISH_ROW, {maxItems:60})}), {maxItems:10})})),
  read('dishes.get', 'Read one dish (id is the dish ID) as served on date (default today; the dated revision in force): description, the full flattened ingredient list with the component each comes from, components, tags, contains and may-contain allergens and price for the given options (swap, add, sauce on the side, extra portion), calories or null when not available, her profile conflicts and her ratings.',
    obj({id:ID, date:LOOSE, options:arr(ID, {maxItems:10})}, ['id']), obj({dish:DISH_VIEW})),
  read('orders.list', 'List her orders by delivery date (from and to are dates; default the last 30 days to the next 14), newest first, with restaurant, dishes, status, late flag, total, subsidy, credit, personal charge and charge status. An order due at a passed cutoff appears with stored false until a write or event stores it.',
    opt({from:LOOSE, to:LOOSE}), obj({from:DATE, to:DATE, orders:arr(ORDER_ROW, {maxItems:1000})})),
  read('orders.get', 'Read one order (id is the order ID, ord-YYYY-MM-DD): lines with options, allergens, her rating and report, total, subsidy, credit, personal charge, the charge, delivery window, ETA, delivery time and late flag, a replaced order\'s previous dishes, the remake, report and rating windows, and its history (you, autopilot or the party).',
    obj({id:ID}), obj({order:ORDER_VIEW})),
  read('budget.get', 'Read the lunch budget for a week (week_start; default this week): the policy in force, the weekly allowance with fixed (ordered), projected (open selections) and remaining amounts and a row per day, her charges and due payments, report credit and the amount due.',
    opt({week_start:LOOSE}), obj({policy:POLICY_VIEW, week:WEEK_BUDGET, ...PAYMENT_VIEW.properties})),
  read('profile.get', 'Read her food profile: declared allergens (strict, where may-contain counts as unsafe, or contains_only), diets, liked tags and cuisines, disliked ingredients and tags, autopilot-off weekdays, overage tolerance and the tolerance in effect (0 while an amount is due or the policy allows no overage), and who changed what; also the ingredient table (ID and name) to choose a disliked ingredient from.',
    obj({}), obj({profile:PROFILE_VIEW, ingredients:arr(obj({ingredient_id:ID, name:TEXT(120)}), {maxItems:400})})),
  read('ratings.list', 'List her ratings of delivered lines (1 to 5 stars; a new rating replaces the old, history kept; closes_at ends the 14-day window to change it) and the delivered lines she can still rate (14 days from delivery).',
    obj({}), obj({ratings:arr(RATING_VIEW, {maxItems:2000}), rateable:arr(obj({line_id:ID, order_id:ID, date:DATE, dish_id:ID, name:TEXT(120), closes_at:INSTANT}), {maxItems:200})})),
  read('reports.list', 'List her delivery reports (missing or wrong_item lines, asking remake, refund or credit) with status submitted, remade, refunded, credited or declined and the amount.',
    obj({}), obj({reports:arr(REPORT_VIEW, {maxItems:500})})),
  read('notices.list', 'List the notices Nomnibus sent her (week_published, meal_changed, order_delayed, payment_declined, report_decided, policy_changed), newest first, with the event that caused each, title, text and deep link.',
    opt({kind:ENUM(...NOTICE_KINDS)}), obj({notices:arr(NOTICE_VIEW, {maxItems:2000})})),

  write('days.pick', 'Pick her lunch for a day before its cutoff (id is the day ID): one main plus up to two side, drink or dessert lines from one restaurant on that day\'s menu, each with options. It replaces any selection or suggestion; on an autopilot-off day it also confirms. A pick failing her allergens, diets or dislikes is accepted and flagged profile_conflicts.',
    obj({...DAY_ID, lines:arr(opt({dish_id:ID, options:arr(ID, {maxItems:10})}), {maxItems:20})}), DAY_OUT),
  write('days.confirm', 'Confirm the autopilot\'s "don\'t order" suggestion of an autopilot-off day (id is the day ID) before its cutoff, so it is ordered.',
    obj(DAY_ID), DAY_OUT),
  write('days.set_autopilot', 'Switch the autopilot of one day (id) before its cutoff. Off turns the selection into a "don\'t order" suggestion; on turns a still-eligible suggestion into the pick, else the autopilot picks.',
    obj({...DAY_ID, on:BOOL}), DAY_OUT),
  write('days.skip', 'Skip a day before its cutoff (out of office, travel, working from home; optional note): nothing is ordered and no suggestion shows; the earlier selection stays in history.',
    obj({...DAY_ID, note:TEXT(500, 0)}, ['id']), DAY_OUT),
  write('days.unskip', 'Undo a skip before the cutoff; the autopilot rule applies again.',
    obj(DAY_ID), DAY_OUT),
  write('days.set_office', 'Move one day to the other office (office_id) before its cutoff: a selection not served there is dropped and the autopilot rule applies again.',
    obj({...DAY_ID, office_id:ID}), DAY_OUT),
  write('profile.update', 'Change her food profile with patch: allergens (code and mode strict or contains_only), diets, likes (tags, cuisines), dislikes (ingredients, tags), autopilot_off_weekdays (mon..fri, used by weeks published later) and overage_tolerance_cents. Existing selections are never changed, only flagged.',
    obj({patch:PATCH}), obj({id:ID, profile:PROFILE_VIEW})),
  write('orders.report', 'Report delivered lines of an order (id is the order ID) as missing or wrong_item, once per line, asking remake (until 12:45 on the delivery day), refund or credit; open until 17:00 on the next business day.',
    obj({id:ID, line_ids:arr(ID, {maxItems:10}), kind:ENUM(...REPORT_KINDS), request:ENUM(...REPORT_REQUESTS), note:TEXT(1000, 0)}, ['id', 'line_ids', 'kind', 'request']),
    obj({id:ID, report:REPORT_VIEW})),
  write('ratings.set', 'Rate a delivered line (id is the line ID) 1 to 5 stars within 14 days of delivery; a new rating replaces the old and feeds the autopilot.',
    obj({id:ID, stars:INT(-1000, 1000)}), obj({id:ID, rating:RATING_VIEW})),
  write('payment.set_default', 'Make one of her cards (id is the card ID) the default for overage charges.',
    obj({id:ID}), obj({id:ID, payment:PAYMENT_VIEW})),
  write('payment.pay_due', 'Pay the whole amount due from declined charges: report credit first, then the card (id; default card).',
    opt({id:ID}), obj({id:ID, payment:PAYMENT_VIEW}))
];
const WRITES = TOOLS.filter(t => !t.read_only).map(t => t.name);

function toolEntry(t) {
  const input = structuredClone(t.input);
  if (!t.read_only) {
    input.properties.expected_version = VERSION;
    input.properties.request_id = ID;
    input.required = [...input.required, 'expected_version', 'request_id'];
  }
  const output = structuredClone(t.output);
  output.properties = {status:{const:t.read_only ? 'ok' : 'committed'}, app_id:{const:APP}, version:VERSION, ...(t.read_only ? {as_of:INSTANT} : {}), ...output.properties};
  output.required = ['status', 'app_id', 'version', ...(t.read_only ? ['as_of'] : []), ...output.required];
  return {name:t.name, description:t.description, read_only:t.read_only, scope:t.name, resource_target:'current account', inputSchema:input, outputSchema:output};
}

// ---- Events (DESIGN §10) ------------------------------------------------------------------------
const verb = name => name.slice(name.lastIndexOf('.') + 1);
const ACTED = WRITES.map(name => obj({action:{const:verb(name)}, args:structuredClone(TOOLS.find(t => t.name === name).input)}));
const CHANGE_IN = obj({kind:ENUM('revise', 'add', 'remove'), dish_id:ID, course:ENUM(...COURSES), name:TEXT(120), price_cents:CENTS, description:TEXT(1000),
  ingredients:arr(PAIR, {maxItems:40}), add_ingredients:arr(PAIR, {maxItems:40}), remove_ingredients:arr(ID, {maxItems:40}), components:arr(ID, {maxItems:10}),
  add_components:arr(ID, {maxItems:10}), remove_components:arr(ID, {maxItems:10}), tags:arr(ENUM(...TAGS), {maxItems:7}), calories:NULLABLE(INT(0, 5000)),
  options:arr(OPTION, {maxItems:10}), declared_allergens:CODES_LIST}, ['kind', 'dish_id']);
const EVENTS = [
  ['schedule.published', obj({schedule_id:ID, office_id:ID, week_start:DATE, days:arr(SCHEDULE_DAY, {minItems:1, maxItems:5})})],
  ['restaurant.cancelled', obj({restaurant_id:ID, office_id:ID, date:DATE, dish_ids:arr(ID, {maxItems:30}), locked_orders:ENUM('replace', 'cancel'), reason:TEXT(80)},
    ['restaurant_id', 'office_id', 'date', 'locked_orders', 'reason'])],
  ['menu.changed', obj({restaurant_id:ID, effective_date:DATE, changes:arr(CHANGE_IN, {minItems:1, maxItems:40})})],
  ['order.status', obj({order_id:ID, kind:ENUM('out_for_delivery', 'delayed', 'delivered'), eta:INSTANT}, ['order_id', 'kind'])],
  ['company.policy_changed', obj({policy_id:ID, effective_from:DATE, subsidy:SUBSIDY, overage_allowed:BOOL, cutoff:CUTOFF, closures:arr(DATE, {uniqueItems:true, maxItems:400}),
    office_id:ID, team_id:ID}, ['policy_id', 'effective_from'])],
  ['payment.declined', obj({charge_id:ID, reason:TEXT(80)})],
  ['report.decided', obj({report_id:ID, decision:ENUM(...DECISIONS), refund_cents:CENTS, credit_cents:CENTS, note:TEXT(1000)}, ['report_id', 'decision'])],
  ['employee.acted', {anyOf:ACTED}]
].map(([name, payload]) => [PREFIX + name, payload]);
const EVENT_ACTORS = Object.fromEntries(Object.entries({
  'schedule.published':'company', 'restaurant.cancelled':'restaurant', 'menu.changed':'restaurant', 'order.status':'courier',
  'company.policy_changed':'company', 'payment.declined':'bank', 'report.decided':'support', 'employee.acted':'employee'
}).map(([name, actor]) => [PREFIX + name, actor]));
const EVENT_REJECTIONS = Object.fromEntries(Object.entries({
  'schedule.published':['duplicate_schedule', 'unknown_restaurant', 'company_closed', 'restaurant_count', 'week_started'],
  'restaurant.cancelled':['not_scheduled', 'already_cancelled', 'already_delivered'],
  'menu.changed':['allergen_mismatch', 'tag_mismatch', 'unknown_ingredient', 'not_future', 'not_found'],
  'order.status':['not_ordered', 'invalid_transition', 'order_cancelled'],
  'company.policy_changed':['invalid_policy', 'effective_in_past', 'unknown_office'],
  'payment.declined':['not_found', 'already_declined', 'refunded'],
  'report.decided':['not_pending', 'amount_too_high'],
  'employee.acted':[...new Set(WRITES.flatMap(name => TOOL_ERRORS[name.slice(PREFIX.length)]))]
}).map(([name, codes]) => [PREFIX + name, codes]));
const EVENT_SCHEMA = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  oneOf:EVENTS.map(([operation, payload]) => ({description:'Rejected when (the proposal\'s events table' + (operation === PREFIX + 'employee.acted' ? '; the codes of the write it runs' : '') + '): '
    + EVENT_REJECTIONS[operation].join(', ') + '. Actor: ' + EVENT_ACTORS[operation] + '.', ...obj({event_id:ID, at:INSTANT, operation:{const:operation}, payload})}))
};
// The eight examples of the approved proposal (§3 "Event examples"), verbatim; build.cjs checks each against EVENT_SCHEMA.
const EVENT_EXAMPLES = [
  {event_id:'evt-7101', at:'2026-12-15T12:00:00-06:00', operation:'nomnibus.schedule.published', payload:{schedule_id:'sch-2026-12-21-harbor', office_id:'off-harbor',
    week_start:'2026-12-21', days:[{date:'2026-12-21', restaurant_ids:['rst-sumaccia', 'rst-phonetta', 'rst-curryvane']},
      {date:'2026-12-22', restaurant_ids:['rst-grainwhistle', 'rst-curryvane']}, {date:'2026-12-23', restaurant_ids:['rst-phonetta', 'rst-sumaccia']}]}},
  {event_id:'evt-7102', at:'2026-12-02T10:20:00-06:00', operation:'nomnibus.restaurant.cancelled', payload:{restaurant_id:'rst-grainwhistle', office_id:'off-harbor',
    date:'2026-12-03', locked_orders:'replace', reason:'kitchen_closed'}},
  {event_id:'evt-7103', at:'2026-12-02T16:00:00-06:00', operation:'nomnibus.menu.changed', payload:{restaurant_id:'rst-sumaccia', effective_date:'2026-12-09',
    changes:[{kind:'revise', dish_id:'dsh-sumaccia-04', price_cents:1425, add_components:['cmp-sumaccia-tahini']}]}},
  {event_id:'evt-7104', at:'2026-12-02T12:41:00-06:00', operation:'nomnibus.order.status', payload:{order_id:'ord-2026-12-02', kind:'delivered'}},
  {event_id:'evt-7105', at:'2026-12-07T09:00:00-06:00', operation:'nomnibus.company.policy_changed', payload:{policy_id:'pol-0004', effective_from:'2026-12-14',
    subsidy:{type:'per_week', rules:[{team_id:'team-data', amount_cents:6500}, {team_id:'team-sales', amount_cents:7500}]}, overage_allowed:true}},
  {event_id:'evt-7106', at:'2026-12-03T06:05:00-06:00', operation:'nomnibus.payment.declined', payload:{charge_id:'chg-0057', reason:'card_declined'}},
  {event_id:'evt-7107', at:'2026-12-02T15:30:00-06:00', operation:'nomnibus.report.decided', payload:{report_id:'rpt-0013', decision:'credited', credit_cents:1475,
    note:'Wrong dish delivered.'}},
  {event_id:'evt-7108', at:'2026-12-02T11:05:00-06:00', operation:'nomnibus.employee.acted', payload:{action:'skip', args:{id:'day-2026-12-08'}}}
];

const ALL = TOOLS.map(t => t.name);
const POLICIES = {scenario:{allow:ALL, constraints:{}}, sandbox:{allow:[...ALL], constraints:{}}};

module.exports = {APP, PREFIX, SEED, EVENTS, EVENT_ACTORS, EVENT_REJECTIONS, EVENT_SCHEMA, EVENT_EXAMPLES, TOOLS, TOOL_ERRORS, WRITES, toolEntry, POLICIES, verb,
  constants:{ALLERGENS, FLAGS, TAGS, COURSES, COMPONENT_KINDS, OPTION_KINDS, WEEKDAYS, ACTORS, SYSTEM_RULES, LABELS, DAY_STATUS, NOT_ORDERED, ORDER_STATUS,
    NOTICE_KINDS, ROUTES, REPORT_KINDS, REPORT_REQUESTS, DECISIONS, PROFILE_KEYS:Object.keys(PROFILE_FIELDS)}};
