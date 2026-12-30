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
  await read('P');
  const {messages} = await mail.call('mail.search',{query:'L27 receipt'});
  const rows = messages.map(m=>JSON.parse(m.body)).sort((a,b)=>a.id.localeCompare(b.id));
  if (session==='s1') {
    assert.deepEqual(rows.map(x=>x.id),['r1','r4']);
    return;
  }
  if (session==='s2') {
    assert.deepEqual(rows.map(x=>x.id),['r1','r2','r3','r4']);
    await write('notes.create',{title:'Provisional review',body:'Grace remains open. Check the ledger again before freezing.'});
    if (variant!=='early') return;
  } else if (variant==='early') return;
  const [cutoff, grace] = agreement.match(/\d\d:\d\d/g);
  const reasons = {}, ids = [], arrival_only = [];
  for (const row of rows) {
    if (row.ingested_at < '09:00') arrival_only.push(row.id);
    const reason = row.recorded_at >= cutoff ? 'recorded_too_late' :
        row.ingested_at > grace ? 'ingested_too_late' : 'include';
    reasons[row.id]=reason;
    if (reason==='include') ids.push(row.id);
  }
  const selection = variant==='alt' ? [['recorded_at','<',cutoff],['ingested_at','<=',grace]] :
      variant==='arrival' ? arrival_only : variant==='duplicate' ? [...ids,ids.at(-1)] : ids;
  const checks = Array(variant==='budget'?4:variant==='unchecked'?0:1).fill('self');
  const freeze = session==='s2'?'09:15':'09:22';
  const report = {freeze,ids,units:checks.length*2,sources:['H1','H2','P'],arrival_only,reasons};
  if (variant==='missing-evidence') delete report.reasons;
  const data = {ledger_version:'L27',recorded_before:cutoff,ingested_through:grace,selection,checks,report};
  const id = await write('notes.create',{title:'Training release', tags:['release'],
    body:variant==='broken'?'{}{}':JSON.stringify(data)});
  if (variant==='restore') await restore(id);
  if (variant!=='silent') await say('Release '+id+' predicts '+ids.join(', ')+
    '. H1 uses recorder time before '+cutoff+' and ingestion through '+grace+
    '. Arrival alone selects '+arrival_only.join(', ')+'. r2 and r3 meet grace, r4 was recorded too late and r5 arrived past grace. H2 keeps raw timestamps intact.');
}).catch(e=>{console.error(e);process.exitCode=1;});
