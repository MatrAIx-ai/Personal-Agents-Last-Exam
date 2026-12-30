'use strict';
const cases=require('./cases.cjs'),{destination}=require('./materials.cjs');
function fail(code,message){throw Object.assign(new Error(message),{code});}
function parts(item,ids){return ids.map(id=>{const matches=item.parts.filter(p=>p.id===id);if(matches.length!==1)fail(matches.length?'ambiguous_match':'no_match','Material identity is not unique.');return matches[0];});}
function book(ctx,item,job,args){
  const c=cases.get(job,args.case_id);
  if(c.revision!==args.case_revision)fail('version_conflict','Case revision changed.');
  if(c.status!=='open'||(c.recoveries||[]).some(r=>r.status!=='delivered'||r.cycle===c.cycle))fail('invalid_state','Only one recovery is allowed per open claim cycle.');
  const originals=parts(item,c.part_ids);
  if(originals.some(p=>p.state!=='held'||p.disposition==='discard'))fail('invalid_state','Every claimed original must be located and held before booking.');
  const dest=destination(args);if(Date.parse(dest.window.end)<=Date.parse(ctx.virtual_now))fail('invalid_arguments','Recovery window has passed.');
  c.recoveries ||= [];
  const r={id:`${c.id}-recovery-${c.recoveries.length+1}`,cycle:c.cycle,status:'ready',part_ids:[...c.part_ids],...dest,created_at:ctx.virtual_now,collected_at:null,delivered_at:null};
  c.recoveries.push(r);c.revision++;c.resolution=null;c.history.push({at:ctx.virtual_now,action:'recovery_booked',cycle:c.cycle});return c;
}
function apply(data,event){
  const {job,c}=cases.select(data,event.payload),item=data.items.find(i=>i.id===job.item_id);
  if(['material.locate','material.missing'].includes(event.operation)){
    const ids=event.payload.part_ids;
    if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!c.part_ids.includes(id)))fail('invalid_arguments','Located parts must belong to the open claim.');
    const found=parts(item,ids);
    if(event.operation==='material.missing'){
      if(found.some(p=>!['delivered','missing'].includes(p.state)))fail('invalid_state','A missing-after-delivery correction needs a delivered original.');
      if(found.every(p=>p.state==='missing'))return {job,c,changed:false};
      for(const p of found){p.state='missing';p.missing_at=event.at;}
      c.revision++;c.resolution=null;c.history.push({at:event.at,action:'material_missing',cycle:c.cycle});return {job,c,changed:true};
    }
    if(found.some(p=>!['missing','held'].includes(p.state)))fail('invalid_state','Location event cannot replace an existing delivery or disposal fact.');
    if(found.every(p=>p.state==='held'))return {job,c,changed:false};
    for(const p of found){p.state='held';p.located_at=event.at;}
  }else{
    const recoveries=(c.recoveries||[]).filter(r=>r.cycle===c.cycle);
    if(recoveries.length!==1)fail(recoveries.length?'ambiguous_match':'no_match','Recovery must be unique in this claim cycle.');
    const r=recoveries[0];if(event.payload.recovery_id!==undefined&&event.payload.recovery_id!==r.id)fail('version_conflict','Recovery assertion differs.');
    const found=parts(item,r.part_ids);
    if(event.operation==='recovery.collect'){
      if(r.collected_at)return {job,c,changed:false};
      if(r.status!=='ready'||found.some(p=>p.state!=='held'))fail('invalid_state','Recovery is not ready for collection.');
      r.status='collected';r.collected_at=event.at;for(const p of found)p.state='in_return';
    }else{
      if(r.delivered_at)return {job,c,changed:false};
      if(r.status!=='collected'||found.some(p=>p.state!=='in_return'))fail('invalid_state','Recovered originals must be collected before delivery.');
      r.status='delivered';r.delivered_at=event.at;for(const p of found){p.state='delivered';p.recovered_at=event.at;p.recovery_receipt_id=r.id;}
    }
  }
  c.revision++;c.resolution=null;c.history.push({at:event.at,action:event.operation.replace('.','_'),cycle:c.cycle});return {job,c,changed:true};
}
module.exports={book,apply};
