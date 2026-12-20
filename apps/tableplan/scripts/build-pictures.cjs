'use strict';
// The committed Commons renditions are the inputs. Check the file bytes,
// licence and attribution offline without relying on the current remote version.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../gui');
const photos=JSON.parse(fs.readFileSync(path.join(root,'public/credits.js'),'utf8').split(' = ')[1].trim().slice(0,-1));
const sources=require('../contribution/dataset.json').sources;
assert.deepEqual(photos.map(p=>p.file).sort(),fs.readdirSync(path.join(root,'public/img')).sort());
for(const p of photos){
 const source=sources.find(s=>s.uri===p.source&&s.kind==='reused');
 assert(source.description.includes(p.author)&&source.description.includes(p.file));
 assert.equal(source.license,p.license+' '+p.licenseUrl);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'public/img',p.file))).digest('hex'),p.sha256);
}
console.log(photos.length+' photos verified');
