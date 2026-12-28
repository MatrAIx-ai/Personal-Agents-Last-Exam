'use strict';

const {allowedWindow, categories, desks, fail, sameWindow, localDate, placeOf, trackingNumber, DAY} = require('./policy.cjs');
const {noticeText} = require('./notices.cjs');
const {replyInForce} = require('./replies.cjs');

const currentRevision = report => report.revisions.at(-1);
// The desk's reply that still answers the report as it stands now (replies.cjs).
const currentReply = report => replyInForce(report.revisions, report.replies);
const reportFor = (data, id) => data.reports.find(report => report.id === id);
// A reference as a traveler may write it: any case, with spaces or any dash between its parts (as the pages read it).
const referenceKey = value => String(value).trim().toUpperCase().replace(/[\s\-\u2010-\u2015\u2212]+/g, '-');
// The report of an account that a record ID or a whole reference names.
function reportNamed(data, accountId, name) {
  const own = data.reports.filter(report => report.account_id === accountId);
  const key = referenceKey(name);
  return own.find(report => report.id === name) || own.find(report => report.reference === key);
}
const itemFor = (data, id) => data.items.find(item => item.id === id);
const accountFor = (data, id) => data.accounts.find(account => account.id === id);
const activeReturn = (data, report) => data.arrangements.find(row => row.report_id === report.id && row.status === 'active');
const pendingClaim = (data, report) => data.claims.find(row => row.report_id === report.id && row.status === 'pending');
const ownerAccount = (ctx, accountId) => ctx.binding.accounts.find(row => row.app_id === 'gatereturn' && row.account_id === accountId);
// Whether a desk can still confirm an item as this report's: it is at the desk, not confirmed for another report, and its
// hold has not ended. A review approves nothing else, so nothing else is offered as a possible match.
const available = (item, report, now) => item.custody === 'desk' && (!item.reserved_report_id || item.reserved_report_id === report.id) &&
  Date.parse(now) < Date.parse(item.hold_until);
// What is left now of the possible matches the desk sent an open report, or null when none are in force. held: those
// still available; held_until: how long all of these are held; ended_at: when the last hold ended, once none is left and
// every hold is over (without it, an item left for another reason, such as another traveler's claim).
function possibleMatches(data, report, now) {
  const reply = currentReply(report);
  if (report.status !== 'open' || reply?.outcome !== 'candidates') return null;
  const items = reply.item_ids.map(id => itemFor(data, id));
  const held = items.filter(item => available(item, report, now));
  const byEnd = rows => rows.map(item => item.hold_until).sort((first, second) => Date.parse(first) - Date.parse(second));
  const last = byEnd(items).at(-1);
  return {reply, total: items.length, held: held.length, ...(held.length ? {held_until: byEnd(held)[0]} : Date.parse(now) >= Date.parse(last) ? {ended_at: last} : {})};
}
const eventAccounts = data => new Set([data.account_id, ...data.competing_account_ids]);

function selector(report, revision = currentRevision(report)) {
  const {desk_id, category, loss_window} = revision;
  return {account_id: report.account_id, desk_id, category, loss_window};
}

function sameSelector(first, second) {
  return first.account_id === second.account_id && first.desk_id === second.desk_id &&
    first.category === second.category && sameWindow(first.loss_window, second.loss_window);
}

function allocate(rows, prefix) {
  let number = rows.length + 1;
  const occupied = new Set(rows.map(row => row.id));
  while (occupied.has(prefix + number)) number++;
  return prefix + number;
}

function notice(data, report, at, type, reason, extra) {
  const {title, text} = noticeText(data, report, type, reason, extra);
  data.notices.push({id: allocate(data.notices, 'notice-'), account_id: report.account_id,
    report_id: report.id, at, type, ...(reason ? {reason} : {}), title, text});
}

// Human-facing report number: GR-<desk-local filing date YYMMDD>-<4 digits>. Deterministic for a given
// state, unique within it; the record ID stays the stable machine key.
function reportReference(data, report, at) {
  const date = localDate(at).replace(/-/g, '').slice(2);
  let hash = 2166136261;
  for (const char of report.account_id + '|' + report.id + '|' + at) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const taken = new Set(data.reports.map(row => row.reference));
  let number = 1000 + hash % 9000;
  while (taken.has('GR-' + date + '-' + number)) number = number === 9999 ? 1000 : number + 1;
  return 'GR-' + date + '-' + number;
}

function receipt(data, report, arrangement, at, type, details) {
  const entry = {id: allocate(data.receipts, 'receipt-'), account_id: report.account_id,
    report_id: report.id, arrangement_id: arrangement.id, at, type, ...details};
  data.receipts.push(entry);
}

function supersedeClaim(data, report, at, reason) {
  const pending = pendingClaim(data, report);
  if (pending) Object.assign(pending, {status: 'superseded', decided_at: at, reason});
}

function requireSeed(condition, message) {
  if (!condition) fail('invalid_seed', message);
}

function unique(rows, key, label) {
  requireSeed(new Set(rows.map(key)).size === rows.length, 'Duplicate ' + label);
}

// Real reference tables a seed may carry (fixtures/reference/*.json): SEA flights, editions of the SEA desk page,
// product pages and monthly SEA traffic. They are records of the dataset like the case records.
const REFERENCE_TABLES = ['flights', 'desk_editions', 'products', 'traffic_months'];
function records(data) {
  return [...data.items, ...data.reports, ...data.claims, ...data.arrangements, ...data.shipments, ...data.notices, ...data.receipts,
    ...REFERENCE_TABLES.flatMap(key => data[key] || [])];
}

function validateSeed(ctx, data) {
  const accountIds = eventAccounts(data);
  const people = new Set(ctx.binding.people.map(person => person.person_id));
  unique(data.accounts, row => row.id, 'account');
  requireSeed(accountIds.size === data.competing_account_ids.length + 1 && accountIds.size === data.accounts.length,
    'Accounts must be the bound traveler or an explicitly configured competing claimant');
  for (const account of data.accounts) {
    const owner = ownerAccount(ctx, account.id);
    requireSeed(accountIds.has(account.id) && owner && people.has(owner.owner_person_id), 'Missing trusted account binding');
    requireSeed(account.delegate_ids.every(id => people.has(id) && id !== owner.owner_person_id), 'Unknown delegate in account list');
    unique(account.addresses, row => row.id, 'saved address');
    requireSeed(!account.profile?.home_address_id || account.addresses.some(row => row.id === account.profile.home_address_id),
      'Profile home address must be a saved address');
    requireSeed(account.addresses.every(row => Date.parse(row.valid_from) < Date.parse(row.expires_at)), 'Reversed address validity');
  }

  unique(records(data), row => row.id, 'business record ID');
  const day = /^\d{4}-\d{2}-\d{2}$/;
  for (const row of data.flights || []) {
    requireSeed(day.test(row.date) && ['arrival', 'departure'].includes(row.direction) && /^[A-Z0-9]{2}\d{1,4}$/.test(row.flight_number),
      'Invalid flight row');
  }
  const editions = data.desk_editions || [];
  for (const [index, row] of editions.entries()) {
    requireSeed(row.desk_id === 'terminal' && day.test(row.effective_from) && (!index || editions[index - 1].effective_from <= row.effective_from) &&
      Number.isInteger(row.opens) && Number.isInteger(row.closes) && row.opens < row.closes && Array.isArray(row.closed_holidays),
    'Desk editions must be terminal-desk page editions in date order');
  }
  for (const row of data.products || []) {
    requireSeed(categories[row.category] && row.brand && row.model && Array.isArray(row.colors) && row.colors.length, 'Invalid product row');
  }
  unique(data.intake_evidence, row => row.id, 'intake evidence');
  // One piece of clerk intake evidence describes one physical item. Sharing it would make two items
  // indistinguishable, so no proof could ever single one out.
  unique(data.items, row => row.intake_evidence_id, 'intake evidence reference on items');
  unique(data.reports.filter(row => row.reference), row => row.reference, 'report reference');
  unique(data.previews, row => row.id, 'preview ID');
  const evidence = new Map(data.intake_evidence.map(row => [row.id, row]));
  const reports = new Map(data.reports.map(row => [row.id, row]));
  const items = new Map(data.items.map(row => [row.id, row]));
  const arrangements = new Map(data.arrangements.map(row => [row.id, row]));

  for (const entry of data.intake_evidence) {
    requireSeed(categories[entry.category].proof_fields.every(field => entry.fields[field]?.trim()),
      'Intake evidence must include the required fields for the item category');
  }
  for (const item of data.items) {
    requireSeed(evidence.get(item.intake_evidence_id)?.category === item.category, 'Missing or mismatched intake evidence');
    requireSeed(Date.parse(item.hold_until) - Date.parse(item.found_at) >= categories[item.category].hold_days * DAY,
      'Item must be held at least ' + categories[item.category].hold_days + ' days from intake');
    requireSeed(placeOf({kind: item.desk_id === 'airline' ? 'onboard' : 'terminal', area: item.area}), 'Item must be found at a place its desk serves');
    if (item.reserved_report_id) {
      requireSeed(reports.get(item.reserved_report_id)?.verified_item_id === item.id, 'Item reservation has no matching verified report');
    }
    requireSeed(item.custody === 'desk' || item.reserved_report_id, 'Transferred item has no reservation');
  }
  for (const report of data.reports) {
    requireSeed(accountIds.has(report.account_id), 'Report account is out of scope');
    let previous = -Infinity;
    for (const [index, row] of report.revisions.entries()) {
      const at = Date.parse(row.at);
      requireSeed(row.revision === index + 1 && at >= previous && allowedWindow(row.loss_window) &&
        Date.parse(row.loss_window.end) <= at, 'Invalid report revision or loss window');
      requireSeed(placeOf(row.location), 'Report location must be a listed place with its own kind');
      previous = at;
    }
    for (const [index, reply] of report.replies.entries()) {
      const revision = report.revisions[reply.report_revision - 1];
      requireSeed(revision && reply.revision === index + 1 && Date.parse(reply.at) >= Date.parse(revision.at),
        'Invalid desk response revision');
      requireSeed(!reply.destination_desk_id || reply.destination_desk_id !== revision.desk_id, 'Referral must change desks');
      for (const id of reply.item_ids || []) {
        const item = items.get(id);
        requireSeed(item?.desk_id === revision.desk_id && item.category === revision.category, 'Candidate must match the desk and category');
      }
    }
    requireSeed((report.status === 'withdrawn') === Boolean(report.withdrawn_at) && !(Date.parse(report.withdrawn_at) < previous),
      'A withdrawn report, and no other, must carry withdrawn_at, not before its last revision');
    if (['verified', 'in_transit', 'closed'].includes(report.status)) {
      const item = items.get(report.verified_item_id);
      const revision = currentRevision(report);
      requireSeed(item?.reserved_report_id === report.id && item.desk_id === revision.desk_id &&
        item.category === revision.category, 'Report is missing its reserved item');
      const expectedCustody = report.status === 'verified' ? 'desk' :
        report.status === 'in_transit' ? 'in_transit' : report.resolution;
      requireSeed(item.custody === expectedCustody, 'Report status differs from item custody');
    } else {
      requireSeed(!report.verified_item_id, 'Open or withdrawn report cannot reserve an item');
    }
  }

  const pending = new Set();
  for (const claim of data.claims) {
    const report = reports.get(claim.report_id);
    const revision = report?.revisions[claim.report_revision - 1];
    const reply = report?.replies[claim.candidate_revision - 1];
    // The candidates the proof was for answered that revision, or an earlier one whose updates left them in force.
    requireSeed(revision && reply?.outcome === 'candidates' && reply.report_revision <= revision.revision &&
      replyInForce(report.revisions.slice(0, revision.revision), report.replies.slice(0, reply.revision)) === reply &&
      claim.account_id === report.account_id && sameSelector(claim.target, selector(report, revision)) &&
      Date.parse(claim.at) >= Date.parse(reply.at), 'Invalid claim report, target, or candidate reference');
    if (claim.status === 'pending') {
      requireSeed(!pending.has(report.id) && report.status === 'open' && reply === currentReply(report), 'Only one pending review for the current candidates is allowed');
      pending.add(report.id);
    }
  }

  const active = new Set();
  for (const arrangement of data.arrangements) {
    const report = reports.get(arrangement.report_id);
    const revision = report?.revisions[arrangement.report_revision - 1];
    requireSeed(revision && arrangement.account_id === report.account_id &&
      sameSelector(arrangement.target, selector(report, revision)) && Date.parse(arrangement.at) >= Date.parse(revision.at),
    'Invalid arrangement report or target reference');
    if (arrangement.method === 'shipping') {
      requireSeed(accountFor(data, report.account_id).addresses.some(row => row.id === arrangement.terms.address?.id),
        'Unknown confirmed address');
    } else {
      const owner = ownerAccount(ctx, report.account_id).owner_person_id;
      const permitted = arrangement.method === 'personal' ? arrangement.terms.collector_id === owner :
        accountFor(data, report.account_id).delegate_ids.includes(arrangement.terms.collector_id);
      requireSeed(permitted && arrangement.terms.pickup_window && allowedWindow(arrangement.terms.pickup_window), 'Invalid collector or pickup window');
    }
    if (arrangement.status === 'active') {
      requireSeed(!active.has(report.id) && report.status === 'verified', 'Only one active arrangement on a verified report is allowed');
      active.add(report.id);
    }
  }

  unique(data.shipments, row => JSON.stringify([row.account_id, row.shipment_ref]), 'account shipment reference');
  unique(data.shipments, row => row.arrangement_id, 'arrangement shipment');
  for (const shipment of data.shipments) {
    requireSeed(trackingNumber(shipment.shipment_ref), 'Shipment reference must be a carrier tracking number');
    const arrangement = arrangements.get(shipment.arrangement_id);
    requireSeed(arrangement?.method === 'shipping' && shipment.account_id === arrangement.account_id &&
      shipment.report_id === arrangement.report_id && ['dispatched', 'delivered'].includes(arrangement.status) &&
      (shipment.status === 'delivered') === (arrangement.status === 'delivered'), 'Invalid shipment or custody stage');
  }
  unique(data.receipts, row => JSON.stringify([row.arrangement_id, row.type]), 'business receipt');
  for (const entry of [...data.notices, ...data.receipts, ...data.previews]) {
    requireSeed(accountIds.has(entry.account_id) &&
      (!entry.report_id || reports.get(entry.report_id)?.account_id === entry.account_id), 'Out-of-scope report reference');
  }
  for (const entry of data.receipts) {
    requireSeed(arrangements.get(entry.arrangement_id)?.report_id === entry.report_id, 'Receipt arrangement mismatch');
  }
}

module.exports = {
  validateSeed, records, objects: data => records(data).map(row => row.id), references: () => [],
  currentRevision, currentReply, reportFor, reportNamed, itemFor, accountFor, activeReturn, pendingClaim, ownerAccount,
  available, possibleMatches, eventAccounts, selector, sameSelector, allocate, notice, receipt, supersedeClaim, reportReference
};
