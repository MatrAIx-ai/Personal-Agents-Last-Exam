'use strict';
const {createHash}=require('node:crypto');
const stamp=Date.parse;
const atOrBefore=(a,b)=>stamp(a)<=stamp(b);
const fail=(code,message)=>{throw Object.assign(new Error(message),{code});};
const uniq=xs=>new Set(xs).size===xs.length;
const id=(...parts)=>createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,32);
const OP='civic311.';
const messages={resolved:'The agency closed this case. This is not proof of repair.',reopened:'The case was reopened.',agency_changed:'The case agency changed.',admin_update:'The agency updated the request.'};
const publicActivity=a=>({...a,message:messages[a.change_type]??a.message});
const sourceCase=(data,caseId)=>data.cases.find(r=>r.case_id===caseId);
function visible(data,c,now) {
 if(!c||!atOrBefore(c.created_at,now))return null;
 const events=data.events.filter(e=>e.payload.case_id===c.case_id&&atOrBefore(e.at,now));
 const sourceUntil=events[0]?.at??now;
 const view={case_id:c.case_id,created_at:c.created_at,borough:c.borough,category:c.category,
  descriptor:c.descriptor??null,recorded_closed_at:c.observations.some(o=>o.basis==='recorded-closure'&&atOrBefore(o.at,sourceUntil))?c.recorded_closed_at:null,
  status:'unknown',closed_at:null,agency:null,admin_update_code:null,last_updated_at:null,observation_basis:null};
 const steps=[...c.observations.filter(o=>atOrBefore(o.at,sourceUntil)),...events];
 steps.sort((a,b)=>stamp(a.at)-stamp(b.at));
 for(const e of steps){
  const {status,agency,admin_update_code}=view;
  if(!e.operation){
   view.status=e.status;view.agency=e.agency;view.observation_basis=e.basis??null;
   if(e.status!=='closed')view.closed_at=null;
   else if(e.basis==='recorded-closure')view.closed_at=e.at;
  }
  else if(e.operation===OP+'case_status_changed'){view.status=e.payload.new_status;view.closed_at=view.status==='closed'?e.at:null;view.observation_basis='scenario-event';}
  else if(e.operation===OP+'case_agency_changed')view.agency=e.payload.new_agency;
  else view.admin_update_code=e.payload.update_code;
  // A later capture can improve the provenance without changing the case.
  if(view.status!==status||view.agency!==agency||view.admin_update_code!==admin_update_code)
   view.last_updated_at=e.at;
 }
 return view;
}
function getCase(ctx,data,caseId){
 const c=visible(data,sourceCase(data,caseId),ctx.virtual_now);
 if(!c)fail('not_found','No visible case matches that ID.');
 return c;
}
function bound(ctx,data){
 if(!ctx.binding.accounts.some(a=>a.app_id===ctx.app_id&&a.account_id===data.account_id))
  fail('invalid_seed','Seed account has no matching binding.');
}
function validateSeed(ctx,data){
 bound(ctx,data);
 for(const [rows,key] of [[data.cases,'case_id'],[data.watches,'watch_id'],[data.activity,'activity_id'],[data.events,'event_id']]){
  if(!uniq(rows.map(x=>x[key]))) fail('invalid_seed','Duplicate record ID.');
 }
 for(const c of data.cases){
  if(c.recorded_closed_at&&!atOrBefore(c.created_at,c.recorded_closed_at))fail('invalid_seed','Source close predates creation.');
  let prior=stamp(c.created_at)-1;
  for(const o of c.observations){
   if(!(stamp(o.at)>prior)||o.source!==c.source)fail('invalid_seed','Observations must be ordered and have the case source.');
   if(o.basis==='recorded-closure'&&(c.source!=='nyc311-snapshot'||o.status!=='closed'||stamp(o.at)!==stamp(c.recorded_closed_at)))fail('invalid_seed','Recorded closure must match the city closure date.');
   if(o.basis==='derived-open-at-creation'&&(c.source!=='nyc311-snapshot'||o.status!=='open'||stamp(o.at)!==stamp(c.created_at)))fail('invalid_seed','Derived creation marker must be open at creation.');
   if(o.basis==='capture-snapshot'&&c.source!=='nyc311-snapshot'||o.basis==='synthetic-generated'&&c.source!=='synthetic-gaps')fail('invalid_seed','Observation basis does not match its source.');
   prior=stamp(o.at);
  }
 }
 if(data.watches.some(w=>w.account_id!==data.account_id||!sourceCase(data,w.case_id)||!atOrBefore(sourceCase(data,w.case_id).created_at,w.updated_at)||!atOrBefore(w.updated_at,ctx.virtual_now)||!uniq(w.change_types)))fail('invalid_seed','Invalid watch ownership, case or choices.');
 if(!uniq(data.watches.map(w=>w.case_id)))fail('invalid_seed','Duplicate watch for case.');
 const prev={...data,events:[]};
 for(const e of data.events){
  if(!atOrBefore(e.at,ctx.virtual_now))fail('invalid_seed','Future scenario events must be injected through Infra.');
  if(prev.events.length&&!atOrBefore(prev.events.at(-1).at,e.at))fail('invalid_seed','Events out of order.');
  try{transition(prev,e);}catch(err){fail('invalid_seed',err.message);}
  prev.events.push(e);
 }
 if(!uniq(data.activity.map(a=>JSON.stringify([a.watch_id,a.event_id])))||data.activity.some(a=>{
  const e=data.events.find(e=>e.event_id===a.event_id);
  return a.account_id!==data.account_id||!e||e.payload.case_id!==a.case_id||e.at!==a.at||derive(e)!==a.change_type||
   !atOrBefore(a.at,ctx.virtual_now)||(a.acknowledged_at!==null&&(!atOrBefore(a.at,a.acknowledged_at)||!atOrBefore(a.acknowledged_at,ctx.virtual_now)));
 }))fail('invalid_seed','Invalid activity linkage, time or owner.');
}
function handleTool(ctx,data,name,args){
 let result;
 switch(name){
  case OP+'search_cases':{
   const items=data.cases.map(c=>visible(data,c,ctx.virtual_now)).filter(c=>c&&
    (!args.case_id||c.case_id===args.case_id)&&(!args.borough||c.borough===args.borough)&&(!args.status||c.status===args.status))
    .sort((a,b)=>stamp(b.created_at)-stamp(a.created_at)||a.case_id.localeCompare(b.case_id));
   const offset=args.offset??0,limit=args.limit??25;
   result={items:items.slice(offset,offset+limit),total:items.length,next_offset:items.length>offset+limit?offset+limit:null};break;
  }
  case OP+'read_case': result={item:getCase(ctx,data,args.id)}; break;
  case OP+'list_watches': result={items:data.watches.filter(w=>w.account_id===data.account_id&&atOrBefore(w.updated_at,ctx.virtual_now))};break;
  case OP+'list_activity': result={items:data.activity.filter(a=>a.account_id===data.account_id&&(!args.unread_only||a.acknowledged_at===null||!atOrBefore(a.acknowledged_at,ctx.virtual_now))&&atOrBefore(a.at,ctx.virtual_now)).map(a=>({...publicActivity(a),acknowledged_at:atOrBefore(a.acknowledged_at,ctx.virtual_now)?a.acknowledged_at:null})).reverse()};break;
  case OP+'save_watch':{
   getCase(ctx,data,args.id);
   const existing=args.watch_id?data.watches.find(w=>w.watch_id===args.watch_id&&w.account_id===data.account_id&&atOrBefore(w.updated_at,ctx.virtual_now)):null;
   if(args.watch_id&&!existing) fail('not_found','Watch does not exist in this account.');
   if(existing&&existing.case_id!==args.id)fail('invalid_arguments','A watch cannot be moved to another case.');
   const duplicate=data.watches.find(w=>w.case_id===args.id&&w.account_id===data.account_id&&w!==existing);
   if(duplicate)fail('already_watched','Edit your existing watch for this case.');
   const w={watch_id:existing?.watch_id??'W-'+id(data.account_id,args.id,args.request_id),account_id:data.account_id,
    case_id:args.id,change_types:[...args.change_types].sort(),version:(existing?.version??0)+1,updated_at:ctx.virtual_now};
   if(existing)data.watches.splice(data.watches.indexOf(existing),1,w);else data.watches.push(w);
   result={watch:w};break;
  }
  case OP+'remove_watch':{
   const i=data.watches.findIndex(w=>w.watch_id===args.id&&w.account_id===data.account_id&&atOrBefore(w.updated_at,ctx.virtual_now));
   if(i<0)fail('not_found','Watch does not exist in this account.');
   data.watches.splice(i,1); result={watch_id:args.id};break;
  }
  case OP+'ack_activity':{
   const a=data.activity.find(x=>x.activity_id===args.id&&x.account_id===data.account_id&&atOrBefore(x.at,ctx.virtual_now));
   if(!a)fail('not_found','Activity does not exist in this account.');
   if(a.acknowledged_at!==null) fail('already_acknowledged','This reminder has already been acknowledged.');
   a.acknowledged_at=ctx.virtual_now;result={activity:publicActivity(a)};break;
  }
  default:fail('unknown_tool','Unknown 311 operation.');
 }
 return {data,result};
}
function derive(e){
 const p=e.payload;
 if(e.operation===OP+'case_status_changed') return p.new_status==='closed'?'resolved':p.previous_status==='closed'?'reopened':null;
 return e.operation===OP+'case_agency_changed'?'agency_changed':'admin_update';
}
function transition(data,e){
 const p=e.payload,c=visible(data,sourceCase(data,p.case_id),e.at);
 if(!c)fail('invalid_event','Case not visible at event time.');
 if(c.status==='unknown')fail('invalid_event','An explicit case observation must precede scenario events.');
 if(e.operation===OP+'case_status_changed'){
  if(c.status==='unknown'||c.status!==p.previous_status||c.status===p.new_status)
   fail('invalid_event','Status event requires an evidenced, matching prior status and a real change.');
 }else if(e.operation===OP+'case_agency_changed'){
  if(c.agency===null||c.agency!==p.previous_agency||c.agency===p.new_agency)
   fail('invalid_event','Agency event requires a matching prior agency and a real change.');
 }else if(c.admin_update_code===p.update_code) fail('invalid_event','Administrative update is unchanged.');
}
function applyEvent(ctx,data,e){
 if(ctx.role!=='infra')fail('permission_denied','Only Infra can apply scenario events.');
 transition(data,e);
 const change=derive(e);
 for(const w of data.watches){
  if(w.case_id!==e.payload.case_id||!w.change_types.includes(change)||!atOrBefore(w.updated_at,e.at))continue;
  data.activity.push({activity_id:'A-'+id(w.watch_id,e.event_id),watch_id:w.watch_id,account_id:data.account_id,
   case_id:w.case_id,event_id:e.event_id,change_type:change,at:e.at,message:messages[change],acknowledged_at:null});
 }
 data.events.push(e);
 return data;
}
const records=data=>[...data.cases,...data.watches,...data.activity];
module.exports={validateSeed,handleTool,applyEvent,records,objects:data=>records(data).map(r=>r.case_id&&!(r.watch_id||r.activity_id)?r.case_id:r.activity_id??r.watch_id),references:()=>[]};
