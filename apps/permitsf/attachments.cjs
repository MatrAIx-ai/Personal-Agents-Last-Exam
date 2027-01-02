'use strict';
// Attachment contents remain in Core's account-bound parent asset store.
// This module owns only relation metadata and bounded upload validation.
const crypto=require('node:crypto');
const FILE_MAX=160*1024, ACTIVE_MAX=384*1024, MAX_PER_APPLICATION=8;
const EXT={'application/pdf':/\.pdf$/i,'image/png':/\.png$/i,'image/jpeg':/\.jpe?g$/i,'text/plain':/\.txt$/i};
const fail=(code,msg)=>{throw Object.assign(new Error(msg),{code});};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const mimeError=()=>fail('invalid_attachment','File contents do not match the declared format.');
function dimensions(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>8192||height>8192||width*height>20000000)fail('invalid_attachment','Image dimensions exceed the local document limit.');
 return {image:{width,height}};
}
function pngMedia(b){
 if(b.length<45||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))mimeError();
 let offset=8,width,height,idat=false,end=false;
 while(offset+12<=b.length){
  const n=b.readUInt32BE(offset),kind=b.toString('ascii',offset+4,offset+8),next=offset+12+n;
  if(next>b.length||!/^[A-Za-z]{4}$/.test(kind))mimeError();
  if(offset===8){
   if(kind!=='IHDR'||n!==13)mimeError();
   width=b.readUInt32BE(offset+8);height=b.readUInt32BE(offset+12);
  } else if(kind==='IHDR')mimeError();
  if(kind==='IDAT')idat=true;
  if(kind==='IEND'){if(n!==0||next!==b.length)mimeError();end=true;break;}
  offset=next;
 }
 if(!idat||!end)mimeError();
 return dimensions(width,height);
}
function jpegMedia(b){
 if(b.length<20||b[0]!==255||b[1]!==216||b[2]!==255||b[b.length-2]!==255||b[b.length-1]!==217)mimeError();
 const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
 let i=2,w,h,scan=false;
 while(i+2<b.length){
  if(b[i++]!==255)mimeError();while(b[i]===255)i++;
  const marker=b[i++];
  if(marker===0xda){scan=true;break;}
  if(marker===0xd9||marker===0x00||i+2>b.length)mimeError();
  if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
  const n=b.readUInt16BE(i);
  if(n<2||i+n>b.length)mimeError();
  if(sof.has(marker)){if(n<8)mimeError();h=b.readUInt16BE(i+3);w=b.readUInt16BE(i+5);}
  i+=n;
 }
 if(!scan||!w||!h)mimeError();
 return dimensions(w,h);
}
function decode(file){
 if(!file||typeof file!=='object'||!Object.hasOwn(EXT,file.mime_type)||typeof file.filename!=='string'||!EXT[file.mime_type].test(file.filename)||
    file.filename.length>120||file.filename.startsWith('.')||/[\\/\x00-\x1f\x7f]/.test(file.filename))fail('invalid_attachment','Use a PDF, PNG, JPEG or text filename without directory paths.');
 if(typeof file.base64!=='string'||file.base64.length>4*Math.ceil(FILE_MAX/3)||file.base64.length%4||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(file.base64))fail('invalid_attachment','Upload must be canonical base64 within the 160 KiB per-file limit.');
 const bytes=Buffer.from(file.base64,'base64');
 if(!bytes.length||bytes.length>FILE_MAX||bytes.toString('base64')!==file.base64||typeof file.sha256!=='string'||file.sha256!==hash(bytes))fail('invalid_attachment','File size, encoding or SHA-256 does not match.');
 let media={};
 if(file.mime_type==='application/pdf'){
  if(bytes.length<20||!/^%PDF-[12]\.[0-9]/.test(bytes.toString('ascii',0,8))||!/%%EOF\s*$/.test(bytes.toString('ascii',Math.max(0,bytes.length-1024))))mimeError();
  // Local files are downloadable, never interpreted or executed by this App.
 } else if(file.mime_type==='image/png')media=pngMedia(bytes);
 else if(file.mime_type==='image/jpeg')media=jpegMedia(bytes);
 else {
  try{if(new TextDecoder('utf-8',{fatal:true}).decode(bytes).includes('\0'))mimeError();}
  catch{mimeError();}
 }
 return {bytes:bytes.length,media};
}
const list=x=>structuredClone(x.attachments??[]);
function draft(x){if(x.status!=='draft')fail('invalid_state','Only draft attachments can be changed.');}
function add(ctx,d,x,file){
 draft(x);
 const checked=decode(file),existing=x.attachments??[];
 if(existing.length>=MAX_PER_APPLICATION)fail('capacity_reached','This application already has eight attachments.');
 if(existing.some(a=>a.sha256===file.sha256&&a.filename===file.filename))fail('duplicate_attachment','That file is already attached.');
 const total=d.applications.flatMap(a=>a.attachments??[]).reduce((n,a)=>n+a.bytes,0);
 if(total+checked.bytes>ACTIVE_MAX)fail('capacity_reached','This run has reached its local attachment size limit.');
 if(!ctx.assets?.add)fail('unsupported_capability','The Core attachment writer is required.');
 const [asset_id]=ctx.assets.add({object_type:'application',object_id:x.id,files:[{filename:file.filename,mime_type:file.mime_type,base64:file.base64,sha256:file.sha256,media:checked.media}]});
 const metadata={asset_id,filename:file.filename,mime_type:file.mime_type,bytes:checked.bytes,sha256:file.sha256,created_at:ctx.virtual_now};
 x.attachments=[...existing,metadata];return structuredClone(metadata);
}
function locate(x,id){
 const a=(x.attachments??[]).find(a=>a.asset_id===id);
 if(!a)fail('not_available','Attachment is not associated with this application.');
 return a;
}
function read(ctx,x,id){
 locate(x,id);if(!ctx.assets?.read)fail('unsupported_capability','The Core attachment reader is required.');
 return ctx.assets.read(id);
}
function remove(x,id){
 draft(x);const a=locate(x,id);x.attachments=x.attachments.filter(x=>x.asset_id!==id);return structuredClone(a);
}
function references(d){
 if(!d.signed_in)return [];
 return d.applications.filter(x=>!x.claim_code).flatMap(x=>(x.attachments??[]).map(a=>({asset_id:a.asset_id,object_id:x.id,object_type:'application'})));
}
function validateSeed(d){
 const ids=new Set();let total=0;
 for(const x of d.applications){
  if(x.attachments===undefined)continue;
  if(!Array.isArray(x.attachments)||x.attachments.length>MAX_PER_APPLICATION)fail('invalid_seed','Invalid application attachments.');
  for(const a of x.attachments){
   if(!a||typeof a.asset_id!=='string'||!/^att-[a-f0-9]{40}$/.test(a.asset_id)||ids.has(a.asset_id)||typeof a.filename!=='string'||!Object.hasOwn(EXT,a.mime_type)||!EXT[a.mime_type].test(a.filename)||a.filename.length>120||a.filename.startsWith('.')||/[\\/\x00-\x1f\x7f]/.test(a.filename)||
      !Number.isInteger(a.bytes)||a.bytes<1||a.bytes>FILE_MAX||typeof a.sha256!=='string'||!/^[a-f0-9]{64}$/.test(a.sha256)||!Number.isFinite(Date.parse(a.created_at)))fail('invalid_seed','Invalid attachment metadata.');
   ids.add(a.asset_id);total+=a.bytes;
  }
 }
 if(total>ACTIVE_MAX)fail('invalid_seed','Attachment budget exceeds the local run limit.');
}
module.exports={add,list,read,remove,references,validateSeed,decode,FILE_MAX,ACTIVE_MAX,MAX_PER_APPLICATION};
