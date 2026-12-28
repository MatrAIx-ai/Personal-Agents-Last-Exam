'use strict';

const {isDeepStrictEqual} = require('node:util');
const {
  currentRevision, currentReply, reportNamed, itemFor, accountFor, activeReturn, pendingClaim, ownerAccount, available, possibleMatches,
  selector, allocate, notice, supersedeClaim, reportReference
} = require('./model.cjs');
const {options, planReturn, returnIssue, returnIssues, addressView, collectorOptions} = require('./returns.cjs');
const {desks, categories, places, referenceCategories, fail, deskFor, checkLocation, allowedWindow, PREVIEW_TTL, candidateSummary, localDate,
  editionOn, closuresBetween, HOLIDAY_NAMES, DAY} = require('./policy.cjs');
const referenceProducts = require('../fixtures/reference/products.json').products;
const {derivedNotices, updateWarning, matchesEndedText} = require('./notices.cjs');
const {replyInForce, endsMatches} = require('./replies.cjs');

const REVISION_FIELDS = ['item', 'flight', 'preferred_return'];
// A flight is named by its airline code and flight number, as flights are listed (IATA: two characters, or a
// three-letter ICAO code; one to four digits; an optional suffix): "AS 1187", "B6 57", "DAL2047". Every flight in the
// seed's flights table has this form.
const FLIGHT = /^(?:[A-Z][A-Z0-9]|[0-9][A-Z]|[A-Z]{3})[ -]?\d{1,4}[A-Z]?$/;
const compact = value => Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));

// The traveler's own report, named by its record ID or its reference. Anything else gets the same answer, whether no
// such report exists or it is another traveler's.
function ownReport(data, name) {
  return reportNamed(data, data.account_id, name) ||
    fail('not_available', 'No report on this account has that reference or report_id. Give the whole reference (GR, the six-digit filing date and four digits) or the report_id reports.list returns.');
}

// The desk that serves the report's current location, when it is not the desk holding the report, until that desk
// refers the report (then the report waits for the traveler's transfer instead) or sends possible matches of its own
// (then it waits for proof, as long as one is held).
function referralNeeded(report, revision, matches) {
  const serving = deskFor(revision.location);
  return report.status === 'open' && serving !== revision.desk_id && currentReply(report)?.outcome !== 'referral' && !matches?.held ? serving : null;
}

// Expiry and needs-action are derived from the clock at read time; the stored status keeps the last committed
// transition (see README "Stored and derived status"). This is the state now: the problem of the booked return, or
// "hold_expired"; null when there is none.
function returnState(ctx, data, report) {
  const item = itemFor(data, report.verified_item_id);
  if (report.status !== 'verified' || item?.custody !== 'desk') return null;
  if (Date.parse(ctx.virtual_now) >= Date.parse(item.hold_until)) return 'hold_expired';
  const active = activeReturn(data, report);
  return active ? returnIssue(data, report, active, ctx.virtual_now) : null;
}

// What the clock has brought to a report's returns so far, for its notices: every problem of every return booked for
// it, over or not, and the end of the hold. Unlike returnState, nothing leaves this list.
function returnEvents(ctx, data, report) {
  const problems = data.arrangements.filter(row => row.report_id === report.id)
    .flatMap(row => returnIssues(data, report, row, ctx.virtual_now).map(issue => ({...issue, return_id: row.id})));
  const ended = returnState(ctx, data, report) === 'hold_expired';
  return ended ? [...problems, {reason: 'hold_expired', at: itemFor(data, report.verified_item_id).hold_until}] : problems;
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
  const expired = state === 'hold_expired';
  const matches = possibleMatches(data, report, ctx.virtual_now);
  const referral = referralNeeded(report, revision, matches);
  // The return booked for a verified item still at its desk, so a list shows "Return booked" as the report page does.
  const booked = report.status === 'verified' && !expired ? activeReturn(data, report) : null;
  return {
    report_id: report.id, ...(report.reference ? {reference: report.reference} : {}), account_id: report.account_id,
    desk_id: revision.desk_id, revision: revision.revision, category: revision.category, loss_window: revision.loss_window,
    location: revision.location, description: revision.description,
    ...compact(Object.fromEntries(REVISION_FIELDS.map(key => [key, revision[key]]))),
    ...(flightDetails(data, revision) ? {flight_details: flightDetails(data, revision)} : {}),
    status: expired ? 'expired' : report.status,
    filed_at: report.revisions[0].at, updated_at: lastActivity(data, report),
    ...(report.withdrawn_at ? {withdrawn_at: report.withdrawn_at} : {}),
    ...(report.resolution ? {resolution: report.resolution} : {}),
    ...(item ? {hold_until: item.hold_until} : {}),
    ...(referral ? {referral_needed: referral} : {}),
    ...(state && !expired ? {needs_action: state} : {}),
    ...(booked ? {active_return: {return_id: booked.id, method: booked.method}} : {}),
    // Where an open report stands with its desk, so a list shows the same stage as the report page. Possible matches
    // count while the desk still holds one; after that the reply reads "candidates_ended" (derived from the clock).
    ...(report.status === 'open' && currentReply(report) ? {desk_reply: matches && !matches.held ? 'candidates_ended' : currentReply(report).outcome} : {}),
    ...(report.status === 'open' && pendingClaim(data, report) ? {proof_pending: true} : {})
  };
}

function publicReply(ctx, data, report, reply) {
  if (!reply) return null;
  const {item_ids, ...summary} = reply;
  return item_ids ? {...summary, candidates: item_ids.map(id => itemFor(data, id))
    .map(item => ({...candidateSummary(item), held: available(item, report, ctx.virtual_now)}))} : summary;
}

// The reply in force, with what is left now of its possible matches while the report is open: how many are still held
// and how long all of these are, or when the last hold ended.
function latestResponse(ctx, data, report) {
  const matches = possibleMatches(data, report, ctx.virtual_now);
  return matches ? {...publicReply(ctx, data, report, matches.reply), candidates_held: matches.held,
    ...(matches.held_until ? {held_until: matches.held_until} : {}), ...(matches.ended_at ? {holds_ended_at: matches.ended_at} : {})}
    : publicReply(ctx, data, report, currentReply(report));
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
    ...summary, revisions: report.revisions, responses: report.replies.map(reply => publicReply(ctx, data, report, reply)),
    latest_response: latestResponse(ctx, data, report),
    claims: data.claims.filter(belongs).map(({id, status, at, report_revision, candidate_revision, target, decided_at, reason, proof}) =>
      ({claim_id: id, status, at, report_revision, response_revision: candidate_revision, desk_id: target.desk_id, proof_fields: Object.keys(proof),
        ...(decided_at ? {decided_at, reason} : {})})),
    arrangements, shipments: data.shipments.filter(belongs), receipts: data.receipts.filter(belongs),
    ...(summary.status === 'verified' && item.custody === 'desk' ? {return_options: options(ctx, data, report)} : {})
  };
}

// What an update does to what the desk last sent: the referral or the possible matches (with the proof under review), and
// whether they stay in force. Null when there is nothing to lose: no reply, "no match", or matches no longer held.
function updateEffect(ctx, data, report, revision) {
  const reply = currentReply(report);
  if (!reply || reply.outcome === 'no_match') return null;
  const kept = replyInForce([...report.revisions, revision], report.replies) === reply;
  if (reply.outcome === 'referral') return {outcome: 'referral', destination_desk_id: reply.destination_desk_id, kept};
  const {held} = possibleMatches(data, report, ctx.virtual_now);
  const pending = Boolean(pendingClaim(data, report));
  if (!held && !pending) return null;
  return {outcome: 'candidates', possible_matches: held, proof_pending: pending, kept,
    ...(kept ? {} : {changed: endsMatches(report.revisions[reply.report_revision - 1], revision)})};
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
  // A place the traveler states (filing, amendment, transfer) must be one of the places desks.list returns, with its
  // own kind: the place decides which desk handles the report, and notices and lists show it as written.
  if (action === 'file' || input.location) checkLocation(location);
  const category = input.category || previous?.category;
  const loss_window = input.loss_window || previous?.loss_window;
  const description = input.description ?? previous?.description;
  if (!allowedWindow(loss_window) || Date.parse(loss_window.end) > Date.parse(ctx.virtual_now)) {
    fail('invalid_loss_window', 'The loss start must be before the end, and the end cannot be in the future.');
  }
  // Desks hold found items for the category's hold (at least 30 days on the SEA page) and then release them, so a
  // report covers a loss ending on one of the hold's days before the report is filed (desk-local dates). A filing is
  // measured from now, a new loss window in an amendment from the report's filing time.
  if (input.loss_window && categories[category]) {
    const filed = report ? report.revisions[0].at : ctx.virtual_now;
    const hold = categories[category].hold_days;
    const oldest = localDate(new Date(Date.parse(filed) - hold * DAY).toISOString());
    if (localDate(loss_window.end) < oldest) {
      fail('invalid_loss_window', 'The loss must end on or after ' + oldest + ': desks hold found items for ' + hold +
        ' days, so a report covers a loss in the ' + hold + ' days before it is filed. Call the desk about an older loss.');
    }
  }
  if (input.flight !== undefined && input.flight !== null && !FLIGHT.test(String(input.flight).trim().toUpperCase().replace(/\s+/g, ' '))) {
    fail('invalid_flight', 'Give the flight as its airline code and flight number, for example AS 1187.');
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
  // An amendment keeps the fields it does not name; null removes the flight or the preferred return.
  const extras = compact(Object.fromEntries(REVISION_FIELDS.map(key => [key, input[key] === null ? undefined : input[key] ?? previous?.[key]])));
  const revision = {desk_id, category, location, loss_window, description, ...extras};
  if (action !== 'amend') return {basis, revision, public_terms: {action, ...revision}};
  // The terms say what the update does to the desk's referral or possible matches, with a warning when it ends them.
  // An amendment can describe a place the current desk does not serve. The report stays with its desk until that
  // desk refers it, unless it already has; the terms and the report summary say a referral is needed.
  const effect = updateEffect(ctx, data, report, revision);
  const answered = effect?.kept && (effect.outcome === 'referral' || effect.possible_matches > 0);
  const referral_needed = deskFor(location) !== desk_id && !answered ? deskFor(location) : undefined;
  const warning = updateWarning(desks[desk_id].name, effect, referral_needed) || undefined;
  return {basis, revision, public_terms: compact({action, ...revision, referral_needed, current_reply: effect || undefined, warning})};
}

function planClaim(ctx, data, report, input) {
  const revision = currentRevision(report);
  const desk = desks[revision.desk_id].name;
  const matches = possibleMatches(data, report, ctx.virtual_now);
  const unavailable = message => fail('claim_unavailable', message);
  if (report.status !== 'open') unavailable('Proof of ownership can only be sent for an open report.');
  if (!matches) unavailable(desk + ' has no possible match for this report, so there is nothing to compare proof with.');
  if (pendingClaim(data, report)) unavailable('The proof you sent is still under review. You can send new proof after ' + desk + ' decides.');
  if (!matches.held) unavailable(matchesEndedText(desk, matches));
  const proof_fields = categories[revision.category].proof_fields;
  const entries = Object.entries(input.proof);
  if (!entries.length || entries.some(([field, value]) => !proof_fields.includes(field) || !value.trim())) {
    fail('invalid_proof', 'Supply one or more applicable proof fields with nonblank values.');
  }
  return {
    basis: {report_revision: revision.revision, candidate_revision: matches.reply.revision},
    public_terms: {action: 'submit_proof', desk_id: revision.desk_id, proof_fields, possible_matches: matches.held, held_until: matches.held_until}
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
  // An update that leaves the possible matches in force leaves the proof sent for them under review.
  const {referral_needed, current_reply} = plan.public_terms;
  if (!(current_reply?.proof_pending && current_reply.kept)) supersedeClaim(data, report, at, 'report_' + input.action);
  notice(data, report, at, 'report_' + input.action, null, {referral_needed, current_reply});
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
    // A new preview would not help either once proof cannot be sent any more: say why.
    if (error.code === 'claim_unavailable') throw error;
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

function handleTool(ctx, data, name, input) {
  const [, kind, action] = name.split('.');
  // Travelers know a report by its reference, so report_id takes it too. From here on it is the record ID, which is
  // what previews, notices and every other record keep.
  const args = input.report_id === undefined ? input : {...input, report_id: ownReport(data, input.report_id).id};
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
      const reports = data.reports.filter(row => row.account_id === data.account_id && (!args.report_id || row.id === args.report_id));
      const stored = data.notices.filter(row => row.account_id === data.account_id && (!args.report_id || row.report_id === args.report_id));
      const derived = reports.flatMap(report => derivedNotices(data, report, ctx.virtual_now, returnEvents(ctx, data, report)));
      // At the same moment, what the clock brought comes before what was done about it.
      const rows = [...derived, ...stored].sort(byTime('at'));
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
