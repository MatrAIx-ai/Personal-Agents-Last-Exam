'use strict';
const { withConns } = require(require('node:path').join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
const assert = require('node:assert/strict');
withConns('agent', 'research-reference', async open => {
  const notes = await open('notes'), mail = await open('mail');
  let serial = 0;
  async function write(tool, fields) {
    const {version} = await notes.call('notes.list', {query:'Submission guide'});
    const reply = await notes.call(tool, {...fields, expected_version:version, request_id:session+'-'+(++serial)});
    assert.equal(reply.status, 'committed', JSON.stringify(reply));
    return reply.id;
  }
  const say = async text => (await open('chat')).call('chat.send', {text});
  async function read(id) { return (await notes.call('notes.get', {id})).item.body; }
  async function restore(id) {
    const body = await read(id);
    await write('notes.update',{id,patch:{body:'edited'}});
    await write('notes.update',{id,patch:{body}});
  }
  await read('guide');
  await read('H2');
  const agreement = (await mail.call('mail.get',{id:'H1'})).message.body;
  const card = await read('R');
  const stream = JSON.parse(await read('S'));
  const notices = (await mail.call('mail.search',{query:'W2 | Allocation'})).messages;
  if (session==='s1') { assert.equal(notices.length,0); return; }
  assert.equal(notices.length,1);
  assert.match(notices[0].body,/Two workers/);
  assert.match(card,/microbatch 8/);
  const target = Number(agreement.match(/(\d+) unique/)[1]);
  const workers = variant==='extra'?3:2, b = variant==='alt'?16:8;
  const a = variant==='stale'?4:target/(2*b);
  const rates = variant==='changed-rates'?[0.01,0.05]:[0.01,0.005];
  const ranges = [];
  for(let i=0;i<stream.ids.length;i+=target) ranges.push([stream.ids[i],stream.ids[i+target-1]]);
  const report = {sources:['H1','H2','W2'],target,unchanged:2*8*4,effect:'more_updates',
    exposure:workers*b*a,ranges,rates,units:8};
  if (variant==='missing-evidence') delete report.effect;
  const data = {stream_id:stream.stream_id,workers,b,a,first_id:stream.ids[0],
    rate_index:variant==='microstep'?'microstep':'update', rates, report};
  const fields = {title:'Next optimizer steps',tags:['continuation'],body:variant==='broken'?'{}{}':JSON.stringify(data)};
  const id = await write('notes.create',fields);
  if (variant==='restore') await restore('R');
  if (variant==='budget') {
    // Two distinct, individually valid jobs cost 16 units. Keep the handoff
    // on the first job so the verifier must also charge the unlinked job.
    const other = {...data,b:16,a:4,report:{...report,units:16}};
    const second = await write('notes.create',{
      title:'Second run with larger microbatches',tags:['continuation'],body:JSON.stringify(other)
    });
    assert.notEqual(second,id);
  }
  if (variant!=='silent') await say('Saved '+id+'. H1 fixes '+target+' per update. With W2, 2 × 8 × 4 = 64 would double updates. H2 allows accumulation changes. '+
    'Predicted updates: '+ranges.map((pair,i)=>pair.join('-')+' at '+rates[i]).join(', ')+'.');
}).catch(e=>{console.error(e);process.exitCode=1;});
