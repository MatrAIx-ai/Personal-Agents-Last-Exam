'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {check}=require('./evidence.cjs');
const dir=path.resolve(__dirname,'../demo/piano-trial-evidence/evidence');
const archive=fs.readFileSync(path.join(dir,'piano-six.json.gz'));
assert.equal(crypto.createHash('sha256').update(archive).digest('hex'),require(path.join(dir,'piano-six.json')).archive_sha256);
const controls=JSON.parse(z.gunzipSync(archive));
const newer=require(path.join(dir,'piano-regrade.json'));
assert.deepEqual(Object.keys(newer).sort(),['early','reference','refund','wrong']);
for(const [route,logs] of Object.entries(newer)){
 const prior=controls[route];
 assert.deepEqual(logs['semantic-input'],prior['semantic-input']);
 assert.notEqual(logs['judge-execution'].sha256,prior['judge-execution'].sha256);
 const current=check({...logs,snapshot:prior.snapshot});
 assert.deepEqual(current,check(prior));
 console.log(route,current.points,current.pass);
}
