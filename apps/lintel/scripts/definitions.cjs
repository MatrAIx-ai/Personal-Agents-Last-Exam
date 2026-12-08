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
const SLOT_STATUS = ['open', 'booked', 'taken', 'closed'];
const TOUR_STATUS = ['confirmed', 'cancelled', 'completed'];
const APPLICATION_STATUS = ['draft', 'received', 'more_info_needed', 'approved', 'rejected', 'withdrawn', 'closed'];
const NOTIFICATION_KINDS = ['tour.confirmed', 'tour.rescheduled', 'tour.cancelled', 'application.received', 'application.status_changed',
  'renewal.offer_issued', 'renewal.terms_answered', 'offer.issued', 'saved_search.digest'];
const SOURCE_OBJECT_TYPES = ['tour', 'application', 'renewal', 'offer', 'saved_search'];

// ---- records -------------------------------------------------------------------------------
const party = obj({ id, name: str(120) });
const landlord = obj({ id, name: str(120), kind: oneOfValues('company', 'individual'), person_id: nullable(id), contact_id: nullable(id) });
const agent = obj({ id, landlord_id: id, name: str(120), person_id: nullable(id), contact_id: nullable(id) });

// Fields a landlord lists. The same fields arrive in lintel.listing.upsert.
const listedFields = {
  id,
  landlord_id: id,
  agent_id: nullable(id),
  address: str(200),
  neighborhood: str(80),
  rent: int(1),
  bedrooms: int(0, 10),
  bathrooms: int(1, 10),
  pets: oneOfValues(...PETS),
  available_from: date,
  lease_months: list(int(1, 36), { minItems: 1, maxItems: 12, uniqueItems: true }),
  application_fee: int(0),
  deposit: int(0),
  required_documents: list(oneOfValues(...DOCUMENT_KINDS), { maxItems: 7, uniqueItems: true }),
  description: str(2000, 0),
  walk_to_transit_minutes: nullable(int(0, 120)),
};
const OPTIONAL_LISTED = ['agent_id', 'bathrooms', 'description', 'walk_to_transit_minutes'];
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
  pets: oneOfValues('cats', 'dogs'),
  move_in_by: date,
  lease_months: int(1, 36),
  neighborhood: str(80),
};
const savedSearch = obj({
  id,
  status: oneOfValues('active', 'deleted'),
  criteria: obj(searchCriteria, Object.keys(searchCriteria)),
  created_at: dateTime,
  last_digest_at: nullable(dateTime),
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
  cause: obj({ type: oneOfValues('request', 'event', 'seed'), id: str(100) }),
});
const rules = obj({ application_fee_window_days: int(1, 365), digest_hour_local: int(0, 23) });

// Every collection of ID-bearing records, in the order records() reports them.
const COLLECTIONS = {
  landlords: landlord,
  agents: agent,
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
  fee_covered_by: nullable(id),
  fee_covered_until: nullable(dateTime),
  missing_documents: documentKinds,
  quoted_at: dateTime,
});
const ledgerView = obj({ id, kind: ledgerEntry.properties.kind, amount: int(0), at: dateTime, application_id: nullable(id), description: str(300) });
const leaseView = obj({
  id,
  address: str(200),
  landlord: party,
  start_date: date,
  end_date: date,
  rent: int(1),
  deposit: int(0),
  notice_period_days: int(0, 365),
  break_clause: nullable(breakClause),
  early_termination_fee: int(0),
  renewal_window: obj({ opens_on: date, closes_on: date, open_now: bool }),
  default_on_lapse: oneOfValues('month_to_month', 'ends'),
  month_to_month_rent: nullable(int(1)),
  status: oneOfValues('active', 'notice_given', 'ended'),
  next_term: nullable(nextTerm),
  text: str(20000),
});
const notificationView = obj({ id, kind: oneOfValues(...NOTIFICATION_KINDS), created_at: dateTime, source_object: sourceObject, title: str(200), text: str(20000) });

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
  read('listings.search', 'Search listed rentals by rent, bedrooms, pets, move-in date, lease length and neighborhood. Sorted by rent, then ID. Changes nothing.',
    CATALOG, { ...searchCriteria, limit: int(1, 100) }, [...Object.keys(searchCriteria), 'limit'], { items: list(listingView, { maxItems: 100 }), total: int(0) }),
  read('listings.get', 'Read one listing: fees, deposit, required documents, lease terms on offer and open tour slots. A withdrawn listing reads as withdrawn.',
    'listing id', { id }, [], { listing: listingView }),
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
  // Applications
  read('applications.list', 'List this account\'s rental applications with their status.',
    ACCOUNT, {}, [], { applications: list(applicationView) }),
  read('applications.get', 'Read one application: status, attached and missing documents, fee charged and the landlord\'s note.',
    BY_ID, { id }, [], { application: applicationView }),
  read('applications.submit.preview', 'Get a quote for submitting a draft application: the fee at the current time and any missing documents. A fee paid in the last 30 days covers further applications. Stores nothing; pass the quote unchanged to lintel.applications.submit.confirm.',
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
  // Notifications
  read('notifications.list', 'List the notifications Lintel has created for this account, oldest first. They stay readable here whether or not mail delivery happened.',
    ACCOUNT, {}, [], { notifications: list(notificationView) }),
];

module.exports = { APP, COLLECTIONS, DOCUMENT_KINDS, NOTIFICATION_KINDS, EVENTS, TOOLS, seed, events, obj, int, str };
