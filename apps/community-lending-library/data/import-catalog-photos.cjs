'use strict';
// Run only on the 44 verified original photos and manifest approved for this project.
// No network fetch or general license grant. Output uses stable same-origin JPEG paths.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const facts=require('./indy-public-facts.json'),src=path.resolve(process.argv[2]||'.');
const manifestFile=path.join(src,'photos.json');
const root=path.resolve(__dirname,'../gui/photos');
const rows=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
assert.ok(Array.isArray(rows));assert.equal(rows.length,44);
const index=new Map(rows.map(r=>[r.id,r]));
assert.equal(index.size,44);
const allowedMedia=new Map([['jpg','image/jpeg'],['png','image/png'],['webp','image/webp']]);
function mimeOf(b){if(b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))return 'image/png';if(b.readUInt16BE(0)===0xffd8)return 'image/jpeg';if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'image/webp';return null;}
const distinctHashes=new Set(),distinctImages=new Set();
const entries=Object.entries(facts.rows).map(([id,f])=>{
 const row=index.get(id);assert.ok(row,id);
 assert.equal(row.record_url,f.record_url,id);
 assert.ok(/^i[1-9]\d*\.(jpg|png|webp)$/.test(row.file),row.file);
 assert.equal(path.parse(row.file).name,id.toLowerCase());
 const image=row.source_url||row.image_url;
 assert.match(image,/^https:\/\//);
 assert.ok(!distinctImages.has(image),id+' shares an image URL');distinctImages.add(image);
 const b=fs.readFileSync(path.join(src,row.file));
 const actual=crypto.createHash('sha256').update(b).digest('hex'),mime=mimeOf(b);
 assert.equal(actual,row.sha256,id);assert.equal(mime,allowedMedia.get(path.extname(row.file).slice(1)),id);
 assert.ok(!distinctHashes.has(actual),id+' shares photo bytes');distinctHashes.add(actual);
 const jpeg=execFileSync('magick',['-','-background','white','-alpha','remove','-alpha','off','-colorspace','sRGB','-strip','-interlace','none','-sampling-factor','4:4:4','-quality','90','jpeg:-'],{input:b,maxBuffer:5000000});
 assert.equal(mimeOf(jpeg),'image/jpeg');
 return {b:jpeg,entry:{item_id:id,catalog_title:f.name,description:f.description,file:'photos/'+id.toLowerCase()+'.jpg',mime:'image/jpeg',bytes:jpeg.length,sha256:crypto.createHash('sha256').update(jpeg).digest('hex'),original_mime:mime,original_sha256:actual,source_url:row.record_url,source_file:image,creator:row.credit||'Indianapolis Public Library Library of Things (myTurn) catalog',photographer:row.photographer||null,permission:'Project-specific photo use, arranged by project contacts and confirmed by the submission owner; no general license or MIT grant.',changes:'Original catalog photo preserved in composition; white alpha compositing where applicable, stripped metadata, re-encoded as sRGB JPEG, no resizing.'}};
});
for(const f of fs.readdirSync(root))if(/^i\d+\.(?:jpg|png|webp)$/.test(f))fs.unlinkSync(path.join(root,f));
for(const {b,entry} of entries)fs.writeFileSync(path.join(root,path.basename(entry.file)),b);
const credits=entries.map(x=>x.entry);
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const list=credits.map(r=>'<li id="'+r.item_id+'"><strong>'+esc(r.catalog_title)+'</strong><br>'+esc(r.creator)+' · <a href="'+esc(r.source_url)+'" rel="noreferrer">Catalog record</a> · <a href="'+esc(r.source_file)+'" rel="noreferrer">Original photo</a><br><small>Local '+esc(r.mime)+'; source SHA-256 '+r.original_sha256+'; local SHA-256 '+r.sha256+'</small></li>').join('\n');
fs.writeFileSync(path.join(root,'credits.json'),JSON.stringify(credits,null,2)+'\n');
fs.writeFileSync(path.join(root,'credits.html'),'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Catalog photo credits</title><link rel="stylesheet" href="/shared/style.css"></head><body><main><h1>Catalog photo credits</h1><p>Original Indianapolis Public Library Library of Things catalog photographs are included only for the PALE project as arranged. Not MIT and no general license or transfer of rights is implied. Names of individual photographers were not listed. No remote photos are loaded by the App.</p><p><a href="/">Back to catalog</a></p><ol>'+list+'</ol></main></body></html>\n');
console.log('Packaged '+credits.length+' original catalog photographs in local JPEG format with record and source attribution.');
