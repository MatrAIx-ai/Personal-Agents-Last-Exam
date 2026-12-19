'use strict';
// The three reset fixtures: each regenerates byte for byte from the anchor and its profile, validates, stays within the
// reference profile's asset limits and the MCP request limit, and reads and writes as its member.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {fixture} = require('./harness.cjs');
const lib = require('../scripts/fixture-lib.cjs');
const T = 'civicdesk.', root = path.resolve(__dirname, '..');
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
    const blobs = Object.fromEntries(built.catalog.assets.map(a => [a.asset_id, {filename:path.basename(a.storage.path), mime_type:a.mime_type, base64:read(a.storage.path).toString('base64'), sha256:a.integrity.sha256}]));
    const request = JSON.stringify({jsonrpc:'2.0', id:1, method:'tools/call', params:{name:'env.load_seed', arguments:{data:built.data, binding:built.binding, bundle:{dataset:{}, catalog:built.catalog, blobs}}}});
    assert.ok(Buffer.byteLength(request) < 2 * 1024 * 1024, 'seed, binding and bundle fit in one MCP request (' + Buffer.byteLength(request) + ' bytes)');
    assert.ok(built.data.dockets.length >= 30 && built.data.dockets.length <= 40, '30 to 40 dockets');
    assert.ok(built.data.dockets.every(d => /^[A-Z]+[-_][A-Za-z0-9-]+$/.test(d.docket_id) && d.summary.length > 100), 'real docket IDs with summaries');
    assert.ok(built.data.documents.every(x => x.document_id.startsWith(x.docket_id + '-')), 'documents carry the platform ID form');
    assert.ok(built.data.comments.every(x => x.comment_id.startsWith(x.docket_id + '-') && /^[a-z0-9]{3}-[a-z0-9]{4}-[a-z0-9]{4}$/.test(x.tracking_number)), 'comments too');
    assert.equal(built.counts.real_dockets, built.data.dockets.length); assert.equal(built.counts.real_documents, built.data.documents.length); assert.equal(built.counts.synthetic_comments, built.data.comments.length);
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
