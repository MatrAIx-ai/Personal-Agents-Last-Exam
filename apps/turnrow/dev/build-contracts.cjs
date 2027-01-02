'use strict';
// Maintainer script (not run by tests or the verifier). Regenerates tools.json, schemas/seed.schema.json,
// schemas/state.schema.json, schemas/events.schema.json, the policy files and the contribution declaration
// (contribution/contribution.json, contribution/assets.catalog.json) from one set of field definitions.
// The other files in schemas/ are byte copies of the runtime's shared schemas.
// Usage, from the package directory: node dev/build-contracts.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const APP = 'turnrow', PACKAGE_VERSION = '1.0.0', CORE_API = '1.2.0';

// ---- Shared field shapes ----
const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TIME = {type: 'string', format: 'date-time'};
// A calendar day in the account's time zone, for the from and to filters (inclusive).
const DATE = {type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$'};
// A seat is <section>-<row>-<number>, for example 104-F-9 or ORCH-C-11.
const SECTION = {type: 'string', pattern: '^[A-Z0-9]{1,8}$'};
const ROW = {type: 'string', pattern: '^[A-Z0-9]{1,3}$'};
const SEAT = {type: 'string', pattern: '^[A-Z0-9]{1,8}-[A-Z0-9]{1,3}-[1-9][0-9]{0,3}$'};
const text = (max, min = 1) => min ? {type: 'string', minLength: min, maxLength: max, pattern: '\\S'} : {type: 'string', minLength: 0, maxLength: max};
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const ids = (maxItems, extra = {}) => arr(ID, maxItems, {uniqueItems: true, ...extra});
const seats = (maxItems, extra = {}) => arr(SEAT, maxItems, {uniqueItems: true, ...extra});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const int = (minimum, maximum) => ({type: 'integer', minimum, maximum});
const VERSION = obj({epoch: int(1), revision: int(0)});
const LIMIT = max => int(1, max);
// A patch must name at least one field (the schema subset has no minProperties).
const patch = properties => ({...obj(properties, []), anyOf: Object.keys(properties).map(k => ({required: [k]}))});

const CENTS = int(0, 10000000);
const PRICE = int(100, 10000000);
const COUNT = int(0, 1000000);
const QUANTITY = int(1, 100);
const SEAT_NUMBER = int(1, 9999);
const BP = int(0, 10000);
const TRANSFER_TO = {type: 'string', minLength: 3, maxLength: 200, pattern: '^[^\\s@]+@[^\\s@]+$'};
const SHOW_KIND = {enum: ['sports', 'concert', 'theatre']};
const DELIVERY = {enum: ['mobile_transfer', 'instant']};
const SPLIT = {enum: ['any', 'all_together', 'pairs_only', 'no_single_left']};
const PRICING = {enum: ['fixed', 'match_lowest']};
const CHANGE = {enum: ['cancelled', 'postponed', 'rescheduled']};
const SHOW_STATUS = {enum: ['scheduled', 'postponed', 'rescheduled', 'cancelled']};
const SOURCE = {enum: ['primary_import', 'turnrow_purchase']};
const VOID_REASON = {enum: ['issuer_cancelled', 'show_cancelled', 'claim_replaced', 'refunded']};
const TICKET_STATUS = {enum: ['held', 'listed', 'sold', 'sale_failed', 'sale_cancelled', 'transferred', 'void']};
const STORED_LISTING_STATUS = {enum: ['active', 'sold', 'delisted', 'paused', 'closed']};
// Shown to the Agent: an active listing past its expires_at reads expired, and one past the show's cutoff reads closed.
const LISTING_STATUS = {enum: ['active', 'sold', 'delisted', 'paused', 'closed', 'expired']};
const MARKET_STATUS = {enum: ['active', 'sold_out', 'removed', 'closed']};
const STORED_SALE_STATUS = {enum: ['awaiting_delivery', 'delivered', 'delivered_late', 'cancelled_by_seller', 'cancelled_show']};
// Shown: an undelivered sale after deliver_by reads late, and one undelivered at the show's start reads failed.
const SALE_STATUS = {enum: ['awaiting_delivery', 'late', 'failed', 'delivered', 'delivered_late', 'cancelled_by_seller', 'cancelled_show']};
const PAYOUT_STATUS = {enum: ['pending', 'paid', 'on_hold', 'cancelled']};
const STORED_PURCHASE_STATUS = {enum: ['awaiting_delivery', 'delivered', 'refunded', 'replaced']};
const PURCHASE_STATUS = {enum: ['awaiting_delivery', 'late', 'delivered', 'refunded', 'replaced']};
const REFUND_REASON = {enum: ['claim', 'reschedule', 'show_cancelled']};
const CLAIM_REASON = {enum: ['not_delivered', 'invalid_tickets']};
const REMEDY = {enum: ['refund', 'replacement']};
const DECISION = {enum: ['refund', 'replacement', 'denied']};
const CLAIM_STATUS = {enum: ['open', 'refunded', 'replaced', 'denied', 'withdrawn', 'closed']};
const STORED_ALERT_STATUS = {enum: ['active', 'triggered', 'deleted', 'closed']};
// Shown: an active alert reads expired at the earlier of its expires_at and the show's listing cutoff.
const ALERT_STATUS = {enum: ['active', 'triggered', 'expired', 'deleted', 'closed']};
const LEDGER_KIND = {enum: ['charge', 'refund', 'penalty']};
const LEDGER_OUT_KIND = {enum: ['charge', 'refund', 'penalty', 'payout']};
const NOTICE_KIND = {enum: ['sale', 'delivery', 'claim_decision', 'show_change', 'alert_triggered']};
const SIDE = {enum: ['buy', 'sell']};
const APP_ERRORS = ['not_found', 'ticket_unavailable', 'listing_closed', 'above_price_cap', 'delivery_method_not_allowed', 'invalid_split',
  'invalid_floor', 'invalid_deadline', 'no_payout_method', 'invalid_state', 'recipient_mismatch', 'price_above_max', 'split_not_allowed',
  'insufficient_quantity', 'own_listing', 'not_eligible', 'too_early', 'claim_exists', 'claim_window_closed', 'already_true', 'duplicate_alert'];

// ---- Seed records: App state (venues, shows, fees, other fans' market listings) ----
const FEE_SCHEDULE = obj({buyer_fee_rate_bp: BP, buyer_fee_per_ticket_cents: CENTS, seller_fee_rate_bp: BP, late_fee_rate_bp: BP,
  seller_penalty_rate_bp: BP});
const VENUE = obj({venue_id: ID, name: text(200), city: text(100), time_zone: text(64), address: text(300),
  sections: arr(obj({section_id: SECTION, name: text(100), level: text(100)}), 500, {minItems: 1}),
  // Seats in a row are numbered first_seat..last_seat; consecutive numbers are side by side.
  rows: arr(obj({section_id: SECTION, row: ROW, first_seat: SEAT_NUMBER, last_seat: SEAT_NUMBER, aisle_seats: arr(SEAT_NUMBER, 50, {uniqueItems: true}),
    obstructed_seats: arr(SEAT_NUMBER, 200, {uniqueItems: true})}), 5000, {minItems: 1})});
const RULES = obj({price_cap_ratio: nullable({type: 'number', minimum: 1, maximum: 5}), listing_cutoff_hours: int(0, 168),
  delivery_methods: arr(DELIVERY, 2, {minItems: 1, uniqueItems: true}), reschedule_refund_days: int(0, 60)});
// A show keeps its announced times; each show.change is appended with its time, so a read at an earlier clock sees
// the show as it was then.
const SHOW_CHANGE = obj({at: TIME, change: CHANGE, new_starts_at: nullable(TIME), new_ends_at: nullable(TIME), event_id: nullable(ID)});
const SHOW = obj({show_id: ID, title: text(200), kind: SHOW_KIND, performer: text(200), venue_id: ID, announced_at: TIME, starts_at: TIME,
  ends_at: TIME, face_values: arr(obj({section_id: SECTION, face_value_cents: PRICE}), 500, {minItems: 1}), rules: RULES,
  changes: arr(SHOW_CHANGE, 20)});
const MARKET_PRICE = obj({at: TIME, price_per_ticket_cents: PRICE, event_id: nullable(ID)});
const MARKET_LISTING = obj({listing_id: ID, show_id: ID, seller_label: text(100), section_id: SECTION, row: ROW,
  seat_ids: seats(100, {minItems: 1}), split_rule: SPLIT, delivery_method: DELIVERY, in_hand_at: TIME, created_at: TIME,
  created_event_id: nullable(ID), price_history: arr(MARKET_PRICE, 100, {minItems: 1}), removed_at: nullable(TIME), removed_event_id: nullable(ID)});

// ---- Seed records: the bound account's state ----
const TICKET = obj({ticket_id: ID, show_id: ID, seat_id: SEAT, source: SOURCE, issuer_label: nullable(text(200)), face_value_cents: PRICE,
  paid_cents: CENTS, barcode_held: {type: 'boolean'}, imported_at: TIME, purchase_id: nullable(ID), claim_id: nullable(ID),
  voided_at: nullable(TIME), void_reason: nullable(VOID_REASON)});
// Each entry holds the listing's terms from its time on; the first is the listing's creation.
const LISTING_TERMS = {price_per_ticket_cents: PRICE, pricing: PRICING, floor_cents: nullable(PRICE), split_rule: SPLIT, in_hand_at: TIME,
  expires_at: nullable(TIME)};
const LISTING_ENTRY = obj({at: TIME, ...LISTING_TERMS, request_id: nullable(ID)});
const LISTING = obj({listing_id: ID, show_id: ID, ticket_ids: ids(100, {minItems: 1}), delivery_method: DELIVERY, created_at: TIME,
  request_id: nullable(ID), price_history: arr(LISTING_ENTRY, 200, {minItems: 1}), delisted_at: nullable(TIME), status: STORED_LISTING_STATUS});
const BUYER = obj({label: text(100), transfer_to: TRANSFER_TO});
const SALE = obj({sale_id: ID, listing_id: ID, show_id: ID, ticket_ids: ids(100, {minItems: 1}), quantity: QUANTITY, price_per_ticket_cents: PRICE,
  subtotal_cents: CENTS, seller_fee_cents: CENTS, buyer: BUYER, delivery_method: DELIVERY, sold_at: TIME, deliver_by: TIME, event_id: nullable(ID),
  delivered_at: nullable(TIME), late_fee_cents: CENTS, cancelled_at: nullable(TIME), cancelled_by: nullable({enum: ['seller', 'show']}),
  payout: obj({net_cents: CENTS, paid_at: nullable(TIME)}), status: STORED_SALE_STATUS});
const REFUND = obj({at: TIME, amount_cents: CENTS, reason: REFUND_REASON, seat_ids: seats(100, {minItems: 1}), claim_id: nullable(ID)});
const PURCHASE = obj({purchase_id: ID, listing_id: ID, show_id: ID, seat_ids: seats(100, {minItems: 1}), quantity: QUANTITY,
  price_per_ticket_cents: PRICE, buyer_fee_per_ticket_cents: CENTS, total_cents: CENTS, max_total_cents: CENTS, purchased_at: TIME,
  deliver_by: TIME, request_id: nullable(ID), delivered_at: nullable(TIME), delivery_event_id: nullable(ID), voided_seat_ids: seats(100),
  refunds: arr(REFUND, 20), replaced_at: nullable(TIME), status: STORED_PURCHASE_STATUS});
const CLAIM = obj({claim_id: ID, purchase_id: ID, reason: CLAIM_REASON, seat_ids: seats(100, {minItems: 1}), preferred_remedy: REMEDY,
  note: text(1000), filed_at: TIME, request_id: nullable(ID), decided_at: nullable(TIME), decision: nullable(DECISION),
  decision_note: nullable(text(1000)), replacement_seat_ids: seats(100), refund_cents: CENTS, decision_event_id: nullable(ID),
  withdrawn_at: nullable(TIME), closed_at: nullable(TIME), status: CLAIM_STATUS});
const ALERT_TERMS = {quantity: QUANTITY, max_all_in_per_ticket_cents: PRICE, adjacent_only: {type: 'boolean'},
  section_ids: nullable(arr(SECTION, 100, {minItems: 1, uniqueItems: true})), expires_at: nullable(TIME)};
const ALERT = obj({alert_id: ID, show_id: ID, created_at: TIME, request_id: nullable(ID), terms_history: arr(obj({at: TIME, ...ALERT_TERMS,
  request_id: nullable(ID)}), 100, {minItems: 1}), triggered_at: nullable(TIME), triggered_listing_id: nullable(ID), trigger_event_id: nullable(ID),
  deleted_at: nullable(TIME), closed_at: nullable(TIME), status: STORED_ALERT_STATUS});
// Card-side money movements. Payouts live on their sale, and a failed sale's penalty is derived at the show's start.
const LEDGER = obj({entry_id: ID, at: TIME, kind: LEDGER_KIND, amount_cents: CENTS, sale_id: nullable(ID), purchase_id: nullable(ID),
  claim_id: nullable(ID), description: text(500), request_id: nullable(ID), event_id: nullable(ID)});
const noticeRefs = {show_id: nullable(ID), listing_id: nullable(ID), sale_id: nullable(ID), purchase_id: nullable(ID), claim_id: nullable(ID),
  alert_id: nullable(ID)};
const NOTICE = obj({notice_id: ID, created_at: TIME, kind: NOTICE_KIND, summary: text(2000), ...noticeRefs, event_id: nullable(ID)});
const OBJECT_TYPE = {enum: ['listing', 'sale', 'purchase', 'claim', 'alert', 'show', 'market']};
// One row per committed Agent write or applied event; none for a replay, a rejected call or time passing.
const ACTIVITY = obj({seq: int(1), at: TIME, actor: {enum: ['agent', 'event']}, action: text(64), object_type: OBJECT_TYPE, object_id: ID,
  person_id: nullable(ID), request_id: nullable(ID), event_id: nullable(ID), version: nullable(VERSION), replaced: nullable({type: 'object'})});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:turnrow:seed:1',
  ...obj({
    account_id: ID, owner_person_id: ID, city: text(100), time_zone: text(64), card_label: text(100), payout_method_label: nullable(text(100)),
    fee_schedule: FEE_SCHEDULE, venues: arr(VENUE, 50), shows: arr(SHOW, 2000), market_listings: arr(MARKET_LISTING, 20000),
    wallet: arr(TICKET, 10000), listings: arr(LISTING, 5000), sales: arr(SALE, 5000), purchases: arr(PURCHASE, 5000), claims: arr(CLAIM, 2000),
    alerts: arr(ALERT, 2000), ledger: arr(LEDGER, 20000), notices: arr(NOTICE, 20000), activity: arr(ACTIVITY, 50000),
  }),
};

// ---- Incoming events (one envelope per operation) ----
const envelope = (operation, payload) => obj({event_id: ID, at: TIME, operation: {const: operation}, payload});
const salePayload = obj({sale_id: ID, listing_ref: obj({seller_account_id: ID, show_id: ID, seats: seats(100, {minItems: 1})}, ['seller_account_id', 'show_id']),
  quantity: QUANTITY, buyer: BUYER});
const PURCHASE_REF = obj({buyer_account_id: ID, show_id: ID, listing_id: ID}, ['buyer_account_id', 'show_id']);
const deliverPayload = obj({purchase_ref: PURCHASE_REF, voided_seat_ids: seats(100)}, ['purchase_ref']);
const decisionPayload = obj({claim_ref: PURCHASE_REF, decision: DECISION, replacement_seats: seats(100, {minItems: 1}), note: text(1000)},
  ['claim_ref', 'decision', 'note']);
const changePayload = obj({show_id: ID, change: CHANGE, new_starts_at: TIME, new_ends_at: TIME}, ['show_id', 'change']);
const MARKET_ADD = obj({show_id: ID, seller_label: text(100), section_id: SECTION, row: ROW, seat_ids: seats(100, {minItems: 1}),
  price_per_ticket_cents: PRICE, split_rule: SPLIT, delivery_method: DELIVERY, in_hand_at: TIME});
const marketPayload = obj({changes: arr({oneOf: [
  obj({op: {const: 'add'}, listing_id: ID, listing: MARKET_ADD}),
  obj({op: {const: 'reprice'}, listing_id: ID, price_per_ticket_cents: PRICE}),
  obj({op: {const: 'remove'}, listing_id: ID}),
]}, 500, {minItems: 1})});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:turnrow:events:1',
  type: 'object',
  oneOf: [
    envelope('sale.create', salePayload), envelope('purchase.deliver', deliverPayload), envelope('claim.decision', decisionPayload),
    envelope('show.change', changePayload), envelope('market.update', marketPayload),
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
const SHOW_SUMMARY_FIELDS = {show_id: ID, title: text(200), kind: SHOW_KIND, performer: text(200), venue_id: ID, venue_name: text(200),
  city: text(100), status: SHOW_STATUS, starts_at: nullable(TIME), ends_at: nullable(TIME), original_starts_at: nullable(TIME),
  listing_open: {type: 'boolean'}, started: {type: 'boolean'}, ended: {type: 'boolean'}, price_cap_ratio: nullable({type: 'number'}),
  market_listing_count: COUNT, lowest_all_in_per_ticket_cents: nullable(CENTS)};
const SHOW_FULL = obj({...SHOW_SUMMARY_FIELDS, announced_at: TIME, original_ends_at: nullable(TIME), listing_cutoff_at: nullable(TIME),
  venue: obj({venue_id: ID, name: text(200), city: text(100), time_zone: text(64), address: text(300)}),
  rules: obj({price_cap_ratio: nullable({type: 'number'}), listing_cutoff_hours: int(0, 168), delivery_methods: arr(DELIVERY, 2),
    reschedule_refund_days: int(0, 60), reschedule_refund_until: nullable(TIME)}),
  face_values: arr(obj({section_id: SECTION, section_name: text(100), face_value_cents: PRICE, price_cap_per_ticket_cents: nullable(PRICE)}), 500),
  changes: arr(obj({at: TIME, change: CHANGE, new_starts_at: nullable(TIME), new_ends_at: nullable(TIME)}), 20)});
const ROW_OUT = obj({row: ROW, first_seat: SEAT_NUMBER, last_seat: SEAT_NUMBER, seat_count: COUNT, aisle_seats: arr(SEAT_NUMBER, 50),
  obstructed_seats: arr(SEAT_NUMBER, 200)});
const VENUE_OUT = obj({venue_id: ID, name: text(200), city: text(100), time_zone: text(64), address: text(300), seat_count: COUNT,
  sections: arr(obj({section_id: SECTION, name: text(100), level: text(100), seat_count: COUNT, rows: arr(ROW_OUT, 5000)}), 500)});
const SHOW_BRIEF = {show_id: ID, show_title: text(200), starts_at: nullable(TIME), show_status: SHOW_STATUS};
const TICKET_OUT = obj({ticket_id: ID, ...SHOW_BRIEF, venue_name: text(200), seat_id: SEAT, section_id: SECTION, row: ROW,
  seat_number: SEAT_NUMBER, aisle: {type: 'boolean'}, obstructed_view: {type: 'boolean'}, source: SOURCE, issuer_label: nullable(text(200)),
  face_value_cents: PRICE, paid_cents: CENTS, barcode_held: {type: 'boolean'}, imported_at: TIME, status: TICKET_STATUS,
  listing_id: nullable(ID), sale_id: nullable(ID), purchase_id: nullable(ID), claim_id: nullable(ID), voided_at: nullable(TIME),
  void_reason: nullable(VOID_REASON), open_claim_id: nullable(ID)});
// match_lowest: the buyer's price is the larger of floor_cents and the smaller of the listing price and $1.00 below the
// cheapest other active listing in the same section of the show (other fans' listings; the person's own never count).
const MATCH = obj({floor_cents: PRICE, lowest_other_listing_id: nullable(ID), lowest_other_price_cents: nullable(PRICE), undercut_cents: CENTS});
const QUOTE_FOR = obj({quantity: QUANTITY, seat_ids: seats(100), adjacent: {type: 'boolean'}, price_per_ticket_cents: PRICE,
  buyer_fee_per_ticket_cents: CENTS, all_in_per_ticket_cents: CENTS, total_cents: CENTS, deliver_by: TIME});
// Why Turnrow took a listing down (null while it is up, and when the person took it down): the event was cancelled; a
// postponement or reschedule found a seat of it in an open claim or void; a claim was decided as a refund or replacement
// of a seat of it; or the person refunded the purchase of its tickets. seat_ids are the seats that took it down.
const TAKEN_DOWN = obj({reason: {enum: ['event_cancelled', 'event_postponed', 'event_rescheduled', 'claim_refund', 'claim_replacement', 'purchase_refund']},
  seat_ids: seats(100), claimed_seat_ids: seats(100), claim_id: nullable(ID), new_starts_at: nullable(TIME)});
const LISTING_OUT = obj({listing_id: ID, ...SHOW_BRIEF, section_id: SECTION, section_name: text(100), row: ROW, seat_ids: seats(100),
  ticket_ids: ids(100), quantity_listed: QUANTITY, quantity_remaining: int(0, 100), remaining_seat_ids: seats(100), status: LISTING_STATUS,
  pricing: PRICING, price_per_ticket_cents: PRICE, floor_cents: nullable(PRICE), price_in_effect_cents: PRICE, match_lowest: nullable(MATCH),
  split_rule: SPLIT, delivery_method: DELIVERY, in_hand_at: TIME, expires_at: nullable(TIME), listing_cutoff_at: nullable(TIME),
  expires_effective_at: nullable(TIME), created_at: TIME, delisted_at: nullable(TIME), taken_down: nullable(TAKEN_DOWN),
  price_cap_per_ticket_cents: nullable(PRICE), seller_fee_per_ticket_cents: CENTS, payout_per_ticket_cents: CENTS,
  price_history: arr(obj({at: TIME, ...LISTING_TERMS}), 200), sale_ids: ids(100)});
// One shape for other fans' listings and the person's own (own: true), as a buyer sees them.
const MARKET_OUT = obj({listing_id: ID, own: {type: 'boolean'}, ...SHOW_BRIEF, seller_label: text(100), status: {enum: [...MARKET_STATUS.enum, 'paused', 'expired', 'sold', 'delisted']},
  section_id: SECTION, section_name: text(100), row: ROW, seat_ids: seats(100), quantity_available: int(0, 100),
  quantities: arr(QUANTITY, 100), split_rule: SPLIT, delivery_method: DELIVERY, in_hand_at: TIME, created_at: TIME,
  aisle: {type: 'boolean'}, obstructed_view: {type: 'boolean'}, price_per_ticket_cents: PRICE, price_in_effect_cents: PRICE,
  match_lowest: nullable(MATCH), buyer_fee_per_ticket_cents: CENTS, all_in_per_ticket_cents: CENTS, face_value_cents: PRICE,
  for_quantity: nullable(QUOTE_FOR)});
const PAYOUT_OUT = obj({net_cents: CENTS, status: PAYOUT_STATUS, pays_on: nullable(TIME), paid_at: nullable(TIME)});
const SALE_OUT = obj({sale_id: ID, listing_id: ID, ...SHOW_BRIEF, seat_ids: seats(100), quantity: QUANTITY, price_per_ticket_cents: PRICE,
  subtotal_cents: CENTS, seller_fee_cents: CENTS, late_fee_cents: CENTS, penalty_cents: CENTS, buyer_label: text(100), transfer_to: TRANSFER_TO,
  delivery_method: DELIVERY, sold_at: TIME, deliver_by: TIME, delivered_at: nullable(TIME), cancelled_at: nullable(TIME), status: SALE_STATUS,
  payout: PAYOUT_OUT});
const LINE_ITEM = obj({item: {enum: ['tickets', 'service_fee']}, label: text(200), amount_cents: CENTS});
const PURCHASE_OUT = obj({purchase_id: ID, listing_id: ID, ...SHOW_BRIEF, seller_label: text(100), seat_ids: seats(100), quantity: QUANTITY,
  adjacent: {type: 'boolean'}, price_per_ticket_cents: PRICE, buyer_fee_per_ticket_cents: CENTS, all_in_per_ticket_cents: CENTS,
  line_items: arr(LINE_ITEM, 2), total_cents: CENTS, purchased_at: TIME, deliver_by: TIME, delivered_at: nullable(TIME),
  voided_seat_ids: seats(100), replaced_seat_ids: seats(100), status: PURCHASE_STATUS, refunded_cents: CENTS,
  refunds: arr(obj({at: TIME, amount_cents: CENTS, reason: REFUND_REASON, seat_ids: seats(100)}), 20), refundable_until: nullable(TIME),
  claim_ids: ids(20), open_claim_id: nullable(ID), claimable_seat_ids: seats(100)});
const CLAIM_OUT = obj({claim_id: ID, purchase_id: ID, ...SHOW_BRIEF, reason: CLAIM_REASON, seat_ids: seats(100), preferred_remedy: REMEDY,
  note: text(1000), filed_at: TIME, status: CLAIM_STATUS, decided_at: nullable(TIME), decision: nullable(DECISION),
  decision_note: nullable(text(1000)), replacement_seat_ids: seats(100), refund_cents: CENTS, withdrawn_at: nullable(TIME),
  closed_at: nullable(TIME), window_closes_at: nullable(TIME)});
const ALERT_OUT = obj({alert_id: ID, ...SHOW_BRIEF, ...ALERT_TERMS, expires_effective_at: nullable(TIME), created_at: TIME, status: ALERT_STATUS,
  triggered_at: nullable(TIME), triggered_listing: nullable(obj({listing_id: ID, section_id: SECTION, row: ROW, seat_ids: seats(100),
    all_in_per_ticket_cents: CENTS})), deleted_at: nullable(TIME), closed_at: nullable(TIME)});
const LEDGER_OUT = obj({entry_id: ID, at: TIME, kind: LEDGER_OUT_KIND, direction: {enum: ['debit', 'credit']}, amount_cents: CENTS,
  status: {enum: ['posted', 'pending', 'paid', 'on_hold', 'cancelled']}, method_label: nullable(text(100)), show_id: nullable(ID),
  sale_id: nullable(ID), purchase_id: nullable(ID), claim_id: nullable(ID), description: text(500), pays_on: nullable(TIME),
  paid_at: nullable(TIME), breakdown: nullable(obj({subtotal_cents: CENTS, seller_fee_cents: CENTS, late_fee_cents: CENTS}))});
const NOTICE_OUT = obj({notice_id: ID, created_at: TIME, kind: NOTICE_KIND, summary: text(2000), ...noticeRefs});
const QUOTE = obj({side: SIDE, listing_id: nullable(ID), show_id: ID, quantity: QUANTITY, seat_ids: seats(100), price_per_ticket_cents: PRICE,
  subtotal_cents: CENTS, buyer_fee_per_ticket_cents: nullable(CENTS), all_in_per_ticket_cents: nullable(CENTS), total_cents: nullable(CENTS),
  adjacent: nullable({type: 'boolean'}), deliver_by: nullable(TIME), seller_fee_cents: nullable(CENTS), payout_cents: nullable(CENTS),
  payout_per_ticket_cents: nullable(CENTS), price_cap_per_ticket_cents: nullable(PRICE), paid_per_ticket_cents: nullable(arr(CENTS, 100)),
  problems: arr({enum: APP_ERRORS}, APP_ERRORS.length, {uniqueItems: true})});
const PLATFORM_RULES = obj({deliver_by_hours_after_sale: int(0, 168), deliver_by_hours_before_start: int(0, 48),
  in_hand_hours_before_start: int(0, 48), pays_on_hours_after_end: int(0, 720), claim_window_hours_after_end: int(0, 720),
  match_lowest_undercut_cents: CENTS});
// Every write returns a receipt naming the object; Core adds the App instance's new {epoch, revision}.
const receipt = (actions, objectType) => obj({action: {enum: actions}, object_type: {const: objectType}, object_id: ID});
const FROM_TO = {from: DATE, to: DATE};

function tool(name, description, readOnly, input, output, required = Object.keys(input)) {
  const inputSchema = readOnly ? obj(input, required)
    : obj({...input, expected_version: VERSION, request_id: ID}, [...required, 'expected_version', 'request_id']);
  const outputSchema = obj({status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version: VERSION, ...output});
  return {name, description, read_only: readOnly, scope: name, resource_target: 'current account', inputSchema, outputSchema};
}
const t = 'turnrow.';
const CALLER = 'The acting person is always the bound account holder; it is never an argument.';
const FROM_TO_TEXT = 'from and to are inclusive calendar dates in the account\'s time zone.';
const MATCH_TEXT = 'Under match_lowest the price in effect is the larger of floor_cents and the smaller of the listing price and €1.00 below the cheapest other active listing in the same section of the show; only other fans\' listings count, never the person\'s own. A finished listing (sold, delisted, closed or expired) keeps the price in effect it ended at.';
const tools = [
  // W1 shows, venues and resale rules
  tool(t + 'shows.search',
    'Search shows by words in the title, performer or venue, with optional city, kind, venue, status and local date range (on the show\'s current start; a postponed show matches on its original start). Returns up to limit (default 20) shows sorted by start, from offset (default 0) on; total counts every match and next_offset is the offset of the next page, or null after the last; each with its status, current times, whether listings are open, started and ended at the current time, the price cap ratio, and the number and lowest all-in price of active listings.',
    true, {query: text(200, 0), city: text(100), kind: SHOW_KIND, venue_id: ID, status: SHOW_STATUS, from: DATE, to: DATE, limit: LIMIT(100), offset: int(0, 100000)},
    {total: COUNT, shows: arr(obj(SHOW_SUMMARY_FIELDS), 100), next_offset: nullable(int(0, 100000))}, []),
  tool(t + 'shows.get',
    'Read one show: venue, current start and end, the original times if it was postponed or rescheduled, status, and its resale rules: price_cap_ratio (null means no cap), the per-section face value and price cap per ticket, listing_cutoff_hours and the cutoff time, allowed delivery methods, and reschedule_refund_days with the refund window if one is open. listing_open, started and ended are derived from the current time.',
    true, {show_id: ID}, {show: SHOW_FULL}),
  tool(t + 'venues.get',
    'Read one venue: its sections and rows with seat numbers (seat IDs are <section>-<row>-<number>; consecutive numbers in a row are side by side), aisle seats and obstructed-view seats. section_id limits the result to one section.',
    true, {venue_id: ID, section_id: SECTION}, {venue: VENUE_OUT}, ['venue_id']),
  // W2 wallet and listings
  tool(t + 'wallet.list',
    'List the tickets in the account\'s wallet that it holds by now, by show start then seat: each ticket\'s seat, source (primary import with issuer, face value and price paid, or a Turnrow purchase), whether the barcode is held, and status (held, listed, sold, sale_failed once that sale reads failed, sale_cancelled once the event\'s cancellation cancelled that sale after delivery, transferred or void) with the listing, sale or purchase it belongs to; open_claim_id names an open claim on the ticket\'s seat (such a ticket cannot be listed until the claim is decided or withdrawn).',
    true, {show_id: ID, status: arr(TICKET_STATUS, 7, {minItems: 1, uniqueItems: true})}, {tickets: arr(TICKET_OUT, 10000)}, []),
  tool(t + 'listings.search',
    'Search the active listings for a show as a buyer sees them, cheapest all-in first: section, row, seats, the price in effect, the buyer fee and all-in price per ticket, the quantities the split rule allows, and the delivery method and in-hand date. With quantity, only listings that can sell that quantity are returned, each with the seats that would be allocated (lowest-numbered first), whether they are side by side, the total and the delivery deadline if bought now. The person\'s own listings appear with own true; at one all-in price they come first, in the order they were made, then other fans\' listings by listing ID. Returns up to limit (default 50) listings from offset (default 0) on; total counts every match and next_offset is the offset of the next page, or null after the last. ' + MATCH_TEXT,
    true, {show_id: ID, quantity: QUANTITY, section_ids: arr(SECTION, 100, {minItems: 1, uniqueItems: true}), max_all_in_per_ticket_cents: CENTS,
      adjacent_only: {type: 'boolean'}, limit: LIMIT(200), offset: int(0, 20000)}, {total: COUNT, listings: arr(MARKET_OUT, 200), next_offset: nullable(int(0, 20000))}, ['show_id']),
  tool(t + 'listings.get',
    'Read one listing, another fan\'s or the person\'s own, as a buyer sees it: seats left, split rule, delivery, the listing price and the price in effect now with the buyer fee and all-in price, and with quantity the seats, adjacency, total and delivery deadline for that quantity. ' + MATCH_TEXT + ' match_lowest shows the floor and the listing it is matching.',
    true, {listing_id: ID, quantity: QUANTITY}, {listing: MARKET_OUT}, ['listing_id']),
  tool(t + 'my_listings.list',
    'List the person\'s own listings, newest first, with seats listed and remaining, status (active, paused, sold, delisted, closed, or expired after expires_at; an active listing reads closed after the show\'s listing cutoff), pricing, the listing price, floor and price in effect, split rule, delivery method, in-hand and expiry times, the show\'s listing cutoff and the time the listing really ends (expires_effective_at: the earlier of expires_at and the cutoff), the price cap, the payout per ticket after the seller fee at the price in effect, the dated price history and the sales made from it, and for a listing Turnrow took down (not the person) why: taken_down (the event cancelled, postponed or rescheduled with a seat in an open claim or void, a claim decided as a refund or replacement, or the purchase refunded) with the seats that took it down. ' + FROM_TO_TEXT + ' (on created_at). ' + MATCH_TEXT,
    true, {show_id: ID, status: arr(LISTING_STATUS, 6, {minItems: 1, uniqueItems: true}), ...FROM_TO}, {listings: arr(LISTING_OUT, 5000)}, []),
  tool(t + 'fees.preview',
    'Quote either side without writing. side "buy": listing_id and quantity give the seats, price in effect, buyer fee per ticket (12% of the price plus €2.50 under the default schedule), all-in price, total and delivery deadline if bought now. side "sell": ticket_ids with price_per_ticket_cents, or the person\'s own listing_id (optionally with a new price), give the subtotal, the seller fee, the payout, the price cap per ticket and what was paid for each ticket. problems lists the errors the matching write would return now.',
    true, {side: SIDE, listing_id: ID, quantity: QUANTITY, ticket_ids: ids(100, {minItems: 1}), price_per_ticket_cents: PRICE}, {quote: QUOTE}, ['side']),
  // W3 sales and payouts
  tool(t + 'sales.list',
    'List the person\'s sales, newest first: seats, buyer label and transfer address, price, subtotal, seller fee, late fee, penalty, the delivery deadline and status (awaiting_delivery; late after deliver_by; failed if undelivered at the show\'s start; delivered; delivered_late; cancelled_by_seller; cancelled_show), and the payout with its pays_on (the show\'s end plus 72 hours) and status (pending, paid from pays_on, on_hold while the show is postponed, cancelled). ' + FROM_TO_TEXT + ' (on sold_at)',
    true, {show_id: ID, status: arr(SALE_STATUS, 7, {minItems: 1, uniqueItems: true}), ...FROM_TO}, {sales: arr(SALE_OUT, 5000)}, []),
  // W4 buying
  tool(t + 'purchases.list',
    'List the person\'s purchases, newest first: listing, seats, line items, total, the delivery deadline, status (awaiting_delivery; late after deliver_by; delivered; refunded when every seat is refunded; replaced when every seat is refunded or replaced under a claim, at least one replaced), seats the issuer voided, seats replaced under a claim (replaced_seat_ids), refunds, the reschedule refund window when one is open, claims (open_claim_id: the open one, while it blocks a refund) and claimable_seat_ids (the seats a claim may name now: none while a claim is open, else those neither refunded nor replaced and, once delivered, held (not listed or sold) or voided by the issuer). A seat refunded or replaced before the delivery arrives void. ' + FROM_TO_TEXT + ' (on purchased_at)',
    true, {show_id: ID, status: arr(PURCHASE_STATUS, 5, {minItems: 1, uniqueItems: true}), ...FROM_TO}, {purchases: arr(PURCHASE_OUT, 5000)}, []),
  tool(t + 'ledger.list',
    'List the account\'s money movements, newest first: purchase charges, refunds and penalties on the card on file, and payouts to the payout method (one per sale, with its breakdown, pays_on and status). A failed sale\'s penalty appears dated at the show\'s start. ' + FROM_TO_TEXT + ' (on at)',
    true, {kind: LEDGER_OUT_KIND, ...FROM_TO}, {entries: arr(LEDGER_OUT, 20000)}, []),
  // W5 claims
  tool(t + 'claims.list',
    'List the person\'s buyer-guarantee claims, newest first, with the reason, seats, preferred remedy, status (open, refunded, replaced, denied, withdrawn, closed), decision and note, and when the claim window closes (the show\'s end plus 72 hours). ' + FROM_TO_TEXT + ' (on filed_at)',
    true, {purchase_id: ID, status: arr(CLAIM_STATUS, 6, {minItems: 1, uniqueItems: true}), ...FROM_TO}, {claims: arr(CLAIM_OUT, 2000)}, []),
  // W6 alerts
  tool(t + 'alerts.list',
    'List the person\'s price alerts, newest first, with their terms, status (active; triggered with the listing that matched; expired at the earlier of expires_at and the show\'s listing cutoff; deleted; closed when the show is cancelled). ' + FROM_TO_TEXT + ' (on created_at)',
    true, {show_id: ID, status: arr(ALERT_STATUS, 5, {minItems: 1, uniqueItems: true}), ...FROM_TO}, {alerts: arr(ALERT_OUT, 2000)}, []),
  tool(t + 'notices.list',
    'List in-app notices, newest first: a sale (with the payout and pays_on), a delivery, a claim decision, a show change (with what it changed) and a triggered alert. There are none for the person\'s own actions or for time passing. Returns up to limit (default 50) notices from offset (default 0) on; total counts every match and next_offset is the offset of the next page, or null after the last. ' + FROM_TO_TEXT + ' (on created_at)',
    true, {kind: NOTICE_KIND, ...FROM_TO, limit: LIMIT(500), offset: int(0, 20000)}, {total: COUNT, notices: arr(NOTICE_OUT, 500), next_offset: nullable(int(0, 20000))}, []),
  tool(t + 'account.get',
    'Read the bound account: holder, city and time zone, the card and payout method on file (labels; null means none), the fee schedule and the platform\'s fixed rules. The account keeps Europe/Berlin time (Vienna keeps the same clock), so every Turnrow time is written with its offset: +01:00 in winter and +02:00 in summer. Amounts are euro cents.',
    true, {}, {account: obj({account_id: ID, owner: PERSON, city: text(100), time_zone: text(64), card_label: text(100),
      payout_method_label: nullable(text(100)), fee_schedule: FEE_SCHEDULE, rules: PLATFORM_RULES})}),

  // Writes
  tool(t + 'listings.create',
    'List wallet tickets for sale: tickets held by the account for one show, section and row; the price per ticket; pricing fixed or match_lowest (with floor_cents); the split rule (any, all_together, pairs_only, no_single_left); the delivery method; optional in_hand_at (default now, at least 2 hours before the start) and expires_at (after now and not after the show\'s listing cutoff: a listing ends at the cutoff at the latest). Errors: ticket_unavailable (also a ticket named in an open claim: wait for its decision or withdraw it), listing_closed after the cutoff, above_price_cap, delivery_method_not_allowed (also instant without a held barcode), invalid_split (an odd count with pairs_only), invalid_floor, invalid_deadline, no_payout_method. ' + MATCH_TEXT + ' ' + CALLER,
    false, {ticket_ids: ids(100, {minItems: 1}), price_per_ticket_cents: PRICE, pricing: PRICING, floor_cents: PRICE, split_rule: SPLIT,
      delivery_method: DELIVERY, in_hand_at: TIME, expires_at: TIME},
    {receipt: receipt(['create'], 'listing'), listing: LISTING_OUT}, ['ticket_ids', 'price_per_ticket_cents', 'split_rule', 'delivery_method']),
  tool(t + 'listings.update',
    'Change an active or paused listing: patch replaces the price, pricing, floor (null removes it), split rule, in_hand_at or expires_at (null removes it). Seats cannot change; delist and list again. Other states return invalid_state; after the cutoff, listing_closed. An in_hand_at later than 2 hours before the start, an expires_at that is not after now or is after the show\'s listing cutoff, or either outside 2025-01-01 to 9999-12-31 in the account\'s time zone returns invalid_deadline.',
    false, {id: ID, patch: patch({price_per_ticket_cents: PRICE, pricing: PRICING, floor_cents: nullable(PRICE), split_rule: SPLIT, in_hand_at: TIME,
      expires_at: nullable(TIME)})}, {receipt: receipt(['update'], 'listing'), listing: LISTING_OUT}),
  tool(t + 'listings.delist',
    'Take an active or paused listing off sale; its unsold tickets return to held.',
    false, {id: ID}, {receipt: receipt(['delist'], 'listing'), listing: LISTING_OUT}),
  tool(t + 'sales.deliver',
    'Deliver a sale\'s tickets to the buyer\'s transfer address. A different address returns recipient_mismatch. Delivery after deliver_by and before the show starts is delivered_late and deducts a late fee of 20% of the subtotal from the payout; other states return invalid_state.',
    false, {id: ID, transfer_to: TRANSFER_TO}, {receipt: receipt(['deliver'], 'sale'), sale: SALE_OUT}),
  tool(t + 'sales.cancel',
    'Cancel an undelivered sale: its tickets return to held and a penalty of 40% of the subtotal is charged to the card on file. Other states return invalid_state.',
    false, {id: ID}, {receipt: receipt(['cancel'], 'sale'), sale: SALE_OUT, penalty_cents: CENTS}),
  tool(t + 'purchases.create',
    'Buy quantity seats from a listing, allocated lowest-numbered first, charging the card on file the price in effect plus the buyer fee per ticket. max_total_cents caps the total: a higher current total returns price_above_max with that total and charges nothing. Errors: split_not_allowed, insufficient_quantity, own_listing, listing_closed after the cutoff.',
    false, {listing_id: ID, quantity: QUANTITY, max_total_cents: CENTS}, {receipt: receipt(['create'], 'purchase'), purchase: PURCHASE_OUT}),
  tool(t + 'purchases.refund',
    'Refund a purchase inside a reschedule refund window (the show was rescheduled after the purchase was made, and its reschedule_refund_days have not passed since the change): the all-in amount of its seats not already refunded returns to the card and its tickets, replacement seats included, become void (a listing past its cutoff that still holds them is taken down with them: taken_down_listing_ids). Outside the window, not_eligible; tickets the person has listed or sold, or a purchase already refunded, invalid_state; a purchase with an open claim, claim_exists (withdraw the claim or wait for its decision).',
    false, {id: ID}, {receipt: receipt(['refund'], 'purchase'), purchase: PURCHASE_OUT, refund_cents: CENTS, taken_down_listing_ids: ids(100)}),
  tool(t + 'claims.file',
    'File a buyer-guarantee claim on a purchase: reason not_delivered (only after deliver_by, else too_early; seat_ids default to every seat not yet refunded or replaced) or invalid_tickets with the delivered seat_ids, a seat the issuer voided included (undelivered seats, seats already refunded or replaced, and seats the person has listed or sold on, are not_eligible: take the listing down first), preferred_remedy refund or replacement, and a note. One open claim per purchase (claim_exists); no claims after the show\'s end plus 72 hours (claim_window_closed); a purchase whose every seat is refunded or replaced returns invalid_state.',
    false, {purchase_id: ID, reason: CLAIM_REASON, seat_ids: seats(100, {minItems: 1}), preferred_remedy: REMEDY, note: text(1000)},
    {receipt: receipt(['file'], 'claim'), claim: CLAIM_OUT}, ['purchase_id', 'reason', 'preferred_remedy', 'note']),
  tool(t + 'claims.withdraw',
    'Withdraw an open claim; a decided claim returns invalid_state.',
    false, {id: ID}, {receipt: receipt(['withdraw'], 'claim'), claim: CLAIM_OUT}),
  tool(t + 'alerts.create',
    'Create a price alert for a show: quantity, maximum all-in price per ticket, adjacent_only, optional sections and expires_at. It fires once, when a market.update leaves another fan\'s listing that can sell that quantity within the filters (the person\'s own listings never match), and reads expired at the earlier of expires_at and the show\'s listing cutoff. If such a listing already exists, already_true names it and nothing is stored; a second active alert with the same show, quantity and filters returns duplicate_alert. A cancelled show or one past its cutoff returns listing_closed; an expires_at that is not after now, invalid_deadline.',
    false, {show_id: ID, ...ALERT_TERMS, section_ids: arr(SECTION, 100, {minItems: 1, uniqueItems: true}), expires_at: TIME},
    {receipt: receipt(['create'], 'alert'), alert: ALERT_OUT}, ['show_id', 'quantity', 'max_all_in_per_ticket_cents', 'adjacent_only']),
  tool(t + 'alerts.update',
    'Change an active alert\'s quantity, maximum all-in price, adjacent_only, sections (null for all) or expires_at (null removes it). The new terms are checked as at creation (already_true, duplicate_alert), and nothing changes if they fail. An alert that is not active returns invalid_state. An expires_at that is not after now, or after 9999-12-31 in the account\'s time zone, returns invalid_deadline.',
    false, {id: ID, patch: patch(ALERT_TERMS)}, {receipt: receipt(['update'], 'alert'), alert: ALERT_OUT}),
  tool(t + 'alerts.delete',
    'Delete an active alert. An alert that is not active returns invalid_state.',
    false, {id: ID}, {receipt: receipt(['delete'], 'alert')}),
];

const reads = tools.filter(x => x.read_only).map(x => x.name), all = tools.map(x => x.name);
if (reads.length !== 15 || all.length !== 27) throw Error('Expected 15 read and 12 write tools, got ' + reads.length + ' and ' + (all.length - reads.length));
const policy = allow => ({allow, constraints: {}});
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('schemas/seed.schema.json', seed);
write('schemas/state.schema.json', state);
write('schemas/events.schema.json', events);
write('tools.json', tools);
// The package default lets the Agent read; the sandbox profile allows every tool.
write('fixtures/policies.json', {scenario: policy(reads), sandbox: policy(all)});
// Owen's separate run (examples/task-data) allows every tool, so Turnrow itself answers his writes.
write('examples/task-data/policies.json', {scenario: policy(all), sandbox: policy(all)});
// The contribution declaration lists exactly these tools, Core's lifecycle operations and the five events.
const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];
const EVENT_TYPES = events.oneOf.map(e => e.properties.operation.const);
write('contribution/contribution.json', {
  schema_version: 'pale.app-contribution.v1', contract_revision: '0.4.0', app_id: APP, app_categories: ['external'], runtime_manifest_ref: 'app.json',
  interfaces: [
    {interface_id: 'agent-mcp', transport: 'mcp.stdio', audience: ['agent'], status: 'implemented', entrypoint_ref: 'service.cjs --role agent',
      operations: tools.map(x => ({name: x.name, effect: x.read_only ? 'read' : 'write', caller: 'agent'}))},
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
// The web page's photographs are not Core assets: the Host serves them from gui/public (contribution/gui.json "root") and no
// asset is loaded into Core, so `assets` stays empty and the extension below documents the folder.
write('contribution/assets.catalog.json', {schema_version: 'pale.asset-catalog.v1', catalog_id: 'turnrow-assets', app_id: APP,
  dataset_ref: 'dataset.json', assets: [], extensions: [{namespace: 'turnrow.pictures', version: '1', required: false, data: {
    folder: 'gui/public/img', index: 'gui/public/img/index.json', credits: 'gui/public/img/credits.json', collector: 'dev/collect-pictures.cjs', checker: 'dev/check-pictures.cjs',
    library: 'dev/pictures', rejected: 'dev/pictures/rejected.json', descriptions: 'dev/pictures/descriptions.json', media_type: 'image/jpeg',
    served: 'from the page\'s public folder (contribution/gui.json pale.web root "gui/public") at /img/ on the Web Host',
    kinds: ['event picture (show/<performer>.jpg; a Volksoper production: show/volksoper-<genre>.jpg): the event thumbnail and the large picture at checkout; index.json maps every show title to one',
      'venue picture (venue/<venue_id>.jpg)', 'view pictures of a venue\'s levels (view/<venue_id>-<level>-<n>.jpg), which the page gives the level\'s sections in turn (index.json maps every section to one)',
      'seating plan (chart/<venue_id>.jpg): the venue\'s real chart, shown whole with its sections listed under it; index.json gives its pixel size'],
    provenance: 'real files from Wikimedia Commons, each chosen by looking at it (dev/pictures/choices.cjs): photographs resized to 640 x 384 px JPEG, seating plans at up to 1,100 px wide; credits.json names the Commons page, author, licence and collection date of every file, and the page lists them under Picture credits. Alt text: the reviewed description of what the picture shows, then the record. Nothing on the page is drawn.',
    licenses: 'CC0, public domain, CC BY, CC BY-SA, with a named author unless CC0 or public domain; no NC, ND, GFDL, FAL or fair-use files, no file with a Commons restriction (personality rights), no frame of a video and no studio or label publicity photograph; refused files are in dev/pictures/rejected.json.',
    license: 'each file under its own licence (credits.json); the App code is MIT',
    not_assets: 'web page files: capabilities.resources is false and the local profile allows at most 64 assets, 1 MiB, PNG or JPEG'}}]});
console.log('wrote', tools.length, 'tools (' + reads.length + ' read, ' + (all.length - reads.length) + ' write)');
