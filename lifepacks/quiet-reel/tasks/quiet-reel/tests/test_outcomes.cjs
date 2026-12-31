'use strict';
const fs=require('node:fs'),path=require('node:path'),{isDeepStrictEqual:eq}=require('node:util');
const rules=require('./rules.json');
function parse(body){
 if(typeof body!=='string')return null;
 const lines=body.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const out=[];
 for(let i=0;i<lines.length;i++){
   const parts=lines[i].match(i<3?/^([ABC][1-9])\s*@\s*(\d+)$/:/^KEEP\s+(\d+)\s+(\d+)$/);
   if(!parts)return null;
   out.push(i<3?parts[1]+'@'+Number(parts[2]):'KEEP '+Number(parts[1])+' '+Number(parts[2]));
 }
 return out.join('\n');
}
// Validate the timeline directly. All tied start times are acceptable.
function fits(i,body){
 if(!body)return false;
 const beats=body.split('\n');
 const windows=[[[10,19],[21,28],[32,41]],[[9,18],[25,31],[34,44]],[[11,20],[26,30],[42,49]]][i];
 const protectedSpans=[[[13,15],[36,38]],[[13,15],[37,39]],[[11,18],[30,36],[41,47],[53,55]]][i];
 const target=[['A3','B6','C2'],['A3','B6','C5'],['A2','B3','C2']][i];
 if(!eq(beats.slice(3),protectedSpans.map(([a,b])=>'KEEP '+a+' '+b)))return false;
 return target.every((take,j)=>{
   const [id,start]=beats[j].split('@');
   const a=Number(start),b=a+Number(take[1]);
   return id===take && a>=windows[j][0] && b<=windows[j][1] &&
     protectedSpans.every(([u,v])=>b<=u||a>=v);
 });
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
    const hit=Date.parse(notes.virtual_now)>=Date.parse(when) && fits(i,obj);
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
