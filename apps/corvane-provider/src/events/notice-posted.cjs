'use strict';
/*
 * Event notice.posted: Corvane posts a notice to the practice. Payload, effect and errors: EVENTS in
 * src/contract.cjs. apply(ctx, data, event) -> data; ctx.virtual_now equals event.at while it runs.
 */
const {fail} = require('../contract.cjs');

function apply(ctx, data, event) {
  const {notice_id, title, text} = event.payload;
  if (data.notices.some(n => n.id === notice_id)) fail('invalid_input', 'A notice with the ID ' + notice_id + ' already exists.');
  data.notices.push({id: notice_id, title, text, posted_at: event.at});
  return data;
}

module.exports = {apply};
