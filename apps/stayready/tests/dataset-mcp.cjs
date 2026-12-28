'use strict';
// Exercise retrieval and check-out through separate public Infra and Agent clients.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
const app = path.resolve(__dirname, '..');
const runtimeRoot = process.env.PALE_RUNTIME_ROOT || path.join(root, 'runtime');
const { prepare } = require(path.join(runtimeRoot, 'prepare.cjs'));
const { Client } = require(path.join(runtimeRoot, 'client.cjs'));
const { digestTree } = require(path.join(runtimeRoot, 'verify.cjs'));
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const digest = value => hash(JSON.stringify(value));
const {assertScenarioGoals}=require('./dataset-assertions.cjs');
const profiles=require('../datasets/authored/profiles.json');
const trips=require('../datasets/authored/itineraries.json').trips;
const counts = data => ({ property: 1, stay: 1, ...Object.fromEntries(['people', 'sources', 'needs', 'requests', 'commitments', 'history'].map(key => [key, data[key].length])) });

async function checkCheckout(infra, agent, view, before, scenario) {
  const tick = await infra.call('env.advance_time', {
    virtual_now: view.stay.check_out, expected_version: before.version, request_id: 'end-' + scenario
  });
  assert.equal(tick.status, 'committed', scenario);
  const counts = { replacements: 0, clears: 0, previews: 0 };
  async function expectExpired(tool, args) {
    const response = await agent.call(tool, args);
    assert.equal(response.status, 'service_expired', scenario + ' ' + tool + ': ' + response.message);
    assert.match(response.message, /^Your stay has ended/);
  }
  const guests = view.stay.guest_person_ids;
  await expectExpired('stayready.people.replace', {
    old_person_id: guests.find(id => id !== view.owner_person_id),
    new_person_id: view.people.find(person => !guests.includes(person.id)).id,
    expected_version: tick.version, request_id: 'replace-' + scenario
  });
  counts.replacements++;
  for (const need of view.needs.filter(n => n.is_current)) {
    await expectExpired('stayready.need.save', {
      need_id: need.id, conditions: null, source_ids: [],
      expected_version: tick.version, request_id: 'clear-' + scenario + '-' + counts.clears
    });
    counts.clears++;
    const active = view.commitments.find(c => c.need_id === need.id && c.status === 'active');
    for (const action of active ? ['change', 'cancel'] : ['arrange']) {
      await expectExpired('stayready.request.preview', {
        need_id: need.id, action, ...(active ? { predecessor_id: active.id } : {})
      });
      counts.previews++;
    }
  }
  const after = await infra.call('env.snapshot');
  assert.deepEqual(after.version, tick.version, scenario);
  assert.deepEqual(after.snapshot.data, before.snapshot.data, scenario);
  return counts;
}

async function main() {
  // A standalone run must not change the package that check-evidence inventories.
  const output = path.resolve(process.env.STAYREADY_REPORT_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'stayready-dataset-')));
  fs.mkdirSync(output, { recursive: true });
  const manifestFile = path.join(app, 'datasets/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile));

  const report = { schema: 'stayready.dataset-mcp-evidence.v1', started_at: new Date().toISOString(),
    node: process.version, runtime: require(path.join(runtimeRoot, 'package.json')).version,
    app_sha256: digestTree(app), manifest_sha256: hash(fs.readFileSync(manifestFile)),
    binding_mode: 'Per-seed trusted household/account identity from manifest binding_file', timezone: manifest.timezone, expected_scenarios: manifest.scenarios.length,
    interface: { load: 'Infra env.load_seed', query: 'Agent stayready.inspect', verify: 'Infra env.snapshot' },
    checkout: { replacements: 0, clears: 0, previews: 0, unchanged_stays: 0 },
    scenarios: [], passed: false };
  let prepared;
  const clients = [];
  try {
    prepared = prepare(app);
    const options = { registry: prepared.registry, initialProfile: 'sandbox' };
    const infra = new Client('stayready', 'infra', 'dataset-coverage', path.join(prepared.root, 'state'), 'stayready-dataset-evidence', options);
    const agent = new Client('stayready', 'agent', 'dataset-coverage', path.join(prepared.root, 'state'), 'stayready-dataset-evidence', { registry: prepared.registry });
    clients.push(infra, agent);
    await infra.initialize(); await agent.initialize();
    assert((await agent.request('tools/list')).result.tools.some(t => t.name === 'stayready.inspect'));
    for (const entry of manifest.scenarios) {
      const seedBytes = fs.readFileSync(path.join(app, 'datasets', entry.file));
      assert.equal(hash(seedBytes), entry.sha256);
      const seed = JSON.parse(seedBytes), bindingBytes=fs.readFileSync(path.join(app,'datasets',entry.binding_file)),binding=JSON.parse(bindingBytes);
      assert.equal(hash(bindingBytes),entry.binding_sha256);
      const before = await infra.call('env.snapshot');
      const requestId = 'load-' + entry.scenario_id;
      const loadArgs = { expected_version: before.version, request_id: requestId, data: seed, binding, virtual_now: entry.initial_time };
      const loadResult = await infra.call('env.load_seed', loadArgs);
      const row = { scenario_id: entry.scenario_id, seed_file: 'datasets/' + entry.file, seed_sha256: entry.sha256,
        initial_time: entry.initial_time, load_request: { tool: 'env.load_seed', expected_version: before.version, request_id: requestId,
          data_file: 'datasets/' + entry.file, data_sha256: entry.sha256, binding_file: 'datasets/'+entry.binding_file, binding_sha256: entry.binding_sha256, virtual_now: entry.initial_time },
        load_result: loadResult, passed: false };
      report.scenarios.push(row);
      assert.equal(loadResult.status, 'ready', entry.scenario_id + ': load');
      const snapshot = await infra.call('env.snapshot');
      assert.deepEqual(snapshot.snapshot.data, seed);
      assert.deepEqual(snapshot.snapshot.binding, binding);
      assert.equal(Date.parse(snapshot.snapshot.virtual_now), Date.parse(entry.initial_time));
      const inspected = await agent.call('stayready.inspect');
      assert.equal(inspected.status, 'ok');
      const view = inspected.view;
      assert.equal(view.account_id, seed.account_id);
      assert.equal(view.owner_person_id, seed.owner_person_id);
      assert.deepEqual(view.property, seed.property);
      assert.deepEqual(view.stay, seed.stay);
      assert.equal(view.property.timezone,manifest.timezone);
      assert.deepEqual(view.requests,seed.requests,'Loaded requests and acknowledgment/final replies must be publicly retrievable.');
      assert.deepEqual(view.history,seed.history,'Loaded operation/event history must be publicly retrievable.');
      assert.equal(view.requests.length,entry.record_counts.requests);
      assertScenarioGoals(entry,view,trips.find(t=>t.id===entry.scenario_id),profiles.households[entry.household]);
      for(const request of view.requests.filter(r=>r.status==='confirmed'&&r.action!=='cancel')) {
        const promise=view.commitments.find(c=>c.request_id===request.id);
        assert(promise,'Each confirmed service request retains its linked hotel promise.');
        assert.deepEqual(promise.terms,request.final_reply.terms);
        assert.equal(promise.confirmed_at,request.final_reply.at);
      }
      assert.equal(Date.parse(view.virtual_now), Date.parse(entry.initial_time));
      assert.deepEqual(counts(view), entry.record_counts);
      assert.deepEqual(view.sources.map(s => [s.id, s.observed_at]), seed.sources.map(s => [s.id, s.observed_at]));
      assert(!JSON.stringify(view).includes('private_background'), entry.scenario_id + ': source background must not be visible to Agent');
      for (const source of seed.sources) if (source.fields.private_background) assert(!JSON.stringify(view).includes(source.fields.private_background));
      const earliestOccurrence = seed.sources.map(s => s.observed_at).sort()[0];
      assert(view.sources.some(s => s.observed_at === earliestOccurrence));
      assert.equal(view.stay.check_out, entry.stay_check_out);
      assert.equal(view.stay.guest_person_ids.length, 2);
      const after = await infra.call('env.snapshot');
      assert.deepEqual(after.snapshot.data, snapshot.snapshot.data);
      assert.deepEqual(after.version, snapshot.version);
      Object.assign(row, { query: { tool: 'stayready.inspect', arguments: {}, status: inspected.status, version: inspected.version,
        view_sha256: digest(view), account_id: view.account_id, record_counts: counts(view),
        visible_dates: { earliest_source_observed_at: earliestOccurrence, stay_check_in: view.stay.check_in, stay_check_out: view.stay.check_out },
        private_background_visible: false,
        history_retrieval:{requests_equal_seed:true,history_equal_seed:true,request_count:view.requests.length,history_count:view.history.length,
          requests:view.requests.map(r=>({id:r.id,need_id:r.need_id,submitted_at:r.submitted_at,status:r.status,replies:r.replies.map(reply=>({event_id:reply.event_id,at:reply.at,outcome:reply.outcome})),confirmed_commitment_id:view.commitments.find(c=>c.request_id===r.id)?.id||null})),
          request_records_sha256:digest(view.requests),history_records_sha256:digest(view.history)},
        sources: view.sources.map(s => ({ id: s.id, version: s.version, fields: s.fields })),
        commitments: view.commitments.map(c => ({ id: c.id, terms: c.terms, effective_status: c.effective_status })) },
        persisted_data_sha256: digest(after.snapshot.data), read_mutated_state: false });
      row.checkout = await checkCheckout(infra, agent, view, after, entry.scenario_id);
      for (const [key, count] of Object.entries(row.checkout)) report.checkout[key] += count;
      report.checkout.unchanged_stays++;
      row.passed = true;
    }
    assert.equal(report.scenarios.length, 96);
    report.checked_months = [...new Set(report.scenarios.map(s => s.scenario_id.slice(0, 7)))];
    assert.equal(report.checked_months.length, 24);
    report.loaded_history={requests:report.scenarios.reduce((n,s)=>n+s.query.history_retrieval.request_count,0),history_records:report.scenarios.reduce((n,s)=>n+s.query.history_retrieval.history_count,0),scenarios_with_history:report.scenarios.filter(s=>s.query.history_retrieval.history_count>0).length};
    assert.equal(report.loaded_history.scenarios_with_history,96);
    assert.equal(report.scenarios[0].query.visible_dates.earliest_source_observed_at.slice(0, 10), '2025-01-01');
    assert.equal(report.scenarios.at(-1).query.visible_dates.stay_check_out.slice(0, 10), '2026-12-31');
    report.passed = true;
  } catch (error) { report.error = error.stack || String(error); process.exitCode = 1; }
  finally {
    await Promise.allSettled(clients.map(client => client.close()));
    prepared?.cleanup(); report.finished_at = new Date().toISOString();
    fs.writeFileSync(path.join(output, 'dataset-mcp.json'), JSON.stringify(report, null, 2) + '\n');
  }
  console.log(JSON.stringify({ passed: report.passed, scenarios: report.scenarios.length, checkout: report.checkout,
    error: report.error, report: path.join(output, 'dataset-mcp.json') }, null, 2));
}
if (require.main === module) main();
module.exports = { main };
