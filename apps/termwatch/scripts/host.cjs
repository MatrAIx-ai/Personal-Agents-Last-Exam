'use strict';
// Test and demo clients only. The App plugin runs without a Host import.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const root = path.resolve(__dirname,'..');
const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(root,'../../runtime'));
const {Client} = require(path.join(runtime,'client.cjs'));
const {start} = require(path.join(runtime,'web/server.cjs'));
const registry = path.join(root,'registry.json');
const read = file => JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const bytes = x => Buffer.byteLength(JSON.stringify(x));
const clock = '2026-12-31T23:59:59Z';

// A historical load excludes future rows, including their before values.
// Never translate future revisions into baselines for an earlier session.
function seed({full=true, until, data, binding, policies}={}) {
  const at = until || (full ? clock : read('fixtures/clock.json').initial_time);
  const rows = data || read(full?'fixtures/evaluation.json':'fixtures/minimal.json');
  const body = structuredClone(rows);
  if (until) {
    for (const k of ['revisions','patrols','watches']) {
      body[k] = rows[k].filter(r=>Date.parse(r.at) <= Date.parse(at));
    }
  }
  const dataset = read('contribution/dataset.json');
  const count = body.items.length + body.revisions.length + body.watches.length + body.patrols.length;
  dataset.expected_counts.records = count;
  if (full) {
    dataset.dataset_id = until ? 'termwatch-selection' : 'termwatch-evaluation';
    dataset.record_source_ids = dataset.sources.map(s=>s.source_id);
    if (until) dataset.transformations.push('Only history through '+at+' inclusive.');
  }
  return {data:body, virtual_now:at, binding:binding || read('fixtures/binding.json'),
    policies:policies || read('fixtures/policies.json'),
    bundle:{dataset,catalog:read('contribution/assets.catalog.json'),blobs:{}}};
}

async function launch(run,{profile='sandbox',stateDir}={}) {
  const tmp = stateDir || fs.mkdtempSync(path.join(os.tmpdir(),'termwatch-'));
  const clients = [];
  const hosts = [];
  async function connect(role, name, which = run) {
    const opts = {registry,...(role === 'infra' ? {initialProfile:profile} : {})};
    const client = new Client('termwatch',role,which,tmp,name,opts);
    clients.push(client);
    await client.initialize();
    return client;
  }
  async function web() {
    const host = await start({app:'termwatch',registry,run,stateDir:tmp,profile});
    hosts.push(host);
    return host;
  }
  async function close() {
    await Promise.allSettled(hosts.map(h=>h.close()));
    await Promise.allSettled(clients.map(c=>c.close()));
    if (!stateDir) fs.rmSync(tmp,{recursive:true,force:true});
  }
  try {
    const infra = await connect('infra','termwatch-scenario');
    const agent = await connect('agent','termwatch-reader');
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot;
    async function load(payload, request_id='load') {
      const {version} = await infra.call('env.snapshot');
      const args = {...payload,expected_version:version,request_id};
      if (bytes(args)>=1024*1024) throw Error('Seed exceeds the declared 1 MiB bound');
      return infra.call('env.load_seed',args);
    }
    return {infra,agent,snapshot,connect,web,load,close};
  } catch (error) {
    await close();
    throw error;
  }
}

module.exports = {launch,seed,clock,sha,bytes,root,read,runtime};
