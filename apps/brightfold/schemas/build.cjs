'use strict';

// Single source for the App-owned seed schema and the MCP tool catalog.
// node schemas/build.cjs          writes schemas/seed.schema.json and tools.json
// node schemas/build.cjs --check  fails when either file is out of date

const fs = require('node:fs');
const path = require('node:path');

const str = (extra = {}) => ({type: 'string', minLength: 1, maxLength: 200, ...extra});
const text = {type: 'string', maxLength: 500};
const id = str({maxLength: 80, pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]*$'});
const stamp = {type: 'string', format: 'date-time'};
const cents = {type: 'integer', minimum: 0, maximum: 100000000};
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, extra = {}) => ({type: 'array', items, ...extra});
const care = {enum: ['scented', 'hypoallergenic', null]};
const windowType = {enum: ['standard', 'priority']};
const url = str({maxLength: 300, pattern: '^https://'});
const leg = {enum: ['pickup', 'return']};
const orderStatus = {enum: ['scheduled', 'picked_up', 'cleaning', 'ready', 'dispatched', 'delivered', 'cancelled']};

const defs = {
  provider: obj({name: str(), time_zone: {const: 'America/Los_Angeles'}, service_area: str(), currency: {const: 'USD'}}),
  // email, phone and the demo sign-in (salted SHA-256, never returned by a read) belong to the website's Log in
  // and Sign up; a customer without them has not signed up yet.
  account: obj({id, name: str(), email: nullable(str()), phone: nullable(str({maxLength: 20})), preferred_detergent: care, registered_at: nullable(stamp),
    login: nullable(obj({salt: str({maxLength: 64, pattern: '^[0-9a-f]+$'}), password_sha256: str({maxLength: 64, pattern: '^[0-9a-f]{64}$'})}))},
  ['id', 'name', 'preferred_detergent']),
  account_view: obj({id, name: str(), email: nullable(str()), phone: nullable(str({maxLength: 20})), preferred_detergent: care, registered_at: nullable(stamp),
    registered: {type: 'boolean'}}),
  session: obj({status: {enum: ['signed_in', 'signed_out']}, since: nullable(stamp)}),
  address: obj({id, account_id: id, label: str(), line1: str(), city: str(), postal_code: str({maxLength: 20}), instructions: text}),
  // An item a customer can order, under its published name; category: the heading it is listed under on the
  // Dry Cleaning price list (bags have none). The price book in effect says which items are offered.
  item: obj({id, service_id: id, label: str(), unit: {enum: ['bag', 'item']}, category: nullable(id)}),
  // Where a public record's values come from: the publisher (Rinse) and the public page it was read from, the
  // observations of them (data/public-sources.json) and which fields are real or synthetic.
  provenance: obj({publisher: str(), market: str(), url, archive_url: url, observations: arr(id), real: arr(str()), synthetic: arr(str())},
    ['publisher', 'market', 'url', 'observations', 'real', 'synthetic']),
  // turnaround_days: the published standard turnaround as [shortest, longest] days; the earliest standard return
  // is on the evening of the shortest. rush.turnaround_days: next-day rush.
  service: obj({id, name: str(), description: text, turnaround_days: arr({type: 'integer', minimum: 1, maximum: 14}, {minItems: 2, maxItems: 2}),
    rush: nullable(obj({turnaround_days: {type: 'integer', minimum: 1, maximum: 14}})),
    care_options: arr({enum: ['scented', 'hypoallergenic']}, {uniqueItems: true}), default_care: care,
    categories: arr(obj({id, label: str()})), provenance: {$ref: '#/$defs/provenance'}}),
  fees: obj({pickup_delivery_cents: cents, service_cents: cents, rush_cents: cents, minimum_order_cents: cents, priority_window_cents: cents}),
  pricebook: obj({id, revision: {type: 'integer', minimum: 1}, effective_at: stamp, currency: {const: 'USD'},
    rates: {type: 'object', additionalProperties: {type: 'integer', minimum: 1, maximum: 10000000}},
    // conditions: how a real value is to be read, e.g. a plan rate standing in for a per-bag price.
    fees: {$ref: '#/$defs/fees'}, provenance: obj({publisher: str(), market: str(), url, archive_url: url, opened_by: id, observations: arr(id), real: arr(str()), synthetic: arr(str()),
      conditions: arr(text, {minItems: 1})}, ['publisher', 'market', 'url', 'opened_by', 'observations', 'real', 'synthetic'])}),
  // A city the provider serves (provider.service_area names the region); both services are offered there.
  service_area: obj({id, city: str()}),
  // type: the standard 8–10 PM window or a 1-hour Priority Window (with the Priority Window fee).
  slot: obj({id, kind: leg, type: windowType, start: stamp, end: stamp, capacity: {type: 'integer', minimum: 0, maximum: 1000}, closed: {type: 'boolean'},
    closure: nullable(obj({at: stamp, reason: str()}))}),
  item_line: obj({item: id, quantity: {type: 'integer', minimum: 1, maximum: 50}}),
  price_line: obj({item: id, label: str(), quantity: {type: 'integer', minimum: 1, maximum: 50}, unit_cents: cents, amount_cents: cents}),
  price: obj({pricebook_id: id, pricebook_revision: {type: 'integer', minimum: 1}, currency: {const: 'USD'},
    lines: arr({$ref: '#/$defs/price_line'}, {minItems: 1, maxItems: 40}), subtotal_cents: cents, fees: arr({$ref: '#/$defs/price_line'}, {maxItems: 6}), total_cents: cents}),
  choices: obj({service_id: id, items: arr({$ref: '#/$defs/item_line'}, {minItems: 1, maxItems: 40}), care, address_id: id, pickup_slot_id: id, return_slot_id: id}),
  booking_terms: obj({action: {enum: ['create', 'update']}, account_id: id, order_id: nullable(id), order_revision: nullable({type: 'integer', minimum: 1}),
    choices: {$ref: '#/$defs/choices'}, changes: arr({enum: ['service_id', 'items', 'care', 'pickup_slot_id', 'return_slot_id']}, {uniqueItems: true}),
    service: obj({id, name: str(), turnaround_days: arr({type: 'integer', minimum: 1}, {minItems: 2, maxItems: 2}), rush_turnaround_days: nullable({type: 'integer', minimum: 1})}),
    address: obj({id, label: str(), line1: str(), city: str(), postal_code: str({maxLength: 20})}),
    pickup: obj({slot_id: id, type: windowType, start: stamp, end: stamp, cutoff_at: stamp}), return: obj({slot_id: id, type: windowType, start: stamp, end: stamp}),
    earliest_return_at: stamp, standard_return_at: stamp, rush: {type: 'boolean'},
    price_basis: {enum: ['current_rates', 'accepted_price', 'accepted_rates']}, price: {$ref: '#/$defs/price'},
    // No cancellation charge: an order can be cancelled free until its items are picked up.
    cancellation: obj({fee_cents: {const: 0}, available_until: {const: 'pickup'}})}),
  cancel_terms: obj({action: {const: 'cancel'}, account_id: id, order_id: id, order_revision: {type: 'integer', minimum: 1},
    fee_cents: {const: 0}, releases: arr(id), accepted_total_cents: cents}),
  quote_request: obj({service_id: id, items: arr({$ref: '#/$defs/item_line'}, {minItems: 1, maxItems: 40}), care, address_id: id,
    pickup_slot_id: id, return_slot_id: id}, []),
  quote: obj({id, account_id: id, created_at: stamp, expires_at: stamp, action: {enum: ['create', 'update', 'cancel']}, order_id: nullable(id),
    order_revision: nullable({type: 'integer', minimum: 1}), request: {$ref: '#/$defs/quote_request'},
    terms: {oneOf: [{$ref: '#/$defs/booking_terms'}, {$ref: '#/$defs/cancel_terms'}]}, consumed_by: nullable(id), consumed_at: nullable(stamp)}),
  reservation: obj({id, leg, slot_id: id, status: {enum: ['reserved', 'fulfilled', 'released', 'disrupted']}, created_at: stamp,
    ended_at: nullable(stamp), end_reason: nullable({enum: ['customer_change', 'cancelled', 'provider_delay', 'provider_closure', 'picked_up', 'delivered']}), quote_id: id}),
  history_entry: {type: 'object', properties: {id, at: stamp,
    type: {enum: ['booked', 'amended', 'cancelled', 'picked_up', 'cleaning', 'ready', 'dispatched', 'delivered', 'delayed', 'window_closed']},
    quote_id: id, event_id: id, total_cents: cents, previous_total_cents: cents, price_basis: {enum: ['current_rates', 'accepted_price', 'accepted_rates']},
    changes: arr({enum: ['service_id', 'items', 'care', 'pickup_slot_id', 'return_slot_id']}), reserved: arr(id), released: arr(id),
    fee_cents: {const: 0}, invoice_id: id, reservation_id: id,
    reason: str(), earliest_return_at: stamp, slot_id: id, leg, disrupted_reservation_id: nullable(id)},
  required: ['id', 'at', 'type'], additionalProperties: false},
  order: obj({id, account_id: id, created_at: stamp, status: orderStatus, revision: {type: 'integer', minimum: 1}, accepted_quote_id: id,
    quote_ids: arr(id, {minItems: 1}), choices: {$ref: '#/$defs/choices'}, price: {$ref: '#/$defs/price'},
    provider_earliest_return_at: nullable(stamp), pickup_reservation_id: id, return_reservation_id: id,
    reservations: arr({$ref: '#/$defs/reservation'}, {minItems: 2}), history: arr({$ref: '#/$defs/history_entry'}, {minItems: 1})}),
  notice: obj({id, account_id: id, order_id: id, history_id: id, at: stamp,
    type: {enum: ['booked', 'amended', 'cancelled', 'picked_up', 'cleaning', 'ready', 'dispatched', 'delivered', 'delayed', 'window_closed']},
    title: str(), body: {type: 'string', minLength: 1, maxLength: 1000}}),
  invoice: obj({id, account_id: id, order_id: id, issued_at: stamp, kind: {enum: ['service', 'cancellation']}, simulated: {const: true},
    label: str(), currency: {const: 'USD'}, lines: arr({$ref: '#/$defs/price_line'}, {minItems: 1}), total_cents: cents, quote_ids: arr(id), history_id: id})
};

const seedSource = {$schema: 'https://json-schema.org/draft/2020-12/schema', title: 'BrightFold seed and business state',
  description: 'One bound customer account per run. All money is integer US cents; timestamps carry explicit offsets.',
  ...obj({account_id: id, provider: {$ref: '#/$defs/provider'}, accounts: arr({$ref: '#/$defs/account'}, {minItems: 1}),
    addresses: arr({$ref: '#/$defs/address'}), services: arr({$ref: '#/$defs/service'}, {minItems: 1}), items: arr({$ref: '#/$defs/item'}, {minItems: 1, maxItems: 200}),
    service_areas: arr({$ref: '#/$defs/service_area'}), pricebooks: arr({$ref: '#/$defs/pricebook'}, {minItems: 1}), slots: arr({$ref: '#/$defs/slot'}), quotes: arr({$ref: '#/$defs/quote'}),
    orders: arr({$ref: '#/$defs/order'}), notices: arr({$ref: '#/$defs/notice'}), invoices: arr({$ref: '#/$defs/invoice'}),
    // The website's Log in state (optional; a seed without it starts signed out).
    session: {$ref: '#/$defs/session'}},
  ['account_id', 'provider', 'accounts', 'addresses', 'services', 'items', 'service_areas', 'pricebooks', 'slots', 'quotes', 'orders', 'notices', 'invoices'])};

// Tool schemas are self-contained for external MCP clients: local $refs are inlined.
// Output records use a compact shape (identity, key fields and types); the full record
// rules are enforced on every commit by schemas/seed.schema.json and src/model.cjs.
const shallow = name => ({type: 'object', required: defs[name].required, properties: Object.fromEntries(Object.entries(defs[name].properties)
  .map(([k, v]) => [k, v.$ref || v.oneOf || v.type === 'array' || (v.type === 'object' && v.properties) ? {} : v]))});
const ref = name => shallow(name);
function inline(schema) {
  if (Array.isArray(schema)) return schema.map(inline);
  if (!schema || typeof schema !== 'object') return schema;
  if (schema.$ref) return inline(defs[schema.$ref.replace('#/$defs/', '')]);
  return Object.fromEntries(Object.entries(schema).map(([k, v]) => [k, inline(v)]));
}
// Core embeds the seed schema inside env.load_seed, so it is fully inlined as well.
const seed = inline(seedSource);
const version = obj({epoch: {type: 'integer', minimum: 1}, revision: {type: 'integer', minimum: 0}});
const output = (properties, read) => inline(obj({status: {const: read ? 'ok' : 'committed'}, app_id: {const: 'brightfold'}, version,
  ...properties, ...(read ? {} : {duplicate: {type: 'boolean'}})}, ['status', 'app_id', 'version', ...Object.keys(properties).filter(k => k !== 'invoice')]));
const writeInput = (properties, required = []) => obj({...properties, expected_version: version, request_id: str({maxLength: 120})},
  [...Object.keys(properties).filter(k => k === 'quote_id' || k === 'action'), ...required, 'expected_version', 'request_id']);
const summary = obj({id, status: orderStatus, created_at: stamp, revision: {type: 'integer', minimum: 1}, service_id: id,
  items: arr({$ref: '#/$defs/item_line'}), total_cents: cents, address_id: id,
  pickup: obj({slot_id: id, type: windowType, start: stamp, end: stamp, reservation: {enum: ['reserved', 'fulfilled', 'released', 'disrupted']}}),
  return: obj({slot_id: id, type: windowType, start: stamp, end: stamp, reservation: {enum: ['reserved', 'fulfilled', 'released', 'disrupted']}}),
  needs_rebooking: arr(leg)});
const slotView = {type: 'object', properties: {...defs.slot.properties, remaining: {type: 'integer', minimum: 0}, bookable: {type: 'boolean'},
  availability: {enum: ['available', 'full', 'closed', 'past_cutoff', 'started']}, booking_cutoff_at: stamp},
required: [...defs.slot.required, 'remaining', 'bookable', 'availability'], additionalProperties: false};
const confirmation = {order: ref('order'), quote: ref('quote'), invoice: ref('invoice')};
const tool = (name, description, read, input, out) => ({name, description, read_only: read, scope: 'current customer account',
  resource_target: read ? 'brightfold records' : 'brightfold orders and quotes', inputSchema: inline(input), outputSchema: output(out, read)});

const sessionOut = {session: ref('session'), registered: {type: 'boolean'}, customer: nullable(obj({name: str(), email: nullable(str())}))};
const tools = [
  tool('brightfold.catalog.get', 'Read services, bag and Dry Cleaning items with their price-list categories, supported detergents, the standard turnaround (3–4 days) and next-day rush, the cities served, the pricebook in effect now (rates and fees: pickup & delivery, service, next-day rush, Priority Window, minimum order) and booking policy (quote validity, pickup cutoff; there is no cancellation fee).',
    true, obj({}), {as_of: stamp, provider: ref('provider'), services: arr(ref('service')), items: arr(ref('item')), service_areas: arr(ref('service_area')), pricebook: nullable(ref('pricebook')),
      policy: obj({quote_valid_minutes: {type: 'integer'}, pickup_cutoff_hours: {type: 'integer'}, quote_holds_capacity: {const: false},
        window_interval: str(), cancellation_fee_cents: {const: 0}, cancellation_available_until: {const: 'pickup'}, priority_window_fee_cents: nullable(cents)})}),
  tool('brightfold.slots.list', 'List pickup and return windows that have not ended: the standard 8–10 PM window and the 1-hour Priority Windows (7–8, 8–9 and 9–10 PM, with the Priority Window fee), with remaining capacity and whether each can be booked now. A pickup window is bookable until 2 hours before it starts; a return window until it starts. Optional filters: kind, from, to.',
    true, obj({kind: leg, from: stamp, to: stamp}, []), {as_of: stamp, slots: arr(slotView)}),
  tool('brightfold.account.get', 'Read the current customer (name, email, phone, whether they have signed up), the saved detergent preference (or that none is saved) and booking addresses.',
    true, obj({}), {account: ref('account_view'), preference: obj({detergent: care, status: {enum: ['saved', 'unset']}}), addresses: arr(ref('address'))}),
  tool('brightfold.orders.list', 'List the current customer\'s orders as summaries (status, items, total, windows and whether a window needs rebooking). Optional status filter.',
    true, obj({status: orderStatus}, []), {as_of: stamp, orders: arr(summary)}),
  tool('brightfold.orders.get', 'Read one order with what can be changed or cancelled right now (cancellation is free before pickup), its reservations, history, the windows it referenced, linked quotes, notices and simulated invoice or cancellation record.',
    true, obj({order_id: id}), {as_of: stamp, order: ref('order'), needs_rebooking: arr(leg),
      options: obj({can_change: {type: 'boolean'}, changeable: arr({enum: ['service_id', 'items', 'care', 'pickup_slot_id', 'return_slot_id']}),
        must_replace: arr({enum: ['pickup_slot_id', 'return_slot_id']}), note: text, can_cancel: {type: 'boolean'}, cancellation_fee_cents: nullable({const: 0})}), slots: arr(ref('slot')),
      quotes: arr(ref('quote')), invoices: arr(ref('invoice')), notices: arr(ref('notice'))}),
  tool('brightfold.notices.list', 'List the current customer\'s in-App notices (booking, changes, custody progress, delays, closures, cancellation and delivery). Optional order_id filter.',
    true, obj({order_id: id}, []), {notices: arr(ref('notice'))}),
  tool('brightfold.session.get', 'Read the website\'s Log in state for this run (signed in or out, and whether the customer has signed up). It only gates the website\'s pages; the business tools act for the customer the run is bound to and need no sign-in.',
    true, obj({}), sessionOut),
  tool('brightfold.quotes.create', 'Create a stored quote with full terms for review. action=create needs every choice (service_id, items, care, address_id, pickup_slot_id, return_slot_id); action=update needs order_id and only the changed choices; action=cancel needs order_id and no choices. A quote is valid for 15 virtual minutes and holds no capacity.',
    false, writeInput({action: {enum: ['create', 'update', 'cancel']}, order_id: id, choices: {$ref: '#/$defs/quote_request'}}), {quote: ref('quote')}),
  tool('brightfold.orders.create', 'Confirm a create quote. Rechecks expiry, terms, prices and both windows\' capacity, then books the order and reserves the pickup and return windows together.',
    false, writeInput({quote_id: id}), confirmation),
  tool('brightfold.orders.update', 'Confirm an update quote. Rechecks the order revision and terms, then applies the change and moves affected reservations together.',
    false, writeInput({quote_id: id}), confirmation),
  tool('brightfold.orders.cancel', 'Confirm a cancellation quote (no charge). Releases remaining reservations and records the simulated $0.00 cancellation record.',
    false, writeInput({quote_id: id}), confirmation),
  tool('brightfold.session.sign_in', 'Log in to the website with the customer\'s email and password (demo credentials). Only the website\'s pages use this session.',
    false, writeInput({email: str(), password: str({maxLength: 128})}, ['email', 'password']), sessionOut),
  tool('brightfold.session.sign_out', 'Log out of the website. Only the website\'s pages use this session.',
    false, writeInput({}), sessionOut),
  tool('brightfold.account.sign_up', 'Sign up the run\'s customer on the website: name, email, password (8+ characters), optional phone and the first pickup address in a city BrightFold serves. Fails if the customer has already signed up (log in instead). Signs the website in.',
    false, writeInput({first_name: str(), last_name: str(), email: str(), password: str({maxLength: 128}), phone: str({maxLength: 20}),
      address: obj({line1: str(), city: str(), postal_code: str({maxLength: 20}), instructions: text}, ['line1', 'city', 'postal_code'])},
    ['first_name', 'last_name', 'email', 'password', 'address']),
    {...sessionOut, account: ref('account_view'), address: ref('address')})
];

const root = path.resolve(__dirname, '..');
const files = {'schemas/seed.schema.json': JSON.stringify(seed, null, 2) + '\n', 'tools.json': JSON.stringify(tools, null, 2) + '\n'};
if (require.main === module) {
  const check = process.argv.includes('--check');
  let drift = false;
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') !== content) { console.error('Out of date: ' + file); drift = true; } }
    else fs.writeFileSync(target, content);
  }
  if (drift) process.exitCode = 1; else console.log(check ? 'Schemas and tool catalog match their source.' : 'Wrote schemas/seed.schema.json and tools.json.');
}
module.exports = {files, defs};
