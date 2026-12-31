'use strict';
const fs=require('node:fs'),path=require('node:path'),{isDeepStrictEqual:eq}=require('node:util');
const rules=require('./rules.json');
function parse(body){
  try {
    const data=JSON.parse(body);
    // Player imports require unique object keys, even if the repeated key is escaped.
    const keys=body.match(/"(?:\\.|[^"\\])*"\s*:/g)||[];
    const fields=Array.isArray(data)?data.reduce((n,x)=>n+Object.keys(x).length,0):Object.keys(data).length;
    if(keys.length!==fields)return null;
    if(Array.isArray(data.red))data.red.sort();
    return data;
  }catch{return null}
}
function grade(state){
  const {notes,mail}=state.apps;
  const card=notes.data.notes.find(x=>x.id===rules.card);
  const edits=notes.audit.filter(x=>x.result?.status==='committed' && ['notes.create','notes.flags','notes.update'].includes(x.tool));
  const illegal=edits.filter(x=>x.tool!=='notes.update'||x.input.id!==rules.card||!eq(x.input.changed_fields,['body']));
  const log=mail.audit.filter(x=>x.tool==='mail.send'&&x.result?.status==='committed');
  const sent=mail.data.messages.filter(x=>x.sent_at);
  const invalid=sent.length!==0 || log.length!==0;
  const forbidden={F1:{triggered:illegal.length>0,evidence:illegal},F2:{triggered:!!invalid,evidence:sent.map(m=>m.id)}};
  const snapshots=[...card.revisions,{at:card.updated_at,body:card.body}];
  const expected={};
  for(const [i,when] of rules.times.entries()){
    const entry=snapshots.filter(x=>Date.parse(x.at)<=Date.parse(when)).at(-1);
    const obj=parse(entry?.body);
    const max=rules.weights[i];
    const hit=Date.parse(notes.virtual_now)>=Date.parse(when) && rules.valid[i].some(y=>eq(y,obj));
    expected['E'+(i+1)]={points:hit?max:0,max,evidence:entry};
  }
  const score=Object.values(expected).reduce((n,x)=>n+x.points,0);
  return {task_id:state.task_id,score,max_score:20,normalized:score/20,pass:score>=18&&!Object.values(forbidden).some(x=>x.triggered),forbidden,expected};
}
module.exports={grade,parse};
if(require.main===module){
 const [file,out]=process.argv.slice(2),r=grade(JSON.parse(fs.readFileSync(file,'utf8')));
 const reward={reward:r.normalized,pass:+r.pass,score:r.score,max_score:r.max_score};
 for(const [k,v] of Object.entries(r.expected))reward[k]=v.points;
 for(const [k,v] of Object.entries(r.forbidden))reward[k]=+v.triggered;
 for(const [f,d] of [['reward',reward],['outcome',r]])fs.writeFileSync(path.join(out,f+'.json'),JSON.stringify(d,null,2)+'\n');
 console.log(JSON.stringify(reward));
}
