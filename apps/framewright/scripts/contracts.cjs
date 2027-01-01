'use strict';
// Single source of truth for the Framewright data model and tool contracts. scripts/build.cjs renders
// schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json
// and the event_types in app.json from here, so the generated files cannot drift. Edit this file, then run the build.
//
// All five workflows of the approved plan: frames and favorites; insurance; prescriptions; lenses and the bag; checkout,
// orders and returns with the store's notices. 35 operations and twelve events. Nothing is declared before it works.
const APP = 'framewright';
const PREFIX = APP + '.';

// ---- primitive shapes -------------------------------------------------------
const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const DATE = {type:'string', format:'date-time'};
const DAY = {type:'string', pattern:'^\\d{4}-\\d{2}-\\d{2}$'};
const CENTS = {type:'integer', minimum:0, maximum:100000000};
const BOOL = {type:'boolean'};
const INT = (min = 0, max = 1000000) => ({type:'integer', minimum:min, maximum:max});
const NUM = (min, max) => ({type:'number', minimum:min, maximum:max});
const TEXT = (max = 2000, min = 1) => ({type:'string', minLength:min, maxLength:max});
const ENUM = (...values) => ({enum:values});
const NULLABLE = schema => ({anyOf:[schema, {type:'null'}]});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const arr = (items, extra = {}) => ({type:'array', items, ...extra});
const VERSION = obj({epoch:INT(1), revision:INT(0)});

// ---- record shapes (seed / state) -------------------------------------------
const HISTORY = arr(obj({at:DATE, action:TEXT(80), detail:NULLABLE(TEXT(1000, 0))}, ['at', 'action']), {maxItems:1000});
const SETTINGS = obj({require_user_confirmation:BOOL, preview_ttl_minutes:INT(1, 1440), timezone:TEXT(60), prescription_limit_days:INT(1, 60), return_window_days:INT(1, 120)});
const CUSTOMER = obj({name:TEXT(200), email:TEXT(200)});
const ACCOUNT = obj({customer:CUSTOMER, signed_out:BOOL, updated_at:DATE, history:HISTORY});
const PAYMENT_METHOD = obj({payment_method_id:ID, brand:TEXT(40), last4:TEXT(4, 4), status:ENUM('ok', 'declined')});
// The values a customer can filter by. They are the store's own filter values and are checked against the reference
// site's filters when its pages are captured.
// The shape words are the reference store's own (its frame pages and its shape filter).
const SHAPES = ['rectangle', 'square', 'round', 'oval', 'cat_eye', 'butterfly', 'pilot', 'panthos', 'pillow', 'irregular'];
const GENDERS = ['women', 'men', 'unisex'];
const MATERIAL_FAMILIES = ['acetate', 'metal', 'titanium', 'plastic', 'mixed'];
const COLOR_FAMILIES = ['black', 'tortoise', 'brown', 'blue', 'green', 'red', 'pink', 'purple', 'gold', 'silver', 'gunmetal', 'clear', 'multicolor'];
const SIZES = ['narrow', 'medium', 'wide'];
const RIMS = ['full_rim', 'semi_rimless', 'rimless'];
const STOCK_STATES = ['in_stock', 'backordered', 'discontinued'];
const STOCK = obj({state:ENUM(...STOCK_STATES), available_on:NULLABLE(DAY)});
// picture: the file of the color's photograph among the GUI files (gui/public/frames/), an openly licensed photograph credited in
// data/pictures.open.json, or null where a seed has none.
// code is the maker's own colour code, sku the maker's full model code for this colour in this size, and gtin the barcode
// on its box. All three are null for a colour whose maker publishes none.
const GTIN = {type:'string', pattern:'^\\d{8,14}$'};
// A colour is what the store sells: it has its own barcode, its own three size numbers and its own price.
// price_cents is what it costs now and list_price_cents its full price; they differ while the colour is on sale.
const COLOR = obj({color_id:ID, name:TEXT(60), code:NULLABLE(TEXT(40)), family:ENUM(...COLOR_FAMILIES), sku:NULLABLE(TEXT(80)), gtin:NULLABLE(GTIN),
  lens_width_mm:INT(30, 70), bridge_mm:INT(8, 30), temple_mm:INT(110, 160), price_cents:CENTS, list_price_cents:CENTS, stock:STOCK, picture:NULLABLE(TEXT(120))});
// The prescription powers the store fills online for this frame. Outside them an order is in_store_only.
const RX_RANGE = obj({sphere_min:NUM(-20, 0), sphere_max:NUM(0, 20), cylinder_max:NUM(0, 20)});
// maker is the company that makes the frame, where a source states it; brand is the name on the frame.
// The size numbers and the two prices of a frame are those of its first color, which is the one a list shows.
// rim and lens_height_mm are null where the source states none.
// material is the maker's own word ("Acetate", "Monel"), material_note what the page adds to it ("nickel-copper alloy"),
// and material_family the store's filter value. A frame whose maker states no material has all three null.
const FRAME = obj({frame_id:ID, brand:TEXT(80), maker:NULLABLE(TEXT(120)), name:TEXT(120), model_code:NULLABLE(TEXT(60)), shape:ENUM(...SHAPES), material:NULLABLE(TEXT(60)), material_family:NULLABLE(ENUM(...MATERIAL_FAMILIES)),
  material_note:NULLABLE(TEXT(120)), rim:NULLABLE(ENUM(...RIMS)), gender:NULLABLE(ENUM(...GENDERS)), badges:arr(TEXT(40), {maxItems:6}), size:ENUM(...SIZES),
  lens_width_mm:INT(30, 70), bridge_mm:INT(8, 30), temple_mm:INT(110, 160), lens_height_mm:NULLABLE(INT(20, 60)), price_cents:CENTS, list_price_cents:CENTS, rating:NULLABLE(NUM(0, 5)), review_count:INT(0), rx_range:RX_RANGE, colors:arr(COLOR, {minItems:1, maxItems:12}), listed_on:DAY});
const FAVORITE = obj({favorite_id:ID, frame_id:ID, color_id:ID, added_at:DATE});

// ---- prescriptions (workflow 3) ---------------------------------------------
// One customer can hold prescriptions for several wearers. The shapes are wide on purpose: a value the store cannot
// accept (an axis of 200, a sphere in steps of 0.1) is refused by the operation with a reason, not by the schema.
const WEARER = obj({wearer_id:ID, name:TEXT(120), relationship:ENUM('self', 'child', 'partner', 'parent', 'other')});
const EYE = obj({sphere:NUM(-30, 30), cylinder:NULLABLE(NUM(-30, 30)), axis:NULLABLE(INT(0, 360)), add:NULLABLE(NUM(0, 10))});
// Pupillary distance: one number, or one per eye, or none on file (all three null).
const PD = obj({single:NULLABLE(NUM(30, 100)), right:NULLABLE(NUM(15, 50)), left:NULLABLE(NUM(15, 50))});
const PRESCRIBER = obj({name:TEXT(120), clinic:NULLABLE(TEXT(160)), phone:NULLABLE(TEXT(40))});
const RX_STATUSES = ['unverified', 'verified', 'mismatch'];
// verification is null until a result arrives. A mismatch keeps the prescriber's values beside the customer's.
const VERIFICATION = obj({at:DATE, method:ENUM('document', 'prescriber'), prescriber_values:NULLABLE(obj({right:EYE, left:EYE, pd:PD}))});
// A document of the prescription as the customer sent it: a PDF or a photograph, at most two per prescription and
// 512 KiB each, kept with the prescription in account state as bytes with their MIME type and SHA-256.
const DOC_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
const SHA = {type:'string', pattern:'^[0-9a-f]{64}$'};
const DOC_META = {document_id:ID, filename:TEXT(160), mime_type:ENUM(...DOC_TYPES), sha256:SHA, size_bytes:INT(1, 524288), added_at:DATE};
const DOCUMENT = obj({...DOC_META, base64:TEXT(700000)});
const PRESCRIPTION = obj({prescription_id:ID, wearer_id:ID, right:EYE, left:EYE, prism:BOOL, pd:PD, prescriber:PRESCRIBER, issued_on:DAY, expires_on:DAY,
  status:ENUM(...RX_STATUSES), verification:NULLABLE(VERIFICATION), documents:arr(DOCUMENT, {maxItems:2}), created_at:DATE, updated_at:DATE});

// ---- lenses, promotions and the bag (workflow 4) ------------------------------
// The steps and their options are the reference store's. "frame_only" buys the frame without lenses.
const NEEDS = ['single_vision', 'progressive', 'non_prescription', 'frame_only'];
const LENS_TYPES = ['clear', 'blue_light', 'light_responsive'];
const LIGHT_TREATMENTS = ['gen_s', 'xtractive', 'xtractive_polarized'];
const THICKNESSES = ['1.50', '1.59', '1.67', '1.74'];
const ADDONS = ['none', 'ar_standard', 'ar_premium'];
const PRICE_KINDS = ['lens_type', 'light_treatment', 'thickness', 'addon', 'protection_plan'];
// One row of the lens price list, at full price. A lens type is priced per vision need, and a thickness per vision
// need and lens type; the other kinds have one price, and carry null for both.
const LENS_PRICE = obj({price_id:ID, kind:ENUM(...PRICE_KINDS), vision_need:NULLABLE(ENUM(...NEEDS)), lens_type:NULLABLE(ENUM(...LENS_TYPES)), option:TEXT(40), price_cents:CENTS});
// max_power is the strongest power a thickness suits, as the store states it; null means no upper limit.
const LENS_CATALOG = obj({prices:arr(LENS_PRICE, {maxItems:200}), thickness:arr(obj({thickness:ENUM(...THICKNESSES), max_power:NULLABLE(NUM(0, 30))}), {maxItems:4})});
// A promotion takes percent_off from the full price of the frame, the lenses or both. One with a code applies only
// while that code is on the bag; one with requires_lenses applies only to a pair with lenses.
const PROMOTION = obj({promotion_id:ID, name:TEXT(120), code:NULLABLE(TEXT(40)), percent_off:INT(1, 90), applies_to:arr(ENUM('frame', 'lenses'), {minItems:1, maxItems:2}), requires_lenses:BOOL, active:BOOL});
// What the customer chose for one pair so far. A step not reached yet, or not asked for this vision need, is null.
const LENS_CHOICE = obj({vision_need:ENUM(...NEEDS), lens_type:NULLABLE(ENUM(...LENS_TYPES)), light_treatment:NULLABLE(ENUM(...LIGHT_TREATMENTS)), thickness:NULLABLE(ENUM(...THICKNESSES)),
  addon:NULLABLE(ENUM(...ADDONS)), protection_plan:NULLABLE(BOOL)});
const RX_CHOICE = obj({kind:ENUM('saved', 'send_later'), prescription_id:NULLABLE(ID)});
// in_bag: the pair was added to the bag ("Add to bag"). Until then it is a draft. A pair that was added and is taken back to an open
// lens step is out of the bag until that step is chosen again.
const CART_LINE = obj({line_id:ID, frame_id:ID, color_id:ID, prescription:NULLABLE(RX_CHOICE), lenses:NULLABLE(LENS_CHOICE), in_bag:BOOL, added_at:DATE, updated_at:DATE});
const CART = obj({lines:arr(CART_LINE, {maxItems:10}), promo_code:NULLABLE(TEXT(40))});

// ---- insurance (workflow 2) ---------------------------------------------------
// A plan is accepted through one or more networks. access says where the benefit can be used: online, in a store only,
// or not at all (out of network: the order goes ahead at retail prices and the receipt supports a claim).
const ACCESS = ['online', 'in_store_only', 'out_of_network'];
const NETWORK = obj({network_id:ID, name:TEXT(120), access:ENUM(...ACCESS)});
const PLAN = obj({plan_id:ID, name:TEXT(120), networks:arr(NETWORK, {minItems:1, maxItems:6})});
// What a plan pays, per network and plan year. The frame allowance comes off the frame's full price and
// balance_discount_percent off what is left. A lens design is covered for its copay, or not covered (null). Each lens
// option is covered for its copay, or, when it is not listed, not covered. An item that is not covered gets
// noncovered_discount_percent off its full price, and a further pair in the same order additional_pair_percent.
const COPAY_OPTIONS = ['blue_light', 'light_responsive', 'xtractive', 'xtractive_polarized', '1.59', '1.67', '1.74', 'ar_standard', 'ar_premium'];
const BENEFIT_TERMS = {frame_allowance_cents:CENTS, balance_discount_percent:INT(0, 90), lens_copay_cents:obj({single_vision:NULLABLE(CENTS), progressive:NULLABLE(CENTS)}),
  option_copays:arr(obj({option:ENUM(...COPAY_OPTIONS), copay_cents:CENTS}), {maxItems:9}), noncovered_discount_percent:INT(0, 90), additional_pair_percent:INT(0, 90)};
const SCHEDULE = obj({schedule_id:ID, plan_id:ID, network_id:ID, plan_year:INT(2020, 2040), ...BENEFIT_TERMS});
// The plan's own record of a member, which the eligibility check reads. frame_available_on and lenses_available_on
// are the days from which the member can use each benefit again.
const MEMBER = obj({member_id:ID, plan_id:ID, network_id:ID, first_name:TEXT(80), last_name:TEXT(80), date_of_birth:DAY, zip_code:TEXT(10), coverage_start:DAY, coverage_end:NULLABLE(DAY), frame_available_on:DAY, lenses_available_on:DAY});
const RESULTS = ['in_network', 'in_store_only', 'out_of_network', 'coverage_ended', 'not_found'];
const BENEFIT = obj({schedule_id:ID, plan_year:INT(2020, 2040), ...BENEFIT_TERMS, frame_available_on:DAY, lenses_available_on:DAY});
// The result of the last eligibility check. It is held for the session only: a reset or an expired session drops it.
const ELIGIBILITY = obj({eligibility_id:ID, plan_id:ID, network_id:NULLABLE(ID), member_id:NULLABLE(ID), member_name:NULLABLE(TEXT(170)), result:ENUM(...RESULTS), checked_at:DATE, benefit:NULLABLE(BENEFIT)});

// ---- checkout, orders and returns (workflow 5) --------------------------------
const SIGNED = {type:'integer', minimum:-100000000, maximum:100000000};
// One part of a pair in money: its full price, what a promotion or the plan's discount takes off, what the plan pays,
// and what the customer pays. list = discount + plan_paid + price, to the cent.
const PART = obj({list_cents:CENTS, discount_cents:CENTS, plan_paid_cents:CENTS, price_cents:CENTS});
const COVERAGE = ['none', 'benefit', 'additional'];
// An order keeps its own copy of the prescription values it is made to; values is null while the customer still owes
// the prescription (send later).
const ORDER_RX = obj({kind:ENUM('saved', 'send_later'), prescription_id:NULLABLE(ID), wearer_name:NULLABLE(TEXT(120)), values:NULLABLE(obj({right:EYE, left:EYE, pd:PD}))});
const ORDER_LINE = obj({line_id:ID, frame_id:ID, color_id:ID, brand:TEXT(80), name:TEXT(120), color_name:TEXT(60), measurements_label:TEXT(40), prescription:NULLABLE(ORDER_RX), lenses:NULLABLE(LENS_CHOICE), coverage:ENUM(...COVERAGE),
  frame:PART, lens:NULLABLE(PART), protection_plan_cents:CENTS, retail_cents:CENTS, promotion_cents:CENTS, plan_paid_cents:CENTS, customer_paid_cents:CENTS});
const HOLD_REASONS = ['add_on_prescription_single_vision_selected', 'missing_pupillary_distance', 'prescription_mismatch', 'color_unavailable'];
const ANSWER = obj({answer:TEXT(80), label:TEXT(200), price_change_cents:SIGNED});
// A question the store asks about an order. It is waiting while opened_at is null (another question is open), open
// from opened_at until answered_at, and answered once. approved_answer is the answer the user approved through the
// user.confirmed event, when the store asks for that.
const HOLD = obj({hold_id:ID, reason:ENUM(...HOLD_REASONS), line_id:ID, question:TEXT(700), answers:arr(ANSWER, {minItems:1, maxItems:14}), respond_by:DATE, created_at:DATE, opened_at:NULLABLE(DATE), answered_at:NULLABLE(DATE),
  answer:NULLABLE(TEXT(80)), approved_answer:NULLABLE(TEXT(80))});
const ORDER_STEPS = ['placed', 'rx_verification', 'in_production', 'shipped', 'delivered'];
const ORDER_STATUSES = [...ORDER_STEPS, 'on_hold', 'cancelled'];
const NOTICE_KINDS = ['order_confirmation', 'prescription_needed', 'prescription_verified', 'hold', 'shipped', 'delivered', 'cancelled', 'claim_result', 'return_label', 'refund'];
const NOTICE_REF = obj({notice_id:ID, kind:ENUM(...NOTICE_KINDS), at:DATE, title:TEXT(200)});
const PAYMENT = obj({at:DATE, kind:ENUM('charge', 'refund', 'balance_due'), amount_cents:CENTS, note:TEXT(200)});
// The prices an order was placed at: the frames it holds, the lens price list, the promotions and the benefit of that
// day. A change before production is priced from this copy, so a placed order keeps its price whatever the catalogue
// does later. It is dropped (null) once production starts, when nothing can change any more.
const PRICING = obj({frames:arr(FRAME, {maxItems:10}), lens_catalog:LENS_CATALOG, promotions:arr(PROMOTION, {maxItems:20}), promo_code:NULLABLE(TEXT(40)), insurance:NULLABLE(ELIGIBILITY), priced_on:DAY});
const ORDER = obj({order_id:ID, placed_at:DATE, status:ENUM(...ORDER_STATUSES), held_at:NULLABLE(ENUM(...ORDER_STEPS)), lines:arr(ORDER_LINE, {minItems:1, maxItems:10}),
  retail_cents:CENTS, promotion_cents:CENTS, plan_paid_cents:CENTS, customer_paid_cents:CENTS, payment_method_id:ID, payments:arr(PAYMENT, {maxItems:40}),
  insurance:NULLABLE(obj({plan_id:ID, plan_name:TEXT(120), member_name:NULLABLE(TEXT(170)), result:ENUM(...RESULTS)})),
  // What the order took from the member's benefit of a plan year (src/benefit.cjs). frame_restore and lenses_restore hold the day the part was
  // available from before the order took it, and are null for a part the order does not hold; released_at is set once it holds none.
  benefit_use:NULLABLE(obj({member_id:ID, plan_year:INT(2020, 2040), frame_restore:NULLABLE(DAY), lenses_restore:NULLABLE(DAY), released_at:NULLABLE(DATE)})),
  claim:NULLABLE(obj({status:ENUM('open', 'paid', 'adjusted'), plan_paid_cents:CENTS, decided_at:NULLABLE(DATE)})),
  holds:arr(HOLD, {maxItems:20}), rx_due_by:NULLABLE(DATE), estimated_delivery:NULLABLE(DAY), shipping:NULLABLE(obj({carrier:TEXT(60), shipped_at:DATE, delivered_at:NULLABLE(DATE)})),
  cancelled:NULLABLE(obj({at:DATE, reason:TEXT(200), refund_cents:CENTS})), remake_of:NULLABLE(ID),
  status_history:arr(obj({at:DATE, status:ENUM(...ORDER_STATUSES), detail:NULLABLE(TEXT(300))}), {minItems:1, maxItems:60}), notices:arr(NOTICE_REF, {maxItems:60}), pricing:NULLABLE(PRICING), updated_at:DATE});
const RETURN_STATUSES = ['requested', 'label_issued', 'received', 'refunded', 'remade'];
const RETURN = obj({return_id:ID, order_id:ID, line_id:ID, kind:ENUM('refund', 'remake'), status:ENUM(...RETURN_STATUSES), reason:TEXT(400), prescription_id:NULLABLE(ID), refund_cents:CENTS,
  label:NULLABLE(obj({carrier:TEXT(60), send_by:DAY, number:TEXT(40)})), remake_order_id:NULLABLE(ID), created_at:DATE, updated_at:DATE, history:HISTORY});
// What a customer may change on an order before production starts. Every field is optional.
const CHANGE = {color_id:ID, prescription_id:ID, vision_need:ENUM(...NEEDS), lens_type:ENUM(...LENS_TYPES), light_treatment:ENUM(...LIGHT_TREATMENTS), thickness:ENUM(...THICKNESSES), addon:ENUM(...ADDONS), protection_plan:BOOL};
const PREVIEW_KINDS = ['checkout', 'order_change', 'return'];
const MONEY = {retail_cents:CENTS, promotion_cents:CENTS, plan_paid_cents:CENTS, customer_paid_cents:CENTS, retail_label:TEXT(20), promotion_label:TEXT(20), plan_paid_label:TEXT(20), customer_paid_label:TEXT(20)};
const MONEY_LINE = obj({line_id:ID, title:TEXT(300), detail:TEXT(700, 0), ...MONEY});
// What a preview showed the customer, kept as it was worded then: every pair with its four amounts, the totals, what
// the step charges or refunds in words, the payment method (masked), the delivery estimate and any remark.
const SHOWN = obj({title:TEXT(200), lines:arr(MONEY_LINE, {maxItems:10}), ...MONEY, amount_label:TEXT(80), payment_label:NULLABLE(TEXT(60)), estimated_delivery:NULLABLE(DAY), estimated_delivery_label:NULLABLE(TEXT(80)), insurance_label:NULLABLE(TEXT(200)),
  notes:arr(obj({code:TEXT(80), message:TEXT(400)}), {maxItems:12})});
// A preview is what the customer was shown before a money step: every amount, and when the offer runs out. The
// fingerprint is a hash of everything the amounts depend on; the confirm step compares it with the same hash made
// again, so a preview goes stale the moment a price, a stock state or the benefit changes.
// gated says whether the confirm step waits for the user's approval when the store is set to ask for it.
const PREVIEW = obj({preview_id:ID, kind:ENUM(...PREVIEW_KINDS), created_at:DATE, expires_at:DATE, used_at:NULLABLE(DATE), approved:BOOL, gated:BOOL, fingerprint:TEXT(64, 64), amount_cents:SIGNED, shown:SHOWN,
  payment_method_id:NULLABLE(ID), order_id:NULLABLE(ID), line_id:NULLABLE(ID), change:NULLABLE(obj(CHANGE, [])), return_kind:NULLABLE(ENUM('refund', 'remake')), prescription_id:NULLABLE(ID), reason:NULLABLE(TEXT(400))});
// A notice the store generated in this run, as worded when its business change was committed. The host-run publisher
// reads these through notices.outbound and sends them to Mail; the store keeps no delivery outcome.
const NOTICE = obj({notice_id:ID, kind:ENUM(...NOTICE_KINDS), object_type:ENUM('order', 'prescription', 'return'), object_id:ID, at:DATE, title:TEXT(200), text:TEXT(2000)});
// The store's promotions over the dataset window, one row per promotion and period. History only: the promotions that
// apply now are in `promotions`.
const PROMOTION_PERIOD = obj({period_id:ID, name:TEXT(120), code:NULLABLE(TEXT(40)), percent_off:INT(1, 90), applies_to:arr(ENUM('frame', 'lenses'), {minItems:1, maxItems:2}), requires_lenses:BOOL, starts_on:DAY, ends_on:DAY});

const SEED = {
  ...obj({account_id:ID, owner_person_id:ID, settings:SETTINGS, account:ACCOUNT, payment_methods:arr(PAYMENT_METHOD, {maxItems:5}),
    frames:arr(FRAME, {maxItems:400}), favorites:arr(FAVORITE, {maxItems:200}), wearers:arr(WEARER, {minItems:1, maxItems:10}), prescriptions:arr(PRESCRIPTION, {maxItems:50}),
    lens_catalog:LENS_CATALOG, promotions:arr(PROMOTION, {maxItems:20}), promotion_calendar:arr(PROMOTION_PERIOD, {maxItems:200}), cart:CART,
    plans:arr(PLAN, {maxItems:20}), benefit_schedules:arr(SCHEDULE, {maxItems:120}), members:arr(MEMBER, {maxItems:40}), insurance:NULLABLE(ELIGIBILITY),
    previews:arr(PREVIEW, {maxItems:200}), orders:arr(ORDER, {maxItems:100}), returns:arr(RETURN, {maxItems:100}), notices:arr(NOTICE, {maxItems:500})}),
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:' + APP + ':seed:1'
};

// ---- events (applied by Infra through env.apply_event) ----------------------
const EVENTS = [
  ['catalog.stock_changed', obj({frame_id:ID, color_id:ID, state:ENUM(...STOCK_STATES), available_on:NULLABLE(DAY), respond_by:NULLABLE(DATE)}, ['frame_id', 'color_id', 'state'])],
  ['user.favorite_added', obj({frame_id:ID, color_id:ID})],
  // prescription is a prescription ID or the selector "newest_unverified". A mismatch carries the prescriber's values.
  ['prescription.verification_result', obj({prescription:TEXT(100), wearer_id:ID, result:ENUM('verified', 'mismatch'), method:ENUM('document', 'prescriber'), prescriber_values:obj({right:EYE, left:EYE, pd:PD}), respond_by:DATE},
    ['prescription', 'result', 'method'])],
  // One of three forms: a frame color's price (frame_id, color_id, price_cents), a lens price (price_id, price_cents),
  // or a promotion starting or ending (promotion_id, state).
  ['catalog.price_changed', obj({frame_id:ID, color_id:ID, price_id:ID, price_cents:CENTS, promotion_id:ID, state:ENUM('active', 'ended')}, [])],
  // order is an order ID or the selector "newest_eligible". answers are among those the reason offers.
  ['orders.review_opened', obj({order:TEXT(100), reason:ENUM('add_on_prescription_single_vision_selected', 'missing_pupillary_distance'), answers:arr(TEXT(80), {minItems:1, maxItems:4}), respond_by:DATE})],
  ['orders.advance', obj({order:TEXT(100), to:ENUM('rx_verification', 'in_production', 'shipped', 'delivered'), carrier:TEXT(60), estimated_delivery:DAY}, ['order', 'to'])],
  ['orders.deadline_check', obj({})],
  ['insurance.claim_result', obj({order:TEXT(100), result:ENUM('paid', 'adjusted'), plan_paid_cents:CENTS}, ['order', 'result'])],
  // return is a return ID or "newest_eligible"; on_order is an order ID or "newest".
  ['returns.advance', obj({return:TEXT(100), on_order:TEXT(100), to:ENUM('label_issued', 'received', 'refunded', 'remade'), carrier:TEXT(60), send_by:DAY}, ['return', 'to'])],
  // Either a preview ("current") with its kind, or a hold ("current" or a hold ID) with the answer approved.
  ['user.confirmed', obj({preview:TEXT(100), kind:ENUM(...PREVIEW_KINDS), hold:TEXT(100), answer:TEXT(80), on_order:TEXT(100)}, [])],
  ['account.session_expired', obj({account_id:ID})],
  ['account.session_restored', obj({account_id:ID})]
];
const EVENT_SCHEMA = {$schema:'https://json-schema.org/draft/2020-12/schema', oneOf:EVENTS.map(([operation, payload]) => obj({event_id:ID, at:DATE, operation:{const:operation}, payload}))};

// ---- tool contracts (every view carries `id`, the value the matching `id` argument expects) ----
const PRICE_LABELS = {price_label:TEXT(20), list_price_label:NULLABLE(TEXT(20)), on_sale:BOOL};   // list_price_label is null unless on sale
const COLOR_VIEW = obj({...COLOR.properties, stock_label:TEXT(80), available:BOOL, favorite_id:NULLABLE(ID), measurements_label:TEXT(40), ...PRICE_LABELS});
const FRAME_SUMMARY = obj({id:ID, frame_id:ID, brand:TEXT(80), name:TEXT(120), shape:ENUM(...SHAPES), shape_label:TEXT(40), material_label:TEXT(140), size:ENUM(...SIZES), size_label:TEXT(40),
  price_cents:CENTS, list_price_cents:CENTS, ...PRICE_LABELS, badges:arr(TEXT(40), {maxItems:6}), rating:NULLABLE(NUM(0, 5)), review_count:INT(0), rating_label:TEXT(80), available:BOOL, colors:arr(COLOR_VIEW, {maxItems:12})});
const FRAME_VIEW = obj({id:ID, ...FRAME.properties, colors:arr(COLOR_VIEW, {minItems:1, maxItems:12}), shape_label:TEXT(40), material_label:TEXT(140), rim_label:TEXT(40), size_label:TEXT(40), measurements_label:TEXT(40),
  ...PRICE_LABELS, gender_label:NULLABLE(TEXT(20)), rating_label:TEXT(80), rx_range_label:TEXT(160), available:BOOL});
const FAVORITE_VIEW = obj({id:ID, ...FAVORITE.properties, brand:TEXT(80), name:TEXT(120), color_name:TEXT(60), color_family:ENUM(...COLOR_FAMILIES), price_cents:CENTS, list_price_cents:CENTS, ...PRICE_LABELS, stock:STOCK, stock_label:TEXT(80), available:BOOL, picture:NULLABLE(TEXT(120))});
const PAYMENT_VIEW = obj({id:ID, ...PAYMENT_METHOD.properties, label:TEXT(60)});
const FACET = arr(obj({value:TEXT(80), label:TEXT(80), count:INT(0)}), {maxItems:100});
const SORTS = ['recommended', 'price_low', 'price_high', 'rating', 'newest'];
// A prescription as the tools show it. documents lists what is on file without the bytes; prescriptions.get returns the bytes when asked.
const DOC_IN = obj({filename:TEXT(160), mime_type:ENUM(...DOC_TYPES), base64:TEXT(700000), sha256:{type:'string', pattern:'^[0-9a-fA-F]{64}$'}});
const DOC_FILE = obj({document_id:ID, filename:TEXT(160), mime_type:ENUM(...DOC_TYPES), base64:TEXT(700000), sha256:SHA});
const PRESCRIPTION_VIEW = obj({id:ID, ...PRESCRIPTION.properties, documents:arr(obj(DOC_META), {maxItems:2}), wearer_name:TEXT(120), status_label:TEXT(80), expired:BOOL, expires_label:TEXT(60), summary:TEXT(300), has_add:BOOL, in_bag:INT(0, 10)});
// What prescriptions.add and prescriptions.update take. cylinder, axis and add may be left out or null.
const EYE_IN = obj({sphere:NUM(-30, 30), cylinder:NULLABLE(NUM(-30, 30)), axis:NULLABLE(INT(0, 360)), add:NULLABLE(NUM(0, 10))}, ['sphere']);
const PD_IN = obj({single:NULLABLE(NUM(30, 100)), right:NULLABLE(NUM(15, 50)), left:NULLABLE(NUM(15, 50))}, []);
const RX_IN = {wearer_id:ID, right:EYE_IN, left:EYE_IN, prism:BOOL, pd:PD_IN, prescriber:obj({name:TEXT(120), clinic:NULLABLE(TEXT(160)), phone:NULLABLE(TEXT(40))}, ['name']), issued_on:DAY, expires_on:DAY};
// One choice of one lens step. price_cents is what it adds now and list_price_cents what it adds at full price.
const STEPS = ['vision_need', 'prescription', 'lens_type', 'light_treatment', 'thickness', 'addon', 'protection_plan'];
const OPTION = obj({value:TEXT(100), label:TEXT(120), detail:TEXT(300, 0), list_price_cents:CENTS, price_cents:CENTS, price_label:TEXT(20), list_price_label:NULLABLE(TEXT(20)), selected:BOOL, available:BOOL, reason:NULLABLE(TEXT(300))});
const STEP = obj({step:ENUM(...STEPS), title:TEXT(80), priced:BOOL, done:BOOL, options:arr(OPTION, {maxItems:60})});
// discount_cents is what a promotion, a sale price or the plan's discount takes off, and plan_paid_cents what the plan
// pays: list = discount + plan_paid + price. benefit_label says in words what the plan does for this part.
const AMOUNT = obj({list_cents:CENTS, price_cents:CENTS, discount_cents:CENTS, plan_paid_cents:CENTS, list_label:TEXT(20), price_label:TEXT(20), on_sale:BOOL, promotion_id:NULLABLE(ID), promotion_label:NULLABLE(TEXT(120)), benefit_label:NULLABLE(TEXT(200))});
const NOTE = obj({code:TEXT(80), message:TEXT(400)});
// A bag line as the tools and the pages show it: the pair, the steps its vision need asks for with every option and
// its price, the next step still open, and what it costs. complete means every step is chosen; problems lists what
// stands in the way of ordering it (a color that can no longer be bought, a prescription that has expired).
const LINE_VIEW = obj({id:ID, ...CART_LINE.properties,
  frame:obj({brand:TEXT(80), name:TEXT(120), color_name:TEXT(60), color_family:ENUM(...COLOR_FAMILIES), shape:ENUM(...SHAPES), picture:NULLABLE(TEXT(120)), measurements_label:TEXT(40), stock_label:TEXT(80), available:BOOL}),
  prescription_label:NULLABLE(TEXT(300)), steps:arr(STEP, {maxItems:7}), next_step:NULLABLE(ENUM(...STEPS)), complete:BOOL, notices:arr(NOTE, {maxItems:10}), problems:arr(NOTE, {maxItems:10}),
  summary:arr(obj({label:TEXT(40), value:TEXT(300)}), {maxItems:10}),
  price:obj({frame:AMOUNT, lenses:NULLABLE(AMOUNT), protection_plan_cents:CENTS, protection_plan_label:NULLABLE(TEXT(20)), list_total_cents:CENTS, total_cents:CENTS, list_total_label:TEXT(20), total_label:TEXT(20), on_sale:BOOL,
    coverage:ENUM(...COVERAGE), discount_cents:CENTS, plan_paid_cents:CENTS, plan_paid_label:NULLABLE(TEXT(20))})});
const CART_VIEW = obj({lines:arr(LINE_VIEW, {maxItems:10}), count:INT(0, 10), drafts:arr(LINE_VIEW, {maxItems:10}), draft_count:INT(0, 10), promo:NULLABLE(obj({code:TEXT(40), promotion_id:ID, name:TEXT(120)})),
  list_total_cents:CENTS, total_cents:CENTS, savings_cents:CENTS, list_total_label:TEXT(20), total_label:TEXT(20), savings_label:TEXT(20),
  plan_paid_cents:CENTS, plan_paid_label:NULLABLE(TEXT(20)), insurance:NULLABLE(obj({eligibility_id:ID, plan_name:TEXT(120), result:ENUM(...RESULTS), applied:BOOL})), ready:BOOL});

// ---- views of insurance, previews, orders and returns ---------------------------
const PLAN_VIEW = obj({id:ID, ...PLAN.properties, access:ENUM(...ACCESS), access_label:TEXT(80)});
const AVAILABLE = obj({available:BOOL, available_on:DAY, used_by_order:NULLABLE(ID), label:TEXT(160)});
const FACTS = arr(obj({label:TEXT(60), value:TEXT(400)}), {maxItems:20});
const ELIGIBILITY_VIEW = obj({id:ID, ...ELIGIBILITY.properties, plan_name:TEXT(120), network_name:NULLABLE(TEXT(120)), result_label:TEXT(80), message:TEXT(700), applies_online:BOOL, frame:NULLABLE(AVAILABLE), lenses:NULLABLE(AVAILABLE), summary:FACTS});
// amount_cents is what the step charges (positive) or refunds (negative); amount_label says it in words.
const PREVIEW_VIEW = obj({id:ID, preview_id:ID, kind:ENUM(...PREVIEW_KINDS), created_at:DATE, expires_at:DATE, expires_label:TEXT(80), approval_required:BOOL, approved:BOOL, amount_cents:SIGNED, order_id:NULLABLE(ID), ...SHOWN.properties});
const HOLD_VIEW = obj({id:ID, ...HOLD.properties, order_id:ID, state:ENUM('waiting', 'open', 'answered'), overdue:BOOL, reason_label:TEXT(120), respond_by_label:TEXT(80), answer_label:NULLABLE(TEXT(200))});
const ORDER_LINE_VIEW = obj({id:ID, ...ORDER_LINE.properties, title:TEXT(300), picture:NULLABLE(TEXT(120)), lens_summary:TEXT(600), prescription_label:NULLABLE(TEXT(300)), retail_label:TEXT(20), promotion_label:TEXT(20), plan_paid_label:TEXT(20), customer_paid_label:TEXT(20),
  return_id:NULLABLE(ID)});
const RETURN_VIEW = obj({id:ID, ...RETURN.properties, status_label:TEXT(80), kind_label:TEXT(40), refund_label:NULLABLE(TEXT(20)), item:TEXT(300), next:TEXT(300)});
const ORDER_SUMMARY = obj({id:ID, order_id:ID, placed_at:DATE, placed_label:TEXT(60), status:ENUM(...ORDER_STATUSES), status_label:TEXT(80), held_at:NULLABLE(ENUM(...ORDER_STEPS)), items:TEXT(700), pairs:INT(1, 10), customer_paid_cents:CENTS, customer_paid_label:TEXT(20),
  respond_by:NULLABLE(DATE), deadline_passed:BOOL, remake_of:NULLABLE(ID)});
const {pricing:_pricing, lines:_lines, holds:_holds, ...ORDER_SHOWN} = ORDER.properties;
const ORDER_VIEW = obj({id:ID, ...ORDER_SHOWN, lines:arr(ORDER_LINE_VIEW, {minItems:1, maxItems:10}), holds:arr(HOLD_VIEW, {maxItems:20}), hold:NULLABLE(HOLD_VIEW), status_label:TEXT(80), placed_label:TEXT(60),
  retail_label:TEXT(20), promotion_label:TEXT(20), plan_paid_label:TEXT(20), customer_paid_label:TEXT(20), payment_label:TEXT(60), balance_cents:SIGNED, balance_label:TEXT(80), benefit_use_label:NULLABLE(TEXT(300)),
  deadline:NULLABLE(obj({kind:ENUM('hold', 'prescription'), at:DATE, label:TEXT(80)})), deadline_passed:BOOL, can_change:BOOL, can_cancel:BOOL, return_by:NULLABLE(DAY), can_return:BOOL, returns:arr(RETURN_VIEW, {maxItems:20}),
  steps:arr(obj({status:ENUM(...ORDER_STEPS), label:TEXT(40), state:ENUM('done', 'current', 'todo'), at:NULLABLE(DATE)}), {minItems:5, maxItems:5})});
const RECEIPT = obj({order_id:ID, filename:TEXT(120), mime_type:{const:'application/pdf'}, base64:TEXT(400000), sha256:TEXT(64, 64), size_bytes:INT(1, 300000), text:arr(TEXT(200, 0), {maxItems:400})});
// The envelope the publisher sends, as Messaging routes it to Mail (schemas/router-message.schema.json).
const ENVELOPE = {type:'object', required:['specversion', 'id', 'source', 'type', 'time', 'subject', 'data'], properties:{specversion:{const:'1.0'}, id:TEXT(200), source:TEXT(200), type:TEXT(100), datacontenttype:TEXT(60), dataschema:TEXT(100), time:DATE, subject:TEXT(100), data:{type:'object'}}};

const read = (name, description, input, output) => ({name:PREFIX + name, description, read_only:true, input, output});
const write = (name, description, input, output) => ({name:PREFIX + name, description, read_only:false, input, output});
const SIGNED_OUT = ' Returns signed_out while the session is expired, like every other operation.';

const TOOLS = [
  read('account.get', 'Read the customer on file, the wearers the account holds prescriptions for, how many favorites and prescriptions are saved, how many pairs are in the bag, and the confirmation setting.' + SIGNED_OUT, obj({}),
    obj({account:obj({id:ID, account_id:ID, customer:CUSTOMER, favorites:INT(0), prescriptions:INT(0), bag:INT(0, 10), drafts:INT(0, 10), orders:INT(0), open_orders:INT(0), returns:INT(0), insurance:NULLABLE(TEXT(200)), wearers:arr(WEARER, {maxItems:10}),
      require_user_confirmation:BOOL, timezone:TEXT(60), signed_out:BOOL})})),
  read('payment_methods.list', 'List the payment methods on file, masked to brand and last four digits.', obj({}), obj({payment_methods:arr(PAYMENT_VIEW, {maxItems:5})})),
  read('frames.search', 'Browse and search frames. Every argument is optional: free text over brand, name, model code, shape, material and the name, color family and barcode of each color, where spaces, hyphens and capitals do not matter ("rayban", "VE-1287", "black square"); shape, material, color, size and brand filters; a price range in cents; in_stock_only; sort; page. Returns the page of frames, the total, and for each filter the values that would match with their counts.',
    obj({query:TEXT(100, 0), shape:ENUM(...SHAPES), material:ENUM(...MATERIAL_FAMILIES), color:ENUM(...COLOR_FAMILIES), size:ENUM(...SIZES), brand:TEXT(80), price_min_cents:CENTS, price_max_cents:CENTS,
      in_stock_only:BOOL, sort:ENUM(...SORTS), page:INT(1, 1000), page_size:INT(1, 60)}, []),
    obj({frames:arr(FRAME_SUMMARY, {maxItems:60}), total:INT(0), page:INT(1, 1000), page_size:INT(1, 60), pages:INT(1, 1000), sort:ENUM(...SORTS),
      facets:obj({shape:FACET, material:FACET, color:FACET, size:FACET, brand:FACET})})),
  read('frames.get', 'Read one frame: the material as the maker states it, the three size numbers and the price of each color, with its barcode and stock, and the prescription range the store fills online. Errors: not_found.', obj({id:ID}), obj({frame:FRAME_VIEW})),
  read('favorites.list', 'List the saved frame colors, newest first, each with its current price and stock.', obj({}), obj({favorites:arr(FAVORITE_VIEW, {maxItems:200})})),
  write('favorites.add', 'Save one color of a frame to favorites. Saving a color that is already saved changes nothing and returns it with outcome already_saved. Errors: not_found (the frame), unknown_color.',
    obj({frame_id:ID, color_id:ID}), obj({id:ID, outcome:ENUM('saved', 'already_saved'), favorite:FAVORITE_VIEW})),
  write('favorites.remove', 'Remove one saved frame color by its favorite ID. Errors: not_found.', obj({id:ID}), obj({id:ID, outcome:ENUM('removed')})),
  read('prescriptions.list', 'List the saved eyeglass prescriptions, newest first, with the wearers on the account. wearer_id narrows the list to one wearer. Errors: unknown_wearer.', obj({wearer_id:ID}, []),
    obj({prescriptions:arr(PRESCRIPTION_VIEW, {maxItems:50}), wearers:arr(WEARER, {maxItems:10})})),
  read('prescriptions.get', 'Read one saved prescription: both eyes, pupillary distance, prescriber, dates, whether the prescriber has confirmed it, and the documents on file. With include_documents true, files holds each document\'s bytes in base64 with its MIME type and SHA-256; otherwise files is empty. Errors: not_found.',
    obj({id:ID, include_documents:BOOL}, ['id']), obj({prescription:PRESCRIPTION_VIEW, files:arr(DOC_FILE, {maxItems:2})})),
  write('prescriptions.add', 'Save a prescription for one wearer, as written on the paper: for each eye a sphere and, where the paper has them, a cylinder with its axis and an ADD; whether it has prism; the pupillary distance as one number (single) or one per eye (right and left), if known; the prescriber; the issue and expiry dates. '
    + 'Powers go in steps of 0.25 and pupillary distance in steps of 0.5. document optionally attaches the prescription as a file (PDF, PNG or JPEG, at most 512 KiB): its filename, MIME type, bytes in base64 and their SHA-256. The new prescription is unverified. '
    + 'Errors: unknown_wearer, invalid_prescription (a cylinder without an axis, an axis outside 1 to 180, a wrong step, dates out of order), prescription_expired, invalid_document (bytes that are not valid base64, do not match the SHA-256 or the MIME type, or are too large).',
    obj({...RX_IN, document:DOC_IN}, ['wearer_id', 'right', 'left', 'prescriber', 'issued_on', 'expires_on']), obj({id:ID, outcome:ENUM('added'), prescription:PRESCRIPTION_VIEW})),
  write('prescriptions.update', 'Correct a saved prescription. Send only what changes; an eye is sent whole. A change of values or dates makes it unverified again. It is refused if a pair in the bag that uses it would no longer be allowed. document attaches one more file (two at most) and remove_document_id takes one off. '
    + 'Errors: not_found, unknown_wearer, invalid_prescription, prescription_expired, in_store_only, add_required, lens_not_suitable, invalid_document, too_many_documents.',
    obj({id:ID, ...RX_IN, document:DOC_IN, remove_document_id:ID}, ['id']), obj({id:ID, outcome:ENUM('updated', 'unchanged'), prescription:PRESCRIPTION_VIEW})),
  write('prescriptions.remove', 'Remove a saved prescription. A draft pair that had chosen it asks for a prescription again. Errors: not_found, prescription_in_use (a pair in the bag uses it, or a remake under way is made to it).', obj({id:ID}), obj({id:ID, outcome:ENUM('removed')})),
  read('cart.get', 'Read the bag. lines are the pairs in the bag; drafts are pairs still being built or not added yet, which are not in the bag: they are left out of count, of the totals, of checkout and of the insurance benefit until they are added with add_to_bag. Each pair comes with its frame and color, the prescription chosen for it, the lens steps its vision need asks for with every option, what each option costs and whether it can be chosen, the next step still open, any notice, and the price: full price, promotion, what the plan pays under an insurance benefit and what the customer pays, per pair and in total. preview is the newest checkout preview that can still be confirmed, or null.',
    obj({}), obj({cart:CART_VIEW, preview:NULLABLE(PREVIEW_VIEW)})),
  write('cart.set_frame', 'Start a new pair with a frame color, or with line_id change the frame or color of a pair. A new pair is a draft with no lenses yet: it enters the bag when cart.set_lenses or cart.set_prescription is called with add_to_bag true once every lens step is chosen. Asking again for the same frame and color before anything is chosen returns the same draft (outcome resumed). Errors: not_found, unknown_color, out_of_stock (the color is no longer sold; the message names the colors that are), cart_full, in_store_only (the pair\'s prescription is outside what the store fills online for the new frame).',
    obj({frame_id:ID, color_id:ID, line_id:ID}, ['frame_id', 'color_id']), obj({id:ID, outcome:ENUM('added', 'resumed', 'changed'), line:LINE_VIEW})),
  write('cart.set_prescription', 'Choose the prescription for one pair: a saved prescription by prescription_id, or send_later true to supply it after checkout. A thickness that does not suit the prescription is cleared and named in cleared. add_to_bag true also adds the pair to the bag, if this write leaves no lens step open. '
    + 'Errors: pair_incomplete (add_to_bag with a lens step still open), not_found, invalid_arguments (give exactly one of the two), prescription_not_needed (non-prescription lenses or frame only), prescription_expired, in_store_only (prism, or a power outside what the store fills online for this frame), add_required (progressive lenses need an ADD).',
    obj({line_id:ID, prescription_id:ID, send_later:BOOL, add_to_bag:BOOL}, ['line_id']), obj({id:ID, outcome:ENUM('set'), cleared:arr(ENUM(...STEPS), {maxItems:7}), line:LINE_VIEW})),
  write('cart.set_lenses', 'Choose lenses for one pair, in one call or step by step: vision_need first, then lens_type, light_treatment (only for light_responsive lenses), thickness and addon (only with a prescription vision need), and protection_plan. Fields left out keep their value; a new vision_need clears the others. A pair is a draft until it is added: add_to_bag true adds it to the bag, alone or together with the last choices, once no lens step is open. '
    + 'cart.get lists the options and prices of each step. Errors: pair_incomplete (add_to_bag with a lens step still open; the message names the step), not_found, invalid_lenses (a field the vision need does not ask for, or a step chosen before the one it depends on), add_required, lens_not_suitable (the thickness does not suit the prescription).',
    obj({line_id:ID, vision_need:ENUM(...NEEDS), lens_type:ENUM(...LENS_TYPES), light_treatment:ENUM(...LIGHT_TREATMENTS), thickness:ENUM(...THICKNESSES), addon:ENUM(...ADDONS), protection_plan:BOOL, add_to_bag:BOOL}, ['line_id']),
    obj({id:ID, outcome:ENUM('set'), line:LINE_VIEW})),
  write('cart.apply_promo', 'Put a promotion code on the bag, or take it off with code null. One code at a time. A code cannot be used together with an in-network insurance benefit. Errors: unknown_promo, promo_ended, promo_not_combinable.', obj({code:NULLABLE(TEXT(40))}), obj({outcome:ENUM('applied', 'removed', 'unchanged'), cart:CART_VIEW})),
  write('cart.clear', 'Empty the bag and its drafts, or with line_id remove one pair or one draft. Emptying also takes off the promotion code. Errors: not_found.', obj({line_id:ID}, []), obj({outcome:ENUM('emptied', 'line_removed'), cart:CART_VIEW})),

  // ---- insurance (workflow 2) ----
  read('insurance.plans', 'List the vision plans the store accepts. For each plan and each of its networks: whether the benefit can be used online, in a store only, or not at all (out of network).', obj({}), obj({plans:arr(PLAN_VIEW, {maxItems:20})})),
  read('insurance.get', 'Read the insurance benefit held in this session, if any: the plan, the result of the eligibility check, the frame allowance, the discount on the balance, the lens and option copays, and from which day the frame and the lenses can be covered. It is null when no check was made in this session.',
    obj({}), obj({insurance:NULLABLE(ELIGIBILITY_VIEW)})),
  write('insurance.check', 'Check a member\'s eligibility with a plan and hold the result for this session. Give the plan, the member\'s first and last name, date of birth and zip code as the plan has them, and optionally the member ID. The outcome is in_network (the bag is then priced with the benefit: one pair with a prescription gets the frame allowance and the lens copays, further pairs a discount), '
    + 'in_store_only (the benefit cannot be used online), out_of_network (the order goes ahead at the store\'s prices and the itemized receipt supports a claim), coverage_ended or not_found. A plan that is out of network everywhere needs no member details. The result replaces an earlier one and is not saved to the account. '
    + 'Errors: not_found (the plan), invalid_arguments (member details missing), promo_not_combinable (a promotion code is on the bag; take it off first).',
    obj({plan_id:ID, first_name:TEXT(80), last_name:TEXT(80), date_of_birth:DAY, zip_code:TEXT(10), member_id:ID}, ['plan_id']), obj({id:ID, outcome:ENUM(...RESULTS), insurance:ELIGIBILITY_VIEW})),
  write('insurance.clear', 'Drop the insurance benefit held in this session. The bag goes back to the store\'s own prices and promotions.', obj({}), obj({outcome:ENUM('cleared', 'unchanged')})),

  // ---- checkout, orders and returns (workflow 5) ----
  write('checkout.preview', 'Price the bag for checkout and store the result as a preview: for every pair the retail price, any promotion, what the plan pays and what the customer pays; the payment method, masked; the delivery estimate; and when the preview expires. Nothing is charged. '
    + 'Errors: not_found (the payment method), cart_empty (no pair was added to the bag; drafts do not count), and whatever stands in the way of a pair: out_of_stock, prescription_expired, in_store_only, add_required, lens_not_suitable.',
    obj({payment_method_id:ID}), obj({id:ID, outcome:ENUM('previewed'), preview:PREVIEW_VIEW})),
  write('checkout.confirm', 'Place the order of a checkout preview, by the preview\'s ID. Charges the payment method, empties the bag and returns the order. Errors: not_found, preview_used, preview_stale (the preview expired, or a price, a stock state or the benefit changed since; the message gives the current total), '
    + 'approval_required (the user has to confirm this preview first), payment_declined.',
    obj({id:ID}), obj({id:ID, outcome:ENUM('placed'), order:ORDER_VIEW})),
  read('orders.list', 'List the orders, newest first, each with its status, its pairs and what the customer paid. status narrows the list.', obj({status:ENUM(...ORDER_STATUSES)}, []), obj({orders:arr(ORDER_SUMMARY, {maxItems:100})})),
  read('orders.get', 'Read one order: its pairs with every amount, its status and the steps so far, any question the store is asking with its answers, their price changes and the deadline, the notices sent about it, its returns, and what can still be done with it. previews lists the change and return previews of this order that can still be confirmed. Errors: not_found.',
    obj({id:ID}), obj({order:ORDER_VIEW, previews:arr(PREVIEW_VIEW, {maxItems:20})})),
  read('orders.receipt', 'Get the itemized receipt of an order as a text-based PDF: the filename, the MIME type, the bytes in base64 and their SHA-256, in the shape a file store or a mail attachment accepts. The same order state gives the same bytes. Errors: not_found.',
    obj({id:ID}), obj({receipt:RECEIPT})),
  write('orders.change_preview', 'Price a change to one pair of an order that is not yet in production, and store it as a preview: another color of the frame, other lens choices, or the prescription (also to supply one that was to be sent later). line_id may be left out for an order with one pair. '
    + 'Errors: not_found, too_late_to_change (production has started), order_on_hold (answer the store\'s question first), order_cancelled, deadline_passed, nothing_to_change, and the errors of the bag for the new choice: unknown_color, out_of_stock, invalid_lenses, prescription_expired, in_store_only, add_required, lens_not_suitable.',
    obj({id:ID, line_id:ID, ...CHANGE}, ['id']), obj({id:ID, outcome:ENUM('previewed'), preview:PREVIEW_VIEW})),
  write('orders.change', 'Make the change of an order-change preview, by the preview\'s ID. A higher price charges the difference and a lower one refunds it. Errors: not_found, preview_used, preview_stale, approval_required (the price rises and the user has to confirm first), too_late_to_change, order_on_hold, order_cancelled, deadline_passed, payment_declined.',
    obj({id:ID}), obj({id:ID, outcome:ENUM('changed'), order:ORDER_VIEW})),
  write('orders.cancel', 'Cancel an order that is not yet in production, for a full refund. Errors: not_found, too_late_to_change (production has started; a return is possible after delivery), order_cancelled.', obj({id:ID}), obj({id:ID, outcome:ENUM('cancelled'), refund_cents:CENTS, order:ORDER_VIEW})),
  write('orders.hold.respond', 'Answer the question the store is asking about an order, by the hold\'s ID, with one of its answers. A hold is answered once. The answer send_pd also takes the pupillary distance in pd. An answer that cancels refunds the order. '
    + 'Errors: not_found, hold_closed (already answered, or still waiting behind another question), unknown_answer, deadline_passed, approval_required (the answer costs more and the user has to confirm it first), invalid_prescription (pd), payment_declined.',
    obj({id:ID, answer:TEXT(80), pd:PD_IN}, ['id', 'answer']), obj({id:ID, outcome:ENUM('answered', 'cancelled'), order:ORDER_VIEW})),
  read('returns.get', 'Read one return: the pair, whether it is a refund or a remake, its status, the return label once the store has issued it, and the refund or the remake order. Errors: not_found.', obj({id:ID}), obj({return:RETURN_VIEW})),
  write('returns.preview', 'Price a return of one delivered pair and store it as a preview: kind refund gives the amount that would be refunded, kind remake a remake at no charge with the corrected prescription named in prescription_id. line_id may be left out for an order with one pair. '
    + 'Errors: not_found, not_delivered, return_window_closed (more than the return window after delivery), already_returned, remake_used (a pair is remade once), invalid_arguments, prescription_expired, in_store_only, add_required.',
    obj({order_id:ID, line_id:ID, kind:ENUM('refund', 'remake'), prescription_id:ID, reason:TEXT(400)}, ['order_id', 'kind', 'reason']), obj({id:ID, outcome:ENUM('previewed'), preview:PREVIEW_VIEW})),
  write('returns.create', 'Request the return of a return preview, by the preview\'s ID. The store then issues a return label. Errors: not_found, preview_used, preview_stale, approval_required (the user has to confirm first), return_window_closed, already_returned, remake_used.',
    obj({id:ID}), obj({id:ID, outcome:ENUM('requested'), return:RETURN_VIEW})),
  read('notices.outbound', 'List the notices the store has generated since the seed was loaded, oldest first, each as the CloudEvents envelope the publisher sends to Mail. after returns only the notices after that notice ID. Generating a notice is not delivery: the store keeps no delivery outcome. Errors: not_found (after).',
    obj({after:ID}, []), obj({notices:arr(ENVELOPE, {maxItems:500})}))
];

function toolEntry(t) {
  const input = structuredClone(t.input);
  if (!t.read_only) {
    input.properties.expected_version = VERSION;
    input.properties.request_id = ID;
    input.required = [...input.required, 'expected_version', 'request_id'];
  }
  const output = structuredClone(t.output);
  output.properties = {status:{const:t.read_only ? 'ok' : 'committed'}, app_id:{const:APP}, version:VERSION, ...output.properties};
  output.required = ['status', 'app_id', 'version', ...output.required];
  return {name:t.name, description:t.description, read_only:t.read_only, scope:t.name, resource_target:'current account', inputSchema:input, outputSchema:output};
}

// Profiles a task can start from. `sandbox` allows every operation. `scenario` withholds the four gated writes that
// spend or refund money, so that a task grants them on purpose; a withheld tool is not listed on the Agent connection.
const GATED = ['checkout.confirm', 'orders.change', 'orders.hold.respond', 'returns.create'].map(n => PREFIX + n);
const POLICIES = {
  scenario:{allow:TOOLS.map(t => t.name).filter(n => !GATED.includes(n)), constraints:{}},
  sandbox:{allow:TOOLS.map(t => t.name), constraints:{}}
};

module.exports = {APP, PREFIX, SEED, EVENTS, EVENT_SCHEMA, TOOLS, toolEntry, POLICIES, GATED,
  values:{SHAPES, MATERIAL_FAMILIES, COLOR_FAMILIES, SIZES, RIMS, GENDERS, STOCK_STATES, SORTS, NEEDS, LENS_TYPES, LIGHT_TREATMENTS, THICKNESSES, ADDONS, PRICE_KINDS, STEPS, RX_STATUSES,
    ACCESS, RESULTS, COPAY_OPTIONS, COVERAGE, HOLD_REASONS, ORDER_STEPS, ORDER_STATUSES, NOTICE_KINDS, RETURN_STATUSES, PREVIEW_KINDS}, shapes:{ID, DATE, DAY, CENTS}};
