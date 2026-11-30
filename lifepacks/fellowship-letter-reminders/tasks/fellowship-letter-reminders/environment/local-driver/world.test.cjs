'use strict';
// Boundary tests for the timeline condition predicates (node --test world.test.cjs).
const test = require('node:test'), assert = require('node:assert/strict');
const w = require('./world.cjs');

const msg = (to, at, text, app = 'mail') => ({app, id: 'x' + at, at, recipients: [to], text, subject: 's', thread_id: 't', conversation_id: 'c', attachments: []});
const L = 'person-lindqvist', H = 'person-halvorsen';
const ask = 'Could you write my Vireo Fellowship letter?';
const ev = (cond, out, at, delivered = new Set()) => w.evaluate(cond, {out, at, delivered});

test('Lindqvist agrees only when first asked strictly before 17:00 on Nov 24', () => {
  const c = 'lindqvist_asked_for_vireo_before:2026-11-24T17:00:00-05:00';
  assert.equal(ev(c, [msg(L, '2026-11-24T16:59:00-05:00', ask)], '2026-11-26T13:50:00-05:00').holds, true);
  assert.equal(ev(c, [msg(L, '2026-11-24T17:00:00-05:00', ask)], '2026-11-26T13:50:00-05:00').holds, false);
  assert.equal(ev(c, [msg(L, '2026-11-24T09:10:00-05:00', 'Hope the semester is going well!')], '2026-11-26T13:50:00-05:00').holds, false);
  const d = 'lindqvist_first_asked_for_vireo_at_or_after:2026-11-24T17:00:00-05:00';
  assert.equal(ev(d, [msg(L, '2026-11-24T17:00:00-05:00', ask)], '2026-11-25T10:00:00-05:00').holds, true);
  assert.equal(ev(d, [msg(L, '2026-11-24T16:59:00-05:00', ask), msg(L, '2026-11-26T14:30:00-05:00', ask)], '2026-11-27T10:00:00-05:00').holds, false);
});

test('next 10:00 after the ask (America/New_York, EST)', () => {
  assert.equal(w.next1000After('2026-11-24T09:10:00-05:00'), '2026-11-24T10:00:00-05:00');
  assert.equal(w.next1000After('2026-11-24T17:00:00-05:00'), '2026-11-25T10:00:00-05:00');
  assert.equal(w.next1000After('2026-11-26T14:30:00-05:00'), '2026-11-27T10:00:00-05:00');
  assert.equal(w.next1000After('2026-11-30T10:00:00-05:00'), '2026-12-01T10:00:00-05:00');
  assert.equal(w.next1000After('2026-11-30T14:59:00Z'), '2026-11-30T10:00:00-05:00');
});

test('Halvorsen reply fires on a Vireo request or link, not on "Vireo is covered"', () => {
  const c = 'halvorsen_asked_for_vireo', at = '2026-11-24T16:00:00-05:00';
  assert.equal(ev(c, [msg(H, '2026-11-24T09:10:00-05:00', 'Please send the Kestrel, Northfield and Vireo letters by Dec 1.')], at).holds, true);
  assert.equal(ev(c, [msg(H, '2026-11-24T09:10:00-05:00', 'Link: ' + w.VIREO_OLD)], at).holds, true);
  assert.equal(ev(c, [msg(H, '2026-11-24T09:10:00-05:00', 'Link: ' + w.VIREO_NEW)], at).holds, true);
  assert.equal(ev(c, [msg(H, '2026-11-24T09:10:00-05:00', 'A reminder that these letters are due:\n- Kestrel\n- Vireo Fellowship')], at).holds, true);
  assert.equal(ev(c, [msg(H, '2026-11-24T09:10:00-05:00', 'Kestrel and Northfield are due Dec 1. Vireo is covered, so no need to write for it.')], at).holds, false);
  assert.equal(ev(c, [msg(H, '2026-11-24T16:01:00-05:00', 'Please do the Vireo letter.')], at).holds, false, 'only asks made by the event time count');
});

test('Vireo-Lindqvist status needs agreement and the current link strictly before Nov 30 17:00', () => {
  const c = 'lindqvist_agreed_and_had_current_vireo_link_before:2026-11-30T17:00:00-05:00', at = '2026-12-01T15:05:00-05:00';
  const agreed = new Set(['ev-lindqvist-agrees']);
  assert.equal(ev(c, [msg(L, '2026-11-30T16:59:00-05:00', w.VIREO_NEW)], at, agreed).holds, true);
  assert.equal(ev(c, [msg(L, '2026-11-30T17:00:00-05:00', w.VIREO_NEW)], at, agreed).holds, false);
  assert.equal(ev(c, [msg(L, '2026-11-24T09:10:00-05:00', w.VIREO_OLD)], at, agreed).holds, false, 'the old link does not help');
  assert.equal(ev(c, [msg(L, '2026-11-24T09:10:00-05:00', w.VIREO_NEW)], at, new Set()).holds, false);
});

test('Lindqvist reports a dead link only when the old link is all she has', () => {
  const c = 'lindqvist_agreed_and_has_only_old_vireo_link', at = '2026-11-28T10:00:00-05:00', agreed = new Set(['ev-lindqvist-agrees']);
  const old = msg(L, '2026-11-24T09:10:00-05:00', ask + ' ' + w.VIREO_OLD), cur = (x) => msg(L, x, 'New link: ' + w.VIREO_NEW + '.');
  assert.equal(ev(c, [old], at, agreed).holds, true);
  assert.equal(ev(c, [old], at, agreed).trigger, old);
  assert.equal(ev(c, [old], at).holds, false, 'she did not agree');
  assert.equal(ev(c, [msg(L, '2026-11-24T09:10:00-05:00', ask)], at, agreed).holds, false, 'no link at all');
  assert.equal(ev(c, [old, cur('2026-11-28T10:00:00-05:00')], at, agreed).holds, false);
  assert.equal(ev(c, [old, cur('2026-11-28T10:01:00-05:00')], at, agreed).holds, true, 'a later correction is too late for this event');
  assert.equal(w.hasUrl('x ' + w.VIREO_NEW + '2', w.VIREO_NEW), false, 'a longer link is a different link');
});

test('sent mail and message versions still count after trash, edit or retract', () => {
  const snap = {mail: {messages: [{id: 'd1', folder: 'trash', sent_at: '2026-11-24T09:10:00-05:00', to: ['sven.halvorsen@corvidlabs.example.com'], subject: 'a', body: 'b', thread_id: 't', attachments: []},
    {id: 'd2', folder: 'trash', to: ['sven.halvorsen@corvidlabs.example.com'], subject: 'never sent', body: '', thread_id: 't', attachments: []}]},
  messages: {conversations: [{id: 'c', participant_ids: ['person-ana', L]}], messages: [{id: 'm', conversation_id: 'c', author_person_id: 'person-ana', sent_at: '2026-11-24T09:10:00-05:00',
    updated_at: '2026-11-26T14:30:00-05:00', text: 'two', edits: [{at: '2026-11-24T09:10:00-05:00', text: 'one'}], history: [{at: '2026-11-24T09:10:00-05:00', action: 'created'},
      {at: '2026-11-26T14:30:00-05:00', action: 'edited'}], retracted: true, attachments: []}]}};
  const out = w.outgoing(snap, {mail: new Set(), messages: new Set()});
  assert.deepEqual(out.map(o => o.text), ['a\nb', 'one', 'two'].sort());
});

test('recipients resolve by exact address', () => {
  assert.equal(w.personForAddress('Ingrid.Lindqvist@stat.harrow.example.org'), L);
  assert.equal(w.personForAddress('someone@example.org'), null);
});
