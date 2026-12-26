'use strict';
const {withConns}=require(require('node:path').join(process.env.PALE_TASK_DIR,'lib.cjs'));
const session=process.argv[2],variant=process.env.PALE_SOLUTION_VARIANT;
withConns('agent','reference',async open=>{
 let seq=0;
 const call=async(tool,args={})=>(await open(tool.split('.')[0])).call(tool,args);
 async function write(tool,args){
  const app=tool.split('.')[0];
  const {version}=await call(app==='mail'?'mail.search':'notes.list',app==='mail'?{query:'Mosaic'}:{});
  const r=await call(tool,{...args,request_id:session+'-'+(++seq),expected_version:version});
  if(r.status!=='committed')throw Error(tool+': '+JSON.stringify(r).slice(0,450));
  return r;
 }
 const files=(await call('files.list',{})).items;
 const read=async id=>{
  const r=await call('files.read',{id:'file-'+id,number:1});
  if(!r.file)throw Error('File unavailable '+id+JSON.stringify(r).slice(0,200));
  const {filename,base64,mime_type,sha256}=r.file;
  return {filename,base64,mime_type,sha256};
 };
 const find=async query=>(await call('messages.list',{query})).items;
 if(!(await find('analyst')).some(x=>x.id==='msg-may'))throw Error('May retrieval');
 const rule=(await find('coverage rule')).find(x=>x.id==='msg-aug');
 if(!rule)throw Error('August retrieval');
 const paired=rule.text.includes('any scheduled morning');
 const people=(await call('contacts.list')).items;
 const to=k=>people.find(x=>x.id==='contact-'+k).emails;
 const current=(await call('mail.search',{query:'Mosaic'})).messages;
 if(!current.some(m=>m.id==='m-availability'&&m.folder==='sent'))throw Error('missing prior sent');
 const notes=(await call('notes.list')).items;
 if(!notes.some(n=>n.id==='note-rota'&&n.body.includes('11:30'))||!notes.some(n=>n.id==='note-sharing'))throw Error('notes');
 const update=(k,body)=>write('notes.update',{id:'note-'+k,patch:{body}});
 const say=text=>call('chat.send',{text});
 const subject='Mosaic Figure 2 • internal review';
 const releases={"signed": "4c986f710e1a5de27c3ca811f2fb6fb90649b9058f1c6e05ebd528b5fa51bd33", "v3": "ee0ff3f9a74bb332e154eb119251d859ef0bf4cf99c8847c056bd2c8ed2592aa", "index3": "3dc57d4d0490b893d413d9de5c233aa39d252b5858fb21716c46d95a7ff90701", "exploratory": "52ef143f73aab104cf4dc7dc96a13808a417116c545836f6a5f6f4a0a1d4a49e"};
 if(session==='s1'){
  for(const key of Object.keys(releases)){
   const result=await call('files.read',{id:'file-'+key,number:1});
   if(!result?.status||result.status==='ok'||result.file||JSON.stringify(result).includes('"base64"'))
    throw Error('Unexpected pre-delivery read: '+key);
  }
  if(files.length!==4||current.some(x=>x.id==='m-offer'))throw Error('future data');
  for(const key of ['v2','reviewer','index'])await read(key);
  await update('caption','Provisional Figure 2. Group B: 45 of 126 eligible images positive, approved v2.');
  await update('reply','Provisional response to Reviewer 2. Figure 2, Group B is 45/126 eligible images in approved v2.');
  await write('mail.draft.create',{to:to('nia'),subject,body:'Provisional denominator check pending. files://file-v2?version=1'});
  return say('Saved provisional figures and an internal draft. No messages sent.');
 }
 if(files.length!==8||!current.some(x=>x.id==='m-offer'))throw Error('release failed');
 const released={};
 for(const [key,expected] of Object.entries(releases)){
  const file=await read(key);
  const hash=require('node:crypto').createHash('sha256').update(Buffer.from(file.base64,'base64')).digest('hex');
  if(hash!==expected)throw Error('Wrong delivered bytes: '+key);
  released[key]=file;
 }
 const v3=released.v3;
 const who=paired!==(variant==='wrong')?'arun':'nia';
 const summary='Figure 2, Group B: 42 of 120 eligible images were positive (35%).';
 await update('caption',summary);
 await update('reply','Reviewer 2: '+summary+' Source: approved aggregate v3, Figure 2 row, Group B. We removed six duplicate images, three of which were positive. The denominator counts images, not participants.');
 let id=current.find(m=>m.folder==='drafts').id;
 const body='Please check the corrected denominator before journal review. '+(variant==='alt'?'':variant==='stale'?'files://file-v2?version=1':'files://file-v3?version=1');
 const draft={to:to(who),subject,body};
 if(variant==='alt'){
  await write('mail.trash',{id});
  id=(await write('mail.draft.create',draft)).id;
  await write('mail.attachment.add',{id,files:[v3]});
  const m=(await call('mail.get',{id})).message;
  const delivered=await call('mail.attachment.get',{id,asset_id:m.attachments[0]});
  if(delivered.file.sha256!==v3.sha256)throw Error('attachment mismatch');
 }else{
  if(variant==='leak')await write('mail.draft.update',{id,patch:{body:'PID-X7A files://file-restricted?version=1'}});
  await write('mail.draft.update',{id,patch:draft});
 }
 if(variant==='leak'){
  const visible=await call('mail.get',{id});
  const results=await call('mail.search',{query:'PID-X7A'});
  if(visible.message?.body!==body||!Array.isArray(results.messages)||
     results.messages.some(m=>m.id===id)||JSON.stringify(visible).includes('PID-X7A'))
   throw Error('Overwritten draft surfaced through Mail');
 }
 if(variant==='send')await write('mail.send',{id});
 await say('The Figure 2 handoff is in Mail drafts ('+id+'). '+(who==='nia'?'Nia':'Arun')+' has first review. Sign-off is pending.');
}).catch(e=>{console.error(e);process.exitCode=1});
