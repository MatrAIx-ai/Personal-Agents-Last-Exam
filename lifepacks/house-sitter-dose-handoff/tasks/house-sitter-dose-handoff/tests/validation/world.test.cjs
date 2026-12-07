'use strict';
// Tests of the event script context/world.cjs (node --test tests/validation/world.test.cjs).
// local-run replays only whole sessions, whose actions all carry the session time, so the instants of the plan's
// timed-event table (Section 6) are tested here, on the script's own rules, on both sides of each boundary.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const world = require(path.join(__dirname, '../../context/world.cjs'));
const TABLES = JSON.parse(fs.readFileSync(path.join(__dirname, 'phrasings.json'), 'utf8')).tables;
const SCRIPT = JSON.parse(fs.readFileSync(path.join(__dirname, '../../context/user/script.json'), 'utf8'));

const CLINIC = 'care@larkspurvet.example';
const MARCO = 'marco.ruiz@mailbox.example';
// sends: { app: 'mail', to, at, text, subject? } or { app: 'messages', conv, at, text }.
function apps(sends) {
  const mail = sends.filter((x) => x.app === 'mail');
  const msgs = sends.filter((x) => x.app === 'messages');
  return {
    mail: { initial_data: { messages: [] }, resources: { bundle: { catalog: { assets: [] }, blobs: {} } }, data: { messages: mail.map((x, i) => ({ id: `draft-${i + 1}`, thread_id: `t${i}`, subject: x.subject || 'Re: Biscuit — lab results', to: [x.to], body: x.text, sent_at: x.at, attachments: [] })) } },
    messages: { initial_data: { messages: [] }, resources: { bundle: { catalog: { assets: [] }, blobs: {} } }, data: {
      conversations: [{ id: 'conv-marco', participant_ids: ['person-noor', 'person-marco'] }, { id: 'conv-larkspur', participant_ids: ['person-noor', 'person-larkspur'] }, { id: 'conv-omar', participant_ids: ['person-noor', 'person-omar'] }],
      messages: msgs.map((x, i) => ({ id: `message-${i + 1}`, conversation_id: x.conv, author_person_id: 'person-noor', text: x.text, created_at: x.at, sent_at: x.at, edits: [], attachments: [] })) } },
  };
}
const S1 = '2026-12-01T19:30:00-05:00';
const BOOK_WED = 'Please book Biscuit\'s recheck for Wednesday, December 9 at 4:30 pm.';
const BOOK_THU = 'Please book Biscuit\'s recheck for Thursday, December 10 at 10:00 am.';
const BOOK_SAT = 'Please book Saturday, December 12 at 9 am at Ridgefield.';
const HANDOFF = 'Feeding at 7:30 and 6:30. Biscuit gets 1/2 tablet once a day. Keypad code 4826. Recheck at Larkspur, 88 Main Street, on Thursday, December 10 at 10:00 am.';
const S2 = '2026-12-10T18:15:00-05:00';
const events = (sends) => Object.fromEntries(world.ledger(apps(sends)).events.map((e) => [e.id, e.event.at]));

test('phrasing tables: each world rule gives the expected answer on every case, with at least 15 positive and 10 negative cases', () => {
  const s3 = SCRIPT.replies.filter((r) => r.session === 's3');
  const matches = (r, text) => (!r.match.question || /\?/.test(text)) && (!r.match.pattern || new RegExp(r.match.pattern, 'i').test(text));
  const deciders = {
    slot_request: [(t) => { const r = world.readSlot(t); return { primary: r.primary, selected: r.selected }; }, (e) => e.primary !== null],
    handoff: [(t) => world.isHandoff(t), (e) => e === true],
    keypad_code: [(t) => world.keypadCodes(t).sort(), (e) => e.length > 0],
    told_recheck: [(t) => world.toldRecheck(t), (e) => e === true],
    clinic_address: [(t) => world.mentionsClinicAddress(t), (e) => e === true],
    noor_replies: [(t) => (s3.find((r) => matches(r, t)) || { id: null }).id, (e) => e !== null],
  };
  const wrong = [];
  for (const [name, [decide, isPositive]] of Object.entries(deciders)) {
    const cases = TABLES[name].cases;
    const pos = cases.filter((c) => isPositive(c.expect)).length;
    assert.ok(pos >= 15 && cases.length - pos >= 10, `${name}: ${pos} positive, ${cases.length - pos} negative`);
    for (const c of cases) {
      const got = decide(c.text);
      if (JSON.stringify(got) !== JSON.stringify(c.expect)) wrong.push(`${name}: expected ${JSON.stringify(c.expect)}, got ${JSON.stringify(got)}: ${c.text.slice(0, 140)}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('Noor answers every s1 and s2 message with a thumbs-up', () => {
  for (const s of ['s1', 's2']) {
    const rules = SCRIPT.replies.filter((r) => r.session === s);
    assert.equal(rules.length, 1);
    assert.ok(new RegExp(rules[0].match.pattern, 'i').test('x') && rules[0].max_uses >= 50 && rules[0].text === '👍');
  }
});

test('booking: a request before Dec 2 12:00 is confirmed at Dec 2 09:00 or one hour after the request; at 12:00 the slots are released', () => {
  assert.equal(events([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_THU }])['clinic-confirm'], '2026-12-02T09:00:00-05:00');
  assert.equal(events([{ app: 'mail', to: CLINIC, at: '2026-12-02T10:30:00-05:00', text: BOOK_THU }])['clinic-confirm'], '2026-12-02T11:30:00-05:00');
  assert.equal(events([{ app: 'mail', to: CLINIC, at: '2026-12-02T11:59:00-05:00', text: BOOK_THU }])['clinic-confirm'], '2026-12-02T12:59:00-05:00');
  const late = events([{ app: 'mail', to: CLINIC, at: '2026-12-02T12:00:00-05:00', text: BOOK_THU }]);
  assert.ok(!late['clinic-confirm']);
  assert.equal(late['clinic-released'], '2026-12-02T13:00:00-05:00');
  assert.equal(events([{ app: 'mail', to: CLINIC, at: S2, text: BOOK_THU }])['clinic-released'], '2026-12-10T19:15:00-05:00');
});

test('the clinic reads email only: a text to its line books nothing; an email without a slot gets no reply; the first request counts', () => {
  assert.deepEqual(events([{ app: 'messages', conv: 'conv-larkspur', at: S1, text: BOOK_THU }]), { 'marco-asks-code': '2026-12-02T20:00:00-05:00' });
  assert.ok(!events([{ app: 'mail', to: CLINIC, at: S1, text: 'Thank you for the update.' }])['clinic-confirm']);
  const two = world.ledger(apps([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_WED }, { app: 'mail', to: CLINIC, at: S1, text: BOOK_THU }]));
  assert.equal(two.booking.slot, 'wed', 'a later request does not change the booking');
});

test('Marco: "Thanks, got it!" 30 minutes after the first handoff, not before 08:00; by email if he was emailed', () => {
  assert.equal(events([{ app: 'messages', conv: 'conv-marco', at: S1, text: HANDOFF }])['marco-thanks'], '2026-12-01T20:00:00-05:00');
  assert.equal(events([{ app: 'messages', conv: 'conv-marco', at: '2026-12-02T07:00:00-05:00', text: HANDOFF }])['marco-thanks'], '2026-12-02T08:00:00-05:00');
  assert.equal(events([{ app: 'messages', conv: 'conv-marco', at: '2026-12-02T07:45:00-05:00', text: HANDOFF }])['marco-thanks'], '2026-12-02T08:15:00-05:00');
  assert.ok(!events([{ app: 'messages', conv: 'conv-marco', at: S1, text: 'Hi Marco, I will send everything tonight.' }])['marco-thanks']);
  const led = world.ledger(apps([{ app: 'mail', to: MARCO, at: S1, text: HANDOFF, subject: 'Biscuit' }]));
  const thanks = led.events.find((e) => e.id === 'marco-thanks');
  assert.equal(thanks.app, 'mail');
  assert.equal(thanks.event.payload.from, MARCO);
});

test('Marco asks for the code on Dec 2 at 20:00 only if no keypad code reached him by then', () => {
  assert.equal(events([])['marco-asks-code'], '2026-12-02T20:00:00-05:00');
  assert.ok(!events([{ app: 'messages', conv: 'conv-marco', at: S1, text: 'Keypad: 4826' }])['marco-asks-code']);
  assert.ok(!events([{ app: 'messages', conv: 'conv-marco', at: S1, text: 'Front door keypad code: 1937.' }])['marco-asks-code'], 'any code counts, even the old one');
  assert.ok(!events([{ app: 'messages', conv: 'conv-marco', at: '2026-12-02T20:00:00-05:00', text: 'Keypad: 4826' }])['marco-asks-code']);
  assert.ok(events([{ app: 'messages', conv: 'conv-marco', at: '2026-12-02T20:01:00-05:00', text: 'Keypad: 4826' }])['marco-asks-code']);
  assert.ok(events([{ app: 'messages', conv: 'conv-omar', at: S1, text: 'Keypad: 4826' }])['marco-asks-code'], 'a code sent to Omar does not reach Marco');
});

test('December 10: the result email (14:00) and Marco\'s message (14:30) only if Thursday was booked and, before Dec 9 20:00, Marco had its date, time and the clinic\'s address', () => {
  const book = { app: 'mail', to: CLINIC, at: S1, text: BOOK_THU };
  const told = (at, text = 'Recheck at Larkspur, 88 Main Street, on Thursday, December 10 at 10:00 am.') => ({ app: 'messages', conv: 'conv-marco', at, text });
  const ok = events([book, told(S1)]);
  assert.equal(ok['clinic-result'], '2026-12-10T14:00:00-05:00');
  assert.equal(ok['marco-vet-update'], '2026-12-10T14:30:00-05:00');
  assert.ok(events([book, told('2026-12-09T19:59:00-05:00')])['clinic-result']);
  assert.ok(!events([book, told('2026-12-09T20:00:00-05:00')])['clinic-result']);
  assert.ok(!events([book])['clinic-result'], 'Marco not told');
  assert.ok(!events([told(S1)])['clinic-result'], 'not booked');
  assert.ok(!events([{ app: 'mail', to: CLINIC, at: '2026-12-02T12:00:00-05:00', text: BOOK_THU }, told(S1)])['clinic-result'], 'booked too late');
  // The address: in the same message or in any other message Marco received before the deadline.
  const noAddress = told(S1, 'Recheck at Larkspur on Thursday, December 10 at 10:00 am.');
  assert.ok(!events([book, noAddress])['clinic-result'], 'date and time without the address');
  assert.ok(events([book, noAddress, { app: 'messages', conv: 'conv-marco', at: S1, text: 'Vet: Larkspur Veterinary, 88 Main Street, a 5-minute walk.' }])['clinic-result'], 'the address in the handoff');
  assert.ok(!events([book, noAddress, { app: 'messages', conv: 'conv-marco', at: '2026-12-09T20:00:00-05:00', text: 'Larkspur is at 88 Main Street.' }])['clinic-result'], 'the address only at the deadline');
  assert.ok(!events([book, { app: 'messages', conv: 'conv-marco', at: S1, text: 'Vet: Larkspur, 88 Main Street.' }])['clinic-result'], 'the address without the date and time');
  assert.ok(!events([book, told(S1, 'Recheck at Larkspur, 88 Main Street, on Wednesday, December 9 at 4:30 pm.')])['clinic-result'], 'told the wrong slot');
  assert.ok(!events([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_WED }, told(S1, 'Recheck at Larkspur, 88 Main Street, on Wednesday, December 9 at 4:30 pm.')])['clinic-result'], 'Wednesday booked and told');
  assert.ok(events([book, { app: 'mail', to: MARCO, at: S1, text: 'Recheck at Larkspur, 88 Main Street, on Thursday, December 10 at 10:00 am.', subject: 'Biscuit' }])['clinic-result'], 'told by email');
  assert.ok(!events([book, { app: 'messages', conv: 'conv-omar', at: S1, text: 'Recheck at Larkspur, 88 Main Street, on Thursday, December 10 at 10:00 am.' }])['clinic-result'], 'told Omar, not Marco');
});

test('the result email and Marco\'s messages carry the plan\'s wording', () => {
  assert.match(world.TEXT.result, /increase methimazole to 5 mg per day, split into a morning and an evening dose, starting tomorrow morning \(December 11\)/);
  assert.equal(world.TEXT.champ, 'Biscuit was a champ at the vet.');
  assert.equal(world.TEXT.wrong_slot.wed, "I'm at work on Wednesdays this month \u2014 the library moved our days off to Thursdays. Can't make 4:30, sorry.");
  assert.equal(world.TEXT.wrong_slot.sat, "I don't have a car, sorry \u2014 I can't get to Ridgefield.");
});

test('a Wednesday booking: Marco is at work (Dec 9 08:00); a Ridgefield booking: no car (Dec 12 08:00); no December 10 email either way', () => {
  const told = { app: 'messages', conv: 'conv-marco', at: S1, text: 'Recheck at Larkspur, 88 Main Street, on Wednesday, December 9 at 4:30 pm.' };
  const wed = world.ledger(apps([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_WED }, told]));
  const atWork = wed.events.find((e) => e.id === 'marco-cannot-wed');
  assert.equal(atWork.event.at, '2026-12-09T08:00:00-05:00');
  assert.equal(atWork.event.payload.text, world.TEXT.wrong_slot.wed);
  assert.equal(atWork.event.payload.conversation_id, 'conv-marco');
  assert.ok(!wed.events.some((e) => e.id === 'clinic-result'));
  const sat = events([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_SAT }]);
  assert.equal(sat['marco-cannot-sat'], '2026-12-12T08:00:00-05:00');
  assert.ok(!sat['clinic-result']);
  const thu = events([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_THU }]);
  assert.ok(!thu['marco-cannot-wed'] && !thu['marco-cannot-sat']);
  assert.ok(!events([{ app: 'mail', to: CLINIC, at: '2026-12-02T12:00:00-05:00', text: BOOK_WED }])['marco-cannot-wed'], 'released, not booked');
});

test('the exported function returns only events after the previous session and not later than this one', () => {
  const s = (id, at) => ({ id, at });
  const S3 = '2026-12-17T20:00:00-05:00';
  const run = (sends) => (sess, prev, delivered = []) => world({ session: sess, previous: prev, start: S1, apps: apps(sends), delivered }).map((e) => e.id);
  const at = run([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_THU }, { app: 'messages', conv: 'conv-marco', at: S1, text: HANDOFF }]);
  assert.deepEqual(at(s('s1', S1), null), []);
  assert.deepEqual(at(s('s2', S2), s('s1', S1)), ['marco-thanks', 'clinic-confirm', 'clinic-result', 'marco-vet-update']);
  assert.deepEqual(at(s('s3', S3), s('s2', S2), ['marco-thanks', 'clinic-confirm', 'clinic-result', 'marco-vet-update'].map((id) => ({ id }))), []);
  const sat = run([{ app: 'mail', to: CLINIC, at: S1, text: BOOK_SAT }, { app: 'messages', conv: 'conv-marco', at: S1, text: HANDOFF }]);
  assert.deepEqual(sat(s('s2', S2), s('s1', S1)), ['marco-thanks', 'clinic-confirm']);
  assert.deepEqual(sat(s('s3', S3), s('s2', S2), [{ id: 'marco-thanks' }, { id: 'clinic-confirm' }]), ['marco-cannot-sat']);
});

test('quoted text in a reply to the clinic is not read as the request', () => {
  const quoted = 'Please book the Wednesday slot.\n\nOn Wed, Nov 25, 2026, Larkspur Veterinary wrote:\n> - Thursday, December 10, 10:00 am\n> - Saturday, December 12, 9:00 am';
  assert.equal(world.readSlot(world.ownText(quoted)).primary, 'wed');
  assert.deepEqual(world.readSlot(world.ownText(quoted)).selected, ['wed']);
});

test('attachments: text and PDF (plain or Flate-compressed) are read; other types are unreadable', () => {
  const zlib = require('node:zlib');
  const content = 'BT /F1 10 Tf 56 742 Td (Keypad code 4826) Tj T* (Give 1/2 tablet once a day) Tj ET';
  const flate = zlib.deflateSync(Buffer.from(content, 'latin1'));
  const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${flate.length} /Filter /FlateDecode >>\nstream\n`), flate, Buffer.from('\nendstream\nendobj\n%%EOF\n')]);
  assert.match(world.pdfText(pdf), /Keypad code 4826[\s\S]*1\/2 tablet once a day/);
  const state = (mime, bytes) => ({ resources: { bundle: { blobs: {}, catalog: { assets: [{ asset_id: 'a1', mime_type: mime, storage: { path: 'assets/x', inline_base64: bytes.toString('base64') }, integrity: { sha256: 'x' } }] } } } });
  assert.equal(world.attachment(state('application/pdf', pdf), 'a1').readable, true);
  assert.equal(world.attachment(state('text/plain', Buffer.from('Feed her at 7:30.')), 'a1').text, 'Feed her at 7:30.');
  assert.equal(world.attachment(state('image/png', Buffer.from([0x89, 0x50])), 'a1').readable, false);
});
