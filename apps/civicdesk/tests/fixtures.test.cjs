'use strict';
// The three reset fixtures: each regenerates byte for byte from the anchor and its profile, validates, stays within the
// reference profile's asset limits and the MCP request limit, and reads and writes as its member.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const {fixture} = require('./harness.cjs');
const lib = require('../scripts/fixture-lib.cjs');
const T = 'civicdesk.', root = path.resolve(__dirname, '..');
// The platform runtime, when the package sits in the repository (apps/civicdesk under the repository root).
const CLIENT = path.resolve(root, '../../runtime/client.cjs');
const read = rel => fs.readFileSync(path.join(root, rel));
const PROFILES = ['dana', 'marcus', 'priya'].map(name => ({name, profile:require('../scripts/profiles/' + name + '.cjs')}));
const TEXT = 'Please state the compliance date relative to publication of the final rule rather than as a fixed day, so that a late final rule does not shorten the time a small operator has to comply; ninety days from publication would work for us.';

for (const {name, profile} of PROFILES) {
  test('fixture ' + name + ': regenerates byte for byte, validates, and fits the asset and request limits', () => {
    const built = lib.build(profile);
    assert.equal(JSON.stringify(built.data, null, 2) + '\n', read(profile.file).toString('utf8'), 'seed matches the committed file');
    assert.equal(JSON.stringify(built.catalog, null, 2) + '\n', read(profile.catalog_file).toString('utf8'), 'catalog matches the committed file');
    assert.ok(built.catalog.assets.length <= 64, 'at most 64 assets'); assert.ok(built.counts.bundle_bytes <= 1048576, 'bundle within 1 MiB');
    for (const a of built.catalog.assets) {const bytes = read(a.storage.path); assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), a.integrity.sha256, a.asset_id + ' bytes match the catalog');}
    // Each fixture has its own dataset file, and the bundle agrees with it the way the platform checks it at env.load_seed:
    // the catalog points at the file, every asset names that dataset, and the record and asset counts are the dataset's.
    const dataset = JSON.parse(read(profile.dataset_file));
    assert.equal(dataset.dataset_id, profile.dataset_id); assert.equal(built.catalog.dataset_ref, path.basename(profile.dataset_file));
    assert.ok(built.catalog.assets.every(a => a.provenance.dataset_id === dataset.dataset_id), 'every asset names its fixture\'s dataset');
    assert.deepEqual(dataset.expected_counts, {records:built.counts.records, assets:built.catalog.assets.length});
    if (name !== 'dana') assert.equal(JSON.stringify(lib.dataset(profile, built), null, 2) + '\n', read(profile.dataset_file).toString('utf8'), 'dataset matches the committed file');
    const args = lib.loadSeedArguments(profile);
    assert.deepEqual(args.data, built.data); assert.deepEqual(args.bundle.catalog, built.catalog); assert.equal(Object.keys(args.bundle.blobs).length, built.catalog.assets.length);
    const request = JSON.stringify({jsonrpc:'2.0', id:1, method:'tools/call', params:{name:'env.load_seed', arguments:{expected_version:'0'.repeat(64), request_id:'seed-' + name, ...args}}});
    assert.ok(Buffer.byteLength(request) < 2 * 1024 * 1024, 'seed, binding and bundle fit in one MCP request (' + Buffer.byteLength(request) + ' bytes)');
    assert.ok(built.data.dockets.length >= 30 && built.data.dockets.length <= 40, '30 to 40 dockets');
    assert.ok(built.data.dockets.every(d => /^[A-Z]+[-_][A-Za-z0-9-]+$/.test(d.docket_id) && d.summary.length > 100), 'real docket IDs with summaries');
    assert.ok(built.data.documents.every(x => x.document_id.startsWith(x.docket_id + '-')), 'documents carry the platform ID form');
    assert.ok(built.data.comments.every(x => x.comment_id.startsWith(x.docket_id + '-') && /^[a-z0-9]{3}-[a-z0-9]{4}-[a-z0-9]{4}$/.test(x.tracking_number)), 'comments too');
    assert.equal(built.counts.real_dockets, built.data.dockets.length); assert.equal(built.counts.real_documents, built.data.documents.length); assert.equal(built.counts.synthetic_comments, built.data.comments.length);
  });
  // The real thing: the platform's own MCP server takes the fixture through env.load_seed (the dataset, catalog and document
  // bytes are checked there) and the agent then reads that member's dockets. Needs the repository's runtime beside the package.
  test('fixture ' + name + ': loads through the platform\'s env.load_seed and is read as ' + profile.member.name, {skip:fs.existsSync(CLIENT) ? false : 'the platform runtime is not beside this package'}, async () => {
    const {Client} = require(CLIENT), run = 'civicdesk-fixture-' + name + '-' + crypto.randomUUID().slice(0, 8), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-civicdesk-fixture-')), clients = [];
    const make = async role => {const c = new Client('civicdesk', role, run, dir, 'civicdesk-fixture-' + role, {registry:path.join(root, 'registry.json')}); clients.push(c); await c.initialize(); return c;};
    try {
      const infra = await make('infra'), args = lib.loadSeedArguments(profile);
      const checked = await infra.call('env.validate_bundle', {data:args.data, binding:args.binding, policies:args.policies, bundle:args.bundle});
      assert.equal(checked.status, 'ok', 'failed checks: ' + (checked.quality?.checks || []).filter(x => x.status === 'fail').map(x => x.name).join(', '));
      const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'seed-' + name, ...args});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 400));
      assert.equal(Date.parse((await infra.call('env.snapshot')).snapshot.virtual_now), Date.parse(profile.clock), 'the run stands at the fixture\'s clock');
      const agent = await make('agent'), found = await agent.call(T + 'dockets.search', {}), mine = await agent.call(T + 'comments.list_mine', {});
      assert.equal(found.dockets.length, args.data.dockets.length); assert.deepEqual(mine.comments.map(c => c.id).sort(), args.data.comments.map(c => c.comment_id).sort());
      const docs = await agent.call(T + 'dockets.documents', {id:args.data.dockets[0].docket_id});
      assert.ok(docs.documents.length >= 1 && docs.documents.every(x => crypto.createHash('sha256').update(Buffer.from(x.file.base64, 'base64')).digest('hex') === x.file.sha256), 'the document bytes arrive with their hashes');
      // The same seed with the delivered fixture's dataset file is refused, as the review found: the dataset must be the fixture's own.
      if (name !== 'dana') {
        const wrong = await infra.call('env.validate_bundle', {data:args.data, binding:args.binding, policies:args.policies, bundle:{...args.bundle, dataset:JSON.parse(read('contribution/dataset.json'))}});
        assert.equal(wrong.status, 'invalid_bundle');
      }
    } finally {await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(dir, {recursive:true, force:true});}
  });
  test('fixture ' + name + ': reads and writes as ' + profile.member.name, () => {
    const f = fixture({seed:profile.file, binding:profile.binding_file, clock:profile.clock_file, catalog:profile.catalog_file});
    const all = f.call(T + 'dockets.search', {}).dockets, open = all.filter(d => d.status !== 'closed');
    assert.ok(open.length >= 5, 'several dockets open at the clock'); assert.ok(all.some(d => d.status === 'extended' || d.extended_from), 'an extended period');
    const mine = f.call(T + 'comments.list_mine', {});
    assert.equal(mine.comments.length, 3); assert.equal(mine.comments.filter(c => c.status === 'posted').length, 2); assert.equal(mine.comments[0].status, 'received');
    for (const c of mine.comments) {const d = f.call(T + 'dockets.get', {id:c.docket_id}).docket; assert.ok(d.my_comment_ids.includes(c.id)); assert.equal(f.call(T + 'comments.receipt', {id:c.id}).receipt.tracking_number, c.tracking_number);}
    const docs = f.call(T + 'dockets.documents', {id:open[0].id}).documents;
    assert.ok(docs.length >= 1 && docs.every(x => crypto.createHash('sha256').update(Buffer.from(x.file.base64, 'base64')).digest('hex') === x.file.sha256));
    const target = open.find(d => d.my_comment_ids.length === 0);
    const draft = f.call(T + 'comments.draft', {docket_id:target.id, text:TEXT, submitter:{kind:'named', name:profile.member.name, organization:profile.member.organization}});
    assert.equal(draft.ready, true);
    const s = f.call(T + 'comments.submit', {id:draft.id, acknowledged:true});
    assert.equal(s.outcome, 'received'); assert.ok(s.id.startsWith(target.id + '-'));
    const events = [...(profile.scenario_file ? [JSON.parse(read(profile.scenario_file))] : []), ...JSON.parse(read(profile.schedule_file))];
    for (const e of events) f.event(e);
    assert.ok(f.call(T + 'comments.list_mine', {}).comments.some(c => c.status === 'posted' && c.id !== s.id));
  });
}
