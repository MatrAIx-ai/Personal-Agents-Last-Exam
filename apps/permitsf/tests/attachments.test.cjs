'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const A=require('../attachments.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function upload(filename,mime_type,b){b=Buffer.from(b);return {filename,mime_type,base64:b.toString('base64'),sha256:hash(b)};}
const inputs=['pdf','png','jpg'].map(ext=>upload('example-plan.'+ext,({pdf:'application/pdf',png:'image/png',jpg:'image/jpeg'})[ext],fs.readFileSync(path.join(__dirname,'fixture-docs','example-plan.'+ext))));
function setup(){
 const x={id:'application-1',status:'draft'},other={id:'application-2',status:'draft'},d={signed_in:true,applications:[x,other]},stored=new Map(),ctx={virtual_now:'2026-12-01T09:00:00Z'};
 ctx.assets={add({object_type,object_id,files}){assert.equal(object_type,'application');return files.map(f=>{const id='att-'+hash(Buffer.from(object_id+f.filename+f.sha256)).slice(0,40);stored.set(id,f);return id;});},read(id){if(!A.references(d).some(x=>x.asset_id===id))throw Object.assign(new Error('no relation'),{code:'not_available'});return stored.get(id);}};
 return {ctx,d,x,other,stored};
}
test('actual PDF, PNG, JPEG bytes accepted with exact hash and raster dimensions',()=>{
 const {ctx,d,x}=setup();for(const f of inputs){const a=A.add(ctx,d,x,f);assert.equal(a.bytes,Buffer.from(f.base64,'base64').length);let read=A.read(ctx,x,a.asset_id);assert.equal(read.base64,f.base64);assert.equal(read.sha256,f.sha256);if(f.mime_type.startsWith('image'))assert.deepEqual(read.media.image,{width:120,height:80});}
 assert.equal(A.list(x).length,3);assert.equal(A.references(d).length,3);A.validateSeed(d);
});
test('reject hash, MIME, noncanonical encoding, paths, truncated raster and oversized content',()=>{
 const {ctx,d,x,stored}=setup(),f=inputs[0],bad=[
  {...f,sha256:'0'.repeat(64)},{...f,mime_type:'image/png',filename:'x.png'},
  {...f,filename:'../example-plan.pdf'},{...f,base64:f.base64+'='},
  upload('fake.png','image/png',Buffer.from('not a PNG')),
  upload('fake.jpg','image/jpeg',Buffer.from([255,216,255,1,255,217])),
  upload('large.txt','text/plain',Buffer.alloc(A.FILE_MAX+1,88))
 ];for(const a of bad)assert.throws(()=>A.add(ctx,d,x,a),{code:'invalid_attachment'});
 assert.equal(stored.size,0);assert.equal(A.list(x).length,0);
});
test('parent relation, sign-out, claim gating and removal deny bytes; draft-only changes',()=>{
 const {ctx,d,x,other}=setup(),a=A.add(ctx,d,x,inputs[0]);
 assert.throws(()=>A.read(ctx,other,a.asset_id),{code:'not_available'});
 d.signed_in=false;assert.deepEqual(A.references(d),[]);assert.throws(()=>ctx.assets.read(a.asset_id),{code:'not_available'});
 d.signed_in=true;x.claim_code='unclaimed';assert.deepEqual(A.references(d),[]);delete x.claim_code;
 x.status='submitted';assert.throws(()=>A.remove(x,a.asset_id),{code:'invalid_state'});assert.throws(()=>A.add(ctx,d,x,inputs[1]),{code:'invalid_state'});
 x.status='draft';assert.throws(()=>A.add(ctx,d,x,inputs[0]),{code:'duplicate_attachment'});A.remove(x,a.asset_id);
 assert.throws(()=>A.read(ctx,x,a.asset_id),{code:'not_available'});assert.throws(()=>ctx.assets.read(a.asset_id),{code:'not_available'});
});
test('active file budget and malformed seed are enforced',()=>{
 const {ctx,d,x}=setup();
 for(let i=0;i<2;i++)A.add(ctx,d,x,upload('note-'+i+'.txt','text/plain',Buffer.alloc(A.FILE_MAX,65+i)));
 assert.throws(()=>A.add(ctx,d,x,upload('third.txt','text/plain',Buffer.alloc(A.FILE_MAX,67))),{code:'capacity_reached'});
 A.validateSeed(d);x.attachments[0].bytes=-1;assert.throws(()=>A.validateSeed(d),{code:'invalid_seed'});
});
