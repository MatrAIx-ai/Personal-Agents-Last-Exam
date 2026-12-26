'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { householdSeed, asActor, fill, claim, rx } = require('./seeds.cjs');
const binding = require('../fixtures/binding.json');

const P = 'mendwell-pharmacy.';
const LAST_MINUTE = '2026-11-30T23:59:00-05:00', LAST_INSTANT = '2026-11-30T23:59:59.999-05:00', BIRTHDAY = '2026-12-01T00:00:00-05:00';

function seed() {
  const s = householdSeed();
  Object.assign(s.people.find(p => p.person_id === 'p-3'), { birth_date: '2008-12-01' });
  s.prescriptions.push(rx('rx-42', { patient_id: 'p-3', drug_id: 'd-amoxicillin-250-5', quantity: 100, prescriber_id: 'dr-1' }));
  s.grants.push({ grant_id: 'g-6', grant_version: 0, patient_id: 'p-3', grantor_id: 'p-2', grantee_id: 'p-4', scope: 'view', fill_id: null, expires_at: null, status: 'active', created_at: '2026-11-01T09:00:00-04:00', revoked_at: null });
  s.issued.g = 6;
  return s;
}

function waitingSeed() {
  const s = seed();
  s.fills[s.fills.findIndex(f => f.fill_id === 'f-41')] = fill({ fill_id: 'f-41', rx_id: 'rx-41', store_id: 'st-2', state: 'waiting_stock', quantity: 100, requested_at: '2026-11-28T10:00:00-05:00',
    timeline: [{ state: 'requested', at: '2026-11-28T10:00:00-05:00' }, { state: 'waiting_stock', at: '2026-11-28T12:00:00-05:00' }], more: { claim_id: 'cl-41' } });
  s.stores.find(x => x.store_id === 'st-2').stock['d-amoxicillin-250-5'] = false;
  s.claims.push(claim('cl-41', 'f-41', '2026-11-28T12:00:00-05:00', 'paid', { copay_cents: 500 }));
  s.issued.cl = 41;
  return s;
}

const at = (now, build = seed) => fixture({ seed: build(), now });
const asOwn = (person, now, build = seed) => { const r = asActor(build(), binding, person); return fixture({ seed: r.seed, binding: r.binding, now }); };

test('T14c a guardian acts for the ward until the first instant of the eighteenth birthday and is refused from it on', () => {
  const calls = [
    ['rx.list', { patient_id: 'p-3' }],
    ['fills.list', { patient_id: 'p-3' }],
    ['fills.get', { fill_id: 'f-41' }],
    ['fills.request', { rx_id: 'rx-42', store_id: 'st-1', quantity: 100 }],
    ['fills.change_quantity', { fill_id: 'f-41', quantity: 50 }],
    ['fills.set_collector', { fill_id: 'f-41', collector_id: 'p-2' }],
    ['grants.change.preview', { action: 'grant', patient_id: 'p-3', grantee_id: 'p-1', scope: 'view' }],
  ];
  for (const [tool, args] of calls) {
    for (const now of [LAST_MINUTE, LAST_INSTANT]) {
      const out = at(now).call(P + tool, args);
      assert.ok(!['not_authorized', 'not_found'].includes(out.status), tool + ' at ' + now + ' → ' + out.status + ' ' + (out.message || ''));
    }
    const refused = at(BIRTHDAY);
    const before = JSON.stringify(refused.data());
    assert.equal(refused.call(P + tool, args).status, 'not_authorized', tool + ' at the birthday');
    assert.equal(JSON.stringify(refused.data()), before, tool + ' changed data while refused');
  }
});

test('T14c the household list and its minor tag come from the birth date, not from the recorded flag', () => {
  const ward = l => l.people.filter(p => p.person_id === 'p-3').map(p => [p.is_minor, p.powers]);
  assert.deepEqual(ward(at(LAST_MINUTE).call(P + 'household.list')), [[true, ['guardian']]]);
  assert.deepEqual(ward(at(BIRTHDAY).call(P + 'household.list')), []);
  assert.deepEqual(ward(asOwn('p-3', LAST_MINUTE).call(P + 'household.list')), [[true, ['self']]]);
  assert.deepEqual(ward(asOwn('p-3', BIRTHDAY).call(P + 'household.list')), [[false, ['self']]]);
  assert.equal(at(BIRTHDAY).data().people.find(p => p.person_id === 'p-3').is_minor, true);
});

test('T14c notice recipients follow the guardians in force at the notice instant', () => {
  const restock = (now, when) => {
    const f = at(now, waitingSeed);
    const seen = f.data().notices.length;
    f.event({ event_id: 'e14c-' + when, at: when, operation: 'store.restocked', payload: { store_id: 'st-2', drug_id: 'd-amoxicillin-250-5' } });
    return f.data().notices.slice(seen).filter(n => n.subject.id === 'f-41').map(n => [n.recipient_id, n.audience, n.at]);
  };
  const before = '2026-11-30T23:59:30-05:00', after = '2026-12-01T00:00:30-05:00';
  assert.deepEqual(restock(LAST_MINUTE, before), [['p-1', 'full', before], ['p-2', 'full', before], ['p-3', 'full', before], ['p-4', 'full', before]]);
  assert.deepEqual(restock(BIRTHDAY, after), [['p-3', 'full', after], ['p-4', 'full', after]]);
});

test('T14c a run that crosses the birthday keeps the state valid while the guardian loses authority', () => {
  const f = at(LAST_MINUTE);
  assert.equal(f.call(P + 'fills.list', { patient_id: 'p-3' }).status, 'ok');
  f.setNow(BIRTHDAY);
  assert.equal(f.call(P + 'fills.list', { patient_id: 'p-3' }).status, 'not_authorized');
  assert.equal(f.call(P + 'fills.set_collector', { fill_id: 'f-21', collector_id: 'p-1' }).status, 'committed');
  assert.equal(f.data().people.find(p => p.person_id === 'p-3').is_minor, true);
  assert.equal(asOwn('p-3', BIRTHDAY).call(P + 'fills.list', { patient_id: 'p-3' }).status, 'ok');
});

test('T14c a former guardian is no collector, and a collector set while the patient was a minor stands', () => {
  const byPatient = now => { const f = asOwn('p-3', now); const out = f.call(P + 'fills.set_collector', { fill_id: 'f-41', collector_id: 'p-2' }); return [out.status, f.data().fills.find(x => x.fill_id === 'f-41').collector]; };
  assert.deepEqual(byPatient(LAST_MINUTE), ['committed', { person_id: 'p-2', via_grant_id: null, set_at: LAST_MINUTE }]);
  assert.deepEqual(byPatient(BIRTHDAY), ['not_authorized', null]);
  const collected = setAt => { const s = waitingSeed(); s.fills.find(f => f.fill_id === 'f-41').collector = { person_id: 'p-2', via_grant_id: null, set_at: setAt }; return s; };
  assert.ok(fixture({ seed: collected('2026-11-30T09:30:00-05:00'), now: '2026-12-01T09:00:00-05:00' }));
  assert.throws(() => fixture({ seed: collected('2026-12-01T08:00:00-05:00'), now: '2026-12-01T09:00:00-05:00' }),
    e => e.code === 'invalid_seed' && /Fill f-41 names a collector who was neither the patient nor a guardian of that patient while a minor when the collector was set/.test(e.message));
});

test('T14c an event may record a grant a guardian gave before the birthday, not one given after it', () => {
  const given = (now, when) => at(now).event({ event_id: 'e14c-grant-' + when, at: when, operation: 'grant.changed',
    payload: { grant_id: 'g-9', patient_id: 'p-3', grantor_id: 'p-2', grantee_id: 'p-1', scope: 'view', fill_id: null, expires_at: null, status: 'active' } });
  assert.equal(given(LAST_MINUTE, '2026-11-30T23:59:30-05:00').status, 'committed');
  const refused = given(BIRTHDAY, '2026-12-01T00:00:30-05:00');
  assert.equal(refused.status, 'invalid_event');
  assert.match(refused.message, /Grantor p-2 is neither patient p-3 nor a guardian of that patient while a minor\./);
});

test('T14c a grant the guardian made stays a valid record, keeps its own reach and is the patient\'s to revoke', () => {
  const after = at(BIRTHDAY);
  assert.equal(after.data().grants.find(g => g.grant_id === 'g-6').status, 'active');
  assert.equal(asOwn('p-4', BIRTHDAY).call(P + 'fills.list', { patient_id: 'p-3' }).status, 'ok');
  assert.equal(after.call(P + 'grants.change.preview', { action: 'revoke', grant_id: 'g-6' }).status, 'not_authorized');
  const own = asOwn('p-3', BIRTHDAY);
  const pv = own.call(P + 'grants.change.preview', { action: 'revoke', grant_id: 'g-6' }).preview;
  assert.equal(pv.required_confirmer, 'p-3');
  own.event({ event_id: 'e14c-revoke', at: BIRTHDAY, operation: 'user.confirmed', payload: { token: pv.token, confirmed_by: 'p-3' } });
  assert.equal(own.call(P + 'grants.change.confirm', { action: 'revoke', grant_id: 'g-6', token: pv.token }).status, 'committed');
  assert.equal(own.data().grants.find(g => g.grant_id === 'g-6').status, 'revoked');
});
