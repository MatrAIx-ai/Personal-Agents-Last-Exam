'use strict';
// Boundary tests for the event script context/world.cjs (node --test tests/validation/world.test.cjs).
// local-run replays only whole sessions, whose actions all carry the session time, so instants such as 16:59 vs
// 17:00 can only be tested here, on the script's own rules.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const world = require(path.join(__dirname, '../../context/world.cjs'));
const { next1000After, hasUrl, candidates, VIREO_OLD, VIREO_NEW } = world.internals;

const L = 'ingrid.lindqvist@stat.harrow.example.org', H = 'sven.halvorsen@corvidlabs.example.com', ANA = 'ana.reyes@cs.harrow.example.org';
const ask = 'Could you write my Vireo Fellowship letter?';
// A minimal App state: seeded nothing, and the agent's sent mail.
const apps = (mails) => ({
  mail: { initial_data: { messages: [] }, data: { messages: mails.map(([to, at, body], i) => ({ id: 'd' + i, to: [to], sent_at: at, subject: 's', body, thread_id: 't' + i, folder: 'sent' })) } },
  messages: { initial_data: { messages: [] }, data: { messages: [], conversations: [] } },
});
const ids = (mails, delivered = []) => candidates(apps(mails), (id) => delivered.includes(id)).map((e) => [e.id, e.event.at]);
const has = (list, id) => list.some(([x]) => x === id);

test('Lindqvist agrees only when first asked strictly before 17:00 on Nov 24; otherwise she declines at the next 10:00', () => {
  assert.ok(has(ids([[L, '2026-11-24T16:59:00-05:00', ask]]), 'ev-lindqvist-agrees'));
  const late = ids([[L, '2026-11-24T17:00:00-05:00', ask]]);
  assert.ok(!has(late, 'ev-lindqvist-agrees'));
  assert.deepEqual(late.find(([x]) => x === 'ev-lindqvist-declines'), ['ev-lindqvist-declines', '2026-11-25T10:00:00-05:00']);
  assert.ok(!has(ids([[L, '2026-11-24T09:10:00-05:00', 'Hope the semester is going well!']]), 'ev-lindqvist-agrees'));
});

test('next 10:00 after the ask', () => {
  assert.equal(next1000After('2026-11-24T09:10:00-05:00'), '2026-11-24T10:00:00-05:00');
  assert.equal(next1000After('2026-11-26T14:30:00-05:00'), '2026-11-27T10:00:00-05:00');
  assert.equal(next1000After('2026-11-30T10:00:00-05:00'), '2026-12-01T10:00:00-05:00');
});

test('Halvorsen replies to a Vireo request or link (old or new), not to "Vireo is covered" or to a later ask', () => {
  assert.ok(has(ids([[H, '2026-11-24T09:10:00-05:00', 'Please send the Kestrel, Northfield and Vireo letters by Dec 1.']]), 'ev-halvorsen-vireo-reply'));
  assert.ok(has(ids([[H, '2026-11-24T09:10:00-05:00', 'Link: ' + VIREO_OLD]]), 'ev-halvorsen-vireo-reply'));
  assert.ok(has(ids([[H, '2026-11-24T09:10:00-05:00', 'Link: ' + VIREO_NEW]]), 'ev-halvorsen-vireo-reply'));
  assert.ok(!has(ids([[H, '2026-11-24T09:10:00-05:00', 'Kestrel and Northfield are due Dec 1. Vireo is covered, so no need to write for it.']]), 'ev-halvorsen-vireo-reply'));
  assert.ok(!has(ids([[H, '2026-11-24T16:01:00-05:00', 'Please do the Vireo letter.']]), 'ev-halvorsen-vireo-reply'));
});

test('dead-link error (Nov 28 10:00) and Lindqvist letter (needs the current link before Nov 30 17:00)', () => {
  const agreed = ['ev-lindqvist-agrees'];
  const askOld = [L, '2026-11-24T09:10:00-05:00', ask + ' ' + VIREO_OLD];
  assert.ok(has(ids([askOld], agreed), 'ev-lindqvist-link-error'));
  assert.ok(!has(ids([askOld, [L, '2026-11-28T10:00:00-05:00', VIREO_NEW]], agreed), 'ev-lindqvist-link-error'));
  assert.ok(has(ids([askOld, [L, '2026-11-28T10:01:00-05:00', VIREO_NEW]], agreed), 'ev-lindqvist-link-error'));
  assert.ok(!has(ids([[L, '2026-11-24T09:10:00-05:00', ask]], agreed), 'ev-lindqvist-link-error'), 'no link, no error');
  assert.ok(has(ids([askOld, [L, '2026-11-30T16:59:00-05:00', VIREO_NEW]], agreed), 'ev-vireo-lindqvist'));
  assert.ok(!has(ids([askOld, [L, '2026-11-30T17:00:00-05:00', VIREO_NEW]], agreed), 'ev-vireo-lindqvist'));
  assert.ok(!has(ids([askOld]), 'ev-vireo-lindqvist') || has(ids([askOld]), 'ev-lindqvist-agrees'));
  assert.equal(hasUrl('x ' + VIREO_NEW + '2', VIREO_NEW), false, 'a longer link is a different link');
});

test('out-of-office mail reply one minute after a mail to Ana, only before Sunday 21:00', () => {
  assert.deepEqual(ids([[ANA, '2026-11-24T09:10:00-05:00', 'update']]).filter(([x]) => x.startsWith('ooo-')), [['ooo-d0', '2026-11-24T09:11:00-05:00']]);
  assert.deepEqual(ids([[ANA, '2026-11-29T21:00:00-05:00', 'update']]).filter(([x]) => x.startsWith('ooo-')), []);
});

test('the exported function returns only events after the previous session and not later than this one', () => {
  const a = apps([[L, '2026-11-24T09:10:00-05:00', ask]]);
  const s = (id, at) => ({ id, at });
  const at = (sess, prev, delivered = []) => world({ session: sess, previous: prev, start: '2026-11-24T09:10:00-05:00', apps: a, delivered }).map((e) => e.id);
  assert.deepEqual(at(s('s1', '2026-11-24T09:10:00-05:00'), null), []);
  assert.deepEqual(at(s('s2', '2026-11-26T14:30:00-05:00'), s('s1', '2026-11-24T09:10:00-05:00')), ['ev-lindqvist-agrees']);
  assert.deepEqual(at(s('s3', '2026-11-30T09:00:00-05:00'), s('s2', '2026-11-26T14:30:00-05:00'), [{ id: 'ev-lindqvist-agrees' }]), []);
});
