'use strict';
// Workflow 4: applications. The fee is charged once, at submit. A fee paid in the last
// application_fee_window_days covers further applications, so what a submit costs depends
// on what this account already paid.
const { fail, find, nextId, isDate } = require('./util.cjs');
const { UNDECIDED } = require('./model.cjs');
const { applicationView, missingDocuments, feeCover } = require('./views.cjs');
const { assertSameQuote } = require('./quotes.cjs');
const notifications = require('./notifications.cjs');
const { log } = require('./diagnostics.cjs');

const list = (ctx, data) => ({ applications: data.applications.map(a => applicationView(data, a)) });
const get = (ctx, data, args) => ({ application: applicationView(data, find(data.applications, args.id, 'Application')) });

function start(ctx, data, args) {
  const listing = find(data.listings, args.id, 'Listing');
  if (listing.status !== 'listed') fail('listing_withdrawn', 'Listing ' + listing.id + ' has been withdrawn.');
  const open = data.applications.find(a => a.listing_id === listing.id && UNDECIDED.includes(a.status));
  if (open) fail('invalid_state', 'Application ' + open.id + ' for this listing is already open.');
  const application = {
    id: nextId(data.applications, 'app'), listing_id: listing.id, status: 'draft', documents: [], desired_move_in: null, desired_lease_months: null,
    fee_charged: null, fee_covered_by: null, quoted_at: null, submitted_at: null, created_at: ctx.virtual_now, updated_at: ctx.virtual_now,
    closed_reason: null, landlord_note: '', request_id: args.request_id,
  };
  data.applications.push(application);
  log(ctx, 'lintel.application.started', { application_id: application.id });
  return { id: application.id, application: applicationView(data, application) };
}

function update(ctx, data, args) {
  const application = find(data.applications, args.id, 'Application');
  if (!['draft', 'more_info_needed'].includes(application.status)) fail('invalid_state', 'Application ' + application.id + ' is ' + application.status + ' and can no longer be changed.');
  const listing = find(data.listings, application.listing_id, 'Listing');
  const patch = args.patch;
  if (!Object.keys(patch).length) fail('invalid_arguments', 'The patch must change at least one field.');
  if (patch.documents) {
    const documents = patch.documents.map(d => ({ kind: d.kind, name: d.name, file_id: d.file_id === undefined ? null : d.file_id }));
    if (new Set(documents.map(d => d.kind + '|' + d.name)).size !== documents.length) fail('invalid_arguments', 'The same document is listed twice.');
    application.documents = documents;
  }
  if (patch.desired_lease_months !== undefined) {
    if (patch.desired_lease_months !== null && listing.lease_months && !listing.lease_months.includes(patch.desired_lease_months)) fail('invalid_arguments', 'This listing does not offer a ' + patch.desired_lease_months + '-month lease.');
    application.desired_lease_months = patch.desired_lease_months;
  }
  if (patch.desired_move_in !== undefined) {
    if (patch.desired_move_in !== null && !isDate(patch.desired_move_in)) fail('invalid_arguments', patch.desired_move_in + ' is not a calendar date.');
    application.desired_move_in = patch.desired_move_in;
  }
  // Answering a request for more information puts the application back in the landlord's queue.
  if (application.status === 'more_info_needed' && patch.documents && !missingDocuments(listing, application).length) application.status = 'received';
  Object.assign(application, { updated_at: ctx.virtual_now, request_id: args.request_id });
  log(ctx, 'lintel.application.updated', { application_id: application.id, fields: Object.keys(patch) });
  return { id: application.id, application: applicationView(data, application) };
}

function submittable(data, id) {
  const application = find(data.applications, id, 'Application');
  if (['received', 'more_info_needed', 'approved', 'rejected'].includes(application.status)) fail('already_submitted', 'Application ' + application.id + ' was already submitted.');
  if (application.status !== 'draft') fail('invalid_state', 'Application ' + application.id + ' is ' + application.status + ' and cannot be submitted.');
  const listing = find(data.listings, application.listing_id, 'Listing');
  if (listing.status !== 'listed') fail('listing_withdrawn', 'Listing ' + listing.id + ' has been withdrawn.');
  return { application, listing };
}
function quote(ctx, data, application, listing) {
  const cover = feeCover(ctx, data);
  return {
    application_id: application.id, listing_id: listing.id, fee: cover.covered_by ? 0 : listing.application_fee || 0, fee_published: listing.application_fee !== null,
    fee_covered_by: cover.covered_by, fee_covered_until: cover.covered_until, missing_documents: missingDocuments(listing, application),
    quoted_at: ctx.virtual_now,
  };
}
function preview(ctx, data, args) {
  const { application, listing } = submittable(data, args.id);
  return { quote: quote(ctx, data, application, listing) };
}

function confirm(ctx, data, args) {
  const { application, listing } = submittable(data, args.id);
  const current = quote(ctx, data, application, listing);
  assertSameQuote(ctx, args.quote, current);
  if (current.missing_documents.length) fail('missing_documents', 'Attach these documents before submitting: ' + current.missing_documents.join(', ') + '.');
  let entry = null;
  if (current.fee > 0) {
    entry = { id: nextId(data.ledger, 'led'), kind: 'application_fee', amount: current.fee, at: ctx.virtual_now, application_id: application.id,
      description: 'Application fee for ' + listing.address, request_id: args.request_id };
    data.ledger.push(entry);
  }
  Object.assign(application, { status: 'received', fee_charged: current.fee, fee_covered_by: current.fee_covered_by, quoted_at: args.quote.quoted_at,
    submitted_at: ctx.virtual_now, updated_at: ctx.virtual_now, request_id: args.request_id });
  notifications.applicationReceived(ctx, data, application, { covered_until: current.fee_covered_until, published: current.fee_published }, { type: 'request', id: args.request_id });
  log(ctx, 'lintel.application.submitted', { application_id: application.id, fee_charged: current.fee });
  return { id: application.id, application: applicationView(data, application), ledger_entry_id: entry ? entry.id : null };
}

function withdraw(ctx, data, args) {
  const application = find(data.applications, args.id, 'Application');
  if (!UNDECIDED.includes(application.status)) fail('invalid_state', 'Application ' + application.id + ' is ' + application.status + ' and cannot be withdrawn.');
  Object.assign(application, { status: 'withdrawn', updated_at: ctx.virtual_now, request_id: args.request_id });
  log(ctx, 'lintel.application.withdrawn', { application_id: application.id });
  return { id: application.id, application: applicationView(data, application) };
}

module.exports = {
  tools: {
    'lintel.applications.list': list,
    'lintel.applications.get': get,
    'lintel.applications.submit.preview': preview,
    'lintel.applications.start': start,
    'lintel.applications.update': update,
    'lintel.applications.submit.confirm': confirm,
    'lintel.applications.withdraw': withdraw,
  },
};
