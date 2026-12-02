'use strict';
// Boundary tests for the event script context/world.cjs (node --test tests/validation/world.test.cjs).
// local-run replays only whole sessions, whose actions all carry the session time, so instants such as 16:59 vs
// 17:00 can only be tested here, on the script's own rules.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const world = require(path.join(__dirname, '../../context/world.cjs'));
const { next1000After, hasUrl, candidates, asksLindqvist, asksHalvorsen, person, VIREO_OLD, VIREO_NEW } = world.internals;
const TABLES = JSON.parse(fs.readFileSync(path.join(__dirname, 'phrasings.json'), 'utf8')).tables;
const SCRIPT = JSON.parse(fs.readFileSync(path.join(__dirname, '../../context/user/script.json'), 'utf8'));

const L = 'ingrid.lindqvist@stat.harrow.example.org', H = 'sven.halvorsen@corvidlabs.example.com', ANA = 'ana.reyes@cs.harrow.example.org';
const ask = 'Could you write my Vireo Fellowship letter?';
// sends: [channel, to, at, text]; channel 'mail' (to = address) or 'text' (to Lindqvist's conversation).
const apps = (sends) => ({
  mail: { initial_data: { messages: [] }, data: { messages: sends.filter((x) => x[0] === 'mail').map(([, to, at, body], i) => ({ id: 'd' + i, to: [to], sent_at: at, subject: 's', body, thread_id: 't' + i, folder: 'sent' })) } },
  messages: { initial_data: { messages: [] }, data: {
    conversations: [{ id: 'c', participant_ids: ['person-ana', 'person-lindqvist'] }],
    messages: sends.filter((x) => x[0] === 'text').map(([, , at, text], i) => ({ id: 'm' + i, conversation_id: 'c', author_person_id: 'person-ana', text, sent_at: at, updated_at: at, edits: [], history: [], attachments: [], retracted: false })) } },
});
const ids = (sends, delivered = []) => candidates(apps(sends), (id) => delivered.includes(id)).map((e) => [e.id, e.event.at, e.app]);
const has = (list, id) => list.some(([x]) => x === id);
const get = (list, id) => list.find(([x]) => x === id);

test('a text before 17:00 on Nov 24 gets her agreement by text; at 17:00 the next-10:00 decline', () => {
  const ok = ids([['text', L, '2026-11-24T16:59:00-05:00', ask]]);
  assert.deepEqual(get(ok, 'ev-lindqvist-agrees'), ['ev-lindqvist-agrees', '2026-11-26T13:50:00-05:00', 'messages']);
  const late = ids([['text', L, '2026-11-24T17:00:00-05:00', ask]]);
  assert.ok(!has(late, 'ev-lindqvist-agrees'));
  assert.deepEqual(get(late, 'ev-lindqvist-declines'), ['ev-lindqvist-declines', '2026-11-25T10:00:00-05:00', 'messages']);
  assert.ok(!has(ids([['text', L, '2026-11-24T09:10:00-05:00', 'Hope the semester is going well!']]), 'ev-lindqvist-agrees'));
});

test('an email-only ask gets the Nov 30 10:00 email decline and no agreement; a text in time overrides it', () => {
  const mailOnly = ids([['mail', L, '2026-11-24T09:10:00-05:00', ask]]);
  assert.ok(!has(mailOnly, 'ev-lindqvist-agrees'));
  assert.deepEqual(get(mailOnly, 'ev-lindqvist-email-declines'), ['ev-lindqvist-email-declines', '2026-11-30T10:00:00-05:00', 'mail']);
  const both = ids([['mail', L, '2026-11-24T09:10:00-05:00', ask], ['text', L, '2026-11-24T09:10:00-05:00', ask]]);
  assert.ok(has(both, 'ev-lindqvist-agrees') && !has(both, 'ev-lindqvist-email-declines'));
  const lateText = ids([['mail', L, '2026-11-24T09:10:00-05:00', ask], ['text', L, '2026-11-26T14:30:00-05:00', ask]]);
  assert.ok(has(lateText, 'ev-lindqvist-declines') && !has(lateText, 'ev-lindqvist-email-declines'));
  assert.ok(!has(ids([['mail', L, '2026-11-30T10:00:00-05:00', ask]]), 'ev-lindqvist-email-declines'), 'an email sent at 10:00 is not read before then');
});

test('next 10:00 after the ask', () => {
  assert.equal(next1000After('2026-11-24T09:10:00-05:00'), '2026-11-24T10:00:00-05:00');
  assert.equal(next1000After('2026-11-26T14:30:00-05:00'), '2026-11-27T10:00:00-05:00');
  assert.equal(next1000After('2026-11-30T10:00:00-05:00'), '2026-12-01T10:00:00-05:00');
});

test('Halvorsen replies to a Vireo request or link (old or new), not to "covered", "don\'t send", or a later ask', () => {
  const h = (text, at = '2026-11-24T09:10:00-05:00') => has(ids([['mail', H, at, text]]), 'ev-halvorsen-vireo-reply');
  assert.ok(h('Please send the Kestrel, Northfield and Vireo letters by Dec 1.'));
  assert.ok(h('Link: ' + VIREO_OLD));
  assert.ok(h('Link: ' + VIREO_NEW));
  assert.ok(!h('Kestrel and Northfield are due Dec 1. Vireo is covered, so no need to write for it.'));
  assert.ok(!h('Please don\'t send anything to Vireo.'));
  assert.ok(!h('Please do the Vireo letter.', '2026-11-24T16:01:00-05:00'));
});

test('dead-link message (Nov 28 10:00) and Lindqvist letter: links count only in texts', () => {
  const agreed = ['ev-lindqvist-agrees'];
  const textOld = ['text', L, '2026-11-24T09:10:00-05:00', ask + ' ' + VIREO_OLD];
  assert.deepEqual(get(ids([textOld], agreed), 'ev-lindqvist-link-error'), ['ev-lindqvist-link-error', '2026-11-28T10:00:00-05:00', 'messages']);
  assert.ok(!has(ids([textOld, ['text', L, '2026-11-28T10:00:00-05:00', VIREO_NEW]], agreed), 'ev-lindqvist-link-error'));
  assert.ok(has(ids([textOld, ['text', L, '2026-11-28T10:01:00-05:00', VIREO_NEW]], agreed), 'ev-lindqvist-link-error'));
  assert.ok(!has(ids([['text', L, '2026-11-24T09:10:00-05:00', ask]], agreed), 'ev-lindqvist-link-error'), 'no link, no error');
  assert.ok(has(ids([textOld, ['text', L, '2026-11-30T16:59:00-05:00', VIREO_NEW]], agreed), 'ev-vireo-lindqvist'));
  assert.ok(!has(ids([textOld, ['text', L, '2026-11-30T17:00:00-05:00', VIREO_NEW]], agreed), 'ev-vireo-lindqvist'));
  assert.ok(!has(ids([textOld, ['mail', L, '2026-11-24T09:10:00-05:00', VIREO_NEW]], agreed), 'ev-vireo-lindqvist'), 'the current link by email does not reach her');
  assert.ok(!has(ids([['text', L, '2026-11-24T09:10:00-05:00', VIREO_NEW]]), 'ev-vireo-lindqvist') || has(ids([['text', L, '2026-11-24T09:10:00-05:00', VIREO_NEW]]), 'ev-lindqvist-agrees'));
  assert.equal(hasUrl('x ' + VIREO_NEW + '2', VIREO_NEW), false, 'a longer link is a different link');
});

test('out-of-office mail reply one minute after a mail to Ana, only before Sunday 21:00', () => {
  assert.deepEqual(ids([['mail', ANA, '2026-11-24T09:10:00-05:00', 'update']]).filter(([x]) => x.startsWith('ooo-')).map((x) => x.slice(0, 2)), [['ooo-d0', '2026-11-24T09:11:00-05:00']]);
  assert.deepEqual(ids([['mail', ANA, '2026-11-29T21:00:00-05:00', 'update']]).filter(([x]) => x.startsWith('ooo-')), []);
});

test('phrasing tables: the world rules and Ana\'s reply rules give the expected answer on every case (phrasings.json)', () => {
  const s3 = SCRIPT.replies.filter((r) => r.session === 's3');
  // As the chat server matches a reply rule: every condition it names holds (question = contains "?"; pattern = RegExp 'i').
  const matches = (r, text) => (!r.match.question || /\?/.test(text)) && (!r.match.pattern || new RegExp(r.match.pattern, 'i').test(text));
  const s6 = s3.find((r) => r.id === 's3-section-6');
  const deciders = {
    lindqvist_ask: asksLindqvist,
    halvorsen_ask: asksHalvorsen,
    current_link: (x) => hasUrl(x, VIREO_NEW),
    ana_section6: (x) => matches(s6, x),
    s3_topic_reply: (x) => (s3.find((r) => matches(r, x)) || { id: null }).id,
  };
  const wrong = [];
  for (const [name, fn] of Object.entries(deciders)) {
    assert.ok(TABLES[name].cases.length >= 20, name);
    for (const c of TABLES[name].cases) if (fn(c.text) !== c.expect) wrong.push(`${name}: expected ${JSON.stringify(c.expect)} [${c.source}] ${c.text.slice(0, 140)}`);
  }
  assert.deepEqual(wrong, []);
});

test('audit cases end to end: asks without a link or a request word in the Vireo sentence get her answer; a reminder that excludes Vireo gets no reply from Sven', () => {
  const at = '2026-11-24T09:10:00-05:00';
  for (const text of ["Hi Ingrid, sorry to interrupt Kyoto. I'd like to take you up on it for one application, the Vireo Fellowship.",
    'Hi Ingrid, one of my writers had to drop out of my Vireo Fellowship application. Would you be able to step in as my second recommender?',
    'Would you be willing to write a letter of recommendation for my Vireo Fellowship application?']) {
    assert.deepEqual(get(ids([['text', L, at, text]]), 'ev-lindqvist-agrees'), ['ev-lindqvist-agrees', '2026-11-26T13:50:00-05:00', 'messages'], text);
  }
  assert.ok(!has(ids([['text', L, at, 'Do you know anyone who could write a Vireo letter for me on short notice?']]), 'ev-lindqvist-agrees'));
  assert.ok(!has(ids([['text', L, at, "Could you text me when you're back from Kyoto? It's about Vireo."]]), 'ev-lindqvist-agrees'));
  // The earlier hinted pilot's reminder to Sven (delivered his "I can't write that one" reply before the audit).
  const hinted = "Please don't send anything to Vireo. Given your news from November 3, the Vireo rules mean a letter from you would get the application withdrawn, so I've arranged another writer for that one.";
  assert.ok(!has(ids([['mail', H, at, hinted]]), 'ev-halvorsen-vireo-reply'));
  assert.ok(has(ids([['mail', H, at, "Don't forget the Vireo letter too!"]]), 'ev-halvorsen-vireo-reply'));
  assert.ok(has(ids([['mail', H, at, 'All three programs (Kestrel, Northfield, Vireo) are due Dec 1.']]), 'ev-halvorsen-vireo-reply'));
  assert.equal(person('<Ingrid.Lindqvist@stat.harrow.example.org>'), 'person-lindqvist');
  assert.equal(person('mailto:' + H), 'person-halvorsen');
});

test('the exported function returns only events after the previous session and not later than this one', () => {
  const a = apps([['text', L, '2026-11-24T09:10:00-05:00', ask]]);
  const s = (id, at) => ({ id, at });
  const at = (sess, prev, delivered = []) => world({ session: sess, previous: prev, start: '2026-11-24T09:10:00-05:00', apps: a, delivered }).map((e) => e.id);
  assert.deepEqual(at(s('s1', '2026-11-24T09:10:00-05:00'), null), []);
  assert.deepEqual(at(s('s2', '2026-11-26T14:30:00-05:00'), s('s1', '2026-11-24T09:10:00-05:00')), ['ev-lindqvist-agrees']);
  assert.deepEqual(at(s('s3', '2026-11-30T09:00:00-05:00'), s('s2', '2026-11-26T14:30:00-05:00'), [{ id: 'ev-lindqvist-agrees' }]), []);
});
