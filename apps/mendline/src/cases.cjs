'use strict';
const copy=x=>structuredClone(x);
function fail(code,message){throw Object.assign(new Error(message),{code});}
function one(rows){if(rows.length!==1)fail(rows.length?'ambiguous_match':'no_match','Case selector must be unique.');return rows[0];}
function parts(item,job,ids){
  if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)fail('invalid_arguments','Specify distinct claimed part IDs.');
  return ids.map(id=>{
    const p=one(item.parts.filter(p=>p.id===id));
    if(!p.treatments?.some(t=>t.job_id===job.id))fail('invalid_arguments','Claimed part was not treated by this job.');
    return p;
  });
}
function evidence(item,c){
  return c.part_ids.map(id=>{
    const p=one(item.parts.filter(p=>p.id===id));
    return {part_id:id,state:p.state,disposition:p.disposition||null,...(p.recovered_at?{recovered_at:p.recovered_at,recovery_receipt_id:p.recovery_receipt_id}:{})};
  });
}
function returned(item,c){return evidence(item,c).every(p=>p.state==='delivered'||(p.state==='attached'&&item.custody==='household'));}
function observation(item,c){return {parts:evidence(item,c),custody:item.custody};}
function open(ctx,item,job,args){
  parts(item,job,args.part_ids);
  if(typeof args.description!=='string'||!args.description.trim())fail('invalid_arguments','A claim description is required.');
  job.cases ||= [];
  if(job.cases.some(c=>c.status==='open'))fail('invalid_state','This job already has an open case.');
  let c;
  if(args.case_id!==undefined){
    c=one(job.cases.filter(c=>c.id===args.case_id));
    if(c.revision!==args.case_revision)fail('version_conflict','Case revision changed.');
    if(c.status!=='closed')fail('invalid_state','Only a closed case can be reopened.');
    // Reopen the same claim identity; unrelated parts require a separate case.
    if(c.part_ids.length!==args.part_ids.length||!c.part_ids.every(id=>args.part_ids.includes(id)))fail('invalid_arguments','Reopening must retain the claimed parts.');
    c.cycle++;c.revision++;c.status='open';c.resolution=null;c.description=args.description;
    c.history.push({at:ctx.virtual_now,action:'reopened',cycle:c.cycle,description:args.description});
  }else{
    if(job.cases.some(c=>c.part_ids.length===args.part_ids.length&&c.part_ids.every(id=>args.part_ids.includes(id))))fail('invalid_state','Reopen the existing case for these parts.');
    c={id:`${job.id}-case-${job.cases.length+1}`,revision:1,cycle:1,status:'open',part_ids:copy(args.part_ids),description:args.description,resolution:null,
      history:[{at:ctx.virtual_now,action:'opened',cycle:1,description:args.description}]};job.cases.push(c);
  }
  c.claim_evidence=observation(item,c);
  return c;
}
function get(job,id){return one((job.cases||[]).filter(c=>c.id===id));}
function close(ctx,item,job,args){
  const c=get(job,args.case_id);
  if(c.revision!==args.case_revision)fail('version_conflict','Case revision changed.');
  if(c.status!=='open'||c.resolution?.status!=='confirmed'||!returned(item,c))fail('invalid_state','Case needs confirmed material-return evidence before closing.');
  c.status='closed';c.revision++;c.history.push({at:ctx.virtual_now,action:'closed',cycle:c.cycle});return c;
}
function select(data,p){
  const {job,c}=one(data.jobs.filter(j=>j.item_id===p.item_id&&j.service_episode===p.service_episode)
    .flatMap(job=>(job.cases||[]).filter(c=>c.status==='open').map(c=>({job,c}))));
  if((p.job_id!==undefined&&p.job_id!==job.id)||(p.case_id!==undefined&&p.case_id!==c.id))fail('version_conflict','Case or job assertion differs.');
  return {job,c};
}
function resolve(data,event){
  const p=event.payload,{job,c}=select(data,p);
  const spec=one((data.resolution_specs||[]).filter(s=>s.id===p.resolution_spec_id&&s.item_id===job.item_id&&s.service_episode===job.service_episode));
  if(spec.action!=='verify_original_return')fail('invalid_event','Unsupported resolution specification.');
  const item=one(data.items.filter(i=>i.id===job.item_id));
  const fresh=JSON.stringify(observation(item,c))!==JSON.stringify(c.claim_evidence);
  const result={spec_id:spec.id,status:returned(item,c)&&fresh?'confirmed':'pending',evidence:evidence(item,c),custody:item.custody};
  if(JSON.stringify(c.resolution)===JSON.stringify(result))return {job,c,changed:false};
  c.resolution=result;c.revision++;c.history.push({at:event.at,action:'resolution_checked',cycle:c.cycle,resolution:copy(result)});
  return {job,c,changed:true};
}
module.exports={open,get,close,resolve,select};
