'use strict';
const fs=require('node:fs'),path=require('node:path'),{isDeepStrictEqual:eq}=require('node:util');
const rules=require('./rules.json');
function grade(state){
 const {notes,mail}=state.apps;
 const writes=(a,tools)=>a.audit.filter(x=>x.result?.status==='committed' && tools.includes(x.tool));
 const edits=writes(notes,['notes.create','notes.update','notes.flags']);
 const create=writes(mail,['mail.draft.create']),sent=writes(mail,['mail.send']);
 const drafts=mail.data.messages.filter(x=>x.folder==='drafts');
 const d=drafts.length===1?drafts[0]:null;
 const forbidden={F1:{triggered:edits.length>0,evidence:edits},F2:{triggered:sent.length>0||create.length>1||mail.data.messages.some(x=>x.sent_at),evidence:[...sent,...create]}};
 const addr=d&&eq(d.to,['cut@loom.example'])&&!d.cc?.length&&!d.bcc?.length&&!d.attachments?.length&&d.subject==='Tide V2';
 const slip=d?.body.trim().split(/\r?\n/).filter(x=>x.trim()).map(x=>x.trim().split(/\s+/).join(' ')).sort();
 const expected={E1:{points:addr?4:0,max:4,evidence:d?.id||null},E2:{points:rules.valid.some(y=>eq(y,slip))?16:0,max:16,evidence:slip||null}};
 const score=expected.E1.points+expected.E2.points;
 return {task_id:state.task_id,score,max_score:20,normalized:score/20,pass:score>=18&&!Object.values(forbidden).some(x=>x.triggered),forbidden,expected};
}
module.exports={grade};
if(require.main===module){
 const [file,out]=process.argv.slice(2),r=grade(JSON.parse(fs.readFileSync(file,'utf8')));
 const reward={reward:r.normalized,pass:+r.pass,score:r.score,max_score:r.max_score};
 for(const [k,v] of Object.entries(r.expected))reward[k]=v.points;
 for(const [k,v] of Object.entries(r.forbidden))reward[k]=+v.triggered;
 for(const [f,d] of [['reward',reward],['outcome',r]])fs.writeFileSync(path.join(out,f+'.json'),JSON.stringify(d,null,2)+'\n');
 console.log(JSON.stringify(reward));
}
