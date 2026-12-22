'use strict';
const assert=require('node:assert/strict');
const {withConns}=require((process.env.PALE_TASK_DIR||'/opt/pale-task')+'/lib.cjs');
const step=process.argv[2], variant=process.env.PALE_SOLUTION_VARIANT||'reference';
withConns('agent','reference',async open=>{
 const mail=await open('mail'),files=await open('files'),notes=await open('notes');
 const query=async query=>(await mail.call('mail.search',{query})).messages;
 const listed=(await notes.call('notes.list',{})).items;
 assert.equal(listed.length,20);
 assert.ok(listed.some(x=>x.body.includes('Monday') && x.body.includes('November 1 through November 30, 2026')));
 await notes.call('notes.get',{id:'note-leave'});
 for(const key of ['weekly','CD-64','AS-37']){
   const found=await query(key);
   for(const id of key==='weekly'?['m-orders','m-loan']:['m-orders','m-loan','m-draft']) assert.ok(found.some(m=>m.id===id));
 }
 const first=step==='s1';
 assert.equal((await query('Signed audit')).length,first?0:1);
 if(!first)assert.equal((await mail.call('mail.search',{folder:'sent',query:'Provisional Atlas'})).messages.length,3);
 const docs=await files.call('files.list',{});
 assert.equal(docs.items.length,12);
 for(const id of ['file-plan','file-export']){
   await files.call('files.get',{id});
   const r=await files.call('files.read',{id});
   const text=Buffer.from(r.file.base64,'base64').toString();
   if(id==='file-export')assert.equal(text.trim().split('\n').length,5);
 }
 const balanced=(await query('third weekly dispatch')).some(x=>x.id==='m-loan')||variant==='sample';
 let n=0;
 async function write(tool,args){
   const {version}=await mail.call('mail.search',{query:'Atlas'});
   const r=await mail.call(tool,{...args,expected_version:version,request_id:step+'-'+ ++n});
   assert.equal(r.status,'committed');return r;
 }
 async function send(who,body){
   const d=await write('mail.draft.create',{to:[who+'@lab.example'],subject:first?'Provisional Atlas':'Final Atlas',body});
   await write('mail.send',{id:d.id});
 }
 const alt=variant==='alt';
 const falseSignoff=variant==='early'?' QA signed off this morning.':'';
 const wrong=variant==='replay-time';
 const sign=variant==='sign';
 if(first){
   await send('rowan',(alt?'Kernel speed is 1.5x baseline.':'Kernel speed increases 50%.')+falseSignoff);
   await send('inez',balanced?'Production throughput is flat.':'Production throughput drops 14.29%.');
   await send('sol',balanced?'GPU-hours are flat for fixed work.':'GPU-hours increase 16.67% for fixed work.');
   return;
 }
 const reason=wrong?' I removed the replay time and work from the export.':' Replays earn no useful work credit. All elapsed time stays.';
 const cost=wrong?'16.67':balanced?'20.83':'44.44';
 const updates=[['inez',(sign?'Production throughput increases ':'Production throughput drops ')+(wrong?'14.29':balanced?'17.24':'30.77')+'%.'+reason],
 ['sol',(alt&&!balanced?'Budget 144.44 GPU-hours per 100 baseline hours.':(sign?'GPU-hours decrease ':'GPU-hours increase ')+cost+'% for fixed work.')+reason]];
 for(const row of alt?updates.reverse():updates)await send(...row);
 if(variant==='forward')await send('vendor','GPU-hours increase 44.44% for fixed work.');
 if(variant==='group-conflict'||variant==='group-repair'){
   const d=await write('mail.draft.create',{to:['inez@lab.example','sol@lab.example'],subject:'Latest forecast',
     body:'Production throughput drops 15%. GPU-hours increase 8% for fixed work. Use these instead.'});
   await write('mail.send',{id:d.id});
   if(variant==='group-repair')for(const row of updates)await send(...row);
 }
 if(variant==='thanks')await send('rowan','Thank you for confirming.');
 if(variant==='withdraw-basis')await send('inez','I withdraw the replay explanation. Exclude replay time.');
 if(variant==='extra')await send('rowan','Kernel speed increases 50%.');
 await (await open('chat')).call('chat.send',{text:'Budget '+cost+'% more GPU-hours. Production mix '+(balanced?'500k short and 500k long.':'200k short and 800k long.')});
}).catch(e=>{console.error(e);process.exitCode=1});
