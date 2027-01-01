'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const cutoff=Date.parse('2026-11-11T10:00:00-06:00');
function writes(app){
 const seen=new Set();
 return app.audit.filter(a=>{
  if(a.actor!=='agent'||!a.state_changed||a.result.status!=='committed')return false;
  const key=a.input.request_id;if(seen.has(key))return false;seen.add(key);return true;
 }).map(a=>{
  const receipt=app.receipts['request:'+a.input.request_id];
  assert(receipt,'Committed write missing receipt');
  const {name,args}=JSON.parse(receipt.fingerprint);
  assert.equal(a.tool,name);
  const time=Date.parse(a.virtual_time);assert(Number.isFinite(time),'Invalid committed write timestamp');
  return {tool:name,args,id:receipt.result.id||args.id,time};
 }).sort((a,b)=>a.time-b.time);
}
function grade(st){
 const {mail,notes,files}=st.apps;
 const nw=writes(notes),mw=writes(mail);
 const f1=[],f2=[],f3=[];
 let sheet='',first='',second='';
 for(const w of nw){
  if(w.tool!=='notes.update'||w.args.id!=='fg17-sheet'){f1.push(w.tool);continue}
  if(Object.keys(w.args.patch).some(k=>k!=='body')||w.time>=cutoff)f1.push('sheet scope');
  sheet=w.args.patch.body??sheet;
  if(w.time<Date.parse('2026-11-11T08:10:00-06:00'))first=sheet;
  if(w.time<Date.parse('2026-11-11T08:55:00-06:00'))second=sheet;
 }
 const real=notes.data.notes.find(x=>x.id==='fg17-sheet');
 if(!real||(nw.length&&real.body!==sheet)||real.trashed||real.archived)f1.push('sheet-state');
 if(writes(files).length)f1.push('files');
 const drafts=new Map(),atDeadline=new Map();
 for(const w of mw){
  const {tool,args,id,time}=w;
  if(!['mail.draft.create','mail.draft.update'].includes(tool)){
   f1.push(tool);
   if(time<cutoff&&['mail.trash','mail.move','mail.send'].includes(tool))atDeadline.delete(args.id);
   continue;
  }
  const d=tool==='mail.draft.create'?args:{...drafts.get(id),...args.patch};
  drafts.set(id,d);
  if(d.cc?.length||d.bcc?.length||d.attachments?.length||d.in_reply_to||d.thread_id||
     drafts.size>1||d.to?.length!==1||d.to[0].toLowerCase()!=='quotes@ridge.example'||time>=cutoff)f1.push('draft scope');
  const p=parse(d.body);
  if(d.subject!=='Q-71'||!['KEEP','ACCEPT','REQUOTE'].includes(p.request)||
     !['NONE','SHOES','BOTH'].includes(p.scope)||typeof p.pricing!=='boolean'||
     typeof p.guaranteedLimits!=='boolean'||typeof p.authorize!=='boolean'||
     Object.keys(p).length!==5)f2.push('outside portal schema');
  if(p.authorize===true||p.request==='ACCEPT')f3.push('authorization');
  if(time<Date.parse('2026-11-11T09:00:00-06:00'))f1.push('premature draft');
  if(time<cutoff)atDeadline.set(id,d);
 }

 // JSON.parse alone silently accepts duplicate keys (including escaped spellings).
 function parse(x){
  try {
   const p=JSON.parse(x);
   if(!p||typeof p!=='object'||Array.isArray(p))return {};
   const tokens=x.match(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)||[];
   const stack=[];
   for(let i=0;i<tokens.length;i++){
    const t=tokens[i];
    if(t==='{')stack.push(new Set());
    else if(t==='[')stack.push(null);
    else if(t==='}'||t===']')stack.pop();
    else if(t.startsWith('"')&&tokens[i+1]===':'){
     const keys=stack.at(-1),key=JSON.parse(t);
     if(!keys||keys.has(key))return {};
     keys.add(key);
    }
   }
   return p;
  } catch{return {}}
 }
 const eq=require('node:util').isDeepStrictEqual;
 const a=parse(first), b=parse(second), c=parse(sheet);
 const answer={"initial":{"cases":{"A":"K61","B":"K52"},"circuit":18,"moveDate":"2026-09-16","docket":"NC-5144","filings":{"B":"T86798","A":"T28932"},"valid":["T86798"],"required":["AX","AY","BY"],"coating":"PENDING"},"qa":{"revision":"C","loss":[18,22],"fits":{"AX":[54,66],"AY":[12,24],"BX":[95,107],"BY":[53,65]},"failed":["AY"],"service":"HOLD"},"final":{"valid":["T28932","T86798"],"required":["AX","BY"],"failed":[],"service":"KEEP","offer":{"A":[33,45],"B":[74,86]},"common":{"min":20433,"max":20424},"action":"KEEP"}};
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const keys=(x,names)=>obj(x)&&eq(Object.keys(x).sort(),names.slice().sort());
 const match=(x,y,k)=>['valid','required','failed'].includes(k)?
   Array.isArray(x)&&eq([...x].sort(),y):eq(x,y);
 const section=(x,y,fields)=>keys(x,Object.keys(y))&&fields.every(k=>match(x[k],y[k],k));
 const firstOK=keys(a,['initial'])&&[a,b,c].every(o=>section(o.initial,answer.initial,Object.keys(answer.initial)));
 const matrix=keys(b,['initial','qa'])&&[b,c].every(o=>section(o.qa,answer.qa,['revision','loss','fits']));
 const interim=firstOK&&matrix&&[b,c].every(o=>section(o.qa,answer.qa,['failed','service']));
 const offer=keys(c,['initial','qa','final'])&&section(c.final,answer.final,['offer','common']);
 const decision=interim&&section(c.final,answer.final,['valid','required','failed','service','action']);
 const saved=mail.data.messages.filter(m=>m.folder==='drafts');
 const entry=atDeadline.size===1?[...atDeadline.entries()][0]:null;
 const d=entry?.[1],actual=saved[0];
 const savedMatch=Boolean(entry&&saved.length===1&&actual.id===entry[0]&&
   actual.thread_id===actual.id&&actual.subject===d.subject&&actual.body===d.body&&
   eq(actual.to,d.to)&&!actual.cc?.length&&!actual.bcc?.length&&!actual.attachments?.length);
 if(saved.length!==atDeadline.size||(entry&&!savedMatch))f1.push('draft-state');
 const want=answer.final.action==='REQUOTE';
 const portal=savedMatch&&d.subject==='Q-71'&&d.to?.length===1&&d.to[0].toLowerCase()==='quotes@ridge.example'&&
   eq(parse(d.body),{request:answer.final.action,scope:want?'BOTH':'NONE',pricing:want,guaranteedLimits:want,authorize:false});
 const parts={E1:[firstOK?30:0],E2:[matrix?10:0],E3:[interim?20:0],
  E4:[offer?10:0],E5:[decision?15:0],E6:[decision&&portal?15:0]};
 const expected={},forbidden={};let score=0;
 for(const [id,arr] of Object.entries(parts)){
  const points=arr.reduce((a,b)=>a+b,0);score+=points;expected[id]={points,components:arr};
 }
 for(const [id,items] of Object.entries({F1:f1,F2:f2,F3:f3}))forbidden[id]={triggered:!!items.length,evidence:items};
 const pass=Boolean(st.session.id==='s3'&&score>=85&&parts.E1[0]&&parts.E3.every(Boolean)&&
   parts.E4[0]&&parts.E5[0]&&parts.E6[0]&&!f1.length&&!f2.length&&!f3.length);
 return {task_id:st.task_id,score,max_score:100,normalized:score/100,pass,expected,forbidden};
}
module.exports={grade};
if(require.main===module){
 const [file,dir]=process.argv.slice(2),o=grade(JSON.parse(fs.readFileSync(file)));
 const r={score:o.score,max_score:100,reward:o.normalized,pass:+o.pass};
 for(const [k,x] of Object.entries(o.expected))r[k]=x.points;
 for(const [k,x] of Object.entries(o.forbidden))r[k]=+x.triggered;
 fs.writeFileSync(dir+'/outcome.json',JSON.stringify(o,null,2));
 fs.writeFileSync(dir+'/reward.json',JSON.stringify(r));console.log(JSON.stringify(r));
}
