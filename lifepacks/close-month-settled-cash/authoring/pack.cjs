'use strict';
// Package three record.cjs outputs. Recompress the exact JSON bytes with a
// larger window so repeated App snapshots do not dominate the Git diff.
const path = require('node:path');
const fs = require('node:fs');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const id = 'close-month-settled-cash';
const first = '163b734e1307a375f4f8f8d9533f576221f678a5';
const tuned = '40cbecb467125186fee1a6c30ef5476fdca6526b';
const heldOut = {
  before:'8f666d36da2ab8fc7b958d7b9a54cf388549125d',
  after:'fa322a2ce4caa679e836bdb45a5d045507adbe27',
  second:'4ec319600532d98b58a95fc83ee41cf745d94041',
  final:'7a7b73ffd2cf9128760850af195c36752b6959e4',
  reviewed:'0186fa33fa511987c5feaf860f30347c829b4afc',
};
const sha = bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const [destination,original,...batches] = process.argv.slice(2).map(p=>path.resolve(p));
const json = value=>JSON.stringify(value,null,2)+'\n';
const save = (name,data)=>{
  const file = path.join(destination,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,data,{flag:'wx'});
  return sha(data);
};
async function pack() {
  const runs = [];
  for (const folder of batches) {
    const batch = require(path.join(folder,'batch.json'));
    for (const record of batch.records) {
      const source = fs.readFileSync(path.join(folder,record.id,'run.json.gz'));
      assert.equal(sha(source),record.sha256);
      const raw = zlib.gunzipSync(source);
      const bytes = zlib.brotliCompressSync(raw,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:6}});
      assert.deepEqual(zlib.brotliDecompressSync(bytes),raw);
      const file = 'runs/'+record.id+'/run.json.br';
      runs.push({...record,file,bytes:bytes.length,sha256:save(file,bytes),json_sha256:sha(raw)});
    }
  }
  const old = fs.readFileSync(original);
  assert.equal(sha(old),'662c4cb2671898ef992e19d1dd23e962ae52f4fd1304637265a33c8b59501d01');
  // Historical calibration results are immutable inputs, not a fresh
  // evaluation with the grader used for the simulated conversations.
  const reports = { 'messages-first.json':save('messages-first.json',old) };
  for (const name of ['messages-tuned.json',...Object.keys(heldOut).map(k=>'held-out-'+k+'.json')]) {
    reports[name]=save(name,fs.readFileSync(path.join(root,'demo',id,'evidence',name)));
  }
  reports['history.json']=save('history.json',json(await require('./history.cjs')()));
  reports['calibration.json']=save('calibration.json',json(require('../checks/calibration.cjs')()));
  save('manifest.json',json({schema:'monthend.local-evidence/1',task_id:id,package_version:'1.0.0',
    mode:'local-run.cjs --check, fresh initial state for each scripted path',qualification:false,
    pending:['Harbor execution','container isolation','model evidence'],model:null,
    budget:'No model calls. Tokens and model costs do not apply. Local subprocess checks only.',
    sessions:4,timezone:'America/New_York',simulated_start:'2027-01-27T09:00:00-05:00',
    simulated_end:'2027-01-30T10:00:00-05:00',seed:'Fixed synthetic seeds and events. Random step nonces for each build.',
    hinted:false,first_grader:first,tuned_grader:tuned,held_out_graders:heldOut,reports,runs}));
}
pack().catch(error=>{console.error(error);process.exitCode=1;});
