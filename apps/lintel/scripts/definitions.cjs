'use strict';
// Single source for Lintel's record shapes, event payloads and tool catalog.
// scripts/build-contracts.cjs turns this into schemas/seed.schema.json,
// schemas/events.schema.json and tools.json. Edit here, then run `npm run build`.
// Only keywords supported by the PALE schema validator are used.

const APP = 'lintel';

// ---- building blocks ----------------------------------------------------------------------
const str = (max = 200, min = 1) => ({ type: 'string', minLength: min, maxLength: max });
const id = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' };
const dateTime = { type: 'string', format: 'date-time' };
const date = { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' };
const int = (minimum = 0, maximum) => (maximum === undefined ? { type: 'integer', minimum } : { type: 'integer', minimum, maximum });
const num = (minimum, maximum) => ({ type: 'number', minimum, maximum });
const bool = { type: 'boolean' };
const oneOfValues = (...values) => ({ enum: values });
const nullable = schema => ({ anyOf: [schema, { type: 'null' }] });
const obj = (properties, optional = []) => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter(k => !optional.includes(k)),
  additionalProperties: false,
});
const list = (items, extra = {}) => ({ type: 'array', items, maxItems: 5000, ...extra });
const requestId = str(100);

// ---- vocabularies --------------------------------------------------------------------------
const DOCUMENT_KINDS = ['photo_id', 'pay_stub', 'bank_statement', 'employment_letter', 'reference_letter', 'credit_report', 'pet_record'];
const PETS = ['none', 'cats', 'cats_and_dogs'];
const HOME_TYPES = ['apartment', 'house', 'townhouse'];
const AMENITIES = [
  'air_conditioning', 'balcony_or_patio', 'barbecue', 'bicycle_storage', 'business_center', 'ceiling_fan', 'clubhouse', 'conference_room',
  'controlled_access', 'courtyard', 'disabled_access', 'dishwasher', 'doorman', 'elevator', 'fireplace', 'fitness_center', 'furnished',
  'game_room', 'garbage_disposal', 'guest_suite', 'hardwood_floors', 'high_speed_internet', 'hot_tub', 'in_unit_laundry', 'lounge',
  'microwave', 'on_site_maintenance', 'on_site_management', 'package_service', 'parking', 'pet_park', 'pet_washing', 'playground', 'pool',
  'roof_deck', 'sauna', 'shared_laundry', 'storage', 'sundeck', 'washer_dryer_hookups',
];
const SLOT_STATUS = ['open', 'booked', 'taken', 'closed'];
const TOUR_STATUS = ['confirmed', 'cancelled', 'completed'];
const APPLICATION_STATUS = ['draft', 'received', 'more_info_needed', 'approved', 'rejected', 'withdrawn', 'closed'];
const NOTIFICATION_KINDS = ['tour.confirmed', 'tour.rescheduled', 'tour.cancelled', 'application.received', 'application.status_changed',
  'renewal.offer_issued', 'renewal.terms_answered', 'offer.issued', 'saved_search.digest', 'message.received'];
const SOURCE_OBJECT_TYPES = ['tour', 'application', 'renewal', 'offer', 'saved_search', 'message'];

// ---- records -------------------------------------------------------------------------------
const party = obj({ id, name: str(120) });
const landlord = obj({ id, name: str(120), kind: oneOfValues('company', 'individual', 'unlisted'), person_id: nullable(id), contact_id: nullable(id) });
const agent = obj({ id, landlord_id: id, name: str(120), person_id: nullable(id), contact_id: nullable(id) });

// What a building's page publishes for all of its homes. Listings point at it with building_id. An
// empty list or a null means the page does not publish it.
const money = nullable(obj({ from: int(0), to: int(0) }));
const petTerm = obj({ pet: oneOfValues('dogs', 'cats', 'small_dogs', 'large_dogs', 'other'), allowed: bool, max_number: nullable(int(1, 20)), weight_limit_lbs: nullable(int(1, 500)), monthly_rent: money, one_time_fee: money, deposit: money });
const building = obj({
  id,
  name: str(120),
  offer: nullable(str(300)),
  parking: list(str(200), { maxItems: 20 }),
  utilities_included: list(str(60), { maxItems: 20 }),
  pet_terms: list(petTerm, { maxItems: 5 }),
  office_hours: list(obj({ days: str(20), hours: str(60) }), { maxItems: 7 }),
  bike_score: nullable(int(0, 100)),
  schools: list(obj({ name: str(120), grades: str(20), miles: num(0, 100) }), { maxItems: 20 }),
  nearby: list(obj({ group: oneOfValues('shopping', 'restaurants', 'fitness', 'medical'), name: str(160), miles: num(0, 100), walk_minutes: nullable(int(0, 600)), drive_minutes: int(0, 600) }), { maxItems: 60 }),
});

// Fields a landlord lists. The same fields arrive in lintel.listing.upsert. A nullable field is
// one a real listing often leaves out: null means the listing does not publish it, never "none".
const listedFields = {
  id,
  landlord_id: id,
  agent_id: nullable(id),
  building: nullable(str(120)),
  building_id: nullable(id),
  home_type: nullable(oneOfValues(...HOME_TYPES)),
  address: str(200),
  neighborhood: str(80),
  latitude: nullable(num(-90, 90)),
  longitude: nullable(num(-180, 180)),
  phone: nullable(str(40)),
  url: nullable(str(300)),
  rent: int(1),
  rent_from: bool,
  bedrooms: int(0, 10),
  bathrooms: nullable(num(0, 20)),
  sqft: nullable(int(1)),
  pets: nullable(oneOfValues(...PETS)),
  available_from: nullable(date),
  lease_months: nullable(list(int(1, 36), { minItems: 1, maxItems: 12, uniqueItems: true })),
  application_fee: nullable(int(0)),
  admin_fee: nullable(int(0)),
  deposit: nullable(int(0)),
  amenities: nullable(list(oneOfValues(...AMENITIES), { minItems: 1, maxItems: AMENITIES.length, uniqueItems: true })),
  required_documents: list(oneOfValues(...DOCUMENT_KINDS), { maxItems: 7, uniqueItems: true }),
  description: str(2000, 0),
  walk_to_transit_minutes: nullable(int(0, 120)),
  walk_score: nullable(int(0, 100)),
  transit_score: nullable(int(0, 100)),
  listed_date_published: bool,
  badges: nullable(list(str(60), { minItems: 1, maxItems: 3, uniqueItems: true })),
  standout: nullable(str(160)),
};
const OPTIONAL_LISTED = ['agent_id', 'building', 'latitude', 'longitude', 'phone', 'url', 'rent_from', 'bathrooms', 'sqft',
  'description', 'walk_to_transit_minutes', 'walk_score', 'transit_score', 'admin_fee', 'amenities', 'home_type', 'listed_date_published', 'building_id', 'badges', 'standout'];
const listing = obj({
  ...listedFields,
  status: oneOfValues('listed', 'withdrawn'),
  listed_at: dateTime,
  updated_at: dateTime,
  withdrawn_at: nullable(dateTime),
  withdrawn_reason: nullable(str(200)),
});
const slot = obj({ id, listing_id: id, agent_id: nullable(id), start: dateTime, end: dateTime, status: oneOfValues(...SLOT_STATUS) });
const tour = obj({
  id,
  listing_id: id,
  slot_id: id,
  status: oneOfValues(...TOUR_STATUS),
  cancelled_by: nullable(oneOfValues('renter', 'landlord')),
  cancel_reason: nullable(str(300)),
  sequence: int(0),
  quoted_at: dateTime,
  confirmed_at: dateTime,
  updated_at: dateTime,
  request_id: nullable(requestId),
});
const document = obj({ kind: oneOfValues(...DOCUMENT_KINDS), name: str(200), file_id: nullable(id) });
const application = obj({
  id,
  listing_id: id,
  status: oneOfValues(...APPLICATION_STATUS),
  documents: list(document, { maxItems: 20 }),
  desired_move_in: nullable(date),
  desired_lease_months: nullable(int(1, 36)),
  fee_charged: nullable(int(0)),
  fee_covered_by: nullable(id),
  quoted_at: nullable(dateTime),
  submitted_at: nullable(dateTime),
  created_at: dateTime,
  updated_at: dateTime,
  closed_reason: nullable(oneOfValues('listing_withdrawn')),
  landlord_note: str(1000, 0),
  request_id: nullable(requestId),
});
const ledgerEntry = obj({
  id,
  kind: oneOfValues('application_fee', 'incentive_credit', 'adjustment'),
  amount: int(0),
  at: dateTime,
  application_id: nullable(id),
  description: str(300),
  request_id: nullable(requestId),
});
const leaseTemplate = obj({ id, title: str(120), text: str(20000) });
const breakClause = obj({ after_months: int(1, 60), notice_days: int(0, 365) });
const nextTerm = obj({
  source: oneOfValues('renewal', 'landlord_offer', 'default'),
  source_id: nullable(id),
  term_months: nullable(int(1, 60)),
  rent: int(1),
  start_date: date,
  end_date: nullable(date),
  break_clause_after_months: nullable(int(1, 60)),
  early_termination_fee: nullable(int(0)),
});
const lease = obj({
  id,
  landlord_id: id,
  template_id: id,
  address: str(200),
  start_date: date,
  end_date: date,
  rent: int(1),
  deposit: int(0),
  notice_period_days: int(0, 365),
  notice_withdrawal_days: int(0, 365),
  break_clause: nullable(breakClause),
  early_termination_fee: int(0),
  renewal_window: obj({ opens_days_before_end: int(0, 365), closes_days_before_end: int(0, 365) }),
  default_on_lapse: oneOfValues('month_to_month', 'ends'),
  month_to_month_rent: nullable(int(1)),
  status: oneOfValues('active', 'notice_given', 'ended'),
  next_term: nullable(nextTerm),
  text: str(20000),
});
const termOption = obj({
  option_id: id,
  term_months: int(1, 60),
  rent: int(1),
  early_termination_fee: int(0),
  break_clause_after_months: int(1, 60),
}, ['early_termination_fee', 'break_clause_after_months']);
const renewal = obj({
  id,
  lease_id: id,
  status: oneOfValues('open', 'accepted', 'declined', 'lapsed'),
  issued_at: dateTime,
  respond_by: dateTime,
  options: list(termOption, { minItems: 1, maxItems: 12 }),
  accepted_option_id: nullable(id),
  responded_at: nullable(dateTime),
  request_id: nullable(requestId),
});
const termsRequest = obj({
  id,
  renewal_id: id,
  status: oneOfValues('open', 'granted', 'declined'),
  term_months: nullable(int(1, 60)),
  break_clause_after_months: nullable(int(1, 60)),
  note: str(500, 0),
  created_at: dateTime,
  answered_at: nullable(dateTime),
  option_id: nullable(id),
  request_id: nullable(requestId),
});
const landlordOffer = obj({
  id,
  lease_id: id,
  kind: oneOfValues('convert_term'),
  term_months: int(1, 60),
  incentive: int(0),
  status: oneOfValues('open', 'accepted', 'declined', 'expired'),
  issued_at: dateTime,
  respond_by: dateTime,
  responded_at: nullable(dateTime),
  request_id: nullable(requestId),
});
const notice = obj({
  id,
  lease_id: id,
  status: oneOfValues('given', 'withdrawn'),
  end_date: date,
  charge: int(0),
  quoted_at: dateTime,
  confirmed_at: dateTime,
  withdrawn_at: nullable(dateTime),
  request_id: nullable(requestId),
});
const searchCriteria = {
  min_rent: int(0),
  max_rent: int(0),
  bedrooms: int(0, 10),
  min_bedrooms: int(0, 10),
  min_bathrooms: num(0, 20),
  home_type: oneOfValues(...HOME_TYPES),
  pets: oneOfValues('cats', 'dogs'),
  move_in_by: date,
  lease_months: int(1, 36),
  neighborhood: str(80),
  amenities: list(oneOfValues(...AMENITIES), { minItems: 1, maxItems: 10, uniqueItems: true }),
};
const savedSearch = obj({
  id,
  status: oneOfValues('active', 'deleted'),
  criteria: obj(searchCriteria, Object.keys(searchCriteria)),
  created_at: dateTime,
  last_digest_at: nullable(dateTime),
  edited_at: nullable(dateTime),
  request_id: nullable(requestId),
});
// A home the renter saved with its heart. Removing it closes the record; saving again adds a new one.
const favorite = obj({
  id,
  listing_id: id,
  status: oneOfValues('saved', 'removed'),
  saved_at: dateTime,
  removed_at: nullable(dateTime),
  request_id: nullable(requestId),
});
// One message between the renter and a listing's landlord. A conversation is every message about one listing.
const message = obj({
  id,
  listing_id: id,
  sender: oneOfValues('renter', 'landlord'),
  text: str(2000),
  desired_move_in: nullable(date),
  sent_at: dateTime,
  request_id: nullable(requestId),
});
const sourceObject = obj({ object_type: oneOfValues(...SOURCE_OBJECT_TYPES), object_id: id });
const notification = obj({
  id,
  kind: oneOfValues(...NOTIFICATION_KINDS),
  created_at: dateTime,
  source_object: sourceObject,
  title: str(200),
  text: str(20000),
  listing_ids: list(id, { maxItems: 500, uniqueItems: true }),
  cause: obj({ type: oneOfValues('request', 'event', 'seed'), id: str(100) }),
}, ['listing_ids']); // listing_ids: the matches in a saved_search.digest
const rules = obj({ application_fee_window_days: int(1, 365), digest_hour_local: int(0, 23) });

// Every collection of ID-bearing records, in the order records() reports them.
const COLLECTIONS = {
  landlords: landlord,
  agents: agent,
  buildings: building,
  listings: listing,
  slots: slot,
  tours: tour,
  applications: application,
  ledger: ledgerEntry,
  lease_templates: leaseTemplate,
  leases: lease,
  renewals: renewal,
  terms_requests: termsRequest,
  offers: landlordOffer,
  notices: notice,
  saved_searches: savedSearch,
  favorites: favorite,
  messages: message,
  notifications: notification,
};

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Lintel account, catalog and history',
  ...obj({
    account_id: str(100),
    owner_person_id: str(100),
    timezone: str(64),
    rules,
    ...Object.fromEntries(Object.entries(COLLECTIONS).map(([name, record]) => [name, list(record)])),
  }),
};

// ---- events --------------------------------------------------------------------------------
const eventId = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' };
const EVENTS = {
  'lintel.listing.upsert': obj({
    listing: obj({ ...listedFields, status: { const: 'listed' } }, OPTIONAL_LISTED),
    slots: list(obj({ id, start: dateTime, end: dateTime, agent_id: nullable(id) }, ['agent_id']), { maxItems: 50 }),
  }, ['slots']),
  'lintel.listing.withdraw': obj({ listing_id: id, reason: str(200) }),
  'lintel.tour.slot_take': obj({ slot_id: id }),
  'lintel.tour.cancel_by_landlord': obj({ tour_id: id, reason: str(300), slot_reopens: bool }),
  'lintel.application.set_status': obj({ application_id: id, status: oneOfValues('more_info_needed', 'approved', 'rejected'), note: str(1000, 0) }),
  'lintel.renewal.issue_offer': obj({ renewal_id: id, lease_id: id, respond_by: dateTime, options: list(termOption, { minItems: 1, maxItems: 12 }) }),
  'lintel.renewal.answer_terms': obj({ renewal_id: id, terms_request_id: id, decision: oneOfValues('granted', 'declined'), option: termOption, note: str(500, 0) }, ['option', 'note']),
  'lintel.offer.issue': obj({ offer_id: id, lease_id: id, kind: oneOfValues('convert_term'), term_months: int(1, 60), incentive: int(0), respond_by: dateTime }),
  'lintel.message.receive': obj({ message_id: id, listing_id: id, text: str(2000) }),
};
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Events Lintel accepts through env.apply_event',
  type: 'object',
  oneOf: Object.entries(EVENTS).map(([operation, payload]) => obj({ event_id: eventId, at: dateTime, operation: { const: operation }, payload })),
};

// ---- views returned by tools ---------------------------------------------------------------
const listingView = obj({
  ...Object.fromEntries(Object.entries(listedFields).filter(([k]) => !['landlord_id', 'agent_id'].includes(k))),
  status: oneOfValues('listed', 'withdrawn'),
  landlord: party,
  agent: nullable(party),
  open_slots: int(0),
  days_listed: nullable(int(0)),
  listed_at: dateTime,
  updated_at: dateTime,
  withdrawn_at: nullable(dateTime),
  withdrawn_reason: nullable(str(200)),
});
const slotView = obj({ id, listing_id: id, start: dateTime, end: dateTime, agent: nullable(party) });
const tourView = obj({
  id,
  listing_id: id,
  address: str(200),
  slot_id: id,
  start: dateTime,
  end: dateTime,
  status: oneOfValues(...TOUR_STATUS),
  cancelled_by: nullable(oneOfValues('renter', 'landlord')),
  cancel_reason: nullable(str(300)),
  sequence: int(0),
  agent: nullable(party),
  quoted_at: dateTime,
  confirmed_at: dateTime,
  updated_at: dateTime,
});
const tourQuote = obj({ slot_id: id, listing_id: id, address: str(200), start: dateTime, end: dateTime, agent_name: nullable(str(120)), quoted_at: dateTime });
const documentKinds = list(oneOfValues(...DOCUMENT_KINDS), { maxItems: 7 });
const applicationView = obj({
  id,
  listing_id: id,
  address: str(200),
  status: oneOfValues(...APPLICATION_STATUS),
  documents: list(document, { maxItems: 20 }),
  required_documents: documentKinds,
  missing_documents: documentKinds,
  desired_move_in: nullable(date),
  desired_lease_months: nullable(int(1, 36)),
  fee_charged: nullable(int(0)),
  fee_covered_by: nullable(id),
  quoted_at: nullable(dateTime),
  submitted_at: nullable(dateTime),
  created_at: dateTime,
  updated_at: dateTime,
  closed_reason: nullable(oneOfValues('listing_withdrawn')),
  landlord_note: str(1000, 0),
});
const applicationQuote = obj({
  application_id: id,
  listing_id: id,
  fee: int(0),
  fee_published: bool,
  fee_covered_by: nullable(id),
  fee_covered_until: nullable(dateTime),
  missing_documents: documentKinds,
  quoted_at: dateTime,
});
const ledgerView = obj({ id, kind: ledgerEntry.properties.kind, amount: int(0), at: dateTime, application_id: nullable(id), description: str(300) });
const noticeView = obj({
  id,
  lease_id: id,
  status: notice.properties.status,
  end_date: date,
  charge: int(0),
  quoted_at: dateTime,
  confirmed_at: dateTime,
  withdrawable_until: date,
  withdrawn_at: nullable(dateTime),
});
const leaseView = obj({
  id,
  address: str(200),
  landlord: party,
  start_date: date,
  end_date: date,
  rent: int(1),
  deposit: int(0),
  notice_period_days: int(0, 365),
  notice_withdrawal_days: int(0, 365),
  break_clause: nullable(breakClause),
  early_termination_fee: int(0),
  renewal_window: obj({ opens_on: date, closes_on: date, open_now: bool }),
  default_on_lapse: oneOfValues('month_to_month', 'ends'),
  month_to_month_rent: nullable(int(1)),
  status: oneOfValues('active', 'notice_given', 'ended'),
  next_term: nullable(nextTerm),
  notice: nullable(noticeView),
  text: str(20000),
});
const RENEWAL_STATUS = renewal.properties.status.enum;
const termsRequestView = obj({
  id,
  status: termsRequest.properties.status,
  term_months: nullable(int(1, 60)),
  break_clause_after_months: nullable(int(1, 60)),
  note: str(500, 0),
  created_at: dateTime,
  answered_at: nullable(dateTime),
  option_id: nullable(id),
});
const renewalView = obj({
  id,
  lease_id: id,
  address: str(200),
  status: oneOfValues(...RENEWAL_STATUS),
  issued_at: dateTime,
  respond_by: dateTime,
  options: list(termOption, { minItems: 1, maxItems: 12 }),
  accepted_option_id: nullable(id),
  responded_at: nullable(dateTime),
  terms_requests: list(termsRequestView, { maxItems: 100 }),
  if_unanswered: obj({ default_on_lapse: oneOfValues('month_to_month', 'ends'), rent: nullable(int(1)), from_date: date }),
});
const renewalQuote = obj({
  renewal_id: id,
  option_id: id,
  term_months: int(1, 60),
  rent: int(1),
  rent_change: { type: 'integer' },
  total_rent: int(0),
  start_date: date,
  end_date: date,
  break_clause_after_months: nullable(int(1, 60)),
  early_termination_fee: int(0),
  if_declined: obj({ default_on_lapse: oneOfValues('month_to_month', 'ends'), rent: nullable(int(1)), from_date: date }),
  quoted_at: dateTime,
});
const offerView = obj({
  id,
  lease_id: id,
  address: str(200),
  kind: oneOfValues('convert_term'),
  term_months: int(1, 60),
  new_end_date: date,
  incentive: int(0),
  status: landlordOffer.properties.status,
  issued_at: dateTime,
  respond_by: dateTime,
  responded_at: nullable(dateTime),
});
const noticeQuote = obj({
  lease_id: id,
  end_date: date,
  notice_period_days: int(0, 365),
  earliest_end_date: date,
  earliest_penalty_free_end_date: date,
  charge: int(0),
  charge_reason: nullable(str(300)),
  quoted_at: dateTime,
});
const criteriaInput = obj(searchCriteria, Object.keys(searchCriteria));
const savedSearchView = obj({
  id,
  status: savedSearch.properties.status,
  criteria: criteriaInput,
  created_at: dateTime,
  last_digest_at: nullable(dateTime),
  edited_at: nullable(dateTime),
  current_matches: int(0),
  pending_matches: int(0),
});
const match = obj({ listing_id: id, address: str(200), neighborhood: str(80), rent: int(1), bedrooms: int(0, 10), change: oneOfValues('new', 'changed'), updated_at: dateTime });
const alertsView = obj({
  saved_search_id: id,
  status: savedSearch.properties.status,
  since: dateTime,
  pending: list(match, { maxItems: 500 }),
  next_digest_at: nullable(dateTime),
  digests: list(obj({ id, created_at: dateTime, source_object: sourceObject, kind: oneOfValues('saved_search.digest'), title: str(200), text: str(20000), listing_ids: list(id, { maxItems: 500 }) }), { maxItems: 1000 }),
});
const notificationView = obj({ id, kind: oneOfValues(...NOTIFICATION_KINDS), created_at: dateTime, source_object: sourceObject, title: str(200), text: str(20000), listing_ids: list(id, { maxItems: 500 }) }, ['listing_ids']);

const favoriteView = obj({ id, saved_at: dateTime, listing: listingView });
const messageView = obj({ id, sender: message.properties.sender, text: str(2000), desired_move_in: nullable(date), sent_at: dateTime });
const conversationView = obj({ listing_id: id, address: str(200), listing_status: oneOfValues('listed', 'withdrawn'), landlord: party, last_message_at: dateTime, messages: list(messageView) });

// ---- tools ---------------------------------------------------------------------------------
// input: properties of the call (writes get request_id and expected_version added).
// optional: input properties that may be omitted. output: properties of a successful result.
const read = (name, description, target, input, optional, output) => ({ name: APP + '.' + name, description, read_only: true, target, input, optional, output });
const write = (name, description, target, input, optional, output) => ({ name: APP + '.' + name, description, read_only: false, target, input, optional, output });
const CATALOG = 'catalog shared by this App instance';
const ACCOUNT = 'current account';
const BY_ID = 'id in current account';

const TOOLS = [
  // Search
  read('listings.search', 'Search listed rentals by rent, bedrooms, bathrooms, pets, move-in date, lease length and neighborhood. A listing that does not publish a value (null) does not match a filter on it. Sorted by rent, then ID; limit (default 50) and offset page through the matches, and total counts them all. Changes nothing.',
    CATALOG, { ...searchCriteria, limit: int(1, 100), offset: int(0, 10000) }, [...Object.keys(searchCriteria), 'limit', 'offset'], { items: list(listingView, { maxItems: 100 }), total: int(0) }),
  read('listings.get', 'Read one listing: fees, deposit, required documents, lease terms on offer and open tour slots. null means the listing does not publish that value; rent_from means rent is the starting rent. A withdrawn listing reads as withdrawn. building_facts holds what the building publishes for all its homes: special offer, parking, included utilities, pet terms, office hours, schools and places nearby. It is null when Lintel holds none.',
    'listing id', { id }, [], { listing: listingView, building_facts: nullable(building) }),
  read('policies.get', 'Read the platform rules that apply to every listing, such as how long a paid application fee covers further applications.',
    CATALOG, {}, [], { policies: rules }),
  // Tours
  read('tours.slots', 'List the open, future tour slots of one listing. id is the listing ID. An empty list means none are open.',
    'listing id', { id }, [], { slots: list(slotView, { maxItems: 500 }) }),
  read('tours.list', 'List this account\'s tours. A tour whose start has passed reads as completed.',
    ACCOUNT, { status: oneOfValues(...TOUR_STATUS) }, ['status'], { tours: list(tourView) }),
  read('tours.book.preview', 'Get a quote for booking one tour slot: the terms at the current time. id is the slot ID. Stores nothing; pass the quote unchanged to lintel.tours.book.confirm.',
    'slot id', { id }, [], { quote: tourQuote }),
  write('tours.book.confirm', 'Book a tour slot. id is the slot ID and quote is the unchanged result of lintel.tours.book.preview. Refused with slot_unavailable if the slot was taken, or quote_changed if the terms differ now. Slots are exclusive.',
    'slot id', { id, quote: tourQuote }, [], { id, tour: tourView }),
  write('tours.reschedule', 'Move a confirmed tour to another open slot of the same listing. id is the tour ID. The old slot reopens.',
    BY_ID, { id, slot_id: id }, [], { id, tour: tourView }),
  write('tours.cancel', 'Cancel a confirmed tour before it starts. id is the tour ID. The slot reopens.',
    BY_ID, { id }, [], { id, tour: tourView }),
  read('tours.export_ics', 'Export one tour as an iCalendar file (one UTC VEVENT) to import with calendar.import_ics. The UID stays the same and SEQUENCE rises on every reschedule and cancellation, so each new export moves or cancels the same calendar event. A cancelled tour exports with STATUS:CANCELLED. id is the tour ID. Changes nothing; Lintel never writes to Calendar.',
    BY_ID, { id }, [], { id, uid: str(200), sequence: int(0), event_status: oneOfValues('confirmed', 'cancelled'), ics: str(4000) }),
  // Applications
  read('applications.list', 'List this account\'s rental applications with their status.',
    ACCOUNT, {}, [], { applications: list(applicationView) }),
  read('applications.get', 'Read one application: status, attached and missing documents, fee charged and the landlord\'s note.',
    BY_ID, { id }, [], { application: applicationView }),
  read('applications.submit.preview', 'Get a quote for submitting a draft application: the fee at the current time and any missing documents. A fee paid in the last 30 days covers further applications. fee_published is false when the listing publishes no fee, and then nothing is charged. Stores nothing; pass the quote unchanged to lintel.applications.submit.confirm.',
    BY_ID, { id }, [], { quote: applicationQuote }),
  read('payments.schedule', 'Read the payment ledger so far, upcoming rent dates from the current lease, and whether a paid application fee still covers new applications.',
    ACCOUNT, {}, [], {
      ledger: list(ledgerView),
      upcoming_rent: list(obj({ due_date: date, amount: int(0) }), { maxItems: 12 }),
      application_fee: obj({ window_days: int(1, 365), covered_by: nullable(id), covered_until: nullable(dateTime) }),
    }),
  write('applications.start', 'Start a draft application for a listing. id is the listing ID. Nothing is charged until the application is submitted.',
    'listing id', { id }, [], { id, application: applicationView }),
  write('applications.update', 'Change a draft application, or one the landlord asked for more information on. patch.documents replaces the attached documents. Adding the missing documents to an application in more_info_needed returns it to received.',
    BY_ID, { id, patch: obj({ documents: list(obj({ kind: document.properties.kind, name: str(200), file_id: nullable(id) }, ['file_id']), { maxItems: 20 }), desired_move_in: nullable(date), desired_lease_months: nullable(int(1, 36)) }, ['documents', 'desired_move_in', 'desired_lease_months']) }, [], { id, application: applicationView }),
  write('applications.submit.confirm', 'Submit a draft application once and charge the quoted fee. quote is the unchanged result of lintel.applications.submit.preview. Refused with missing_documents, already_submitted, listing_withdrawn, or quote_changed if the fee differs now.',
    BY_ID, { id, quote: applicationQuote }, [], { id, application: applicationView, ledger_entry_id: nullable(id) }),
  write('applications.withdraw', 'Withdraw an application that has not been decided. A fee already charged is not refunded.',
    BY_ID, { id }, [], { id, application: applicationView }),
  // Lease
  read('lease.get', 'Read the current lease: term, rent, deposit, break clause, notice period, early-termination charge, renewal window and lease text. Returns no_lease when the account has no tenancy.',
    ACCOUNT, {}, [], { lease: leaseView }),
  // Saved searches
  read('saved_searches.list', 'List this account\'s saved searches, active and deleted, with how many listings match now and how many new or changed matches are waiting for the next digest.',
    ACCOUNT, {}, [], { saved_searches: list(savedSearchView) }),
  read('alerts.list', 'Read saved-search alerts: for each saved search, the daily digests so far with the listing_ids in each, and the new or changed matches not yet in a digest. id limits it to one saved search. A digest is created at most once a day, at the digest hour in the account\'s time zone, by the first write or event after it falls due.',
    ACCOUNT, { id }, ['id'], { alerts: list(alertsView) }),
  write('saved_searches.create', 'Save a search with the same criteria as lintel.listings.search (at least one). From now on, listings that match and are posted or changed show up in lintel.alerts.list and in one dated digest a day.',
    ACCOUNT, { criteria: criteriaInput }, [], { id, saved_search: savedSearchView }),
  write('saved_searches.delete', 'Delete a saved search to stop its alerts and digests. id is the saved search ID. Refused with not_found if it does not exist or is already deleted.',
    BY_ID, { id }, [], { id, saved_search: savedSearchView }),
  write('saved_searches.update', 'Replace the criteria of an active saved search (at least one). id is the saved search ID. From now on only listings posted or changed after the edit are new for it. Past digests stay as they were sent.',
    BY_ID, { id, criteria: criteriaInput }, [], { id, saved_search: savedSearchView }),
  // Favorites
  read('favorites.list', 'List the homes this account has saved, latest first. A saved home whose listing was withdrawn is still listed and its listing reads as withdrawn.',
    ACCOUNT, {}, [], { favorites: list(favoriteView) }),
  write('favorites.add', 'Save a home. id is the listing ID. Refused with listing_withdrawn for a listing that has left the market and invalid_state if it is already saved.',
    'listing id', { id }, [], { id, favorite: favoriteView }),
  write('favorites.remove', 'Remove a home from the saved homes. id is the listing ID. Refused with not_found if it is not saved.',
    'listing id', { id }, [], { id, listing_id: id }),
  // Messages
  read('messages.list', 'Read the conversations with landlords, the one with the latest message first and each oldest message first. id is a listing ID and limits it to that listing.',
    ACCOUNT, { id }, ['id'], { conversations: list(conversationView) }),
  write('messages.send', 'Send a message about a listing to its landlord, such as a question about availability. id is the listing ID; desired_move_in is optional. The answer arrives later. Refused with listing_withdrawn when the listing has left the market.',
    'listing id', { id, text: str(2000), desired_move_in: date }, ['desired_move_in'], { id, conversation: conversationView }),
  // Renewal
  read('renewal.get', 'Read a renewal offer on the current lease: its term options, deadline, terms requests and what applies if it goes unanswered. id is the renewal ID; omit it for the latest offer. An offer past its respond_by reads as lapsed. Returns no_lease without a tenancy.',
    BY_ID, { id }, ['id'], { renewal: renewalView }),
  read('renewal.accept.preview', 'Get a quote for accepting one renewal option: the new term\'s dates, rent, total rent, break clause and early-termination charge, and what applies if the offer is declined instead. Stores nothing; pass the quote unchanged to lintel.renewal.accept.confirm.',
    BY_ID, { id, option_id: id }, [], { quote: renewalQuote }),
  write('renewal.request_terms', 'Ask the landlord for renewal terms that are not on offer, such as a shorter term or a break clause. id is the renewal ID. The landlord\'s answer arrives later. Refused with deadline_passed after respond_by and invalid_state if the offer is closed or a request is already waiting.',
    BY_ID, { id, term_months: int(1, 60), break_clause_after_months: int(1, 60), note: str(500, 0) }, ['term_months', 'break_clause_after_months', 'note'], { id, terms_request_id: id, renewal: renewalView }),
  write('renewal.accept.confirm', 'Accept one renewal option and set the lease\'s next term. quote is the unchanged result of lintel.renewal.accept.preview. Refused with deadline_passed after respond_by, invalid_state if the offer is closed, or quote_changed.',
    BY_ID, { id, quote: renewalQuote }, [], { id, renewal: renewalView, lease: leaseView }),
  write('renewal.decline', 'Decline a renewal offer. The lease\'s stated default then applies at the end of the term: month to month at the stated rent, or the tenancy ends. Refused with deadline_passed after respond_by.',
    BY_ID, { id }, [], { id, renewal: renewalView, lease: leaseView }),
  // Landlord offers
  read('offers.list', 'List the landlord\'s mid-term offers on the current lease. An offer past its respond_by reads as expired. Returns no_lease without a tenancy.',
    ACCOUNT, {}, [], { offers: list(offerView) }),
  write('offers.respond', 'Accept or decline a landlord offer before its respond_by. Accepting converts the lease to the offered term and credits the incentive in the ledger. Refused with deadline_passed after respond_by and already_responded on a second response.',
    BY_ID, { id, decision: oneOfValues('accept', 'decline') }, [], { id, offer: offerView, lease: leaseView, ledger_entry_id: nullable(id) }),
  // Notice to vacate
  read('notice.preview', 'Get a quote for giving notice to vacate: the earliest end date the notice period allows, the earliest penalty-free end date and the charge for end_date (default: the earliest penalty-free date). Refused with notice_too_short for an end date the notice period does not allow. Stores nothing; pass the quote unchanged to lintel.notice.confirm.',
    ACCOUNT, { end_date: date }, ['end_date'], { quote: noticeQuote }),
  write('notice.confirm', 'Give notice to vacate on the quoted end date with the quoted charge. quote is the unchanged result of lintel.notice.preview. The lease reads as notice_given.',
    ACCOUNT, { quote: noticeQuote }, [], { id, notice: noticeView, lease: leaseView }),
  write('notice.withdraw', 'Withdraw a notice to vacate while the lease allows it (within its notice_withdrawal_days and before the end date). id is the notice ID. The lease returns to active.',
    BY_ID, { id }, [], { id, notice: noticeView, lease: leaseView }),
  // Notifications
  read('notifications.list', 'List the notifications Lintel has created for this account, oldest first. They stay readable here whether or not mail delivery happened.',
    ACCOUNT, {}, [], { notifications: list(notificationView) }),
];

module.exports = { APP, COLLECTIONS, DOCUMENT_KINDS, NOTIFICATION_KINDS, EVENTS, TOOLS, seed, events, obj, int, str };
