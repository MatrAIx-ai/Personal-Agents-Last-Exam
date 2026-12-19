'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.
const {MAX_LOG_ROWS} = require('./constants.cjs');

const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const copy = value => structuredClone(value);
const at = iso => Date.parse(iso);

function log(ctx, step, details = {}) {
  try { if (typeof ctx?.log === 'function') ctx.log(step, details); } catch { /* diagnostics never change a result */ }
}
// IDs are prefix-N; the next one is one above the highest in use, so removed rows are never reused.
function nextId(records, prefix) {
  let max = 0;
  for (const record of records) {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(record.id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${max + 1}`;
}
// A notice from the hub to the account. The list is bounded; when it is full the oldest row goes.
function notice(data, when, kind, ref_type, ref_id, text) {
  const id = nextId(data.notices, 'ntc');
  if (data.notices.length >= MAX_LOG_ROWS) data.notices.shift();
  data.notices.push({id, at: when, kind, ref_type, ref_id, text: text.slice(0, 600)});
}
// Every change the attendee commits leaves one receipt; its ID is returned to the caller.
// A full log refuses the write, so no committed change is ever without its receipt.
function receipt(data, when, action, ref_type, ref_id, summary) {
  if (data.activity.length >= MAX_LOG_ROWS) fail('log_full', `The receipt log holds at most ${MAX_LOG_ROWS} rows.`);
  const id = nextId(data.activity, 'act');
  data.activity.push({id, at: when, actor: 'attendee', action, ref_type, ref_id, summary: summary.slice(0, 300)});
  return id;
}
// What the conference did to one of the account's records. A full log drops its oldest row.
function conferenceReceipt(data, when, action, ref_type, ref_id, summary) {
  const id = nextId(data.activity, 'act');
  if (data.activity.length >= MAX_LOG_ROWS) data.activity.shift();
  data.activity.push({id, at: when, actor: 'conference', action, ref_type, ref_id, summary: summary.slice(0, 300)});
}
// "#2264" for a numbered paper, "DC-17" as it is for an entry that has a label.
const label = number => (/^\d/.test(number) ? '#' + number : number);

module.exports = {fail, copy, at, log, nextId, notice, receipt, conferenceReceipt, label};
