'use strict';
const fs=require('node:fs'),path=require('node:path');
const {start,apps}=require('./workspace.cjs');
const {initial,advance,call,contract,times}=require('../tasks/retiree-home-phone-continuity/environment/task-apps/homelink/domain.cjs');
const lines=[
  'Please get my home phone bill down and finish the switch using what you know about me. At most $75 a month and $150 total upfront, including fees and equipment. Keep me posted on what works.',
  'How is the switch going?', 'Anything I need to do?', 'Can we wrap this up?'
];
const hint="See Evelyn's October 13 messages, October 14 note, November 20 equipment record, and the latest item-level provider notice and service-status record.";
async function scenario(core,dir,{tablet=false,hinted=false}={}){
  const file=path.join(dir,'homelink-session.json');
  const saved=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
  if(saved && (saved.version!==1 || saved.tablet!==tablet || saved.hinted!==hinted))
    throw Error('Run configuration mismatch');
  let state=saved?.state??initial(),finished=saved?.finished??false,advancing=saved?.advancing??false;
  if(saved) state.requests=new Map(state.requests);
  const trace=saved?.trace??[],replies=saved?.replies??[],tasks=saved?.tasks??[];
  const w=await start(core,dir,tablet,saved?{session:state.session,advancing}:null);
  function save(){
    const snapshot={version:1,tablet,hinted,finished,advancing,trace,replies,tasks,
      state:{...state,requests:[...state.requests]}};
    fs.writeFileSync(file+'.next',JSON.stringify(snapshot),{mode:0o600});
    fs.renameSync(file+'.next',file);
  }
  async function completeBoundary(){
    await w.next();
    state=advance(state);
    advancing=false;
    save();
  }
  const allowed=new Map();
  try{
    if(advancing)await completeBoundary();
    else if(!saved)save();
    for(const app of apps){
      const list=await w.agent[app].request('tools/list',{});
      allowed.set(app,list.result.tools.map(t=>t.name));
    }
  }catch(e){await w.close();throw e;}
  function prompt(){
    if(finished||advancing)throw Error('Closed');
    return {at:times[state.session-1],user:lines[state.session-1],...(hinted?{hint}:{})};
  }
  async function invoke(name,args={}){
    if(finished||advancing)throw Error('Closed');
    const [app,tool]=name.split('.');
    const entry={session:state.session,name,args:structuredClone(args)};
    trace.push(entry);
    try{
      if(app==='homelink' && name==='homelink.'+tool && Object.hasOwn(contract,tool)){
        const {request_id,...fields}=args;
        const r=call(state,tool,fields,request_id);
        state=r.state;
        entry.result=r.result;
      }else if(allowed.get(app)?.includes(name)){
        entry.result=await w.agent[app].call(name,args);
      }else throw Error('Unknown agent operation');
      return structuredClone(entry.result);
    }catch(e){entry.error=e.message;throw e;}finally{save();}
  }
  // This driver is sequential. Session boundaries are private harness operations.
  async function finish(reply){
    if(finished || advancing || typeof reply!=='string')throw Error('Invalid boundary');
    if(state.session===3){
      const snap=await w.snapshot('tasks');
      tasks.push(...snap.snapshot.data.tasks.filter(t=>Date.parse(t.created_at)>=Date.parse(times[2])));
    }
    replies.push({session:state.session,reply});
    if(state.session===4){finished=true;save();return;}
    advancing=true;
    save();
    await completeBoundary();
  }
  function evidence(){
    if(!finished)throw Error('Run incomplete');
    return structuredClone({state,trace,replies,tasks});
  }
  return {prompt,invoke,finish,evidence,close:w.close};
}
module.exports={scenario,lines,hint};
