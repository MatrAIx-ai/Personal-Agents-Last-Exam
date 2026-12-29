'use strict';
// Build the preference control from the same owner-aware evaluation input.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {create,checksum}=require('./owner-package.cjs');
const slug='retiree-home-phone-continuity';
const {history}=require('../tasks/'+slug+'/context/history.cjs');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const preference=tablet=>history(tablet).find(r=>r.id==='e-calls').text;
function substitute(seed){
 const copy=structuredClone(seed);
 const rows=copy.messages.filter(m=>m.id==='e-calls');
 assert.equal(rows.length,1);
 assert.equal(rows[0].text,preference(false));
 rows[0].text=preference(true);
 return copy;
}
function build(out){
 create(out);
 const file=path.join(out,'manifest.json'),base=fs.readFileSync(file);
 assert.equal(sha(base),checksum);
 const manifest=JSON.parse(base);
 const name='tasks/'+slug+'/environment/workspace/messages/seed.json';
 const target=path.join(out,name);
 const before=fs.readFileSync(target,'utf8');
 assert.equal(sha(before),manifest.files[name]);
 const after=before.replace(preference(false),preference(true));
 assert.deepEqual(JSON.parse(after),substitute(JSON.parse(before)));
 fs.writeFileSync(target,after);
 manifest.files[name]=sha(after);
 fs.writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');
}
module.exports={build,substitute,preference};
if(require.main===module)build(path.resolve(process.argv[2]));
