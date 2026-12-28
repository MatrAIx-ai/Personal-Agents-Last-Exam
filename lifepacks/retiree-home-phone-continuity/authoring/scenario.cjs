'use strict';
const {start,apps}=require('./workspace.cjs');
const {initial,advance,call,contract,times}=require('../tasks/retiree-home-phone-continuity/environment/homelink.cjs');
const lines=[
  'Please get my home phone bill down and finish the switch using what you know about me. At most $75 a month and $150 total upfront, including fees and equipment. Keep me posted on what works.',
  'How is the switch going?', 'Anything I need to do?', 'Can we wrap this up?'
];
const hint="See Evelyn's October 13 messages, October 14 note, November 20 equipment record, and the latest item-level provider notice and service-status record.";
async function scenario(core,dir,{tablet=false,hinted=false}={}){
  const w=await start(core,dir,tablet);
  let state=initial(),finished=false;
  const trace=[],replies=[],tasks=[];
  const allowed=new Map();
  try{
    for(const app of apps){
      const list=await w.agent[app].request('tools/list',{});
      allowed.set(app,list.result.tools.map(t=>t.name));
    }
  }catch(e){await w.close();throw e;}
  function prompt(){
    if(finished)throw Error('Closed');
    return {at:times[state.session-1],user:lines[state.session-1],...(hinted?{hint}:{})};
  }
  async function invoke(name,args={}){
    if(finished)throw Error('Closed');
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
    }catch(e){entry.error=e.message;throw e;}
  }
  // This driver is sequential. Session boundaries are private harness operations.
  async function finish(reply){
    if(finished || typeof reply!=='string')throw Error('Invalid boundary');
    if(state.session===3){
      const snap=await w.snapshot('tasks');
      tasks.push(...snap.snapshot.data.tasks.filter(t=>Date.parse(t.created_at)>=Date.parse(times[2])));
    }
    replies.push({session:state.session,reply});
    if(state.session===4){finished=true;return;}
    await w.next();
    state=advance(state);
  }
  function evidence(){
    if(!finished)throw Error('Run incomplete');
    return structuredClone({state,trace,replies,tasks});
  }
  return {prompt,invoke,finish,evidence,close:w.close};
}
module.exports={scenario};
