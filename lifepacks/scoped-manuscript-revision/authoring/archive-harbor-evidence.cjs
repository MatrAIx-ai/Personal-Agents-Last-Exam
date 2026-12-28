'use strict';
// Archive actual Harbor records, including errors and intermediate snapshots.
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib'), crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'), scratch=process.argv[2];
const prefix=process.argv[3] || 'harbor-', evidenceId=process.argv[4] || 'harbor';
if (!scratch || !/^[a-z0-9-]+$/.test(evidenceId)) throw new Error('usage: node authoring/archive-harbor-evidence.cjs SCRATCH_DIR [JOB_PREFIX] [EVIDENCE_DIRECTORY]');
const dest=path.join(root,'demo/scoped-manuscript-revision/evidence',evidenceId);
const records=[];
function put(rel, bytes) {
  const target=path.join(dest,rel); fs.mkdirSync(path.dirname(target),{recursive:true}); fs.writeFileSync(target,bytes);
  records.push({path:rel.split(path.sep).join('/'),sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
}
for (const name of ['oracle','nop','paired']) {
  const job=path.join(scratch,prefix+name);
  if (!fs.existsSync(job)) throw new Error('Missing actual job: '+job);
  for (const f of ['config.json','lock.json','result.json','job.log']) put(path.join(name,f),fs.readFileSync(path.join(job,f)));
  const trials=fs.readdirSync(job).filter(x=>/^[^_]+__/.test(x) && fs.statSync(path.join(job,x)).isDirectory());
  if (trials.length!==1) throw new Error('Expected one Harbor trial for '+name);
  const trial=path.join(job,trials[0]);
  for (const f of ['config.json','lock.json','result.json','trial.log']) put(path.join(name,'trial',f),fs.readFileSync(path.join(trial,f)));
  for (const step of ['s1','s2','s3']) {
    for (const f of ['outcome.json','test-stdout.txt','reward.json']) {
      const src=path.join(trial,'steps',step,'verifier',f);
      if (fs.existsSync(src)) put(path.join(name,step,f),fs.readFileSync(src));
    }
    const state=fs.readFileSync(path.join(trial,'steps',step,'artifacts','pale-state.json'));
    put(path.join(name,step,'pale-state.json.gz'),zlib.gzipSync(state,{level:9,mtime:0}));
    const agent=path.join(trial,'steps',step,'agent','oracle.txt');
    if(fs.existsSync(agent)) put(path.join(name,step,'oracle.txt'),fs.readFileSync(agent));
  }
}
fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({kind:'harbor-offline-controls',harbor_version:'0.27.0',model_rollouts:0,complete_cross_tool_audit:false,records},null,2)+'\n');
console.log(`Archived ${records.length} actual Harbor artifacts without fabricating a reward.`);
