'use strict';
// The delivered dataset (data/corvane-2025-2026.seed.json) and its tools. The 12 case
// assertions and T19 call the plugin directly on the whole seed (the harness would copy and validate
// 0.5 MB per call).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const b = require('../../tools/build-dataset.cjs');
const {cutSeed, validate} = require('../../tools/cut-seed.cjs');
const {localDate} = require('../../src/engine/dates.cjs');
const plugin = require('../../plugin.cjs');
const contract = require('../../src/contract.cjs');
const {compile} = require('../schema-validator.cjs');

const root = path.resolve(__dirname, '../..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const text = read(b.FILES.seed), seed = JSON.parse(text), ref = b.reference(), NOW = ref.portal.virtual_now;
const sha256 = t => crypto.createHash('sha256').update(t).digest('hex');
const app = JSON.parse(read('app.json'));
const ctx = Object.freeze({app_id: app.app_id, run_id: 'dataset-test', role: 'agent', binding: JSON.parse(read(app.fixtures.binding)),
  policy: JSON.parse(read(app.fixtures.policies)).sandbox, virtual_now: NOW});
const tools = new Map(JSON.parse(read(app.tools)).map(t => [t.name, compile(t.outputSchema, root)]));

/** A read operation on the delivered seed, as Core would return it. */
function call(name, args) {
  const full = contract.fullName(name);
  const out = plugin.handleTool(ctx, JSON.parse(text), full, JSON.parse(JSON.stringify(args)));
  const result = {...out.result, status: 'ok', app_id: app.app_id, version: {epoch: 1, revision: 0}};
  assert.ok(tools.get(full)(result), name + ' result fails its output schema');
  return result;
}
/** Every key of expected is in actual with the same value; lists match element by element. */
function contains(actual, expected, where = 'result') {
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), where + ' is not a list');
    assert.equal(actual.length, expected.length, where + ' length');
    expected.forEach((e, i) => contains(actual[i], e, where + '[' + i + ']'));
  } else if (expected && typeof expected === 'object') {
    assert.ok(actual && typeof actual === 'object', where + ' is not an object');
    for (const [k, v] of Object.entries(expected)) contains(actual[k], v, where + '.' + k);
  } else assert.equal(actual, expected, where);
}

test('Dataset: the seed file is the generator output, byte for byte (SHA-256), with its declaration and report', () => {
  const built = b.build();
  assert.equal(built.sha256, sha256(text));
  assert.equal(built.dataset, read(b.FILES.dataset));
  assert.equal(built.coverage, read(b.FILES.coverage));
  assert.equal(JSON.parse(built.dataset).sources[0].generation.parameters.sha256, sha256(text));
});

test('Dataset: passes the seed schema and seed validation, has no duplicate records and stays under 1 MiB', () => {
  assert.equal(validate(seed, NOW), null);
  assert.ok(Buffer.byteLength(text) < 1024 * 1024);
  for (const kind of ['members', 'services', 'claims', 'estimates', 'threads', 'documents', 'notices']) {
    const bodies = seed[kind].map(({id, ...rest}) => JSON.stringify(rest));
    assert.equal(new Set(bodies).size, bodies.length, kind + ' has two records alike apart from their IDs');
  }
});

test('default rule 13: the delivered dataset is in the America/Phoenix time zone', () => {
  assert.equal(seed.timezone, 'America/Phoenix');
  assert.equal(localDate(NOW, seed.timezone), '2026-12-31');
  const instants = [...seed.practice.changes.map(c => c.at), ...seed.claims.flatMap(c => [c.submitted_at, c.processed_at, c.voided_at]),
    ...seed.estimates.flatMap(e => [e.requested_at, e.decided_at, e.cancelled_at]), ...seed.threads.flatMap(t => t.messages.map(m => m.at)),
    ...seed.notices.map(n => n.posted_at)].filter(Boolean);
  for (const at of instants) {
    assert.match(at, /-07:00$/, at + ' is not written in Phoenix time (no daylight saving: always -07:00)');
    assert.equal(localDate(at, seed.timezone), at.slice(0, 10));
  }
  for (const c of seed.claims) assert.ok(localDate(c.submitted_at, seed.timezone) >= c.date_of_service, c.id);
});

test('Dataset: cut-seed gives a seed that passes seed validation at any instant', () => {
  for (const at of ['2025-01-01T00:00:00-07:00', '2025-06-30T12:00:00-07:00', '2026-02-10T12:00:00-07:00', '2026-07-01T08:00:00-07:00', NOW]) {
    const cut = cutSeed(seed, at), t = Date.parse(at);
    assert.equal(validate(cut, at), null, at);
    assert.ok(cut.claims.every(c => Date.parse(c.submitted_at) <= t && (!c.processed_at || Date.parse(c.processed_at) <= t)), at);
    assert.ok(cut.services.every(s => s.date <= at.slice(0, 10)), at);
  }
  assert.equal(cutSeed(seed, '2026-02-10T12:00:00-07:00').practice.phone, '(602) 555-0199');
  assert.deepEqual(cutSeed(seed, NOW), seed);
});

ref.cases.forEach((c, i) => {
  test('Case ' + (i + 1) + ' (' + c.test + '): ' + c.title, () => {
    const args = JSON.parse(JSON.stringify(c.check.arguments));
    for (const [k, v] of Object.entries(args)) {
      if (v && v.$claim) args[k] = seed.claims.find(x => x.member_id === v.$claim.member_id && x.date_of_service === v.$claim.date_of_service).id;
    }
    contains(call(c.check.operation, args), c.check.expect);
  });
});

test('T19 on the delivered dataset: the lookup\'s patient share plus the plan\'s rate is 100% for every covered procedure, network and plan version', () => {
  let checked = 0;
  for (const plan of seed.plans) {
    for (const version of plan.versions) {
      const date = b.plusMonths(version.effective_from, 1);
      const member = seed.members.find(m => m.plan_id === plan.id && m.effective_on <= date && !(m.terminated_on < date));
      for (const view of [...plan.network_ids, contract.OUT_OF_NETWORK]) {
        const summary = call('benefits.summary', {member_id: member.id, date, network: view}).figures;
        const ids = Object.keys(version.rules);
        for (let k = 0; k < ids.length; k += 10) {
          const lines = ids.slice(k, k + 10).map(id => (version.rules[id].tooth_required ? {procedure_id: id, tooth: '3'} : {procedure_id: id}));
          call('procedures.lookup', {member_id: member.id, date, network: view, lines}).lines.forEach((line, j) => {
            const id = lines[j].procedure_id, rule = version.rules[id], procedure = seed.procedures.find(p => p.id === id);
            if (!rule.shown_online) return assert.equal(line.answer, 'not_shown_online', id);
            const rate = (rule.pct_override || {})[view] ?? (procedure.orthodontic ? summary.ortho.corvane_pays_pct
              : summary.categories.find(x => x.id === procedure.category).corvane_pays_pct);
            assert.equal(line.patient_pays_pct + rate, 100, plan.id + ' ' + version.id + ' ' + view + ' ' + id);
            checked++;
          });
        }
      }
    }
  }
  assert.ok(checked > 200, checked + ' combinations');
});
