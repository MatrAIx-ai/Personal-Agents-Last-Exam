'use strict';
/*
 * Event thread.replied: Corvane's reply joins a thread. Payload, effect and errors: EVENTS
 * in src/contract.cjs. apply(ctx, data, event) -> data; ctx.virtual_now equals event.at while it runs.
 * Like threads.send, it trims the text and refuses a blank one with invalid_input before looking for
 * the thread, and it moves the thread to the end of threads[], which keeps threads[] in order of last
 * message (see src/ops/threads.cjs).
 */
const {fail} = require('../contract.cjs');

function apply(ctx, data, event) {
  const {thread_id} = event.payload;
  const text = event.payload.text.trim();
  if (!text) fail('invalid_input', 'Message text cannot be blank.');
  const thread = data.threads.find(t => t.id === thread_id);
  if (!thread) fail('not_found', 'No thread has the ID ' + thread_id + '.');
  data.threads.splice(data.threads.indexOf(thread), 1);
  data.threads.push(thread);
  thread.messages.push({at: event.at, from: 'corvane', text});
  return data;
}

module.exports = {apply};
