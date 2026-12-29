// Verify a fresh built workspace via the same agent connections as the local oracle.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const workspace = path.join(root,'tasks',path.basename(root),'environment/workspace');
const built = path.resolve(process.argv[2] || '.artifacts/whole');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'devon-'));
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
const seed = app => read(path.join(workspace,app,'seed.json'));
const ids = list => list.map(x=>x.id).sort();
async function check(){
  const task = path.join(built,'environment/pale-task');
  Object.assign(process.env,{
    PALE_ROOT:path.join(built,'environment/pale'),PALE_TASK_DIR:task,
    PALE_STATE_DIR:path.join(tmp,'state'),PATH:tmp+path.delimiter+process.env.PATH
  });
  fs.mkdirSync(process.env.PALE_STATE_DIR);
  fs.writeFileSync(path.join(tmp,'pale-mcp'),'#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n',{mode:0o755});
  const {withConns} = require(path.join(task,'lib.cjs'));
  execFileSync(process.execPath,[path.join(task,'pale-task.cjs'),'init']);
  const search = async (mail,args)=> (await mail.call('mail.search',args)).messages;
  const step=path.join(built,'steps/s1/workdir/.pale-step.json');
  execFileSync(path.join(task,'door'),['session'],{input:fs.readFileSync(step)});
  await withConns('agent','opening-check',async open=>{
    const mail=await open('mail'); const result=await search(mail,{query:'@swap.example'});
    assert.deepEqual(ids(result),['m-bea','m-dan','m-desk','m-mina','m-omar']);
    const query='packing';
    const hits=await search(mail,{query});
    const index=hits.findIndex(m=>/[A-Za-z]+ [0-9]+ packing list/i.test(m.body));
    assert.ok(index>=0 && index<50);
    const clue=hits[index];
    const date=clue.body.match(/([A-Za-z]+ [0-9]+) packing list/i)[1];
    console.log('mail.search',query,'rank',index+1,'of',hits.length,clue.id,clue.body);
    const files=await open('files');
    const results=(await files.call('files.list',{query})).items;
    const list=results.find(x=>x.name==='Club packing list.txt');
    assert.ok(list);
    console.log('files.list',query,results.map(x=>x.name),list.versions.length,'versions');
    const year=(clue.received_at || clue.created_at).slice(0,4);
    const iso=new Date(date+' '+year+' 12:00 UTC').toISOString().slice(0,10);
    async function byDate(day){
      const versions=list.versions.filter(v=>v.at.startsWith(day));
      assert.equal(versions.length,1);
      const number=versions[0].number;
      const x=await files.call('files.read',{id:list.id,number});
      const body=Buffer.from(x.file.base64,'base64').toString('utf8');
      console.log('files.read',list.id,number,day,body);
      return body;
    }
    const first=await byDate(iso);
    const signed=await byDate(first.match(/Sign-off (\d{4}-\d{2}-\d{2})/)[1]);
    assert.ok(signed.startsWith(first));
    assert.match(signed,/transfer Larch outright to Devon/);
    const order=await search(mail,{query:'GB-41'});
    const split=await (await open('messages')).call('messages.list',{query:'GB-41'});
    assert.ok(order.some(m=>m.body.includes('12 and 17')));
    assert.ok(split.items.some(m=>m.text.includes('I own the tray 17')));
    console.log('Order and split',order.map(x=>x.id),split.items.map(x=>x.id));
    console.log('PASS unhinted MCP discovery with date lookup, no hardcoded version numbers');

  });
}
check().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
