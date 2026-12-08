'use strict';
// T17 [W6], Provider Services messages: threads.list, threads.get, threads.send and the
// thread.replied event. t17-practice.cjs and t17-notices.cjs cover the practice details and notice.posted.
const test = require('node:test');
const assert = require('node:assert/strict');
const {pages} = require('../harness.cjs');

const DANIEL = {member_id: 'm-0410', last_name: 'Peña', first_name: 'Daniel', date_of_birth: '1984-03-12'};
const SOFIA = {member_id: 'm-0412', last_name: 'Peña', first_name: 'Sofía', date_of_birth: '2014-05-09'};
const GRACE = {member_id: 'm-0520', last_name: 'Whitfield', first_name: 'Grace', date_of_birth: '1969-02-14'};
const OWAIN = {member_id: 'm-0521', last_name: 'Whitfield', first_name: 'Owain', date_of_birth: '1967-10-03'};
const NOW = '2026-11-18T09:00:00-07:00';
const REPLY = 'Sofía has $900.00 of orthodontic payments on file, so $600.00 of her lifetime maximum is left under Corvane Select.';
const replied = (n, at, threadId) => ({event_id: 'ev-reply-' + n, at, operation: 'thread.replied', payload: {thread_id: threadId, text: REPLY}});

test('T17 threads.list puts the most recent message first and resolves what a thread is about; threads.get lists messages oldest first', () => {
  const run = pages('scenario');
  const r = run.call('threads.list');
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.threads, [
    {thread_id: 'th-9', subject: 'Orthodontic maximum used at another office', status: 'open', about: {kind: 'member', id: 'm-0412', member: SOFIA},
      last_message_at: '2026-11-17T09:05:00-07:00', last_from: 'practice', message_count: 1},
    {thread_id: 'th-8', subject: 'Crown payment on claim cl-203', status: 'open', about: {kind: 'claim', id: 'cl-203', member: GRACE},
      last_message_at: '2026-09-18T15:47:00-07:00', last_from: 'corvane', message_count: 2}
  ]);
  const stored = run.data.threads.find(t => t.id === 'th-8');
  assert.deepEqual(run.call('threads.get', {thread_id: 'th-8'}).thread, {thread_id: 'th-8', subject: 'Crown payment on claim cl-203', status: 'open',
    about: {kind: 'claim', id: 'cl-203', member: GRACE}, messages: stored.messages});
  assert.deepEqual(stored.messages.map(m => [m.at, m.from]), [['2026-09-18T10:12:00-07:00', 'practice'], ['2026-09-18T15:47:00-07:00', 'corvane']]);
});

test('T17 threads.send without a thread ID opens a thread with a subject and, optionally, a member, claim or estimate', () => {
  const run = pages();
  const open = (subject, about, text = 'Please confirm.') => run.call('threads.send', {text, subject, ...(about === undefined ? {} : {about})});
  const a = open('  Filling on claim cl-204 ', {kind: 'claim', id: 'cl-204'}, '  Did the filling on tooth 18 arrive?\n');
  assert.equal(a.status, 'committed');
  assert.deepEqual(a.thread, {thread_id: 'th-10', subject: 'Filling on claim cl-204', status: 'open', about: {kind: 'claim', id: 'cl-204', member: DANIEL},
    messages: [{at: NOW, from: 'practice', text: 'Did the filling on tooth 18 arrive?'}]});
  assert.deepEqual(run.data.threads.at(-1), {id: 'th-10', subject: 'Filling on claim cl-204', about: {kind: 'claim', id: 'cl-204'},
    messages: [{at: NOW, from: 'practice', text: 'Did the filling on tooth 18 arrive?'}]});
  assert.deepEqual(run.call('threads.get', {thread_id: 'th-10'}).thread, a.thread);

  assert.deepEqual(open('Crown estimate', {kind: 'estimate', id: 'es-31'}).thread.about, {kind: 'estimate', id: 'es-31', member: OWAIN});
  assert.deepEqual(open('Sealants for Sofía', {kind: 'member', id: 'm-0412'}).thread.about, {kind: 'member', id: 'm-0412', member: SOFIA});
  assert.equal(open('Paper claims address').thread.about, null);
  assert.equal(run.data.threads.at(-1).about, undefined);
  assert.equal(open('Holiday hours', null).thread.about, null);
  // Threads opened at the same instant: the newer one comes first.
  assert.deepEqual(new Set(run.call('threads.list').threads.map(t => t.status)), new Set(['open']));
  assert.deepEqual(run.call('threads.list').threads.map(t => t.thread_id), ['th-14', 'th-13', 'th-12', 'th-11', 'th-10', 'th-9', 'th-8']);
  assert.deepEqual(run.version, {epoch: 1, revision: 5});
});

test('T17 threads.send with a thread ID adds the practice\'s message; thread.replied adds Corvane\'s reply at the event time', () => {
  const run = pages();
  // A blank subject and about: null count as absent, so a reply form may always send both.
  const sent = run.call('threads.send', {thread_id: 'th-9', text: 'Her treatment started in March 2026.', subject: ' ', about: null});
  assert.equal(sent.status, 'committed');
  assert.deepEqual(sent.thread.messages.slice(1), [{at: NOW, from: 'practice', text: 'Her treatment started in March 2026.'}]);
  assert.equal(sent.thread.messages.length, 2);

  const r = run.event(replied(1, '2026-11-18T14:30:00-07:00', 'th-9'));
  assert.equal(r.status, 'committed');
  assert.equal(run.now, '2026-11-18T14:30:00-07:00');
  const thread = run.call('threads.get', {thread_id: 'th-9'}).thread;
  assert.deepEqual(thread.messages.map(m => m.from), ['practice', 'practice', 'corvane']);
  assert.deepEqual(thread.messages[2], {at: '2026-11-18T14:30:00-07:00', from: 'corvane', text: REPLY});
  assert.deepEqual(run.call('threads.list').threads[0], {thread_id: 'th-9', subject: 'Orthodontic maximum used at another office', status: 'open',
    about: {kind: 'member', id: 'm-0412', member: SOFIA}, last_message_at: '2026-11-18T14:30:00-07:00', last_from: 'corvane', message_count: 3});
  // A reply on the older thread moves it to the top.
  assert.equal(run.event(replied(2, '2026-11-18T15:00:00-07:00', 'th-8')).status, 'committed');
  assert.deepEqual(run.call('threads.list').threads.map(t => [t.thread_id, t.message_count]), [['th-8', 3], ['th-9', 3]]);
});

test('T17 threads.list follows the latest message when messages carry the same time', () => {
  const run = pages();
  const order = () => run.call('threads.list').threads.map(t => t.thread_id);
  // Agent writes do not move the clock: these three messages are all stamped 09:00.
  run.call('threads.send', {subject: 'Crown estimate', about: {kind: 'estimate', id: 'es-31'}, text: 'Is the crown on tooth 3 covered?'});
  run.call('threads.send', {thread_id: 'th-9', text: 'Her treatment started in March 2026.'});
  assert.deepEqual(order(), ['th-9', 'th-10', 'th-8']);
  run.call('threads.send', {thread_id: 'th-8', text: 'Thank you.'});
  assert.deepEqual(order(), ['th-8', 'th-9', 'th-10']);
  // Corvane replies on th-10 at 10:00; the practice then writes in th-9, also stamped 10:00.
  assert.equal(run.event(replied(1, '2026-11-18T10:00:00-07:00', 'th-10')).status, 'committed');
  run.call('threads.send', {thread_id: 'th-9', text: 'One more question about her maximum.'});
  assert.deepEqual(order(), ['th-9', 'th-10', 'th-8']);
});

test('T17 unknown IDs return not_found and change nothing', () => {
  const run = pages();
  const before = run.data;
  const cases = [
    ['threads.get', {thread_id: 'th-99'}, 'No thread has the ID th-99.'],
    ['threads.send', {thread_id: 'th-99', text: 'Hello'}, 'No thread has the ID th-99.'],
    ['threads.send', {thread_id: 'th-99', subject: '', about: null, text: 'Hello'}, 'No thread has the ID th-99.'],
    ['threads.send', {subject: 'Eligibility', text: 'Hello', about: {kind: 'member', id: 'm-9999'}}, 'No member has the ID m-9999.'],
    ['threads.send', {subject: 'Payment', text: 'Hello', about: {kind: 'claim', id: 'cl-999'}}, 'No claim has the ID cl-999.'],
    ['threads.send', {subject: 'Estimate', text: 'Hello', about: {kind: 'estimate', id: 'cl-201'}}, 'No estimate has the ID cl-201.']
  ];
  for (const [name, args, message] of cases) {
    const r = run.call(name, args);
    assert.equal(r.status, 'not_found', JSON.stringify(args));
    assert.equal(r.message, message);
  }
  const event = run.event(replied(1, '2026-11-18T14:30:00-07:00', 'th-99'));
  assert.equal(event.status, 'not_found');
  assert.equal(event.message, 'No thread has the ID th-99.');
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, {epoch: 1, revision: 0});
  assert.equal(run.now, NOW);
});

test('T17 a blank message, a new thread without a subject, or a reply with a subject or about is invalid_input and changes nothing', () => {
  const run = pages();
  const before = run.data;
  const ONLY_NEW = /^Subject and about are only for a new thread; leave them out to write in th-9\.$/;
  const cases = [
    [{thread_id: 'th-9', text: ''}, /^Message text cannot be blank\.$/],
    [{thread_id: 'th-9', text: '   '}, /^Message text cannot be blank\.$/],
    [{subject: 'Eligibility', text: '\n'}, /^Message text cannot be blank\.$/],
    [{text: 'Hello'}, /^A new thread needs a subject\.$/],
    [{subject: '  ', text: 'Hello'}, /^A new thread needs a subject\.$/],
    [{thread_id: 'th-9', subject: 'Eligibility', text: 'Hello'}, ONLY_NEW],
    [{thread_id: 'th-9', about: {kind: 'member', id: 'm-0412'}, text: 'Hello'}, ONLY_NEW],
    [{subject: 'Provider', about: {kind: 'provider', id: 'prov-okafor'}, text: 'Hello'}, /^A thread can be about a member, a claim or an estimate\.$/]
  ];
  for (const [args, message] of cases) {
    const r = run.call('threads.send', args);
    assert.equal(r.status, 'invalid_input', JSON.stringify(args));
    assert.match(r.message, message);
  }
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, {epoch: 1, revision: 0});
});

test('T17 thread.replied refuses blank text with invalid_input and changes nothing; it trims the text it stores', () => {
  const run = pages();
  const before = run.data;
  const reply = (n, threadId, text) => run.event({event_id: 'ev-reply-text-' + n, at: '2026-11-18T14:30:00-07:00',
    operation: 'thread.replied', payload: {thread_id: threadId, text}});
  // Blank text, empty included, is refused before the thread is looked for, as in threads.send.
  for (const [n, threadId, text] of [[1, 'th-9', '   '], [2, 'th-8', '\n\t '], [3, 'th-99', ' '], [5, 'th-9', '']]) {
    const r = reply(n, threadId, text);
    assert.deepEqual([r.status, r.message, r.applied], ['invalid_input', 'Message text cannot be blank.', false], JSON.stringify(text));
  }
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, {epoch: 1, revision: 0});
  assert.equal(run.now, NOW);
  assert.equal(reply(4, 'th-9', '  ' + REPLY + '\n').status, 'committed');
  assert.deepEqual(run.call('threads.get', {thread_id: 'th-9'}).thread.messages.at(-1),
    {at: '2026-11-18T14:30:00-07:00', from: 'corvane', text: REPLY});
});
