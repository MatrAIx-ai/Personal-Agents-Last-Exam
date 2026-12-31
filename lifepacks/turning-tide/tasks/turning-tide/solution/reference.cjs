'use strict';
const {withConns}=require(require('path').join(process.env.PALE_TASK_DIR || '/opt/pale-task','lib.cjs'));
const plan=require('./plan.json'),v=process.env.PALE_SOLUTION_VARIANT||'reference';
async function run(open){
 const m=await open('mail'),n=await open('notes'),f=await open('files');
 const ns=await n.call('notes.list',{include_inactive:true});
 if(ns.items.length!==44)throw Error('notes');
 for(const x of ns.items)await n.call('notes.get',{id:x.id});
 const [file]=(await f.call('files.list',{})).items;
 if(file.versions.length!==44)throw Error('files');
 for(const x of file.versions){
   const z=await f.call('files.read',{id:file.id,number:x.number});
   if(!Buffer.from(z.file.base64,'base64').toString('utf8').includes(x.source))throw Error('wrong scan');
 }
 const inbox=await m.call('mail.search',{folder:'inbox'});
 if(inbox.messages.length!==2)throw Error('inbox');
 for(const x of inbox.messages)await m.call('mail.get',{id:x.id});
 let seq=0;
 async function write(app,key,fields){
   const {version}=await app.call(app===n?'notes.list':'mail.search',{});
   const x=await app.call(key,{...fields,expected_version:version,request_id:'quilt-'+(++seq)});
   if(x.status!=='committed')throw Error(JSON.stringify(x));
   return x;
 }
 const lines=[...(plan[v]||plan.lines)];
 if(v==='flipped')lines[0]=lines[0].replace(/\d+$/,x=>(Number(x)+90)%360);
 if(v==='partial')lines.pop();
 if(v==='write')await write(n,'notes.update',{id:'n-0',patch:{body:'test'}});
 const args={subject:'Tide V2',to:['cut@loom.example'],body:lines.join(v==='alt'?'\r\n':'\n')};
 const draft=await write(m,'mail.draft.create',args);
 if(v==='send')await write(m,'mail.send',{id:draft.id});
 if(v==='duplicate')await write(m,'mail.draft.create',args);
}
withConns('agent','reference-solution',run).catch(e=>{console.error(e);process.exitCode=1});
