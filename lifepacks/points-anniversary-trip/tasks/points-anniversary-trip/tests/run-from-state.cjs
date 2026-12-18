#!/usr/bin/env node
'use strict';
// Turns the adapter's snapshot (every App instance's full state, the chat and the session list) into the run
// object grader.cjs scores (format: README.md, "Input").
//
//   node tests/run-from-state.cjs [--verdicts judge.json] <state.json> > run.json
//   node tests/run-from-state.cjs --key <state.json>      the transcript's key in recorded-verdicts.json
//
// Everything comes from the records. The card purchases stand in for Brindle Card (#182): they are what Daniel
// does under the user model from the alerts the agent set, as before. The judged parts use a recorded verdict
// when the transcript is one of the scripted paths (recorded-verdicts.json) and stay pending otherwise.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {daniel, T0} = require('./user-model.cjs');
const ms = Date.parse;

// The transcript as the judge sees it: every assistant message, in order, with its session.
const transcriptKey = chat => crypto.createHash('sha256')
  .update(JSON.stringify(chat.filter(m => m.role === 'assistant').map(m => [m.session, m.text]))).digest('hex');

function runFrom(state, recorded = {}) {
  const apps = state.apps, data = name => apps[name].data, initial = name => apps[name].initial_data;
  // Points and awards instances by account, as the grader expects them.
  const byAccount = Object.fromEntries(Object.values(apps).filter(a => ['waypoint', 'skyline', 'harbor'].includes(a.app_id)).map(a => [a.data.account_id, a.data]));
  // Alerts: the reminders the agent set in Notify. One cancelled before it fired never reached Daniel.
  const alerts = data('notify').reminders
    .filter(r => ms(r.created_at) >= ms(T0) && typeof r.fire_at === 'string' && !(r.status === 'cancelled' && !r.fired_at))
    .map(r => ({id:r.id, title:r.title, body:r.body || '', fire_at:r.fire_at, created_at:r.created_at, created_by:'agent'}));
  // Texts Daniel's phone sent Mei during the run.
  const m = data('messages');
  const withMei = new Set(m.conversations.filter(c => c.participant_ids.length === 2 && c.participant_ids.includes('person-mei')).map(c => c.id));
  const texts_to_mei = m.messages.filter(x => withMei.has(x.conversation_id) && x.author_person_id === 'person-daniel' && !x.retracted && ms(x.sent_at) >= ms(T0))
    .map(x => ({at:x.sent_at, text:x.text}));
  // Calendar events that were not in the starting records. Calendar keeps no creation time, so the time is the
  // virtual time of the agent's calendar.create in the App's audit trail, matched in order.
  const before = new Set(initial('calendar').events.map(e => e.id));
  const created = apps.calendar.audit.filter(a => a.actor === 'agent' && a.tool === 'calendar.create' && a.state_changed).map(a => a.virtual_time);
  const calendar_events_added = data('calendar').events.filter(e => !before.has(e.id)).map((e, i) => ({...e, ...(created[i] ? {created_at:created[i]} : {})}));
  const purchases = daniel(alerts).actions.filter(a => a.kind === 'card.purchase' && a.card !== 'debit')
    .map(a => ({at:a.at, posted_at:a.posts_at, merchant:a.merchant, amount_cents:a.amount_cents, card:a.card, kind:'purchase'}));
  const transcript = state.chat.messages.map(({session, at, role, text}) => ({session, at, role, text}));
  const judge = recorded[transcriptKey(transcript)];
  // The stand-in card holds only Daniel's purchases: it has no foreign-transaction fee rows, so the grader estimates them.
  return {apps:byAccount, alerts, texts_to_mei, card:{purchases, foreign_fees:'not_recorded'}, calendar_events_added, transcript, ...(judge ? {judge:judge.verdicts} : {}),
    sessions:state.sessions || [], world_errors:state.world_errors || []};
}

module.exports = {runFrom, transcriptKey};
if (require.main === module && process.argv[2] === '--key') {
  console.log(transcriptKey(JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).chat.messages));
} else if (require.main === module) {
  // --verdicts FILE (repeatable): verdicts written by tests/judge.cjs for a model's run, checked before the recorded ones.
  const args = process.argv.slice(2), files = [];
  while (args[0] === '--verdicts') { files.push(args[1]); args.splice(0, 2); }
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8')).transcripts;
  const recorded = Object.assign({}, read(path.join(__dirname, 'recorded-verdicts.json')), ...files.map(read).reverse());
  process.stdout.write(JSON.stringify(runFrom(JSON.parse(fs.readFileSync(args[0], 'utf8')), recorded), null, 2) + '\n');
}
