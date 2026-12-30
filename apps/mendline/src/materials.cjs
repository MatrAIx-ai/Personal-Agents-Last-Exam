'use strict';
const copy=x=>structuredClone(x);
function fail(code,message){throw Object.assign(new Error(message),{code});}
function one(rows){if(rows.length!==1)fail(rows.length?'ambiguous_match':'no_match','Expected one matching material or return.');return rows[0];}
function complete(item,job,at,partIds=job.production.scope.part_ids){
  const scope=job.production.scope;
  if (!['preserve','replace'].includes(scope.part_action)) fail('invalid_state','Supplier scope needs a supported material action.');
  if(!partIds.length||new Set(partIds).size!==partIds.length||partIds.some(id=>!scope.part_ids.includes(id)))fail('invalid_arguments','Treatment must name distinct parts in the approved scope.');
  const done=job.production.treated_parts||[];
  const originals=partIds.filter(id=>!done.some(r=>r.part_id===id)).map(id=>one(item.parts.filter(p=>p.id===id)));
  if(originals.some(p=>p.state!=='attached'))fail('invalid_state','Work can only treat attached parts.');
  for(const part of originals){
    part.treatments ||= [];
    part.treatments.push({job_id:job.id,method:scope.method,at});
    if(scope.part_action==='replace'){
      const id=`${job.id}-replacement-${part.id}`;
      if(item.parts.some(p=>p.id===id))fail('invalid_state','Replacement identity already exists.');
      part.state=scope.disposition==='discard'?'discarded':'held';
      part.disposition=scope.disposition;part.removed_by_job=job.id;part.removed_at=at;
      item.parts.push({id,origin:'replacement',replaces_part_id:part.id,state:'attached',
        installed_by_job:job.id,installed_at:at,description:`Supplier replacement for ${part.id}`});
    }
    job.production.treated_parts ||= [];job.production.treated_parts.push({part_id:part.id,at});
  }
  return originals.length>0;
}
function destination(args){
  if(typeof args.address!=='string'||!args.address.trim())fail('invalid_arguments','A return address is required.');
  const w=args.window;
  if(!w||!Number.isFinite(Date.parse(w.start))||!Number.isFinite(Date.parse(w.end))||Date.parse(w.end)<=Date.parse(w.start))fail('invalid_arguments','A valid return window is required.');
  return {address:args.address,window:copy(w)};
}
function book(ctx,item,job,args){
  if(!['approved','in_production','production_held','complete','cancelled'].includes(job.status)||item.custody!=='workshop')fail('invalid_state','Return planning requires approved work or a completed/cancelled job, and workshop custody.');
  job.returns ||= [];
  if(job.returns.some(r=>r.status!=='delivered'))fail('invalid_state','An active return already exists.');
  if(job.returns.some(r=>r.status==='delivered'))fail('invalid_state','The item was already returned for this job.');
  const dest=destination(args);
  if(Date.parse(dest.window.start)<Date.parse(ctx.virtual_now))fail('invalid_arguments','Choose a return window that starts at or after the current time.');
  const scheduled=!['complete','cancelled'].includes(job.status);
  const r={id:`${job.id}-return-${job.returns.length+1}`,revision:1,status:scheduled?'scheduled':'ready',...dest,
    item_id:item.id,part_ids:scheduled?[]:item.parts.filter(p=>p.removed_by_job===job.id&&p.disposition==='return'&&p.state==='held').map(p=>p.id),
    created_at:ctx.virtual_now,collected_at:null,delivered_at:null};
  job.returns.push(r);return r;
}
function update(ctx,job,args){
  const r=one((job.returns||[]).filter(r=>r.id===args.return_id));
  if(r.revision!==args.return_revision)fail('version_conflict','Return revision has changed.');
  if(!['scheduled','ready'].includes(r.status))fail('invalid_state','Cannot change return after carrier collection.');
  const dest=destination(args);
  if(Date.parse(dest.window.start)<Date.parse(ctx.virtual_now))fail('invalid_arguments','Choose a return window that starts at or after the current time.');
  Object.assign(r,dest);r.revision++;return r;
}
function carrier(item,job,event){
  // Keep delivered records eligible to identify semantic retries. Never pick latest.
  const r=one(job.returns||[]);
  if(event.payload.return_id!==undefined&&event.payload.return_id!==r.id)fail('version_conflict','Return ID assertion differs.');
  if(event.operation==='carrier.collect'){
    if(r.collected_at)return false;
    if(!['complete','cancelled'].includes(job.status))fail('invalid_state','A booking does not authorize collection before work is complete or cancelled.');
    if(r.status==='scheduled')r.part_ids=item.parts.filter(p=>p.removed_by_job===job.id&&p.disposition==='return'&&p.state==='held').map(p=>p.id);
    const parts=r.part_ids.map(id=>one(item.parts.filter(p=>p.id===id)));
    if(!['scheduled','ready'].includes(r.status)||item.custody!=='workshop'||parts.some(p=>p.state!=='held'))fail('invalid_state','Return is not ready for collection.');
    r.status='collected';r.collected_at=event.at;item.custody='return_carrier';
    for(const p of parts)p.state='in_return';
  }else{
    const parts=r.part_ids.map(id=>one(item.parts.filter(p=>p.id===id)));
    const missing=event.payload.missing_part_ids||[];
    if(new Set(missing).size!==missing.length||missing.some(id=>!r.part_ids.includes(id)))fail('invalid_arguments','Missing parts must belong to this return manifest.');
    if(r.delivered_at){if(JSON.stringify([...missing].sort())!==JSON.stringify([...(r.missing_part_ids||[])].sort()))fail('version_conflict','Repeated delivery changes the missing-part report.');return false;}
    if(r.status!=='collected'||item.custody!=='return_carrier'||parts.some(p=>p.state!=='in_return'))fail('invalid_state','Delivery requires a collected return.');
    if(event.payload.require_booked_window===true&&(Date.parse(event.at)<Date.parse(r.window.start)||Date.parse(event.at)>Date.parse(r.window.end)))fail('invalid_state','Scheduled delivery is outside the booked return window.');
    r.status='delivered';r.delivered_at=event.at;item.custody='household';
    r.missing_part_ids=[...missing];
    for(const p of parts)p.state=missing.includes(p.id)?'missing':'delivered';
  }
  r.revision++;return true;
}
module.exports={complete,book,update,carrier,destination};
