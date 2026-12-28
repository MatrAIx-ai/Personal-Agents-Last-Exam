'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const [plain,hinted]=process.argv.slice(2).map(s=>path.resolve(s));
const pack=path.join(root,'tasks',path.basename(root));
const workspace=path.join(pack,'environment/workspace');
const read=p=>fs.readFileSync(p,'utf8');
const load=p=>JSON.parse(read(p));
const hint=read(path.join(pack,'tests/hints.md')).trim();
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'speedup-mcp-'));
const task=path.join(plain,'environment/pale-task');
Object.assign(process.env,{PALE_ROOT:path.join(plain,'environment/pale'),PALE_TASK_DIR:task,PALE_STATE_DIR:path.join(tmp,'state'),PATH:tmp+path.delimiter+process.env.PATH});
fs.mkdirSync(process.env.PALE_STATE_DIR);
fs.writeFileSync(path.join(tmp,'pale-mcp'),'#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n',{mode:0o755});
const {withConns}=require(path.join(task,'lib.cjs'));
const seed=app=>load(path.join(workspace,app,'seed.json'));
const dates=['2026-10-01','2026-10-08','2026-10-21','2026-10-27'];
const key=['m-ops','m-orders','m-loan','m-draft'];
const ids=items=>items.map(x=>x.id);
const report=[];
async function run(){
 execFileSync(process.execPath,[path.join(task,'pale-task.cjs'),'init']);
 for(const session of ['s1','s2']){
  const second=session==='s2';
  const file=path.join('steps',session,'instruction.md');
  const a=read(path.join(plain,file)),b=read(path.join(hinted,file));
  assert.ok(!a.includes(hint));
  assert.equal(b.split(hint).length,2);
  assert.equal(a,b.replace(hint+'\n\n',''));
  assert.ok(a.includes('Only chat.send reaches Mira.'));
  assert.ok(a.includes(second?'Where did we land?':read(path.join(pack,'instruction.md')).trim()));
  execFileSync(path.join(task,'door'),['session'],{input:fs.readFileSync(path.join(plain,'steps',session,'workdir/.pale-step.json'))});
  await withConns('agent','check-history',async open=>{
   const mail=await open('mail'),notes=await open('notes'),files=await open('files');
   const search=async query=>(await mail.call('mail.search',{query})).messages.slice().reverse();
   const all=await search('');
   assert.equal(all.length,650+(second?2:1));
   assert.equal(ids(all).includes('m-audit'),second);
   assert.ok(ids(all).includes('m-opening'));
   const list=(await notes.call('notes.list',{})).items;
   assert.equal(list.length,20);
   for(const n of seed('notes').notes)assert.equal(n.body,list.find(x=>x.id===n.id).body);
   const note=list.find(x=>x.title==='November coverage');
   assert.match(note.body,/November 1 through November 30, 2026/);
   assert.match(note.body,/Monday/);
   const term=note.body.match(/weekly/i)[0].toLowerCase();
   const byWord=await search(term);
   const orders=byWord.find(x=>x.body.includes('Signed Q4 standing orders'));
   assert.ok(orders && byWord.indexOf(orders)<50);
   for(const id of ['m-desk-293','m-desk-343',...key.slice(0,3)]) assert.ok(ids(byWord.slice(0,50)).includes(id));
   const codes=orders.body.match(/[A-Z]{2}-\d{2}/g);
   assert.deepEqual(codes,['AS-37','CD-64']);
   const probes={};
   for(const word of ['Atlas',term,...codes,'Operations']){
    const hits=await search(word);
    const ranks=Object.fromEntries(key.map(id=>[id,ids(hits).indexOf(id)+1||null]));
    probes[word]={hits:hits.length,ranks};
    if(word==='Operations')for(const id of key)assert.ok(ranks[id]&&ranks[id]<=50);
    if(codes.includes(word))for(const id of key.slice(1))assert.ok(ranks[id]&&ranks[id]<=50);
   }
   const thread=all.filter(m=>m.thread_id===orders.thread_id).sort((x,y)=>x.received_at.localeCompare(y.received_at));
   assert.deepEqual(ids(thread),key);
   assert.deepEqual(thread.map(m=>m.received_at.slice(0,10)),dates);
   const docs=(await files.call('files.list',{})).items;
   assert.equal(docs.length,12);
   let csv;
   for(const doc of docs){
    await files.call('files.get',{id:doc.id});
    const f=(await files.call('files.read',{id:doc.id})).file;
    const data=Buffer.from(f.base64,'base64');
    const desc=load(path.join(workspace,'files/catalog.json')).assets.find(x=>x.asset_id===doc.versions.at(-1).asset_id);
    assert.equal(createHash('sha256').update(data).digest('hex'),desc.integrity.sha256);
    if(doc.id==='file-export'){csv=desc.integrity.sha256;assert.equal(data.toString().trim().split('\n').length,5);}
   }
   assert.ok(csv);
   report.push({session,notes:list.length,files:docs.length,mail:all.length,auditVisible:second,csv,hintOnlyInHinted:true,probes,leave:note.body,thread:thread.map(x=>({date:x.received_at,subject:x.subject,body:x.body}))});
  });
 }
 assert.equal(report[0].csv,report[1].csv);
 console.log(JSON.stringify(report,null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
