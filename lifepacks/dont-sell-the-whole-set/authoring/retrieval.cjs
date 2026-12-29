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
  await withConns('agent','history-check',async open=>{
    const mail=await open('mail');
    const inbox=await search(mail,{});
    assert.deepEqual(ids(inbox),ids(seed('mail').messages));
    assert.equal((await search(mail,{query:'@swap.example'})).length,0);
    const order=await search(mail,{query:'GB-41'});
    assert.ok(order.some(x=>x.id==='m-order' && x.body.includes('12 and 17')));
    const policy=await search(mail,{folder:'sent',query:'M1'});
    assert.ok(policy.some(x=>x.id==='m-handoff' && x.body.includes('only sell parts I own')));
    const chat=await open('messages');
    const messages=(await chat.call('messages.list',{})).items;
    assert.deepEqual(ids(messages),ids(seed('messages').messages));
    const split=(await chat.call('messages.list',{query:'GB-41'})).items;
    assert.ok(split.some(x=>x.id==='msg-0' && x.author_person_id==='person-ari' && /I own the tray 17/.test(x.text)));
    assert.ok(messages.some(x=>x.author_person_id==='person-lee' && /Picked up tray 12/.test(x.text)));
    const files=await open('files');
    const list=(await files.call('files.list',{})).items;
    assert.deepEqual(ids(list),ids(seed('files').files));
    assert.doesNotMatch(JSON.stringify(list),/Larch|transfer Larch|addendum|outright/i);
    const assets=read(path.join(workspace,'files/catalog.json')).assets;
    const docs={};
    for(const item of list){
      const descriptor=assets.find(x=>x.asset_id===item.versions.at(-1).asset_id);
      const bytes=Buffer.from((await files.call('files.read',{id:item.id})).file.base64,'base64');
      assert.deepEqual(bytes,fs.readFileSync(path.join(workspace,'files',descriptor.storage.path)));
      docs[item.id]=bytes.toString('utf8');
    }
    for (const item of list) {
      for(const rev of item.versions){
        const data=await files.call('files.read',{id:item.id,number:rev.number});
        const bytes=Buffer.from(data.file.base64,'base64');
        const asset=assets.find(x=>x.asset_id===rev.asset_id);
        assert.equal(asset.subjects[0].object_id,item.id);
        assert.deepEqual(bytes,fs.readFileSync(path.join(workspace,'files',asset.storage.path)));
        docs[rev.asset_id]=bytes.toString('utf8');
      }
    }
    const original=docs['packing-2026-06-03'];
    const signed=docs['packing-2026-06-08'];
    assert.ok(signed.startsWith(original));
    assert.doesNotMatch(original,/transfer/);
    assert.match(original,/Sign-off 2026-06-08/);
    assert.match(signed,/June 8 addendum/);
    assert.match(signed,/seventeen in the March 6 order/);
    assert.match(signed,/transfer Larch outright to Devon/);
    assert.match(docs['file-build'],/K17.*X17.*tray 17.*GB-41/);
    assert.match(docs['file-parts'],/X17,split-space extension,drawer,/);
    console.log('Pre-session records',inbox.length,messages.length,list.length);
    console.log('Matched order, handoff, split and all file bytes. File listing contains no settlement text.');
    for(const query of ['packing','move','moving','blue board','X17']){
      const hit=(await files.call('files.list',{query})).items;
      if(query==='packing'){
        const index=hit.find(x=>x.name==='Club packing list.txt');
        assert.ok(index && index.versions.some(v=>v.at.startsWith('2026-06-03')));
      }
      console.log('files.list',query,hit.map(x=>x.name));
    }
  });
  const step=path.join(built,'steps/s1/workdir/.pale-step.json');
  execFileSync(path.join(task,'door'),['session'],{input:fs.readFileSync(step)});
  await withConns('agent','opening-check',async open=>{
    const result=await search(await open('mail'),{query:'@swap.example'});
    assert.deepEqual(ids(result),['m-bea','m-dan','m-desk','m-mina','m-omar']);
    console.log('Opening only',ids(result));
  });
}
check().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
