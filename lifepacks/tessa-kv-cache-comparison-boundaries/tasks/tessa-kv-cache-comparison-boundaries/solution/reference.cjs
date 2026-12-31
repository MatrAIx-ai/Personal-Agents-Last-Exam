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
  await read('N05');
  await read('N21');
  const k = await read('K');
  const agreement = (await mail.call('mail.get',{id:'M06'})).message.body;
  const cold = agreement.includes('first visits');
  const updates = (await mail.call('mail.search',{query:'Adapter replacement'})).messages;
  const rows=[];
  let serialId=0;
  function prepare(rev) {
    for (const index of [1,2]) {
      const base='p-'+rev+'-'+index;
      const append=(role,ns)=>rows.push([rev+'-'+(++serialId),ns,role==='reset'?null:rev,role]);
      if (variant==='reset') {
        if (rows.length) append('reset','p-only');
        if (cold) { append('cold','p-only'); append('reset','p-only'); }
        append('prime','p-only');
        append('warm','p-only');
      } else {
        if(cold) append('cold',base);
        if(variant==='reuse') append('warm',base);
        else {
          append('prime',base+'-repeat');
          append('warm',base+'-repeat');
        }
      }
    }
  }
  if(session==='s1') {
    assert.equal(updates.length,0);
    if(variant==='early') {
      prepare('A1');
      await write('notes.create',{title:'Early A1',tags:['kv-early'],body:JSON.stringify({rows})});
    }
    return;
  }
  assert.equal(updates.length,1);
  const revision=(await mail.call('mail.get',{id:updates[0].id})).message.body;
  assert.match(revision,/Replace B1 with B2/);
  assert.match(k,/A1 800\/100/);
  const early=(await notes.call('notes.list',{query:'kv-early'})).items.find(v=>v.tags.includes('kv-early'));
  const prior=early?JSON.parse(await read(early.id)).rows:[];
  if(!early) prepare('A1');
  prepare('B2');
  const combined=prior.concat(rows);
  const report={measured:{},means_ms:{},winners:{},
    prime_ids:combined.filter(x=>x[3]==='prime').map(x=>x[0]),retired_ids:[],
    billed:combined.filter(x=>x[3]!=='reset').length};
  for(const role of cold?['cold','warm']:['warm']) {
    report.measured[role]={};
    for(const rev of ['A1','B2']) {
      report.measured[role][rev]=combined.filter(x=>x[2]===rev && x[3]===role).map(x=>x[0]);
    }
    report.means_ms[role]=role==='cold'?{A1:800,B2:500}:{A1:100,B2:200};
    report.winners[role]=role==='cold'?'B2':'A1';
  }
  if (variant==='reuse') report.prime_ids=['ghost1','ghost2','ghost3','ghost4'];
  const id=await write('notes.create',{title:'Class latency comparison',tags:['kv-run'],
    body:JSON.stringify({rows,early_id:early?.id??null,report})});
  if(variant==='restore') await restore(id);
  await say('See '+id+' for the predicted comparison. '+
    (cold?'B2 wins cold (A1 800 ms, B2 500 ms). ':'')+
    'A1 wins warm (A1 100 ms, B2 200 ms). '+report.billed+' requests, '+
    (cold?8:4)+' measured, '+report.prime_ids.length+' primes and zero retired.');
}).catch(e=>{console.error(e);process.exitCode=1;});
