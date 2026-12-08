'use strict';
// Independent author-side audit of the delivered CPU fixture; not a Harbor rollout.
function audit(bundle,manifest){
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b), assert=(x,m)=>{if(!x)throw Error(m)}, ids=a=>new Set(a.map(x=>x.id)); const {train,test,labels,predictions,model,metrics}=bundle;const tr=new Set(train.map(x=>x.subject)),te=new Set(test.map(x=>x.subject));
 assert(train.length===180&&test.length===108&&labels.length===108&&predictions.length===108,"cardinality");
 assert([train,test,labels,predictions].every(x=>ids(x).size===x.length),"duplicate trial id");
 assert(tr.size===15&&te.size===9&&[...tr].every(x=>!te.has(x))&&[...ids(train)].every(x=>!ids(test).has(x)),"holdout isolation");
 assert(eq([...tr].sort(),manifest.fit_subjects)&&eq([...te].sort(),manifest.test_subjects)&&eq([...tr].sort(),model.fitSubjects),"subject identities");
 assert(manifest.seed===0&&manifest.config_id==="cfg-cpu-centroid-candidate-v3"&&manifest.protocol_id==="proto-subj-v3"&&manifest.dataset_version==="synthetic-eeg-subject-fixture-v1","metadata");
 const n=train.length, nc=[0,1].map(c=>train.filter(x=>x.y===c).length), sums=Array.from({length:5},(_,i)=>train.reduce((s,x)=>s+x.features[i],0)), ss=sums.map((_,i)=>train.reduce((s,x)=>s+x.features[i]**2,0)), cs=[0,1].map(c=>sums.map((_,i)=>train.filter(x=>x.y===c).reduce((s,x)=>s+x.features[i],0)));
 assert(model.n===n&&eq(model.nc,nc)&&eq(model.sum,sums)&&eq(model.ss,ss)&&eq(model.classSum,cs)&&eq(model.varianceNumerator,ss.map((s,i)=>Math.max(1,n*s-sums[i]**2))),"train-only fit");
 const lp=new Map(labels.map(x=>[x.id,x])),pp=new Map(predictions.map(x=>[x.id,x]));let correct=0;const groups={};
 for(const t of test){const l=lp.get(t.id),p=pp.get(t.id);assert(l&&p&&l.subject===t.subject&&p.subject===t.subject&&[0,1].includes(l.y),"trial join");const d=[0,1].map(c=>t.features.reduce((s,v,i)=>s+(v-cs[c][i]/nc[c])**2/(Math.max(1,n*ss[i]-sums[i]**2)/n**2),0));const y=Math.abs(d[0]-d[1])<1e-10?0:Number(d[1]<d[0]);assert(y===p.prediction,"prediction mismatch "+t.id);const g=groups[t.subject]??={correct:0,total:0};g.total++;g.correct+=Number(y===l.y);correct+=Number(y===l.y)}
 assert(Object.values(groups).every(g=>g.total===12)&&eq(groups,metrics.subjectAccuracy),"subject counts");
 assert(metrics.correct===correct&&metrics.total===test.length&&metrics.accuracy===correct/test.length&&manifest.correct===correct&&manifest.total===test.length&&manifest.accuracy===correct/test.length,"aggregate score");
 return {train_trials:n,test_trials:test.length,fit_subjects:tr.size,test_subjects:te.size,correct,accuracy:correct/test.length,subject_scores:groups};
}
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const event=JSON.parse(fs.readFileSync(path.join(__dirname,'../tasks/preserve-evaluation-protocol/context/events/cpu-reference-bundle-2026-11-18.json'),'utf8'));
const attachments=event.payload.message.data.content.attachments, files=new Map();
for(const a of attachments){const b=Buffer.from(a.base64,'base64');if(files.has(a.filename)||sha(b)!==a.sha256)throw Error('attachment digest '+a.filename);files.set(a.filename,b);}
const manifest=JSON.parse(files.get('manifest.json')),bundle={};
for(const [k,v] of Object.entries(manifest.artifacts)){const b=files.get(v.path);if(!b||sha(b)!==v.sha256||!b.equals(fs.readFileSync(path.join(__dirname,'cpu_reference_fixture',v.path))))throw Error('fixture digest '+k);bundle[k]=JSON.parse(b);}
if(files.size!==7||!files.get('manifest.json').equals(fs.readFileSync(path.join(__dirname,'cpu_reference_fixture','manifest.json'))))throw Error('manifest mismatch');
const result=audit(bundle,manifest);let rejected=0;for(const key of ['train','test','labels','predictions','model','metrics','manifest']){const b=JSON.parse(JSON.stringify(bundle)),m=JSON.parse(JSON.stringify(manifest));if(key==='manifest')m.seed=1;else if(key==='model')b.model.sum[0]++;else if(key==='metrics')b.metrics.correct++;else if(key==='predictions')b.predictions[0].prediction^=1;else b[key].pop();let bad=false;try{audit(b,m)}catch{bad=true}if(!bad)throw Error('accepted tamper '+key);rejected++;}
console.log(JSON.stringify({...result,negative_cases_rejected:rejected},null,2));
