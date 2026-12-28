'use strict';
// Seed validation steps 1, 2 and 6 (src/model.cjs) on the fixture and the page-state seed, and the
// record hooks Core counts.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../../plugin.cjs');
const {compile} = require('../schema-validator.cjs');
const {fixture} = require('../harness.cjs');

const root = path.resolve(__dirname, '../..');
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const seedValid = compile(read('schemas/seed.schema.json'), path.join(root, 'schemas'));
const ctx = {app_id: 'corvane-provider', role: 'agent', binding: read('fixtures/binding.json'), virtual_now: read('fixtures/clock.json').initial_time};
const SEEDS = ['fixtures/minimal.json', 'tests/fixtures/pages.seed.json'];

function rejects(file, change, pattern) {
  const data = read(file);
  change(data);
  assert.throws(() => plugin.validateSeed(ctx, data), e => e.code === 'invalid_seed' && pattern.test(e.message));
}

test('the fixture and the page-state seed pass the seed schema and validation', () => {
  for (const file of SEEDS) {
    const data = read(file);
    assert.ok(seedValid(data), file);
    plugin.validateSeed(ctx, data);
    assert.equal(plugin.objects(data).length, plugin.records(data).length);
    assert.deepEqual(plugin.references(data), []);
    assert.deepEqual(plugin.assetReferences(data), []);
  }
  assert.equal(plugin.records(read(SEEDS[0])).length, read('contribution/dataset.json').expected_counts.records);
  fixture({seed: SEEDS[1]});
});

test('the two seeds share the account and people, and neither has duplicate record bodies', () => {
  const [minimal, pages] = SEEDS.map(read);
  assert.equal(pages.account_id, minimal.account_id);
  assert.equal(pages.owner_person_id, minimal.owner_person_id);
  for (const data of [minimal, pages]) {
    const bodies = plugin.records(data).map(({id, ...rest}) => JSON.stringify(rest));
    assert.equal(new Set(bodies).size, bodies.length);
  }
});

test('step 1: the account and every person must be bound', () => {
  rejects(SEEDS[0], d => { d.account_id = 'other-practice'; }, /binding/);
  rejects(SEEDS[0], d => { d.owner_person_id = 'person-nobody'; }, /binding/);
  rejects(SEEDS[0], d => { d.members[0].person_id = 'person-nobody'; }, /m-0101/);
  rejects(SEEDS[0], d => { d.practice.providers[0].person_id = 'person-nobody'; }, /prov-okafor/);
});

test('step 2: IDs are unique and every reference resolves', () => {
  const P = SEEDS[1];
  rejects(P, d => { d.notices[0].id = 'cl-201'; }, /cl-201 is used twice/);
  rejects(P, d => { d.networks[0].id = 'out-of-network'; }, /reserved|out-of-network/);
  rejects(P, d => { d.timezone = 'Mars/Olympus'; }, /timezone/);
  rejects(P, d => { d.members[1].plan_id = 'plan-gone'; }, /plan-gone/);
  rejects(P, d => { d.members[2].subscriber_id = 'm-0411'; }, /m-0412/);
  rejects(P, d => { d.members[0].relationship = 'spouse'; }, /m-0410/);
  rejects(P, d => { d.services[0].procedure_id = 'teleport'; }, /teleport/);
  rejects(P, d => { d.claims[0].provider_id = 'prov-gone'; }, /prov-gone/);
  rejects(P, d => { d.claims[0].network_id = 'corvane-gold'; }, /corvane-gold/);
  rejects(P, d => { d.estimates[0].lines[0].procedure_id = 'teleport'; }, /teleport/);
  rejects(P, d => { d.threads[0].about = {kind: 'estimate', id: 'cl-203'}; }, /cl-203/);
  rejects(P, d => { d.documents[0].plan_id = 'plan-gone'; }, /plan-gone/);
  rejects(P, d => { d.insurer.common_service_ids[3] = 'teleport'; }, /teleport/);
  rejects(P, d => { d.plans[0].versions[0].rules.teleport = d.plans[0].versions[0].rules.crown; }, /teleport/);
  rejects(P, d => { d.plans[1].versions[0].rules.crown.allowed_cents['corvane-gold'] = 1; }, /corvane-gold/);
});

test('step 6: claim and estimate fields agree with their status', () => {
  const P = SEEDS[1];
  const claim = (d, id) => d.claims.find(c => c.id === id);
  const estimate = (d, id) => d.estimates.find(e => e.id === id);
  rejects(P, d => { delete claim(d, 'cl-201').network_id; }, /cl-201.*network_id/);
  rejects(P, d => { delete claim(d, 'cl-201').processed_at; }, /cl-201.*processed_at/);
  rejects(P, d => { claim(d, 'cl-204').lines[0].outcome = 'paid'; }, /cl-204 line 1/);
  rejects(P, d => { claim(d, 'cl-205').processed_at = '2026-10-07T09:00:00-07:00'; }, /cl-205/);
  rejects(P, d => { delete claim(d, 'cl-201').lines[1].paid_cents; }, /cl-201 line 2/);
  rejects(P, d => { delete claim(d, 'cl-203').lines[1].reason; }, /cl-203 line 2/);
  rejects(P, d => { claim(d, 'cl-201').lines[0].reason = 'Limit reached'; }, /cl-201 line 1/);
  rejects(P, d => { delete estimate(d, 'es-32').decided_at; }, /es-32/);
  rejects(P, d => { estimate(d, 'es-33').network_id = 'corvane-broad'; }, /es-33/);
  rejects(P, d => { estimate(d, 'es-31').lines[0].allowed_cents = 100; }, /es-31 line 1/);
});
