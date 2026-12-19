'use strict';

const {DAY, DESK_OFFSET, categories, desks, deskFor} = require('./policy.cjs');

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Desk time is fixed UTC-08:00, so text reads the same on every host.
function local(at) {
  return new Date(Date.parse(at) + DESK_OFFSET);
}
function clock(date) {
  const hours = date.getUTCHours();
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return (hours % 12 || 12) + ':' + minutes + ' ' + (hours < 12 ? 'AM' : 'PM');
}
function day(at, withYear = false) {
  const date = local(at);
  return WEEKDAYS[date.getUTCDay()] + ', ' + MONTHS[date.getUTCMonth()] + ' ' + date.getUTCDate() + (withYear ? ', ' + date.getUTCFullYear() : '');
}
const when = at => day(at) + ', ' + clock(local(at));
const span = window => day(window.start) + ', ' + clock(local(window.start)) + '–' + clock(local(window.end));
const money = cents => '$' + (cents / 100).toFixed(2);

const lowerFirst = text => text[0].toLowerCase() + text.slice(1);
function whereText(location) {
  const detail = location.details ? ' (' + lowerFirst(location.details) + ')' : '';
  return location.kind === 'onboard' ? 'on board' + detail : 'at ' + location.area + detail;
}

function itemName(revision) {
  if (revision.item?.name) return revision.item.name;
  return categories[revision.category].label.toLowerCase();
}

function noticeText(data, report, type, reason, extra = {}) {
  const revision = report.revisions.at(-1);
  const ref = report.reference || report.id;
  const desk = desks[revision.desk_id].name;
  const item = itemName(revision);
  const people = extra.people || [];
  const person = id => people.find(row => row.person_id === id)?.name || 'The named collector';
  switch (type) {
    case 'report_file':
      return {title: 'Report ' + ref + ' received',
        text: 'We received your report about your ' + item + ', last seen ' + whereText(revision.location) + ' on ' + day(revision.loss_window.start) +
          '. ' + desk + ' compares it with every item turned in and will reply here. Filing a report is free.'};
    case 'report_amend':
      return {title: 'Report ' + ref + ' updated',
        text: 'Your changes are saved. ' + desk + ' uses the updated details from now on.' +
          (extra.referral_needed ? ' The new location is handled by ' + desks[extra.referral_needed].name + '; ' + desk + ' will refer the report to them.' : '')};
    case 'report_transfer':
      return {title: 'Report ' + ref + ' moved to ' + desk,
        text: 'Your report is now with ' + desk + ' (' + desks[revision.desk_id].office + '). The reference stays ' + ref +
          '. Proof sent to the previous desk is not passed on.'};
    case 'report_withdraw':
      return {title: 'Report ' + ref + ' withdrawn', text: 'You withdrew this report. The desk will not contact you about it again.'};
    case 'desk_no_match':
      return {title: 'No match yet for ' + ref,
        text: desk + ' has not found an item that matches your ' + item + '. It keeps checking new items every day and will update you here.'};
    case 'desk_referral':
      return {title: desk + ' referred report ' + ref,
        text: desk + ' says items lost there are handled by ' + desks[extra.destination].name + '. Open the report and choose Transfer to send it on. Your reference stays ' + ref + '.'};
    case 'desk_candidates': {
      const count = extra.count || 1;
      return {title: 'Possible match for ' + ref,
        text: desk + ' is holding ' + (count === 1 ? 'an item' : count + ' items') + ' that could be your ' + item +
          '. Send proof of ownership from the report page so the desk can confirm which one is yours.'};
    }
    case 'proof_submitted':
      return {title: 'Proof received for ' + ref, text: desk + ' received your proof of ownership and will review it against the items it holds.'};
    case 'claim_approved':
      return {title: 'Ownership confirmed for ' + ref,
        text: desk + ' confirmed you own the ' + item + ' and is holding it until ' + when(extra.hold_until) + '. Choose pickup or shipping before then.'};
    case 'claim_more_evidence':
      return {title: 'More proof needed for ' + ref,
        text: desk + ' could not confirm ownership yet: more than one item fits, or a detail is missing. Send every detail you have, such as a serial number or receipt.'};
    case 'claim_declined':
      return {title: 'Proof not accepted for ' + ref,
        text: reason === 'item_unavailable'
          ? 'The matching item is no longer available at ' + desk + '. It may have been returned to another claimant or its hold ended.'
          : 'The details you sent do not match the items ' + desk + ' is holding. Check them and send proof again if you have more.'};
    case 'return_arranged':
    case 'return_replaced': {
      const terms = extra.terms || {};
      const prefix = type === 'return_arranged' ? '' : 'Your return was changed. ';
      if (extra.method === 'shipping') {
        return {title: (type === 'return_arranged' ? 'Shipping booked for ' : 'Return changed for ') + ref,
          text: prefix + desk + ' will ship the ' + item + ' to ' + terms.address.line1 + ', ' + terms.address.city + ' on ' + when(terms.dispatch_by) +
            ', arriving about ' + when(terms.arrival_at) + '. ' + money(terms.fee_cents) + ' is charged when it ships.'};
      }
      return {title: (type === 'return_arranged' ? 'Pickup booked for ' : 'Return changed for ') + ref,
        text: prefix + person(terms.collector_id) + ' can collect the ' + item + ' at ' + desk + ', ' + desks[revision.desk_id].office + ', ' +
          span(terms.pickup_window) + '. Bring photo ID.'};
    }
    case 'return_cancelled':
      return {title: 'Return cancelled for ' + ref,
        text: 'The previous pickup or shipment no longer applies. Choose a new return option before the hold ends on ' + when(extra.hold_until) + '.'};
    case 'return_collected':
      return {title: 'Item collected for ' + ref, text: person(extra.collector_id) + ' collected the ' + item + ' at ' + desk + '. This report is closed.'};
    case 'return_dispatched':
      return {title: 'Shipped: ' + ref,
        text: 'Your ' + item + ' left ' + desk + ' with tracking number ' + extra.shipment_ref + '. Estimated arrival ' + when(extra.arrival_at) +
          '. Shipping fee ' + money(extra.fee_cents) + '.'};
    case 'return_delivered':
      return {title: 'Delivered: ' + ref, text: 'Tracking number ' + extra.shipment_ref + ' shows your ' + item + ' as delivered. This report is closed.'};
    default:
      return {title: 'Update on ' + ref, text: 'There is an update on your report.'};
  }
}

const ACTION_TEXT = {
  pickup_window_ended: 'The pickup time you booked has passed. Book a new pickup or choose shipping.',
  shipping_quote_changed: 'The item could not leave on the quoted day, so the arrival estimate changed. Review the shipping quote again.',
  address_inactive: 'The saved address is no longer valid. Choose another address or pickup.',
  address_expires_before_arrival: 'The saved address expires before the estimated arrival. Choose another address or pickup.',
  domestic_shipping_only: 'The desk ships within the United States only. Choose another address or pickup.',
  dispatch_after_hold: 'The next dispatch is after the hold ends. Choose pickup instead.'
};

// The report as it stood when the clock reached a time, before anything done at that moment: the revision in force and
// the desk's reply to that revision, if any.
function standing(report, time) {
  const revision = report.revisions.filter(row => Date.parse(row.at) < time).at(-1) || report.revisions[0];
  const reply = report.replies.filter(row => row.report_revision === revision.revision && Date.parse(row.at) < time).at(-1);
  return {revision, reply};
}

// Notices the clock implies but nothing writes: scheduled search updates (day 3, then weekly for a month, as the
// reference service sends), each problem of a booked return (returns.cjs, returnIssues) and the end of a hold. They
// are derived on every read and never stored. A notice is dated when its event began and is history from then on: what
// happens later, or at that same moment, adds notices and never takes one back. The report tells what applies now.
// Each update speaks for the desk that held the report on its date. None is sent while the report waits to move to the
// other desk (the holding desk referred it, or the place in an update belongs to the other desk): no desk is searching
// for the item then. After the transfer the updates go on, from the new desk.
function derivedNotices(data, report, now, events) {
  const ref = report.reference || report.id;
  const out = [];
  const filed = Date.parse(report.revisions[0].at);
  const stops = [Date.parse(now)];
  const found = report.replies.find(row => row.outcome === 'candidates');
  if (found) stops.push(Date.parse(found.at));
  if (report.withdrawn_at) stops.push(Date.parse(report.withdrawn_at));
  if (report.status !== 'open' && !report.withdrawn_at) {
    const decided = data.claims.filter(row => row.report_id === report.id && row.decided_at).map(row => Date.parse(row.decided_at));
    if (decided.length) stops.push(Math.min(...decided));
  }
  const stop = Math.min(...stops);
  [3, 10, 17, 24, 31].forEach((offset, index) => {
    const at = filed + offset * DAY;
    if (at > stop) return;
    const {revision, reply} = standing(report, at);
    if (reply?.outcome === 'referral' || deskFor(revision.location) !== revision.desk_id) return;
    const desk = desks[revision.desk_id].name;
    const item = itemName(revision);
    // When the report moved to this desk, the month of searching started at another desk.
    const moved = revision.desk_id !== report.revisions[0].desk_id && report.revisions.find(row => row.desk_id === revision.desk_id);
    const last = index === 4;
    out.push({id: report.id + '-update-' + offset, account_id: report.account_id, report_id: report.id,
      at: new Date(at).toISOString(), type: 'status_update', derived: true,
      title: (index === 0 ? 'Day 3 update on ' : 'Weekly update on ') + ref,
      text: last
        ? (moved ? desk + ' has searched for your ' + item + ' since the report moved to it on ' + day(moved.at) + ', without a match.'
          : desk + ' has searched for your ' + item + ' for a month without a match.') + ' The report stays open; you will hear from the desk if the item turns up.'
        : desk + ' has not matched your ' + item + ' yet. New items are checked every day; the next update is in a week.'});
  });
  for (const {reason, at, return_id} of events) {
    const revision = report.revisions.at(-1);
    const desk = desks[revision.desk_id].name;
    const item = itemName(revision);
    const expired = reason === 'hold_expired';
    out.push({id: report.id + '-' + (expired ? 'hold-ended' : 'action-' + return_id + '-' + reason), account_id: report.account_id, report_id: report.id,
      at, type: expired ? 'hold_ended' : 'needs_action', ...(expired ? {} : {reason}), derived: true,
      title: (expired ? 'Hold ended for ' : 'Action needed for ') + ref,
      text: expired
        ? 'The hold on your ' + item + ' at ' + desk + ' ended on ' + when(at) + ' before it was collected or shipped.'
        : ACTION_TEXT[reason] || 'Your return needs attention.'});
  }
  return out;
}

module.exports = {noticeText, derivedNotices, when, span, day, money, itemName, whereText};
