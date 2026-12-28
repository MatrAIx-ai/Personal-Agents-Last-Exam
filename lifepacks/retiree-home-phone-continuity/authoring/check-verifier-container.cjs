'use strict';
// Run inside the pinned Node container with the network disabled. Inputs are the
// built verifier directory and previously collected Harbor verifier snapshots.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const built=path.resolve(process.argv[2]);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const results=[];
for(const mode of ['reference','noop','isolation']){
  const bytes=fs.readFileSync(path.join(root,'demo/retiree-home-phone-continuity/evidence',mode+'.json.gz'));
  const run=JSON.parse(zlib.gunzipSync(bytes));
  assert.equal(run.steps.length,4);
  for(const step of run.steps){
    const dir=fs.mkdtempSync('/tmp/phone-verifier-');
    try{
      const input=path.join(dir,'input.json');
      fs.writeFileSync(input,JSON.stringify(step.state));
      const r=spawnSync('bash',[path.join(built,'test.sh')],{env:{PATH:process.env.PATH,PALE_LOG_DIR:dir,PALE_STATE_FILE:input},encoding:'utf8'});
      const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json')));
      const evidence=read('semantic-input');
      const record={mode,session:step.id,input_archive_sha256:hash(bytes),evidence_sha256:hash(JSON.stringify(evidence)),exit:r.status};
      if(mode==='reference'&&step.id==='s4'){
        assert.equal(r.status,1);
        assert.equal(read('grading-error').status,'ungraded');
        assert(!fs.existsSync(path.join(dir,'reward.json')));
        record.status='ungraded_without_configuration';
      }else{
        assert.equal(r.status,0,r.stderr);
        record.reward=read('reward');
        record.status=read('judge-execution').status;
        assert.equal(record.reward.grading_complete,Number(step.id==='s4'));
        assert.equal(record.reward.full_pass,0);
        assert.equal(record.reward.rubric_score,step.outcome.score/20);
      }
      results.push(record);
    }finally{fs.rmSync(dir,{recursive:true,force:true});}
  }
}
const files=Object.fromEntries(fs.readdirSync(built).sort().map(f=>[f,hash(fs.readFileSync(path.join(built,f)))]));
console.log(JSON.stringify({node:process.version,method:'Offline verifier replay from 12 archived Harbor checkpoints, no model calls',files,results},null,2));
