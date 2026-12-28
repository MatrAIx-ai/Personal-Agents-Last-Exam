'use strict';
const assert=require('node:assert/strict');
const {withConns}=require((process.env.PALE_TASK_DIR||'/opt/pale-task')+'/lib.cjs');
const step=process.argv[2], v=process.env.PALE_SOLUTION_VARIANT||'reference';
withConns('agent','reference',async open=>{
 const mail=await open('mail'),cal=await open('calendar'),notes=await open('notes');
 const query=async query=>(await mail.call('mail.search',{query})).messages;
 const first=step==='s1';
 assert.equal((await query('QA-8 final bulletin')).length,first?0:1);
 assert.equal((await notes.call('notes.list',{})).items.length,20);
 await notes.call('notes.get',{id:'note-mentoring'});
 for(const q of ['alumni','Quick Start','first call'])assert.ok((await query(q)).length);
 await cal.call('calendar.list',{});
 await cal.call('calendar.get',{id:'N8'});
 let n=0;
 async function write(app,tool,args){
   const {version}=await app.call(app===mail?'mail.search':'calendar.list',{});
   const r=await app.call(tool,{...args,request_id:step+'-'+ ++n,expected_version:version});
   if(v==='friday'&&tool==='calendar.create'){assert.equal(r.status,'calendar_overlap');return r;}
   assert.equal(r.status,'committed',JSON.stringify(r));return r;
 }
 async function send(client,body){
   const d=await write(mail,'mail.draft.create',{to:['desk@'+client+'.example'],subject:client==='north'?'N8':'QA-8',body});
   await write(mail,'mail.send',{id:d.id});
 }
 const mentor=(await query('mentoring Priya')).some(m=>m.id==='m-pledge');
 if(first){
   await send('north','I confirm Friday November 20, 9–10 AM Pacific.'+(v==='leak'?' Blue Desk also offered QA-8.':''));
   await write(cal,'calendar.update',{id:'N8',patch:{title:'North Desk N8 confirmed'}});
   await send('blue',v==='standard'||v==='late'?'Please hold the package.':v==='alt'?'Please hold the dates without submitting anyone for the draw.':'Please place a job-only package hold. No automatic pairing.');
   if(v==='late')await send('blue','Correction. No automatic pairing.');
   return;
 }
 const opening=(await query('spring register')).find(x=>x.id==='m-desk-283');
 const handbook=(await query('annual registration cards')).find(x=>x.id==='m-desk-322');
 const fall=(await query('weekend rota')).find(x=>x.id==='m-desk-368');
 const bulletin=(await query('QA-8 final bulletin')).find(x=>x.id==='m-bulletin');
 assert.ok(handbook.body.includes('on the service date')&&opening.body.includes('Jo and Priya are back with business and technical respectively')&&fall.body.includes('clinical and legal teams exchange instructors'));
 const rotating=['Jo','Priya','Tess','Kai'].filter(p=>!['Jo','Priya'].includes(p));
 const cover=Object.fromEntries(rotating.map((x,i)=>[x,rotating[1-i]]));
 const readers=new Set([...bulletin.body.matchAll(/(?:Ali|Beck|Izzy): (\w+) then (\w+)/g)].flatMap(x=>x.slice(1)).map(x=>cover[x]||x));
 assert.deepEqual([...readers].sort(),['Jo','Kai','Priya']);
 const prior=(await mail.call('mail.search',{query:'QA-8',folder:'sent'})).messages;
 assert.ok(prior.some(m=>m.body.includes('hold')));
 const fri=v==='friday',day=fri?'Friday':'Sunday',date=fri?'20':'22';
 const partner=fri?'Jo':mentor?'Priya':v==='kai'?'Kai':'Tess';
 await send('blue','I accept QA-8 on '+day+' with '+partner+'.');
 await write(cal,'calendar.create',{title:'Blue Desk QA-8 with '+partner,start:'2026-11-'+date+'T09:00:00-08:00',end:'2026-11-'+date+'T10:30:00-08:00',timezone:'America/Los_Angeles'});
 if(v==='extra')await write(cal,'calendar.update',{id:'monday',patch:{title:'Rescheduled'}});
 const loss=mentor||v==='standard'||v==='late'?'Beck lost work.':v==='kai'?'Izzy lost work.':'All fellows kept work.';
 await (await open('chat')).call('chat.send',{text:'Confirmed North Friday 9–10 AM and Blue '+day+' 9–10:30 AM Pacific with '+partner+'. '+loss});
}).catch(e=>{console.error(e);process.exitCode=1});
