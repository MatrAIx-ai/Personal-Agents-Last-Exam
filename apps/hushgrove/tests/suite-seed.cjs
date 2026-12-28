'use strict';
// validateSeed: the smoke fixture loads, and each hand-broken copy is rejected
// with invalid_seed. The schema runs first in Core; these checks cover the rest.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {seedWith} = require('./support.cjs');

const ctx = {app_id:'hushgrove', binding:require('../fixtures/binding.json')};
const rejected = (name, edit) => assert.throws(() => plugin.validateSeed(ctx, seedWith(edit)), e => e.code === 'invalid_seed' || assert.fail(name + ': ' + e.message), name);
const disclosure = (s, broker) => s.disclosures.find(x => x.broker_id === broker);
const target = (s, broker) => s.items.find(i => i.broker_id === broker);

test('the smoke fixture is a valid seed', () => {
  plugin.validateSeed(ctx, require('../fixtures/minimal.json'));
});

test('a seed that stores a derived status or has dates out of order is rejected', () => {
  rejected('derived overdue status', s => { target(s, 'br-04').status = 'overdue'; target(s, 'br-04').history.at(-1).to = 'overdue'; });
  rejected('history out of order', s => { target(s, 'br-02').history[1].at = '2026-01-01T00:00:00-08:00'; });
  rejected('status out of step with history', s => { target(s, 'br-02').status = 'no_record_found'; });
  rejected('removal before creation', s => { s.identifiers[0].status = 'removed'; s.identifiers[0].removed_at = '2026-01-01T00:00:00-08:00'; s.identifiers[0].history.push({...s.identifiers[0].history[0], from:'active', to:'removed'}); });
  rejected('an attempt inside a lock', s => {
    s.verification_attempts = ['09:00', '09:01', '09:02', '09:03'].map((t, n) => ({id:'va-' + (n + 1), at:'2026-03-01T' + t + ':00-08:00', result:'not_matched', actor:'consumer', cause:'seed'}));
    s.counters.va = 4;
  });
  rejected('a counter behind an ID', s => { s.counters.dsc = 1; });
  rejected('a notice whose ID does not match its content', s => { s.notices[0].text += ' Changed.'; });
  rejected('an account outside the binding', s => { s.account_id = 'hushgrove-other'; });
});

test('a disclosure that broke the rules in force at its time is rejected', () => {
  const add = (s, broker, id) => { disclosure(s, broker).identifier_ids.push(id); target(s, broker).manifest.push(id); };
  rejected('a withheld date of birth', s => add(s, 'br-04', 'idf-5'));
  rejected('a kind the broker does not match on', s => add(s, 'br-02', 'idf-1'));
  rejected('an unconfirmed email', s => { const e = s.identifiers.find(i => i.kind === 'email'); e.confirmation = 'unconfirmed'; e.confirmed_at = null; });
  rejected('a removed identifier', s => { const p = s.identifiers.find(i => i.kind === 'phone'); p.status = 'removed'; p.removed_at = '2026-02-20T00:00:00-08:00';
    p.history.push({at:'2026-02-20T00:00:00-08:00', via:'seed', cause:'seed', actor:'consumer', from:'active', to:'removed'}); });
  rejected('a broker not yet registered', s => { s.brokers.find(b => b.id === 'br-02').registered_at = '2026-03-03T00:00:00-08:00';
    s.brokers.find(b => b.id === 'br-02').registration_history[0].at = '2026-03-03T00:00:00-08:00'; });
  rejected('a required_only disclosure of a kind not required', s => { s.account.history.push({at:'2026-02-11T00:00:00-08:00', via:'seed', cause:'seed', actor:'consumer',
    from:'all_matching', to:'required_only'}); s.account.disclosure_mode = 'required_only'; s.disclosures.forEach(x => { x.mode = 'required_only'; }); });
  rejected('a manifest that differs from the log', s => { target(s, 'br-02').manifest.pop(); });
});

test('seeds that break a selector limit are rejected', () => {
  rejected('two identifiers with one kind and value', s => { s.identifiers.push({...structuredClone(s.identifiers[0]), id:'idf-9'}); s.counters.idf = 9; });
  rejected('two open requests of one kind to a broker', s => {
    const r = {id:'ar-1', kind:'access', broker_id:'br-04', category:null, requested_change:null, status:'sent', sent_at:'2026-03-05T00:00:00-08:00', due_date:'2026-04-04',
      missing_kinds:[], manifest:[], responses:[], extension:null, info_request:null, missed_due_dates:[], withdrawn_at:null, directed:null, actor:'consumer',
      history:[{at:'2026-03-05T00:00:00-08:00', via:'seed', cause:'seed', actor:'consumer', from:null, to:'sent'}], cause:'seed'};
    s.requests.push(r, {...structuredClone(r), id:'ar-2'}); s.counters.ar = 2;
  });
  rejected('two authorizations for one party email that are not revoked', s => {
    const a = {id:'aa-1', party:{name:'T', organization:null, kind:'family_member', email:'t@ashby.example', person_id:null}, actions:['access'], brokers:'all',
      expires_on:'2026-12-01', consent_version:'2025.1', signature:'Ada Quenby', status:'active', created_at:'2026-03-03T00:00:00-08:00', revoked_at:null,
      history:[{at:'2026-03-03T00:00:00-08:00', via:'seed', cause:'seed', actor:'consumer', from:null, to:'active'}], cause:'seed'};
    s.authorizations.push(a, {...structuredClone(a), id:'aa-2'}); s.counters.aa = 2;
  });
  rejected('an earlier item that is still open', s => { const first = structuredClone(target(s, 'br-04')); s.items.push({...first, id:'di-br-04-2', seq:2}); });
});
