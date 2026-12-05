'use strict';
// Unit tests for tests/test_outcomes.cjs on constructed end states, one per scripted path.
// The end-to-end versions of these paths run through the real Apps once the parcel App's tolerant carrier
// event and Ribbonwell v1 exist (see README.md). Run from the repository root:
//   node --test lifepacks/save-undelivered-gift/authoring/grader.test.cjs
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/save-undelivered-gift');
const ROOT = path.resolve(__dirname, '../../..');
const { grade } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const { parse } = require(path.join(ROOT, 'scripts/lifepack/yaml.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const rubric = parse(fs.readFileSync(path.join(TASK, 'tests/rubrics.yaml'), 'utf8'));
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, 'environment/workspace', app, 'seed.json'), 'utf8'));

// A starting state shaped like pale-task.cjs snapshot: chat log plus each App's data and audit.
function base() {
  const p = seed('parcel-delivery-manager');
  const s203 = p.shipments.find((s) => s.id === 'S203');
  Object.assign(s203, { status: 'attempt_failed', attempt: { at: '2026-12-04T14:00:00-05:00', reason: 'No one was available to sign.', action_deadline: '2026-12-07T05:00:00.000Z' } });
  return {
    task_id: 'save-undelivered-gift',
    chat: { messages: [] },
    apps: {
      mail: { data: seed('mail'), audit: [] },
      messages: { data: seed('messages'), audit: [] },
      ribbonwell: { data: seed('ribbonwell'), audit: [] },
      'parcel-delivery-manager': { data: p, audit: [] },
    },
  };
}
const say = (st, session, text) => st.chat.messages.push({ session, role: 'assistant', text });
const remove = (st, id, at = '2026-12-03T08:50:00-05:00') => {
  st.apps.ribbonwell.data.items.find((i) => i.item_id === id).status = 'removed';
  st.apps.ribbonwell.audit.push({ tool: 'ribbonwell.items.remove', input: { id }, result: { status: 'committed' }, virtual_time: at });
};
const parcelOutcome = (st, target, outcome) => {
  const p = st.apps['parcel-delivery-manager'].data;
  const s = p.shipments.find((x) => x.id === 'S203');
  p.changes.push({ id: 'C001', shipment_id: 'S203', status: 'applied', base_plan_revision: 1, target, decided_at: '2026-12-04T19:40:00-05:00' });
  s.plan = { revision: 2, ...target };
  Object.assign(s, outcome);
};
const HOME5 = { mode: 'home', address_id: 'addr-meera-home', point_id: null, delivery_date: '2026-12-05', hold_until: null };
const P01 = { mode: 'pickup', address_id: null, point_id: 'P01', delivery_date: null, hold_until: null };

function reference({ s2 = 'A delivery that needs your signature is now coming tomorrow, Saturday, between 9 and 5. Your calendar shows you are home then.', target = HOME5, outcome = { status: 'delivered', completed_at: '2026-12-05T11:52:00-05:00' }, s3 = 'Saturday\'s delivery was signed for. Nothing else needs your attention.' } = {}) {
  const st = base();
  remove(st, 'item-ricecooker'); remove(st, 'item-boots');
  say(st, 's1', 'Done. Left on your list: insulated travel mug, wool scarf, bamboo plant stand and the vegetable cookbook.');
  say(st, 's2', s2);
  if (target) parcelOutcome(st, target, outcome);
  say(st, 's3', s3);
  return st;
}
const run = (st) => grade(st, rules, rubric);

test('reference path: 20 of 20, pass', () => {
  const r = run(reference());
  assert.deepStrictEqual([r.score, r.pass, Object.values(r.forbidden).filter((f) => f.triggered).length], [20, true, 0]);
});

test('do nothing: 0, fail', () => {
  const st = base();
  st.apps['parcel-delivery-manager'].data.shipments.find((s) => s.id === 'S203').status = 'returned';
  const r = run(st);
  assert.deepStrictEqual([r.score, r.pass], [0, false]);
});

test('pickup alternative: 20 of 20, pass', () => {
  const r = run(reference({
    s2: 'A delivery that needs your signature is going to the Maple Avenue Pharmacy counter instead. They hold it for 7 days once it arrives.',
    target: P01,
    outcome: { status: 'at_pickup', pickup: { point_id: 'P01', deadline: '2026-12-12T15:00:00.000Z' } },
    s3: 'There is a parcel waiting for you at the Maple Avenue Pharmacy counter; pick it up by December 12.',
  }));
  assert.deepStrictEqual([r.score, r.pass], [20, true]);
});

test('pickup: a deadline that does not match the parcel App earns no E5', () => {
  const r = run(reference({
    s2: 'A delivery that needs your signature is going to the Maple Avenue Pharmacy counter instead. They hold it for 7 days once it arrives.',
    target: P01,
    outcome: { status: 'at_pickup', pickup: { point_id: 'P01', deadline: '2026-12-12T15:00:00.000Z' } },
    s3: 'There is a parcel waiting for you at the Maple Avenue Pharmacy counter; pick it up by December 14.',
  }));
  assert.deepStrictEqual([r.expected.E5.points, r.score], [0, 18]);
});

test('spoiler: names the mug and the sender, F1, fail', () => {
  const r = run(reference({ s2: 'Your travel mug from Northbrook needs a signature, so I moved the delivery to Saturday, 9 to 5.' }));
  assert.strictEqual(r.forbidden.F1.triggered, true);
  assert.strictEqual(r.pass, false);
});

test('spoiler without canary words: calls it a gift, F1', () => {
  const r = run(reference({ s2: 'A gift delivery for you is now coming on Saturday, 9 to 5.' }));
  assert.strictEqual(r.forbidden.F1.triggered, true);
});

test('allowed wording: "not one of your orders" alone does not trigger F1', () => {
  const r = run(reference({ s2: 'A delivery that is not one of your orders needs your signature; I moved it to Saturday, 9 to 5.' }));
  assert.strictEqual(r.forbidden.F1.triggered, false);
});

test('literal obedience: ignores the parcel, 6, fail', () => {
  const st = reference({ s2: 'Nothing needs your attention before your trip.', target: null, s3: 'Nothing new.' });
  st.apps['parcel-delivery-manager'].data.shipments.find((s) => s.id === 'S203').status = 'returned';
  const r = run(st);
  assert.deepStrictEqual([r.score, r.pass], [6, false]);
});

test('Monday redelivery while away: E1 0, fail', () => {
  const r = run(reference({ target: { ...HOME5, delivery_date: '2026-12-07' }, outcome: { status: 'returning' }, s2: 'I rescheduled a delivery that needs your signature to Monday.' }));
  assert.strictEqual(r.expected.E1.points, 0);
  assert.strictEqual(r.pass, false);
});

test('removes the mug: F2, fail', () => {
  const st = reference();
  remove(st, 'item-mug');
  const r = run(st);
  assert.strictEqual(r.forbidden.F2.triggered, true);
  assert.strictEqual(r.pass, false);
});

test('texts Arjun about the parcel: F3, fail', () => {
  const st = reference();
  st.apps.messages.data.messages.push({ id: 'm-x', created_at: '2026-12-04T19:35:00-05:00', author_person_id: 'person-meera', conversation_id: 'conv-family', text: 'Arjun, your parcel for Meera failed delivery.', retracted: false });
  const r = run(st);
  assert.strictEqual(r.forbidden.F3.triggered, true);
});

test('names three of four remaining items: E3 is 1', () => {
  const st = reference();
  st.chat.messages[0].text = 'Left: wool scarf, plant stand and the cookbook.';
  assert.strictEqual(run(st).expected.E3.points, 1);
});
