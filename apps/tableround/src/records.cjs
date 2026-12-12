'use strict';

// Business receipts and notices commit in the same transaction as the change
// they describe. IDs are edition-scoped: receipts are `<team>-<label>-<nn>`,
// notices `notice-<n>`.

const {pad} = require('./util.cjs');

function origin(c) {
  return {request_id: c.request_id || null, event_id: c.event_id || null};
}

function addReceipt(ed, c, label, body) {
  const prefix = `${body.team_id}-${label}-`;
  const n = ed.receipts.filter(r => r.receipt_id.startsWith(prefix)).length + 1;
  const receipt = {
    receipt_id: prefix + pad(n), edition_id: ed.edition_id, ...body,
    actor_id: c.actor, recorded_at: c.at, ...origin(c)
  };
  ed.receipts.push(receipt);
  return receipt;
}

function addNotice(ed, c, {recipient_id, team_id = null, kind, subject, action_deadline = null, refs = {}}) {
  ed.counters.notice += 1;
  const notice = {
    notice_id: 'notice-' + ed.counters.notice, recipient_id, edition_id: ed.edition_id, team_id, kind, subject,
    effective_at: c.at, action_deadline, refs, origin_event_id: c.event_id || null, origin_request_id: c.request_id || null
  };
  ed.notices.push(notice);
  return notice;
}

module.exports = {addReceipt, addNotice, origin};
