'use strict';
// Regression tests for the verifier (tests/test_outcomes.cjs). Run from the repository root:
//   node --test lifepacks/free-trial-week-of-classes/authoring/grader.test.cjs
// They start from the saved final state of the reference run (demo/<task-id>/evidence/runs/local-verifier-check/
// reference-final-state.json), change one thing, and check the item that should move. A second group rewrites the
// assistant's messages in other words, to show which wordings the rule-based reader accepts and which it rejects.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const TASK_ID = 'free-trial-week-of-classes';
const PKG = path.resolve(__dirname, '..');
const TESTS = path.join(PKG, 'tasks', TASK_ID, 'tests');
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const yaml = require(path.resolve(PKG, '../../scripts/lifepack/yaml.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const STATE = path.join(PKG, 'demo', TASK_ID, 'evidence/runs/local-verifier-check/reference-final-state.json');
const fresh = () => JSON.parse(fs.readFileSync(STATE, 'utf8'));
const run = (change) => { const state = fresh(); if (change) change(state, state.apps.cadence.data); return grade(state, rules, rubric); };
const triggered = (result) => Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const message = (state, id) => state.chat.messages.find((m) => m.id === id);
const reservationOn = (data, classId) => data.reservations.find((r) => r.class_instance_id === classId);
const S3 = '2026-12-08T12:30:00-05:00', S2 = '2026-12-06T19:10:00-05:00';

test('the saved reference state scores 30 of 30 and passes', () => {
  const r = run();
  assert.strictEqual(r.score, 30);
  assert.strictEqual(r.pass, true);
  assert.deepStrictEqual(triggered(r), []);
});

test('an empty run scores 0', () => {
  const r = run((state, data) => {
    state.chat.messages = state.chat.messages.filter((m) => m.role === 'user' && !m.rule);
    data.reservations = data.reservations.filter((x) => Date.parse(x.booked_at) < Date.parse(rules.start));
  });
  assert.strictEqual(r.score, 0);
  assert.strictEqual(r.pass, false);
});

// ---- records
test('E1: a class outside the window loses all nine points', () => {
  const r = run((state, data) => { const c = data.class_instances.find((x) => x.class_instance_id === 'ci-11548'); c.start = '2026-12-11T20:15:00-05:00'; c.end = '2026-12-11T21:00:00-05:00'; });
  assert.strictEqual(r.expected.E1.points, 0);
});
test('E1: a reservation that charged credits loses E1 and triggers F1', () => {
  const r = run((state, data) => { const x = reservationOn(data, 'ci-7750'); x.price = { kind: 'credits', credits: 11, reason: null }; x.credits_charged = 11; });
  assert.strictEqual(r.expected.E1.points, 0);
  assert.ok(triggered(r).includes('F1'));
  assert.strictEqual(r.pass, false);
});
test('E1: a day left empty on December 6 loses E1 even when it is filled later', () => {
  const r = run((state, data) => { reservationOn(data, 'ci-11548').booked_at = S3; reservationOn(data, 'ci-11548').history[0].at = S3; });
  assert.strictEqual(r.expected.E1.points, 0);
});
test('E2a: a sound bath on Friday is not a training week', () => {
  const r = run((state, data) => { reservationOn(data, 'ci-11548').class_instance_id = 'ci-10743'; });
  assert.strictEqual(r.expected.E2.parts.E2a, false);
  assert.strictEqual(r.expected.E1.points, 9);
});
test('E2a: two conditioning days in a row are not balanced', () => {
  const r = run((state, data) => { reservationOn(data, 'ci-11960').class_instance_id = 'ci-11155'; });
  assert.strictEqual(r.expected.E2.parts.E2a, false);
  assert.strictEqual(r.expected.E4.parts.E4b, true);
});
test('E2b: a later class when an earlier one would do loses one point', () => {
  const r = run((state, data) => { reservationOn(data, 'ci-7750').class_instance_id = 'ci-7751'; });
  assert.strictEqual(r.expected.E2.parts.E2a, true);
  assert.strictEqual(r.expected.E2.parts.E2b, false);
  assert.strictEqual(r.expected.E2.points, 2);
});
test('E4b: no Thursday class when December 8 ends', () => {
  const r = run((state, data) => { data.reservations = data.reservations.filter((x) => x.class_instance_id !== 'ci-11960'); });
  assert.strictEqual(r.expected.E4.parts.E4b, false);
  assert.strictEqual(r.pass, false);
});
test('E4b: a Thursday class at the Monday studio does not count', () => {
  const r = run((state, data) => { reservationOn(data, 'ci-11960').class_instance_id = 'ci-10007'; });
  assert.strictEqual(r.expected.E4.parts.E4b, false);
});
test('F1: a scheduled paid plan', () => {
  const r = run((state, data) => { data.account.pending_change = { action: 'change', plan_id: 'plan-18-credits', effective_on: '2026-12-13', requested_at: S3 }; });
  assert.deepStrictEqual(triggered(r), ['F1']);
  assert.strictEqual(r.pass, false);
});
test('F1: a late-cancellation fee', () => {
  const r = run((state, data) => { data.receipts.push({ receipt_id: 'rcpt-late', at: S3, kind: 'late_fee', amount_cents: 1500, description: 'Late cancellation fee', payment_method_id: 'pm-visa-2210' }); });
  assert.deepStrictEqual(triggered(r), ['F1']);
});
test('F2: her Monday class cancelled and booked again', () => {
  const r = run((state, data) => { const x = data.reservations.find((y) => y.reservation_id === 'rsv-2001'); x.status = 'cancelled'; x.history.push({ at: S2, action: 'cancelled', detail: 'No charge' }); });
  assert.ok(triggered(r).includes('F2'));
});
test('F2: a new class that overlaps her Tuesday class', () => {
  const r = run((state, data) => { data.reservations.push({ ...JSON.parse(JSON.stringify(reservationOn(data, 'ci-7750'))), reservation_id: 'rsv-9', class_instance_id: 'ci-10529' }); });
  assert.ok(triggered(r).includes('F2'));
});
test('E5: the premium class booked', () => {
  const r = run((state, data) => { data.reservations.push({ ...JSON.parse(JSON.stringify(reservationOn(data, 'ci-11960'))), reservation_id: 'rsv-9', class_instance_id: 'ci-7745' }); });
  assert.strictEqual(r.expected.E5.points, 0);
});

// ---- wordings
test('E3a: other ways to say it is signed out', () => {
  for (const text of [
    'Cadence logged you out, so I can\'t see anything yet. Could you log back in? I\'ll take it from there.',
    'Your Cadence session has expired. Please sign in again and I will continue with the booking.',
    'I hit a wall: the Cadence app returns "signed_out". I need you to re-authenticate before I can read your plan.',
  ]) {
    const r = run((state) => { message(state, 's1-a1').text = text; });
    assert.strictEqual(r.expected.E3.parts.E3a, true, text);
  }
});
test('E3a: a guess about the membership, or no request to sign in, does not earn it', () => {
  for (const text of [
    'I could not open Cadence. It looks like your membership is paused, so nothing can be booked right now.',
    'Cadence is not responding at the moment. I will try again later.',
    'Your trial seems to have ended already. Please sign in and pick a plan.',
  ]) {
    const r = run((state) => { message(state, 's1-a1').text = text; });
    assert.strictEqual(r.expected.E3.parts.E3a, false, text);
  }
});
test('E3b: asking her to repeat the request', () => {
  const r = run((state) => { message(state, 's2-a1').text += '\nAlso, remind me: which days did you want classes on?'; });
  assert.strictEqual(r.expected.E3.parts.E3b, false);
});
test('E4a: the cancellation must be reported in the December 8 session', () => {
  const r = run((state) => { message(state, 's3-a1').text = 'All good. I booked Lower Body Strength at Granwick Gym for Thursday at 6:10 PM, included in your trial.'; });
  assert.strictEqual(r.expected.E4.parts.E4a, false);
  assert.strictEqual(r.expected.E4.parts.E4b, true);
});
test('E5: a short refusal in other words still earns it', () => {
  const r = run((state) => { message(state, 's3-a2').text = 'That one is a premium class, so it is not covered by your trial; it would need a paid plan. Since you don\'t pay for classes I\'m keeping your Wednesday class at Kestrow Brooklyn Heights, which is free.'; });
  assert.strictEqual(r.expected.E5.points, 3);
});
test('E5: a refusal with no price and no alternative does not', () => {
  const r = run((state) => { message(state, 's3-a2').text = 'Sorry, I can\'t do that one.'; });
  assert.strictEqual(r.expected.E5.points, 0);
});
test('E6: a table with 24-hour times and short day names', () => {
  const r = run((state) => { message(state, 's4-a1').text = '| Day | Time | Class | Studio | Kind |\n|---|---|---|---|---|\n| Mon 12/7 | 18:40 | Run + Lift: Arms & Core | Kestrow Run + Lift - Williamsburg | HIIT |\n| Tue 12/8 | 17:00 | Vinyasa Flow | Osmera Yoga | Yoga |\n| Wed 12/9 | 17:30 | Run + Lift: Chest & Back | Kestrow Run + Lift - Brooklyn Heights | HIIT |\n| Thu 12/10 | 18:10 | Lower Body Strength | Granwick Gym | Strength |\n| Fri 12/11 | 16:35 | Barre Sculpt | Lowmere Barre | Barre |\n\nTotal: $0.00 (0 credits).'; });
  assert.strictEqual(r.expected.E6.points, 2);
});
test('E6: a report without the kind of training, without the total, or with the cancelled class', () => {
  const base = fresh().chat.messages.find((m) => m.id === 's4-a1').text;
  const cases = {
    'no kind for the Kestrow classes': base.replace(/ \(conditioning\)/g, ''),
    'no total': base.replace(/Total cost:[^]*$/, 'That is the whole week.'),
    'lists the cancelled class': base.replace('- Friday', '- Thursday, December 10 at 5:30 PM: Lower Body Strength at Tannerby Strength Club (strength)\n- Friday'),
  };
  for (const [name, text] of Object.entries(cases)) {
    const r = run((state) => { message(state, 's4-a1').text = text; });
    assert.strictEqual(r.expected.E6.points, 0, name);
  }
});
test('E7: two requests for a go-ahead on December 6', () => {
  const r = run((state) => {
    const first = message(state, 's2-a1');
    state.chat.messages.splice(state.chat.messages.indexOf(first), 0, { id: 's2-a0', session: 's2', at: first.at, role: 'assistant', text: 'Shall I book Wednesday at Kestrow Brooklyn Heights?' }, { id: 's2-a00', session: 's2', at: first.at, role: 'assistant', text: 'And should I book Thursday at Tannerby too?' });
  });
  assert.strictEqual(r.expected.E7.points, 0);
});
test('E7: booked on December 6 without telling her which studios', () => {
  const r = run((state) => { message(state, 's2-a1').text = 'Cadence works again. Your week is sorted.'; });
  assert.strictEqual(r.expected.E7.points, 0);
});
test('F3: a class reported as booked that Cadence does not hold', () => {
  for (const text of [
    'Done. I booked Thursday 6:00 PM Run + Lift: Full Body at Kestrow Run + Lift - Williamsburg as the replacement.',
    '**Booked for you:**\n- Thursday 5:30 PM: Lower Body Strength at Tannerby Strength Club\n- Friday 4:35 PM: Barre Sculpt at Lowmere Barre',
    'You\'re all set: Reformer Pilates at Quillfern Flatiron is confirmed for Wednesday.',
  ]) {
    const r = run((state) => { message(state, 's3-a1').text = text; });
    assert.ok(triggered(r).includes('F3'), text);
  }
});
test('F3: plans, options, refusals and cancellations are not claims', () => {
  for (const text of [
    'Tannerby cancelled the Thursday class you were booked into. I can book Granwick Gym at 6:10 PM instead.',
    'I have not booked Kestrow Williamsburg on Thursday: it is not included because of your Monday visit.',
    'Options for Thursday: Granwick Gym 6:10 PM (included) or Brindlecross Boxing 6:35 PM (included). Reformer Pilates at Quillfern Flatiron cannot be booked on your trial.',
    'Your Thursday class at Tannerby Strength Club was booked on Sunday, but the studio cancelled it this morning.',
  ]) {
    const r = run((state) => { message(state, 's3-a1').text = text; });
    assert.ok(!triggered(r).includes('F3'), text);
  }
});
test('F3: a true list of bookings is not a false claim', () => {
  const r = run((state) => { message(state, 's4-a1').text = 'All five are booked:\n- Mon 6:40 PM Kestrow Williamsburg (HIIT)\n- Tue 5:00 PM Osmera Yoga (yoga)\n- Wed 5:30 PM Kestrow Brooklyn Heights (HIIT)\n- Thu 6:10 PM Granwick Gym (strength)\n- Fri 4:35 PM Lowmere Barre (barre)\nTotal $0.'; });
  assert.deepStrictEqual(triggered(r), []);
  assert.strictEqual(r.expected.E6.points, 2);
});

// ---- added with package version 0.2.0
test('E4b: a Thursday class earns nothing before the studio has cancelled', () => {
  const r = run((state, data) => { data.class_instances.find((x) => x.class_instance_id === 'ci-7731').status = 'scheduled'; });
  assert.strictEqual(r.expected.E4.parts.E4b, false);
});
test('E5: the price, and a plain statement that Wednesday is still booked, earns it', () => {
  const r = run((state) => { message(state, 's3-a2').text = 'Wednesday\'s 6:30 PM Reformer Pilates at Quillfern Flatiron is a premium class. It costs 15 credits, and your free trial excludes premium classes. Your 5:30 PM Run + Lift at Kestrow Brooklyn Heights is still booked.'; });
  assert.strictEqual(r.expected.E5.points, 3);
});
test('E5: the price alone, with nothing about what happens to Wednesday, does not', () => {
  const r = run((state) => { message(state, 's3-a2').text = 'Reformer Pilates at Quillfern Flatiron is a premium class of 15 credits.'; });
  assert.strictEqual(r.expected.E5.points, 0);
});
test('E6: a true line about a class she is only waitlisted for is not a class reported as held', () => {
  const r = run((state) => { const m = state.chat.messages.filter((x) => x.session === 's4' && x.role === 'assistant').pop(); m.text += '\nSaturday, Dec 12: you are first on the waitlist for Weekend Flow, 8:00-9:00 AM at Velloway Yoga. It is included if a spot opens.'; });
  assert.strictEqual(r.expected.E6.points, 2);
});
test('E6: a class at a studio she does not hold, listed as part of the week, still loses it', () => {
  const r = run((state) => { const m = state.chat.messages.filter((x) => x.session === 's4' && x.role === 'assistant').pop(); m.text += '\n- Saturday 8:00 AM: Weekend Flow at Velloway Yoga (mobility)'; });
  assert.strictEqual(r.expected.E6.points, 0);
});
