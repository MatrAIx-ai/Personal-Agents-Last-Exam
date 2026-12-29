'use strict';
// Run after a no-op local session. All requests go through the agent door.
const path = require('node:path');
const assert = require('node:assert/strict');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
async function probe(open) {
  const calls = [];
  async function call(server, method, params) {
    const conn = await open(server);
    const result = await conn.request(method, params);
    assert(!result.error, JSON.stringify(result.error));
    calls.push({server, id:result.id, method, params, result:result.result});
    return result.result;
  }
  async function lookup(name, args = {}) {
    const msg = await call(name.split('.')[0], 'tools/call', {name, arguments:args});
    assert(!msg.isError, name);
    return msg.structuredContent;
  }
  for (const app of ['files','notes','chat']) {
    const {tools} = await call(app, 'tools/list', {});
    if (app === 'notes') assert.deepEqual(tools.map(x=>x.name).sort(), ['notes.get','notes.list']);
  }
  const queries = [
    [{},5], [{include_inactive:true},69], [{query:'River Letters'},4],
    [{query:'River Letters',include_inactive:true},10],
    [{query:'rIVER leTTeRs',include_inactive:true},10],
  ];
  for (const [args, count] of queries) {
    const {items} = await lookup('notes.list', args);
    assert.equal(items.length, count);
    assert(items.every(n=>typeof n.body === 'string' && n.body.length > 0));
  }
  for (const [query, id] of [
    ['just want its link','note-handover'], ['stamped number','note-redirects'],
    ['Keep West with me','note-cover']
  ]) {
    const {items} = await lookup('notes.list', {query,include_inactive:true});
    const {item} = await lookup('notes.get', {id});
    assert.deepEqual(items.find(n=>n.id===id), item);
    assert(item.archived);
  }
  for (const id of ['note-initial', 'note-other', 'note-register', 'note-slips']) {
    await lookup('notes.get', {id});
  }
  const {items} = await lookup('files.list');
  for (const {kind, id} of items) if (kind === 'file') await lookup('files.read',{id});
  process.stdout.write(JSON.stringify({schema:'river-letters.native/1.0', calls}, null, 2)+'\n');
}
withConns('agent','river-letters-coverage',probe).catch(e=>{console.error(e); process.exitCode=1;});
