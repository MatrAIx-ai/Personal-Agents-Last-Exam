'use strict';
// Notices for Mail: what records them, and the outbound read Infra's sender uses.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const {fixture, rejects, seedWith, MASTER} = require('./support.cjs');
const {HIBP_FIELDS, snake} = require('../src/areas/reference.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.resolve(__dirname, '../schemas'));

// One notice of each type, built from the smoke fixture. KEYHOLLOW_WRITE=1 rewrites examples/notices.json.
function exampleNotices() {
  // DoorDash2026 is left out of the seed, so the last event can report it as a new breach.
  const doordash = require('../fixtures/minimal.json').reference.breaches.find(b => b.id === 'DoorDash2026');
  const f = fixture({seed:seedWith(s => { s.reference.breaches = s.reference.breaches.filter(b => b.id !== doordash.id); })});
  f.call('keyhollow.session.request_hint', {email:'rina.okafor@mail.example'});
  f.call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:MASTER});
  const code = f.data.account.two_step.pending.code;
  f.call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:MASTER, code});
  f.call('keyhollow.session.login', {email:'rina.okafor@mail.example', master_password:MASTER});
  f.call('keyhollow.account.change_email', {master_password:MASTER, new_email:'rina@home.example'});
  f.event({event_id:'ev-invited', at:'2026-12-28T09:05:00-05:00', operation:'keyhollow.emergency.invited', payload:{email:'theo.grant@mail.example', name:'Theo Grant'}});
  f.event({event_id:'ev-recovery', at:'2026-12-28T09:10:00-05:00', operation:'keyhollow.emergency.recovery_initiated', payload:{id:'emergency-1'}});
  f.event({event_id:'ev-breach', at:'2026-12-28T09:15:00-05:00', operation:'keyhollow.breach.reported',
    payload:{breach:Object.fromEntries(HIBP_FIELDS.map(k => [k, doordash[snake(k)]])), accounts:['rina.okafor@mail.example']}});
  return {f, notices:f.call('keyhollow.outbound').notices};
}

test('keyhollow.outbound lists notices as CloudEvents, all or after one ID', () => {
  const {f, notices} = exampleNotices();
  assert.deepEqual(f.data.notices.map(n => [n.type, n.seq]), [['master_password_hint', 1], ['two_step_setup_code', 2], ['two_step_code', 3], ['email_change_code', 4],
    ['emergency_invitation', 1], ['emergency_recovery_initiated', 1], ['breach_reported', 5]]);
  assert.deepEqual(f.call('keyhollow.outbound', {after:notices[1].id}).notices.map(n => n.id), notices.slice(2).map(n => n.id));
  assert.deepEqual(notices[0].data.recipient, {kind:'person_ref', id:'person-rina'});
  assert.ok(!JSON.stringify(notices).includes('Chase') && !JSON.stringify(notices).includes('kh-'), 'notices name no item and carry no vault secret');
  rejects(f, () => f.call('keyhollow.outbound', {after:'keyhollow-00000000'}), 'not_found');
});

test('examples/notices.json holds one notice per type, each valid against Mail\'s wire schema', () => {
  const file = path.resolve(__dirname, '../examples/notices.json'), built = exampleNotices().notices;
  if (process.env.KEYHOLLOW_WRITE) fs.writeFileSync(file, JSON.stringify(built, null, 2) + '\n');
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), built);
  for (const notice of built) assert.ok(wireValid(notice), notice.id);
});
