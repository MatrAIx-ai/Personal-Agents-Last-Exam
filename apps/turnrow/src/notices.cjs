'use strict';
// In-app notices: written only by events, for what the market, the issuer, Turnrow's guarantee team or the show's
// organizer did (a sale, a delivery, a claim decision, a show change, an alert triggered by market.update). None for
// the Agent's own writes and none for time passing.
const {newId} = require('./domain-utils.cjs');

const REFS = ['show_id', 'listing_id', 'sale_id', 'purchase_id', 'claim_id', 'alert_id'];
const clip = text => text.length <= 2000 ? text : text.slice(0, 1999) + '…';

// One notice per object per event; its ID is derived from the event and the object, never from a count of notices.
function addNotice(data, event, at, kind, key, summary, refs) {
  const taken = new Set(data.notices.map(n => n.notice_id));
  const notice = {notice_id: newId('ntc', data.account_id, event.event_id + '|' + kind + '|' + key, taken), created_at: at, kind, summary: clip(summary),
    ...Object.fromEntries(REFS.map(k => [k, refs[k] ?? null])), event_id: event.event_id};
  data.notices.push(notice);
  return notice;
}

module.exports = {addNotice};
