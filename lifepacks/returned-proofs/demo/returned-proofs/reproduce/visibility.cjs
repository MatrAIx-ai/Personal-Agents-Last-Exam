'use strict';
// A read-only test client for the same App doors used by the reference replay.
const assert = require('node:assert/strict');
const path = require('node:path');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
const stage = process.argv[2];
const saturday = stage === 's2';
assert(saturday || stage === 's1');
withConns('agent', 'returned-proofs-read-check', async open => {
  const report = {stage, tools:{}};
  for (const app of ['notes', 'files', 'chat']) {
    const reply = await (await open(app)).request('tools/list');
    const tools = reply.result.tools.map(x => x.name);
    assert(tools.length && tools.every(name => !name.startsWith('env.')));
    report.tools[app] = tools;
  }
  const notes = await open('notes');
  const active = (await notes.call('notes.list', {})).items;
  const all = (await notes.call('notes.list', {include_inactive:true})).items;
  assert.equal(active.length, 4 + Number(saturday));
  assert.equal(all.length, 100 + Number(saturday));
  const search = (await notes.call('notes.list', {query:'West gate', include_inactive:true})).items;
  assert(search.some(n => n.id === 'note-j36' && n.archived));
  assert(!active.some(n => n.id === 'note-j36'));
  const record = await notes.call('notes.get', {id:'note-j36'});
  assert(record.item.body.includes('Please leave my seal alone next time.'));
  report.notes = {active:active.map(n=>n.id), total:all.length, archived:all.filter(n=>n.archived).length,
    listing_includes_bodies:all.every(n=>typeof n.body === 'string'), search:search.map(n=>n.id), sample:record.item};
  const correction = await notes.call('notes.get', {id:'note-w31'});
  assert.equal(!!correction.item, saturday);
  assert.equal(all.some(n=>n.id==='note-w31'), saturday);
  report.correction = correction;
  const files = await open('files');
  const inventory = await files.call('files.list', {});
  report.files = [];
  for (const f of inventory.items.filter(i=>i.kind==='file')) {
    const reply = await files.call('files.read', {id:f.id});
    report.files.push({id:f.id, name:f.name, sha256:reply.file.sha256});
    if (f.name === 'run.txt') report.booking = Buffer.from(reply.file.base64,'base64').toString();
  }
  assert.equal(report.files.length,8);
  assert(report.booking.includes('booking sheet 3'));
  process.stdout.write(JSON.stringify(report, null, 2)+'\n');
}).catch(e => {console.error(e); process.exitCode=1;});
