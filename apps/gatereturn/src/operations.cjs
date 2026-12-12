'use strict';

const {isDeepStrictEqual} = require('node:util');
const {
  currentRevision, currentReply, reportFor, itemFor, accountFor, activeReturn, pendingClaim, ownerAccount,
  selector, allocate, notice, supersedeClaim, reportReference
} = require('./model.cjs');
const {options, planReturn, returnIssue, addressView, collectorOptions} = require('./returns.cjs');
const {desks, categories, places, referenceCategories, fail, deskFor, allowedWindow, PREVIEW_TTL, candidateSummary, localDate, editionOn,
  closuresBetween, HOLIDAY_NAMES, DAY} = require('./policy.cjs');
const referenceProducts = require('../fixtures/reference/products.json').products;
const {derivedNotices} = require('./notices.cjs');

const REVISION_FIELDS = ['item', 'flight', 'preferred_return'];
const compact = value => Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));

function ownReport(data, id) {
  const report = reportFor(data, id);
  if (report?.account_id !== data.account_id) fail('not_available', 'Report is unavailable for this account.');
  return report;
}

// The desk that serves the report's current location, when it is not the desk holding the report.
function referralNeeded(report, revision) {
  const serving = deskFor(revision.location);
  return report.status === 'open' && serving !== revision.desk_id ? serving : null;
}

// Expiry and needs-action are derived from the clock at read time; the stored status keeps the last committed
// transition (see README "Stored and derived status").
function returnState(ctx, data, report) {
  const item = itemFor(data, report.verified_item_id);
  if (report.status !== 'verified' || item?.custody !== 'desk') return null;
  if (Date.parse(ctx.virtual_now) >= Date.parse(item.hold_until)) return {reason: 'hold_expired', at: item.hold_until};
  const active = activeReturn(data, report);
  const reason = active && returnIssue(data, report, active, ctx.virtual_now);
  if (!reason) return null;
  const terms = active.terms;
  const at = reason === 'pickup_window_ended' ? terms.pickup_window.end :
    reason === 'shipping_quote_changed' && Date.parse(terms.dispatch_by) < Date.parse(ctx.virtual_now) ? terms.dispatch_by : ctx.virtual_now;
  return {reason, at, return_id: active.id};
}

// The time of the report's latest stored notice: every committed change to a report writes one.
function lastActivity(data, report) {
  let last = report.revisions.at(-1).at;
  for (const row of data.notices) if (row.report_id === report.id && Date.parse(row.at) > Date.parse(last)) last = row.at;
  return last;
}

// The real flight a report names: same flight number on the desk-local date the loss started or ended, from the
// seed's flights table (SEA flight-status listings). Null when the table has no such row.
const flightKey = value => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function flightDetails(data, revision) {
  if (!revision.flight || !data.flights?.length) return null;
  const key = flightKey(revision.flight);
  const dates = new Set([localDate(revision.loss_window.start), localDate(revision.loss_window.end)]);
  const row = data.flights.find(flight => flightKey(flight.flight_number) === key && dates.has(flight.date));
  if (!row) return null;
  const {flight_number, airline, direction, airport, city, scheduled_at, gate, baggage_claim} = row;
  return {flight_number, airline, direction, airport, city, scheduled_at, gate, baggage_claim};
}

// What a desk publishes, as in force on the virtual date: the SEA page edition for the terminal desk.
function deskView(desk, now, data) {
  const base = {...desk, offset: '-08:00', hold_days: Object.fromEntries(Object.entries(categories).map(([key, row]) => [key, row.hold_days]))};
  if (!desk.published) return {...base, source: null};
  const today = localDate(now);
  const edition = editionOn(today, data.desk_editions);
  const ahead = localDate(new Date(Date.parse(now) + 366 * DAY).toISOString());
  return {...base, office: edition.office.replace(/^On the /, '').replace(/ Level across/, ' level, across'), phone: edition.phone,
    hours_text: edition.hours_text, closed_days: edition.closed_holidays.map(id => HOLIDAY_NAMES[id]),
    next_closures: closuresBetween(desk, today, ahead, data.desk_editions).slice(0, 3).map(({date, name}) => ({date, name})),
    hold_min_days: edition.hold_min_days, updates: edition.updates, drop_boxes: edition.drop_boxes,
    source: {page: edition.url, edition: edition.id, published_on: edition.effective_from, archive_url: edition.archive_url}};
}

function reportSummary(ctx, data, report) {
  const revision = currentRevision(report);
  const item = itemFor(data, report.verified_item_id);
  const state = returnState(ctx, data, report);
  const expired = state?.reason === 'hold_expired';
  const referral = referralNeeded(report, revision);
  return {
    report_id: report.id, ...(report.reference ? {reference: report.reference} : {}), account_id: report.account_id,
    desk_id: revision.desk_id, revision: revision.revision, category: revision.category, loss_window: revision.loss_window,
    location: revision.location, description: revision.description,
    ...compact(Object.fromEntries(REVISION_FIELDS.map(key => [key, revision[key]]))),
    ...(flightDetails(data, revision) ? {flight_details: flightDetails(data, revision)} : {}),
    status: expired ? 'expired' : report.status,
    filed_at: report.revisions[0].at, updated_at: lastActivity(data, report),
    ...(report.resolution ? {resolution: report.resolution} : {}),
    ...(item ? {hold_until: item.hold_until} : {}),
    ...(referral ? {referral_needed: referral} : {}),
    ...(state && !expired ? {needs_action: state.reason} : {}),
    // Where an open report stands with its desk, so a list shows the same stage as the report page.
    ...(report.status === 'open' && currentReply(report) ? {desk_reply: currentReply(report).outcome} : {}),
    ...(report.status === 'open' && pendingClaim(data, report) ? {proof_pending: true} : {})
  };
}

function publicReply(data, reply) {
  if (!reply) return null;
  const {item_ids, ...summary} = reply;
  return item_ids ? {...summary, candidates: item_ids.map(id => candidateSummary(itemFor(data, id)))} : summary;
}

function reportDetails(ctx, data, report) {
  const summary = reportSummary(ctx, data, report);
  const item = itemFor(data, report.verified_item_id);
  const belongs = row => row.report_id === report.id;
  const arrangements = data.arrangements.filter(belongs).map(row => {
    const reason = row.status === 'active' ? returnIssue(data, report, row, ctx.virtual_now) : null;
    const status = reason ? (summary.status === 'expired' ? 'expired' : 'needs_action') : row.status;
    return {return_id: row.id, method: row.method, status,
      at: row.at, terms: row.terms, ...(row.ended_at ? {ended_at: row.ended_at} : {}), ...(reason ? {reason} : {})};
  });
  return {
    ...summary, revisions: report.revisions, responses: report.replies.map(reply => publicReply(data, reply)),
    latest_response: publicReply(data, currentReply(report)),
    claims: data.claims.filter(belongs).map(({id, status, at, report_revision, target, decided_at, reason, proof}) =>
      ({claim_id: id, status, at, report_revision, desk_id: target.desk_id, proof_fields: Object.keys(proof),
        ...(decided_at ? {decided_at, reason} : {})})),
    arrangements, shipments: data.shipments.filter(belongs), receipts: data.receipts.filter(belongs),
    ...(summary.status === 'verified' && item.custody === 'desk' ? {return_options: options(ctx, data, report)} : {})
  };
}

function planReport(ctx, data, input) {
  const {action} = input;
  const report = action === 'file' ? null : ownReport(data, input.report_id);
  if (report && report.status !== 'open') fail('report_unavailable', 'Only open reports can be changed.');
  const previous = report && currentRevision(report);
  const reply = report && currentReply(report);
  const basis = previous ? {revision: previous.revision, reply: reply?.revision || null} : {};
  if (action === 'withdraw') return {basis, public_terms: {action, report_id: report.id}};

  const location = input.location || previous?.location;
  const category = input.category || previous?.category;
  const loss_window = input.loss_window || previous?.loss_window;
  const description = input.description ?? previous?.description;
  if (!allowedWindow(loss_window) || Date.parse(loss_window.end) > Date.parse(ctx.virtual_now)) {
    fail('invalid_loss_window', 'The loss start must be before the end, and the end cannot be in the future.');
  }
  let desk_id = previous?.desk_id || deskFor(location);
  if (action === 'transfer') {
    if (reply?.outcome !== 'referral') fail('report_unavailable', 'Transfer requires a referral from the current desk.');
    desk_id = reply.destination_desk_id;
    // The receiving desk records where the item was lost in its own terms, so a transfer always states a place it serves.
    if (!input.location || deskFor(input.location) !== desk_id) {
      fail('invalid_location', 'Give where the item was lost as a place ' + desks[desk_id].name + ' serves.');
    }
  }
  const extras = compact(Object.fromEntries(REVISION_FIELDS.map(key => [key, input[key] ?? previous?.[key]])));
  const revision = {desk_id, category, location, loss_window, description, ...extras};
  // An amendment can describe a place the current desk does not serve. The report stays with its desk until that
  // desk refers it; the terms and the report summary say a referral is needed.
  const referral = action === 'amend' && deskFor(location) !== desk_id ? {referral_needed: deskFor(location)} : {};
  return {basis, revision, public_terms: {action, ...revision, ...referral}};
}

function planClaim(_ctx, data, report, input) {
  const revision = currentRevision(report);
  const reply = currentReply(report);
  if (report.status !== 'open' || reply?.outcome !== 'candidates' || pendingClaim(data, report)) {
    fail('claim_unavailable', 'The report must have current candidates and no pending review.');
  }
  const proof_fields = categories[revision.category].proof_fields;
  const entries = Object.entries(input.proof);
  if (!entries.length || entries.some(([field, value]) => !proof_fields.includes(field) || !value.trim())) {
    fail('invalid_proof', 'Supply one or more applicable proof fields with nonblank values.');
  }
  return {
    basis: {report_revision: revision.revision, candidate_revision: reply.revision},
    public_terms: {action: 'submit_proof', desk_id: revision.desk_id, proof_fields}
  };
}

function plan(ctx, data, kind, input) {
  if (kind === 'reports') return planReport(ctx, data, input);
  const report = ownReport(data, input.report_id);
  if (kind === 'claims') return planClaim(ctx, data, report, input);
  return planReturn(ctx, data, report, input);
}

function savePreview(ctx, data, kind, args) {
  const {expected_version, request_id, ...input} = args;
  const {basis, public_terms} = plan(ctx, data, kind, input);
  const preview = {id: allocate(data.previews, 'preview-'), account_id: data.account_id, kind,
    ...(input.report_id ? {report_id: input.report_id} : {}), input, basis, public_terms,
    issued_at: ctx.virtual_now, expires_at: new Date(Date.parse(ctx.virtual_now) + PREVIEW_TTL).toISOString()};
  data.previews.push(preview);
  return {preview_id: preview.id, expires_at: preview.expires_at, terms: public_terms};
}

function commitReport(ctx, data, input, plan) {
  const at = ctx.virtual_now;
  const report = input.action === 'file'
    ? {id: allocate(data.reports, 'report-'), account_id: data.account_id, status: 'open', revisions: [], replies: []}
    : ownReport(data, input.report_id);
  if (input.action === 'file') {
    report.reference = reportReference(data, report, at);
    data.reports.push(report);
  }
  if (input.action === 'withdraw') {
    Object.assign(report, {status: 'withdrawn', withdrawn_at: at});
  } else {
    report.revisions.push({...plan.revision, revision: report.revisions.length + 1, at});
  }
  supersedeClaim(data, report, at, 'report_' + input.action);
  notice(data, report, at, 'report_' + input.action, null, {referral_needed: plan.public_terms.referral_needed});
  return {report: reportSummary(ctx, data, report)};
}

function commitClaim(ctx, data, report, input, plan) {
  const at = ctx.virtual_now;
  const claim = {id: allocate(data.claims, 'claim-'), account_id: data.account_id, report_id: report.id,
    ...plan.basis, target: selector(report), at, proof: input.proof, status: 'pending'};
  data.claims.push(claim);
  notice(data, report, at, 'proof_submitted');
  return {report_id: report.id, claim_id: claim.id, claim_status: claim.status};
}

function commitReturn(ctx, data, report, input, plan) {
  const at = ctx.virtual_now;
  const active = activeReturn(data, report);
  const hold_until = itemFor(data, report.verified_item_id).hold_until;
  if (active) Object.assign(active, {status: input.action === 'cancel' ? 'cancelled' : 'replaced', ended_at: at});
  if (input.action === 'cancel') {
    notice(data, report, at, 'return_cancelled', null, {hold_until});
    return {report_id: report.id, return_id: active.id, return_status: active.status};
  }
  const row = {id: allocate(data.arrangements, 'return-'), account_id: data.account_id, report_id: report.id,
    report_revision: plan.basis.report_revision, target: selector(report), method: input.method,
    status: 'active', at, terms: plan.terms};
  data.arrangements.push(row);
  notice(data, report, at, active ? 'return_replaced' : 'return_arranged', null,
    {method: input.method, terms: plan.terms, people: ctx.binding.people});
  return {report_id: report.id, return_id: row.id, return_status: row.status};
}

function confirm(ctx, data, kind, args) {
  const preview = data.previews.find(row => row.id === args.preview_id && row.kind === kind && row.account_id === data.account_id);
  if (!preview || preview.consumed_at || Date.parse(ctx.virtual_now) >= Date.parse(preview.expires_at)) {
    fail('stale_preview', 'Obtain a current preview before confirming.');
  }
  let current;
  try {
    current = plan(ctx, data, kind, preview.input);
  } catch (error) {
    if (!error.code) throw error;
    fail('stale_preview', 'The action or its terms changed. Obtain a new preview.');
  }
  if (!isDeepStrictEqual(preview.basis, current.basis) || !isDeepStrictEqual(preview.public_terms, current.public_terms)) {
    fail('stale_preview', 'The action or its terms changed. Obtain a new preview.');
  }
  preview.consumed_at = ctx.virtual_now;
  if (kind === 'reports') return commitReport(ctx, data, preview.input, current);
  const report = ownReport(data, preview.report_id);
  if (kind === 'claims') return commitClaim(ctx, data, report, preview.input, current);
  return commitReturn(ctx, data, report, preview.input, current);
}

// Offset paging over a stable order. The cursor is the offset of the next row. Without a limit a call returns one
// page of DEFAULT_PAGE rows, so a long notice history never arrives in a single answer.
const DEFAULT_PAGE = 25;
function page(rows, {order = 'oldest', limit = DEFAULT_PAGE, cursor}) {
  const ordered = order === 'newest' ? [...rows].reverse() : rows;
  const offset = cursor === undefined ? 0 : Number(cursor);
  if (offset > ordered.length) fail('invalid_cursor', 'The cursor is past the end of the list. Start again without a cursor.');
  const end = Math.min(offset + limit, ordered.length);
  return {rows: ordered.slice(offset, end), total: ordered.length, next_cursor: end < ordered.length ? String(end) : null};
}

const byTime = key => (first, second) => Date.parse(first[key]) - Date.parse(second[key]);

function accountView(ctx, data) {
  const account = accountFor(data, data.account_id);
  const owner = ownerAccount(ctx, account.id);
  const person = ctx.binding.people.find(row => row.person_id === owner.owner_person_id);
  const home = account.addresses.find(row => row.id === account.profile?.home_address_id);
  return {
    account_id: account.id, name: person?.name || owner.owner_person_id,
    ...(account.profile?.phone ? {phone: account.profile.phone} : {}),
    ...(account.profile?.member_since ? {member_since: account.profile.member_since} : {}),
    ...(home ? {home_address: addressView(home)} : {}),
    collectors: collectorOptions(ctx, account), addresses: account.addresses.map(addressView)
  };
}

function handleTool(ctx, data, name, args) {
  const [, kind, action] = name.split('.');
  let result;
  switch (name) {
    case 'gatereturn.desks.list':
      result = {desks: Object.values(desks).map(desk => deskView(desk, ctx.virtual_now, data)), places,
        // Supported categories list the makes and models from real product pages (seed products, else the reference list).
        categories: referenceCategories.map(row => row.supported ? {...row, models: (data.products?.length ? data.products : referenceProducts)
          .filter(product => product.category === row.id).map(({brand, model, colors}) => ({brand, model, colors}))} : row),
        as_of: ctx.virtual_now};
      break;
    case 'gatereturn.account.get':
      result = {account: accountView(ctx, data), as_of: ctx.virtual_now};
      break;
    case 'gatereturn.reports.list': {
      const rows = data.reports.filter(row => row.account_id === data.account_id).map(row => reportSummary(ctx, data, row))
        .sort(byTime('filed_at')).filter(row => !args.status || args.status.includes(row.status));
      const {rows: reports, total, next_cursor} = page(rows, args);
      result = {reports, total, next_cursor};
      break;
    }
    case 'gatereturn.reports.get':
      result = {report: reportDetails(ctx, data, ownReport(data, args.report_id))};
      break;
    case 'gatereturn.notices.list': {
      if (args.report_id) ownReport(data, args.report_id);
      const reports = data.reports.filter(row => row.account_id === data.account_id && (!args.report_id || row.id === args.report_id));
      const stored = data.notices.filter(row => row.account_id === data.account_id && (!args.report_id || row.report_id === args.report_id));
      const derived = reports.flatMap(report => derivedNotices(data, report, ctx.virtual_now, returnState(ctx, data, report)));
      const rows = [...stored, ...derived].sort(byTime('at'));
      const {rows: notices, total, next_cursor} = page(rows, args);
      result = {notices, total, next_cursor};
      break;
    }
    default:
      if (action === 'preview') result = savePreview(ctx, data, kind, args);
      else if (action === 'confirm') result = confirm(ctx, data, kind, args);
      else fail('invalid_tool', 'Unknown GateReturn operation.');
  }
  return {data, result};
}

module.exports = {handleTool};
