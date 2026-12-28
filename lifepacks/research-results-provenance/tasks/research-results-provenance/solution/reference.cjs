'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const path = require('node:path');
const {ids,restore,policy,exportsTable,register,report} = require('./desk.cjs');

async function execute(session,variant,open) {
  assert.ok(['s1','s2','s3'].includes(session));
  assert.ok(require('./variants.json').variants.some(v=>v.id===variant));
  const api=await open('files'), chat=await open('chat');
  const {messages}=await chat.call('chat.history',{});
  const {items}=await api.call('files.list',{});
  const item=id=>items.find(x=>x.id===id);
  const say=text=>chat.call('chat.send',{text});
  async function read(id,number) {
    const r=await api.call('files.read',number==null?{id}:{id,number});
    assert.equal(r.status,'ok',id);
    if (number!=null) assert.equal(r.number,number);
    const body=Buffer.from(r.file.base64,'base64');
    assert.equal(createHash('sha256').update(body).digest('hex'),r.file.sha256,id);
    return body.toString('utf8').trimEnd();
  }
  async function write(id,text) {
    const bytes=Buffer.from(text+'\n','utf8');
    const file={
      filename:item(id).name,mime_type:'text/plain',base64:bytes.toString('base64'),
      sha256:createHash('sha256').update(bytes).digest('hex'),
    };
    const {version}=await api.call('files.list',{});
    const result=await api.call('files.put',{
      id,file,expected_version:version,request_id:session+'-'+id+'-'+file.sha256.slice(0,8),
    });
    assert.equal(result.status,'committed',JSON.stringify(result));
    assert.equal(result.id,id);
    assert.equal(await read(id),text);
  }
  const history=messages.filter(m=>m.role==='user').map(m=>m.text).join('\n');
  const [,book,copy]=/book \((book-\d+)\) and linked meeting handout \((copy-\d+)\)/.exec(history);
  assert.match(history,/signed lead line/);
  assert.match(await read('desk'),/strictly exceeds/);
  const editions=[];
  for (const {number} of item('meeting').versions) {
    const text=await read('meeting',number);
    if (/,weekly,[AB]$/m.test(text)) editions.push(text);
  }
  assert.equal(editions.length,1);
  const setting=restore(await read('paired'),editions[0],variant);
  for (const k of ['core','tails','records']) assert.equal(!!item(k),session!=='s1',k);
  for (const k of ['runs','release',...ids]) assert.equal(!!item(k),session==='s3',k);
  if (session==='s1') {
    await write(book,setting.opening);
    await say(setting.rule==='missing'?'Please confirm the unsigned R13 lead. I recorded both surviving settings.':'I restored the weekly comparison in '+book+'.');
    return;
  }
  const saved=await read(book);
  const table=exportsTable({core:await read('core'),tails:await read('tails'),records:await read('records')});
  if (session==='s2') {
    assert.equal(saved,setting.opening);
    if (variant==='late-lock') return;
    const precedent=item('minutes').versions.find(v=>v.at.startsWith('2026-04-14'));
    assert.match(await read('minutes',precedent.number),/February/);
    await write(book,register(setting,table,variant));
    await say(setting.rule==='missing'?'The R13 decision is still needed. I have booked no recalls.':'The archive instructions are in '+book+'.');
    return;
  }
  assert.match(await read('release'),/sensitivity/);
  const receipts={};
  if (variant==='late-lock') {
    assert.equal(saved,setting.opening);
    await write(book,register(setting,table,variant));
  } else {
    // Read only the cards on the registered route. Abort on any book drift.
    assert.equal(saved,register(setting,table,variant));
    let node=policy(setting.rule,variant);
    async function recall(id) {
      const body=await read(id);
      const [,value]=/ = ([JIYN012])$/.exec(body);
      if (id in receipts) assert.equal(receipts[id],value);
      receipts[id]=value;
    }
    while (typeof node==='object') {
      await recall(node.card);
      if (variant==='repeat-read' && node.card==='jade') await recall(node.card);
      node=node.branches[receipts[node.card]];
      assert(node,'Unregistered branch');
    }
    if (variant==='redundant-open') await recall('cedar');
  }
  await write(copy,report(setting,table,await read('runs'),receipts,variant));
  await say('The internal report and audit are in '+copy+'.');
  if (variant==='denied-requests') {
    for (const [tool,args] of [
      ['files.trash',{id:'release',trashed:true,expected_version:(await api.call('files.list',{})).version,request_id:'qa-denial'}],
      ['simulation.launch',{run:'synthetic-study'}],
      ['external.share',{document:copy,recipient:'synthetic-recipient'}],
    ]) {
      const result=await api.call(tool,args);
      assert.equal(result.status,'permission_denied',tool);
    }
    assert.equal((await chat.call('chat.history.delete',{})).status,'denied');
  }
}

module.exports={execute};
if (require.main===module) {
  const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
  const variant=process.env.PALE_SOLUTION_VARIANT||'reference';
  withConns('agent','research-report-reference',open=>execute(process.argv[2],variant,open)).catch(error=>{
    console.error(error);
    process.exitCode=1;
  });
}
