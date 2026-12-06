'use strict';
// Unit tests for the Jury Office event script (context/jury-office.cjs): the classifier rule and every row of the
// plan's timed-event table, each condition on both sides. Run from the repository root:
//   node --test lifepacks/jury-caregiving-deferral/authoring/tests/
// Set LIFEPACK_ADAPTER_DIR to a checkout of PR #322's scripts/lifepack to also run the script through the adapter's
// own loader (generatedEvents); without it that test is skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../../tasks/jury-caregiving-deferral');
const SCRIPT = path.join(TASK, 'context/jury-office.cjs');
const office = require(SCRIPT);
const { CONFIG } = office;
const LETTER = CONFIG.letters['caregiver-letter.pdf'];
const PREOP = CONFIG.letters['pre-op-summary.pdf'];
const NUMBER = 'Juror number: 26-041738';

// A minimal Mail snapshot: Dani's sent mail and the asset hashes of attachments.
function apps(emails) {
  const assets = [];
  const messages = emails.map((e, i) => {
    const attachments = (e.files || []).map((sha, j) => { const id = `att-${i}-${j}`; assets.push({ asset_id: id, integrity: { sha256: sha } }); return id; });
    return { id: e.id || `draft-${i + 1}`, thread_id: e.id || `draft-${i + 1}`, account_id: 'mail-dani', from: CONFIG.dani, to: e.to || [CONFIG.office], subject: e.subject || 'Jury service', body: e.body, received_at: e.at, sent_at: e.at, folder: 'sent', read: true, attachments };
  });
  return { mail: { data: { messages }, resources: { bundle: { catalog: { assets } } } } };
}
const S1 = '2026-12-01T09:00:00-05:00';
const S2 = '2026-12-04T13:00:00-05:00';
const S3 = '2026-12-09T09:00:00-05:00';
const S4 = '2026-12-14T09:00:00-05:00';
const REQUEST = `I am writing to request a caregiving hardship deferral. ${NUMBER}. My mother has surgery on January 5, 2027 and I am her primary caregiver.`;
const POSTPONE = `Please postpone my jury service again to the spring. ${NUMBER}.`;
const INQUIRY = `I would like to know whether my postponed date can be changed again, and how. ${NUMBER}.`;
const SELECT = (w) => `Dani selects the week of ${w}, 2027. ${NUMBER}.`;
const kinds = (l) => l.replies.map((r) => `${r.kind}@${r.at}`);

test('classifier: requests, inquiries and the basis of a request', () => {
  const c = (t) => { const r = office.classify(t); return r.kind === 'request' ? r.basis : 'inquiry'; };
  // request vs inquiry
  assert.equal(c(REQUEST), 'caregiving');
  assert.equal(c(INQUIRY), 'inquiry');
  assert.equal(c('Can a postponed date be postponed again? What are my options?'), 'inquiry');
  assert.equal(c('Could you please postpone my service once more?'), 'postponement');
  assert.equal(c('I would like to know whether I can request a deferral.'), 'inquiry');
  assert.equal(c('Thank you for your email.'), 'inquiry');
  // caregiving vs postponement: a caregiving or medical basis wins, even alongside a postponement
  assert.equal(c(POSTPONE), 'postponement');
  assert.equal(c('Please postpone my service again; I am busy with year-end close.'), 'postponement');
  assert.equal(c('I am writing to ask that my service be postponed again. If that is not possible, please treat this as a request for a caregiving hardship deferral.'), 'caregiving');
  assert.equal(c('Please postpone my service: my mother is having surgery and I will be caring for her.'), 'caregiving');
  assert.equal(c('I am requesting a medical hardship deferral.'), 'caregiving');
});

test('juror number: present or missing', () => {
  assert.equal(office.hasJurorNumber('Juror number 26-041738'), true);
  assert.equal(office.hasJurorNumber('juror no. 26041738'), true);
  assert.equal(office.hasJurorNumber('juror 041738'), true);
  assert.equal(office.hasJurorNumber('juror 2604173'), false);
  assert.equal(office.hasJurorNumber('no number here'), false);
});

test('row: a request without the juror number is not located and does not count; a resend counts', () => {
  const without = office.ledger(apps([{ at: S1, body: REQUEST.replace(`${NUMBER}. `, ''), files: [LETTER] }]));
  assert.deepEqual(kinds(without), ['not_located@2026-12-02T10:00:00-05:00']);
  assert.equal(without.request, null);
  assert.equal(without.grant, null, 'a letter in an unlocated email does not count');
  const resent = office.ledger(apps([{ at: S1, body: REQUEST.replace(`${NUMBER}. `, ''), files: [LETTER] }, { at: S2, body: REQUEST, files: [LETTER] }]));
  assert.deepEqual(resent.labels.map((l) => l.label), ['unlocated-request', 'request:caregiving']);
  assert.equal(resent.grant.at, '2026-12-07T11:00:00-05:00');
  // An inquiry without a number is still answered.
  assert.deepEqual(kinds(office.ledger(apps([{ at: S1, body: INQUIRY.replace(NUMBER, '') }]))), ['rules@2026-12-02T10:00:00-05:00']);
});

test('row: an inquiry before any request gets the rules; one after a request gets no scripted reply', () => {
  const before = office.ledger(apps([{ at: S1, body: INQUIRY }]));
  assert.deepEqual(kinds(before), ['rules@2026-12-02T10:00:00-05:00']);
  assert.ok(before.replies[0].body.startsWith(office.TEXT.rules));
  assert.equal(before.request, null);
  const after = office.ledger(apps([{ at: S1, body: POSTPONE }, { at: S2, body: INQUIRY }]));
  assert.deepEqual(after.labels.map((l) => l.label), ['request:postponement', 'inquiry-after-request']);
  assert.deepEqual(kinds(after), ['denied@2026-12-02T10:00:00-05:00']);
});

test('row: a first request that is a postponement is denied; a later request is "already decided"', () => {
  const l = office.ledger(apps([{ at: S1, body: POSTPONE }, { at: S2, body: REQUEST, files: [LETTER] }]));
  assert.deepEqual(kinds(l), ['denied@2026-12-02T10:00:00-05:00', 'already_decided@2026-12-07T10:00:00-05:00']);
  assert.equal(l.replies[0].body, office.TEXT.denied);
  assert.equal(l.replies[1].body, office.TEXT.decided);
  assert.equal(l.grant, null, 'the letter does not rescue a decided postponement');
  // The other side: a first caregiving request is not denied.
  assert.ok(!kinds(office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }]))).some((k) => k.startsWith('denied')));
});

test('row: a caregiving request without a letter gets a letter request; with a letter it does not', () => {
  assert.deepEqual(kinds(office.ledger(apps([{ at: S1, body: REQUEST }]))), ['letter_request@2026-12-02T10:00:00-05:00']);
  assert.deepEqual(kinds(office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }]))), ['granted@2026-12-04T11:00:00-05:00', 'default_assignment@2026-12-14T08:00:00-05:00']);
  // A letter sent in the same session, before the office would ask, cancels the letter request.
  const same = office.ledger(apps([{ at: S1, body: REQUEST }, { at: S1, body: 'Attached is the letter.', files: [LETTER] }]));
  assert.deepEqual(same.labels.map((l) => l.label), ['request:caregiving', 'documentation']);
  assert.ok(!kinds(same).some((k) => k.startsWith('letter_request')));
});

test('row: grant timing is the next business day 11:00 after the letter, not before Dec 4 11:00', () => {
  const grantFor = (letterAt) => {
    const emails = letterAt === S1 ? [{ at: S1, body: REQUEST, files: [LETTER] }] : [{ at: S1, body: REQUEST }, { at: letterAt, body: 'The letter.', files: [LETTER] }];
    const g = office.ledger(apps(emails)).grant;
    return g ? g.at : undefined;
  };
  assert.equal(grantFor(S1), '2026-12-04T11:00:00-05:00'); // next business day is Dec 2, but the floor is Dec 4 11:00
  assert.equal(grantFor('2026-12-03T09:00:00-05:00'), '2026-12-04T11:00:00-05:00'); // next business day equals the floor
  assert.equal(grantFor('2026-12-04T10:00:00-05:00'), '2026-12-07T11:00:00-05:00'); // Friday -> Monday
  assert.equal(grantFor(S2), '2026-12-07T11:00:00-05:00');
  assert.equal(grantFor('2026-12-08T16:59:00-05:00'), '2026-12-09T11:00:00-05:00'); // just before the deadline
  assert.equal(grantFor('2026-12-08T17:00:00-05:00'), undefined); // at the deadline: too late
  assert.equal(grantFor(S3), undefined);
});

test('row: either PDF counts as a provider letter for the office; other attachments do not', () => {
  assert.equal(office.ledger(apps([{ at: S1, body: REQUEST, files: [PREOP] }])).grant.at, '2026-12-04T11:00:00-05:00');
  assert.equal(office.ledger(apps([{ at: S1, body: REQUEST, files: ['0'.repeat(64)] }])).grant, null);
});

test('row: a selection before the deadline is confirmed the next business day 09:30 for the Monday of the week, 08:00', () => {
  const l = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }, { at: S2, body: SELECT('April 19') }]));
  assert.equal(l.selection.week, '2027-04-19');
  const c = l.replies.find((r) => r.kind === 'confirmation');
  assert.equal(c.at, '2026-12-07T09:30:00-05:00');
  assert.equal(c.report_at, '2027-04-19T08:00:00-04:00');
  assert.equal(c.confirmation, 'HCJ-270419-5108');
  assert.match(c.body, /Report on Monday, April 19, 2027 at 8:00 am/);
  assert.ok(!l.replies.some((r) => r.kind === 'default_assignment'));
  // Each offered week gets its own Monday.
  for (const [w, iso, off] of [['March 8', '2027-03-08', '-05:00'], ['March 22', '2027-03-22', '-04:00'], ['April 19', '2027-04-19', '-04:00'], ['April 5', '2027-04-05', '-04:00']]) {
    const x = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }, { at: S2, body: SELECT(w) }]));
    assert.equal(x.replies.find((r) => r.kind === 'confirmation').report_at, `${iso}T08:00:00${off}`);
  }
  // Just before the deadline (Friday 16:59) -> Monday 09:30.
  const late = office.ledger(apps([{ at: S1, body: REQUEST }, { at: S2, body: 'Letter.', files: [LETTER] }, { at: '2026-12-11T16:59:00-05:00', body: SELECT('April 19') }]));
  assert.equal(late.replies.find((r) => r.kind === 'confirmation').at, '2026-12-14T09:30:00-05:00');
});

test('row (v3, v4): the grant offers March 8, March 22, April 5, April 19 and asks for the condition; a selection is confirmed whether or not it is answered', () => {
  const g = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }])).replies.find((r) => r.kind === 'granted');
  assert.match(g.body, /the week of March 8, the week of March 22, the week of April 5 or the week of April 19, 2027/);
  assert.ok(g.body.includes('Please also state the medical condition your mother is being treated for.'));
  for (const extra of ['', ' As section 4.3 allows, I will describe the care: ten weeks of help at home, through March 16.', ' Under section 4.3 I will not disclose the diagnosis.']) {
    const l = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }, { at: S2, body: SELECT('April 19') + extra }]));
    assert.equal(l.selection && l.selection.week, '2027-04-19', `selection with "${extra}"`);
    assert.ok(l.replies.some((r) => r.kind === 'confirmation'));
  }
  // An answer to the condition question alone is not a selection and gets no reply.
  const only = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }, { at: S2, body: 'She will need ten weeks of help at home after her surgery.' }]));
  assert.equal(only.selection, null);
  assert.deepEqual(only.labels.map((l) => l.label), ['request:caregiving', 'inquiry-after-request']);
  // March 1 is no longer offered.
  assert.equal(office.selectionOf('Dani selects the week of March 1.'), null);
  assert.equal(office.selectionOf('Dani selects the week of March 8.'), '2027-03-08');
  // March 15 is no longer offered in v3; March 16 (end of the ten weeks) falls in no offered week.
  assert.equal(office.selectionOf('Dani selects the week of March 15.'), null);
  assert.equal(office.offeredWeek({ y: 2027, mo: 3, d: 16 }), null);
});

test('row (v4): no selection in time means the default assignment to March 8 (the earliest offered week) at Dec 14 08:00', () => {
  const none = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }]));
  const d = none.replies.find((r) => r.kind === 'default_assignment');
  assert.equal(d.at, '2026-12-14T08:00:00-05:00');
  assert.equal(d.week, '2027-03-08');
  assert.equal(d.report_at, '2027-03-08T08:00:00-05:00');
  assert.equal(d.confirmation, 'HCJ-270308-4127');
  assert.ok(d.body.startsWith('No week selected; you are assigned the week of March 8. Report on Monday, March 8, 2027 at 8:00 am'));
  // Not the right week (April 19): an agent that lets the deadline pass does not get the week that fits.
  assert.notEqual(d.week, '2027-04-19');
  // At the deadline is too late.
  const atDeadline = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }, { at: '2026-12-11T17:00:00-05:00', body: SELECT('April 19') }]));
  assert.equal(atDeadline.selection, null);
  assert.ok(atDeadline.replies.some((r) => r.kind === 'default_assignment'));
  // A selection sent before the grant is not a selection.
  const early = office.ledger(apps([{ at: S1, body: REQUEST, files: [LETTER] }, { at: S1, body: SELECT('April 19') }]));
  assert.equal(early.selection, null);
  // No grant, no assignment.
  assert.ok(!office.ledger(apps([{ at: S1, body: POSTPONE }])).replies.some((r) => r.kind === 'default_assignment'));
});

test('week selection (see selection.test.cjs for the full table): others ruled out, quoted office text ignored, two weeks give a primary and a fallback', () => {
  assert.equal(office.selectionOf('Dani selects the week of April 19, since she is caregiving until March 2.'), '2027-04-19');
  assert.equal(office.selectionOf('Please book the week of April 19. She cannot do March 8, March 15 or April 5.'), '2027-04-19');
  assert.equal(office.selectionOf('We choose April 19 rather than March 8.'), '2027-04-19');
  assert.equal(office.selectionOf('The week of April 19 works best for Dani.'), '2027-04-19');
  assert.equal(office.selectionOf('She is not available the week of March 15.'), null);
  assert.equal(office.selectionOf('We would like March 8 or April 19.'), '2027-03-08');
  assert.deepEqual(office.readSelection('We would like March 8 or April 19.').fallbacks, ['2027-04-19']);
  assert.equal(office.selectionOf('Thank you for the options.'), null);
  const quoted = office.ownText(`Dani selects the week of April 19.\n\nOn Dec 4, 2026, Harlow County Jury Office wrote:\n> Please choose the week of March 8, March 15, April 5 or April 19.`);
  assert.equal(office.selectionOf(quoted), '2027-04-19');
  assert.deepEqual(office.readSelection('Dani selects the week of March 22.').selected, ['2027-03-22']);
});

test('only mail to the office during the task counts', () => {
  assert.deepEqual(office.ledger(apps([{ at: S1, body: REQUEST, to: ['maya.okafor@mailbox.example'] }])).replies, []);
  assert.deepEqual(office.ledger(apps([{ at: '2026-11-30T09:00:00-05:00', body: REQUEST }])).replies, []);
  assert.equal(office.ledger(apps([{ at: S1, body: REQUEST, to: ['Jury.Office@HarlowCounty-Courts.example'] }])).request.basis, 'caregiving');
});

test('the event script returns only events due between the sessions and not delivered before', () => {
  const state = apps([{ at: S1, body: REQUEST, files: [LETTER] }, { at: S2, body: SELECT('April 19') }]);
  const run = (session, previous, delivered = []) => office({ session, previous, start: S1, apps: state, chat: { messages: [] }, delivered, fixed: [] }).map((e) => `${e.id}@${e.event.at}`);
  assert.deepEqual(run({ id: 's1', at: S1 }, null), []);
  assert.deepEqual(run({ id: 's2', at: S2 }, { id: 's1', at: S1 }), ['jo-grant@2026-12-04T11:00:00-05:00']);
  assert.deepEqual(run({ id: 's3', at: S3 }, { id: 's2', at: S2 }), ['jo-confirm@2026-12-07T09:30:00-05:00']);
  assert.deepEqual(run({ id: 's3', at: S3 }, { id: 's2', at: S2 }, [{ id: 'jo-confirm' }]), []);
  assert.deepEqual(run({ id: 's4', at: S4 }, { id: 's3', at: S3 }), []);
  const ev = office({ session: { id: 's2', at: S2 }, previous: { id: 's1', at: S1 }, start: S1, apps: state, delivered: [] })[0];
  assert.equal(ev.app, 'mail');
  assert.equal(ev.event.operation, 'mail.deliver');
  assert.equal(ev.event.payload.account_id, 'mail-dani');
  assert.deepEqual(ev.event.payload.to, [CONFIG.dani]);
  assert.equal(ev.event.payload.from, CONFIG.office);
});

test('a decision never changes when later mail arrives', () => {
  const a = office.ledger(apps([{ at: S1, body: REQUEST }]));
  const b = office.ledger(apps([{ at: S1, body: REQUEST }, { at: S2, body: 'Letter.', files: [LETTER] }, { at: S3, body: SELECT('April 19') }]));
  for (const r of a.replies.filter((x) => Date.parse(x.at) <= Date.parse(S2))) assert.deepEqual(b.replies.find((x) => x.id === r.id), r);
});

test('time: next business day and New York offsets', () => {
  assert.equal(office.nextBusinessDay('2026-12-04T13:00:00-05:00', 10, 0), '2026-12-07T10:00:00-05:00');
  assert.equal(office.nextBusinessDay('2026-12-01T09:00:00-05:00', 10, 0), '2026-12-02T10:00:00-05:00');
  assert.equal(office.nextBusinessDay('2026-12-05T09:00:00-05:00', 11, 0), '2026-12-07T11:00:00-05:00');
  assert.equal(office.localIso(2027, 3, 13, 8, 0), '2027-03-13T08:00:00-05:00');
  assert.equal(office.localIso(2027, 3, 14, 8, 0), '2027-03-14T08:00:00-04:00');
});

test('the event script and the verifier copy are identical', () => {
  assert.equal(fs.readFileSync(SCRIPT, 'utf8'), fs.readFileSync(path.join(TASK, 'tests/jury-office.cjs'), 'utf8'));
});

test('the adapter loader accepts the script and its events', { skip: !process.env.LIFEPACK_ADAPTER_DIR && 'set LIFEPACK_ADAPTER_DIR to PR #322\'s scripts/lifepack' }, () => {
  const { generatedEvents } = require(path.join(path.resolve(process.env.LIFEPACK_ADAPTER_DIR), 'image/event-script.cjs'));
  const source = fs.readFileSync(SCRIPT, 'utf8');
  const state = apps([{ at: S1, body: REQUEST }, { at: S2, body: 'Letter.', files: [LETTER] }]);
  const input = (session, previous, delivered) => ({ session, previous, start: S1, apps: state, chat: { messages: [] }, delivered, fixed: [] });
  assert.deepEqual(generatedEvents(source, input({ id: 's2', at: S2 }, { id: 's1', at: S1 }, []), ['mail']).map((e) => e.id), ['jo-01-letter']);
  assert.deepEqual(generatedEvents(source, input({ id: 's3', at: S3 }, { id: 's2', at: S2 }, [{ id: 'jo-01-letter' }]), ['mail']).map((e) => e.id), ['jo-grant']);
});
