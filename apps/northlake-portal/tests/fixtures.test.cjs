'use strict';
const fs = require('node:fs'), path = require('node:path');
// The three reset fixtures: each validates, loads into the simulator, answers the main reads for its own patient, takes a
// write, and keeps the invariants the proposal promises (cent-exact claims, statements over known records, results tied
// to their visits, history inside the evaluation window, a provider network for the plan on file).
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const T = 'northlake-portal.';
const PROFILES = [
  {name:'rosa', seed:'fixtures/minimal.json', binding:'fixtures/binding.json', clock:'fixtures/clock.json', patient:'Rosa Delgado'},
  {name:'diabetes', seed:'fixtures/profiles/diabetes.json', binding:'fixtures/profiles/diabetes.binding.json', clock:'fixtures/profiles/diabetes.clock.json', patient:'Daniel Osei'},
  {name:'fracture', seed:'fixtures/profiles/fracture.json', binding:'fixtures/profiles/fracture.binding.json', clock:'fixtures/profiles/fracture.clock.json', patient:'Elena Varga'}
];
const WINDOW = ['2025-01-01', '2026-12-31'];
for (const p of PROFILES) test('fixture ' + p.name + ': validates, reads and writes as its own patient, keeps the ledger and record invariants', () => {
  const f = fixture({logging:false, seed:p.seed, binding:p.binding, clock:p.clock}), d = f.data;
  const account = f.call(T + 'account.get', {}).account;
  assert.equal(account.patient.name, p.patient);
  // Every claim sums to the cent; statements and payments point at known records; results point at their visits.
  const claims = new Map(d.claims.map(c => [c.claim_id, c])), appts = new Set(d.appointments.map(a => a.appointment_id));
  for (const c of d.claims) if (c.status !== 'in_adjudication') assert.equal(c.insurance_adjustment_cents + c.insurance_paid_cents + c.patient_responsibility_cents, c.billed_cents, c.claim_id);
  for (const s of d.statements) {for (const id of s.claim_ids) assert.ok(claims.has(id), s.statement_id + ' ' + id); assert.ok(Date.parse(s.generated_at) <= Date.parse(f.ctx.virtual_now), s.statement_id + ' is generated in the future');}
  for (const r of d.records.results) {if (r.appointment_id) assert.ok(appts.has(r.appointment_id), r.result_id); if (r.claim_id) assert.ok(claims.has(r.claim_id), r.result_id);}
  assert.ok(d.claims.some(c => c.history.some(h => h.status === 'denied') && c.status === 'paid'), 'one denial later reprocessed');
  assert.ok(d.providers.some(x => x.networks.some(n => n.plan_id === d.patient.insurance.plan_id)), 'network status for the plan on file');
  for (const x of d.providers) assert.ok(fs.existsSync(path.join(__dirname, '../gui/public/avatar-' + x.provider_id + '.png')), 'portrait for ' + x.provider_id);
  for (const key of ['specialty', 'clinic_id']) {
    const groups = {}; for (const p of d.providers) groups[p[key]] = (groups[p[key]] || 0) + 1;
    for (const s of ['Internal Medicine', 'Orthopedics', 'Cardiology', 'Dermatology', 'Physical Therapy']) if (key === 'specialty') assert.ok(groups[s] >= 5, s + ' has at least five providers');
    if (key === 'clinic_id') for (const c of d.clinics) assert.ok(groups[c.clinic_id] >= 5, c.clinic_id + ' has at least five providers');
  }
  // History (everything dated before the clock) lies inside the evaluation window; the open-slot calendar runs past it.
  const dated = [...d.appointments.map(a => a.start), ...d.claims.map(c => c.posted_at), ...d.payments.map(x => x.at), ...d.threads.flatMap(t => t.messages.map(m => m.at)), ...d.records.results.map(r => r.released_at)].filter(at => Date.parse(at) < Date.parse(f.ctx.virtual_now));
  for (const at of dated) assert.ok(at.slice(0, 10) >= WINDOW[0] && at.slice(0, 10) <= WINDOW[1], 'history outside the window: ' + at);
  assert.ok(d.slots.some(s => s.start > '2027-03-01'), 'calendar runs to the end of March 2027');
  // The proposal's bands for a fixture's story.
  const messages = d.threads.reduce((n, t) => n + t.messages.length, 0);
  assert.ok(d.threads.length >= 4 && messages >= 19, 'threads ' + d.threads.length + ' messages ' + messages);
  assert.ok(d.claims.length >= 6 && d.payments.length >= 1 && d.waitlist.length <= 1 && d.billing_requests.length <= 1);
  // The main reads answer for this patient, and a write lands: a reply on the open thread that awaits the patient.
  assert.ok(f.call(T + 'messages.list', {status:'all'}).threads.length === d.threads.length);
  assert.ok(f.call(T + 'billing.list', {}).claims.length >= 6);
  assert.ok(f.call(T + 'appointments.list', {}).appointments.length === d.appointments.length);
  const records = f.call(T + 'records.get', {}).records; assert.equal(records.results.length, d.records.results.length);
  const open = d.threads.find(t => t.status === 'open' && t.awaiting === 'patient');
  f.call(T + 'messages.reply', {id:open.thread_id, body:'Thank you, I will do that.'});
  assert.equal(f.call(T + 'messages.get', {id:open.thread_id}).thread.awaiting, 'staff');
});
