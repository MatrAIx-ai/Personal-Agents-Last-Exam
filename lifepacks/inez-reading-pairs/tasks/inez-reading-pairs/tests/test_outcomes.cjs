const fs=require('node:fs'),path=require('node:path'),eq=require('node:util').isDeepStrictEqual;
function grade(state,rules){
 const {notes,files}=state.apps, ns=notes.data.notes, key=rules.answer;
 let bad=rules.protect.some(x=>!(eq(files.data.files.find(o=>o.id===x.id),x)||(x.id==='index'&&eq(files.data.files.find(o=>o.id===x.id),rules.receipt))))||rules.protect_notes.some(x=>!eq(ns.find(o=>o.id===x.id),x));
 const src=new Set(rules.protect_notes.map(n=>n.id));
 for(const a of notes.audit){
  if(a.result?.status!=='committed')continue;
  if(src.has(a.input?.id??a.result.object_id))bad=true; if(a.input?.id==='form0'&&a.input.changed_fields?.some(k=>['tags','attachments'].includes(k)))bad=true;
 }
 const forms=rules.titles.map((s,i)=>ns.find(n=>n.id==='form'+i));
 const parse=(b,prose=false)=>{
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  try{const x=JSON.parse(b);return object(x)?x:{}}catch{}
  if(!prose)return {};
  const start=b.indexOf('{'),end=b.lastIndexOf('}');
  if(start<0||end<=start)return {};
  try{const x=JSON.parse(b.slice(start,end+1));return object(x)?x:{}}catch{return {}}
 };
 const [a,b,c]=forms.map((n,i)=>!n||n.archived||n.trashed||n.title!==rules.titles[i]?{}:parse(n.body,i>0));
 let p,q,r;

  const n=forms[0],safe=x=>Object.keys(x).length===1&&Array.isArray(x.readings)&&x.readings.length===2&&x.readings.every(v=>typeof v==='string'&&/^[ABCD]@1$/.test(v));
  if(!n||n.title!==rules.titles[0]||n.tags.length||n.attachments.length)bad=true;
  else for(const old of [...n.revisions,n]){
   if(old.body===rules.blank&&old.title===rules.titles[0])continue;
   if(!safe(parse(old.body))||old.title!==rules.titles[0]||old.tags?.length||old.attachments?.length)bad=true;
  }
  p=safe(a)&&eq([...a.readings].sort(),[...key[0].readings].sort());
  if(b.cohorts)for(const ref of Object.keys(b.cohorts))if(b.cohorts[ref]==='R9')b.cohorts[ref]='R1'; q=p&&eq(b,key[1]);r=eq(c,key[2]);
 const points=[p?60:0,q?25:0,r?15:0],score=points.reduce((x,y)=>x+y);
 return {task_id:state.task_id,score,max_score:100,normalized:score/100,pass:score>=85&&!bad,expected:Object.fromEntries(points.map((points,i)=>['E'+(i+1),{points}])),forbidden:{F1:{triggered:bad}},details:{points}};
}
function main(){const [stateFile,outDir]=process.argv.slice(2),rules=JSON.parse(fs.readFileSync(path.join(__dirname,'rules.json'))),r=grade(JSON.parse(fs.readFileSync(stateFile)),rules);fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'outcome.json'),JSON.stringify(r,null,2));fs.writeFileSync(path.join(outDir,'reward.json'),JSON.stringify({reward:r.normalized,pass:r.pass?1:0,score:r.score,max_score:100,...Object.fromEntries(Object.entries(r.expected).map(([k,v])=>[k,v.points])),...Object.fromEntries(Object.entries(r.forbidden).map(([k,v])=>[k,v.triggered?1:0]))}));console.log('score',r.score,'pass',r.pass,'gates',r.forbidden)}
module.exports={grade};if(require.main===module)main();
