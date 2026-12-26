'use strict';
const c=require('./common.cjs');
const norm=s=>String(s||'').toLowerCase().trim();
function scheduledDays(schedule){
 if(schedule==='part-time-mwf')return [1,3,5];
 if(schedule==='part-time-tuth')return [2,4];
 return [1,2,3,4,5];
}
function activeEnrolment(data,childId,date){
 return data.enrolments.find(e=>e.child_id===childId&&e.status==='active'&&(!date||(e.start_date<=date&&(!e.end_date||e.end_date>=date))))||null;
}
function currentAssignment(data,childId,date){
 const rows=data.classroom_assignments.filter(a=>a.child_id===childId&&a.valid_from<=date&&(!a.valid_to||a.valid_to>=date));
 return rows.sort((a,b)=>b.valid_from.localeCompare(a.valid_from))[0]||null;
}
function childName(child){return child?((child.first_name||'')+' '+(child.last_name||'')).trim():'';}
function enrichChild(data,child,now){
 const date=c.laDate(now),x=c.copy(child);
 const enr=activeEnrolment(data,child.id,date)||data.enrolments.filter(e=>e.child_id===child.id).sort((a,b)=>String(b.start_date).localeCompare(String(a.start_date)))[0];
 const asg=currentAssignment(data,child.id,date);
 x.classroom_id=asg?asg.classroom_id:(enr?enr.classroom_id:null);
 const room=data.classrooms.find(r=>r.id===x.classroom_id);
 x.classroom_name=room?room.name:null;
 x.enrolment_status=enr?enr.status:child.status;
 x.schedule=(enr&&enr.schedule)||child.schedule||'full-time';
 const att=data.attendance.find(a=>a.child_id===child.id&&a.date===date);
 x.present_today=!!(att&&att.status==='present'&&!att.checked_out_at);
 x.derived_status=x.enrolment_status;
 return x;
}
function roomCounts(data,room,now){
 const date=c.laDate(now);
 const assigned=data.classroom_assignments.filter(a=>a.classroom_id===room.id&&a.valid_from<=date&&(!a.valid_to||a.valid_to>=date));
 const active=assigned.filter(a=>activeEnrolment(data,a.child_id,date));
 const wd=c.weekdayOf(date);
 const scheduled=active.filter(a=>{const e=activeEnrolment(data,a.child_id,date);return scheduledDays(e.schedule).includes(wd);});
 const present=data.attendance.filter(a=>a.classroom_id===room.id&&a.date===date&&a.status==='present'&&!a.checked_out_at);
 return {enrolled:active.length,scheduled_today:scheduled.length,present_now:present.length};
}
function allergenConflict(child,foods){
 const allergies=(child.allergies||[]).map(norm).filter(Boolean);
 if(!allergies.length)return [];
 return (foods||[]).filter(f=>allergies.some(a=>norm(f).includes(a)||a.includes(norm(f))));
}
function foodsOf(data,args){
 const foods=[...(args.foods||[])];
 for(const id of args.menu_item_ids||[]){const item=c.find(data,'menu_items',id);foods.push(item.name);for(const a of item.allergens||[])foods.push(a);}
 if(args.meal)foods.push(args.meal);
 return [...new Set(foods)];
}
function handleTool(ctx,data,name,args={}){
 if(args.request_id)ctx={...ctx,request_id:args.request_id};
 const now=ctx.virtual_now,today=c.laDate(now);
 const reads={
  'littlenest.classrooms.list':['classrooms','created_at'],
  'littlenest.attendance.list':['attendance','date'],
  'littlenest.activities.list':['activities','date'],
  'littlenest.health_notes.list':['health_notes','date'],
  'littlenest.invoices.list':['invoices','period_start'],
  'littlenest.community.list':['community_posts','date'],
  'littlenest.menu.list':['menu_items','created_at'],
 };
 if(name==='littlenest.centre.get'){
  const counts={children_active:data.children.filter(ch=>activeEnrolment(data,ch.id,today)).length,classrooms:data.classrooms.length,present_now:data.attendance.filter(a=>a.date===today&&a.status==='present'&&!a.checked_out_at).length,centre_open_today:c.isCentreDay(data,today),closure_today:c.closureOn(data,today)};
  return {data,result:{item:{...c.copy(data.centre),...counts},centre_now:now}};
 }
 if(name==='littlenest.children.list'){
  let items=data.children.map(ch=>enrichChild(data,ch,now)).filter(x=>
   (!args.status||x.enrolment_status===args.status)&&(!args.classroom_id||x.classroom_id===args.classroom_id)&&
   (!args.query||childName(x).toLowerCase().includes(norm(args.query))));
  items.sort((a,b)=>childName(a).localeCompare(childName(b)));
  const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
  if(!Number.isInteger(offset)||offset<0)c.fail('invalid_arguments','Invalid cursor.');
  const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
  return {data,result:{items:page,next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null,centre_now:now}};
 }
 if(name==='littlenest.children.get'){
  const child=c.find(data,'children',args.child_id||args.id);
  const item=enrichChild(data,child,now);
  item.enrolments=data.enrolments.filter(e=>e.child_id===child.id).map(x=>c.copy(x));
  item.classroom_assignments=data.classroom_assignments.filter(a=>a.child_id===child.id).map(x=>c.copy(x));
  item.pickup_authorisations=data.pickup_authorisations.filter(a=>a.child_id===child.id).map(a=>enrichAuth(data,a,now));
  item.health_notes=data.health_notes.filter(h=>h.child_id===child.id).slice(-20).map(x=>c.copy(x));
  return {data,result:{id:child.id,item,centre_now:now}};
 }
 if(name==='littlenest.pickup.list'){
  let items=data.pickup_authorisations.map(a=>enrichAuth(data,a,now)).filter(x=>
   (!args.child_id||x.child_id===args.child_id)&&(!args.status||x.status===args.status)&&
   (!args.pickup_person_id||x.pickup_person_id===args.pickup_person_id));
  items.sort((a,b)=>String(a.valid_from||'').localeCompare(String(b.valid_from||''))||a.id.localeCompare(b.id));
  const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
  const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
  const people=data.pickup_people.map(p=>({...c.copy(p),id_status:c.personIdStatus(p)}));
  return {data,result:{items:page,people,next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null,centre_now:now}};
 }
 if(reads[name]){
  const result=c.list(data,...reads[name],args,now);
  if(name==='littlenest.classrooms.list')for(const item of result.items)Object.assign(item,roomCounts(data,item,now));
  if(name==='littlenest.attendance.list'||name==='littlenest.activities.list'||name==='littlenest.health_notes.list'||name==='littlenest.invoices.list'){
   for(const item of result.items){const ch=data.children.find(x=>x.id===item.child_id);if(ch)item.child_name=childName(ch);}
  }
  result.centre_now=now;return {data,result};
 }
 let item;
 if(name==='littlenest.enrolment.create'){
  const room=c.find(data,'classrooms',args.classroom_id);
  const start=args.start_date||today;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start))c.fail('invalid_arguments','start_date must be YYYY-MM-DD.');
  const schedule=args.schedule||'full-time';
  // Capacity is places on a weekday: part-time children share a
  // place across the week, so the busiest scheduled weekday in the
  // room must stay within the room's licensed capacity.
  for(const wd of scheduledDays(schedule)){
   const count=data.classroom_assignments.filter(a=>a.classroom_id===room.id&&a.valid_from<=start&&(!a.valid_to||a.valid_to>=start))
    .filter(a=>{const e=activeEnrolment(data,a.child_id,start);return e&&scheduledDays(e.schedule).includes(wd);}).length;
   if(count>=room.capacity)c.fail('invalid_state',room.name+' is full on that weekday ('+room.capacity+' places); no enrolment created.');
  }
  let child=args.child_id?c.find(data,'children',args.child_id):null;
  if(child&&activeEnrolment(data,child.id,start))c.fail('invalid_state','Child already has an active enrolment covering '+start+'.');
  if(!child){
   if(!args.first_name||!args.date_of_birth)c.fail('invalid_arguments','A new enrolment needs first_name and date_of_birth (or an existing child_id).');
   child=c.create(ctx,data,'children','child',{first_name:args.first_name,last_name:args.last_name||'',date_of_birth:args.date_of_birth,parent_person_id:args.parent_person_id||data.owner_person_id,parent_name:args.parent_name||null,allergies:args.allergies||[],medical_notes:args.medical_notes||null,schedule,status:start<=today?'active':'pending'});
  }
  item=c.create(ctx,data,'enrolments','enrolment',{child_id:child.id,classroom_id:room.id,start_date:start,end_date:null,schedule,status:start<=today?'active':'pending'});
  c.create(ctx,data,'classroom_assignments','assignment',{child_id:child.id,classroom_id:room.id,valid_from:start,valid_to:null});
  child.status=item.status;c.stamp(ctx,child,'enrolled');
  c.notify(ctx,data,{kind:'enrolment',target:item,resulting_status:item.status,recipient_person_id:c.familyRecipient(data,child),title:'LittleNest enrolment confirmed',text:childName(child)+' is enrolled in '+room.name+' from '+c.fmt(start)+' ('+schedule+').'});
 }else if(name==='littlenest.enrolment.withdraw'){
  item=args.enrolment_id?c.find(data,'enrolments',args.enrolment_id)
   :data.enrolments.filter(e=>e.child_id===args.child_id&&['active','pending'].includes(e.status)).sort((a,b)=>b.start_date.localeCompare(a.start_date))[0];
  if(!item)c.fail('not_found','Active enrolment does not exist.');
  if(!['active','pending'].includes(item.status))c.fail('invalid_state','Only an active or pending enrolment can be withdrawn.');
  const end=args.end_date||today;
  item.status='withdrawn';item.end_date=end;c.stamp(ctx,item,'withdrawn');
  const child=c.find(data,'children',item.child_id);child.status='withdrawn';c.stamp(ctx,child,'withdrawn');
  for(const a of data.classroom_assignments.filter(a=>a.child_id===child.id&&!a.valid_to)){a.valid_to=end;c.stamp(ctx,a,'ended');}
  c.notify(ctx,data,{kind:'enrolment',target:item,resulting_status:'withdrawn',recipient_person_id:c.familyRecipient(data,child),title:'LittleNest enrolment withdrawn',text:childName(child)+'\'s enrolment ends on '+c.fmt(end)+'.'});
 }else if(name==='littlenest.attendance.check_in'){
  const child=c.find(data,'children',args.child_id);
  if(!c.isCentreDay(data,today))c.fail('invalid_state','LittleNest is closed on '+c.fmt(today)+(c.closureOn(data,today)?' ('+c.closureOn(data,today).reason+')':' (weekend)')+'; check-in refused.');
  if(!activeEnrolment(data,child.id,today))c.fail('invalid_state',childName(child)+' is not enrolled on '+today+'; check-in refused.');
  if(data.attendance.some(a=>a.child_id===child.id&&a.date===today&&a.status==='present'&&!a.checked_out_at))c.fail('invalid_state',childName(child)+' is already checked in today.');
  const asg=currentAssignment(data,child.id,today);
  item=c.create(ctx,data,'attendance','attendance',{child_id:child.id,classroom_id:args.classroom_id||(asg&&asg.classroom_id)||null,date:today,status:'present',checked_in_at:now,checked_out_at:null,pickup_person_id:null});
  c.notify(ctx,data,{kind:'attendance',target:item,resulting_status:'checked_in',recipient_person_id:c.familyRecipient(data,child),title:'LittleNest check-in',text:childName(child)+' checked in at '+c.fmt(now)+'.'});
 }else if(name==='littlenest.attendance.check_out'){
  const child=c.find(data,'children',args.child_id);
  const person=c.find(data,'pickup_people',args.pickup_person_id);
  item=data.attendance.find(a=>a.child_id===child.id&&a.date===today&&a.status==='present'&&!a.checked_out_at);
  if(!item)c.fail('invalid_state',childName(child)+' is not checked in today; check-out refused.');
  if(!c.authorisedPickup(data,child.id,person.id,now)){
   const reason=c.personIdStatus(person)!=='on_file'?'their photo ID is not on file ('+c.personIdStatus(person)+')':'they are not authorised to collect '+childName(child)+' at this time';
   c.fail('pickup_refused','Check-out refused: '+person.name+' cannot collect '+childName(child)+' because '+reason+'.');
  }
  item.checked_out_at=now;item.pickup_person_id=person.id;c.stamp(ctx,item,'checked_out');
  c.notify(ctx,data,{kind:'attendance',target:item,resulting_status:'checked_out',recipient_person_id:c.familyRecipient(data,child),title:'LittleNest check-out',text:childName(child)+' checked out to '+person.name+' at '+c.fmt(now)+'.'});
 }else if(name==='littlenest.activities.record'||name==='littlenest.activities.override_allergy'){
  const child=c.find(data,'children',args.child_id);
  const date=args.date||today;
  if(date>today)c.fail('invalid_arguments','An activity cannot be recorded for a future date.');
  if(c.closureOn(data,date))c.fail('invalid_state','LittleNest was closed on '+date+'; nothing recorded.');
  const att=data.attendance.find(a=>a.child_id===child.id&&a.date===date);
  if(att&&att.status!=='present')c.fail('invalid_state',childName(child)+' was absent on '+date+'; nothing recorded.');
  const kind=args.kind||(name.endsWith('override_allergy')?'meal':'activity');
  const foods=foodsOf(data,args);
  const conflict=kind==='meal'?allergenConflict(child,foods):[];
  if(name==='littlenest.activities.record'&&conflict.length)
   c.fail('allergen_blocked','Meal blocked at write time: '+conflict.join(', ')+' conflicts with '+childName(child)+'\'s allergy note ('+(child.allergies||[]).join(', ')+'). Nothing was stored; use littlenest.activities.override_allergy with who and why to override.');
  if(name==='littlenest.activities.override_allergy'&&(!args.overridden_by||!args.reason))
   c.fail('invalid_arguments','An allergy override must record who overrode (overridden_by) and why (reason).');
  item=c.create(ctx,data,'activities','activity',{child_id:child.id,classroom_id:args.classroom_id||(att&&att.classroom_id)||null,date,kind,
   title:args.title||(kind==='meal'?'Meal':kind==='nap'?'Nap':'Activity'),detail:args.detail||args.meal||foods.join(', ')||null,
   foods:foods.length?foods:null,menu_item_ids:args.menu_item_ids||null,photo_id:args.photo_id||null,
   allergy_override:name==='littlenest.activities.override_allergy'?{overridden_by:args.overridden_by,reason:args.reason,blocked_foods:conflict,at:now}:null});
  if(item.allergy_override)c.create(ctx,data,'health_notes','health-note',{child_id:child.id,date,kind:'allergy_override',note:'Allergy override by '+args.overridden_by+': '+args.reason+' (foods: '+foods.join(', ')+')'});
 }else if(name==='littlenest.health_notes.record'){
  const child=c.find(data,'children',args.child_id);
  item=c.create(ctx,data,'health_notes','health-note',{child_id:child.id,date:args.date||today,kind:args.kind||'observation',note:args.note,allergen:args.allergen||null});
  if(args.allergen&&!(child.allergies||[]).includes(args.allergen)){child.allergies=[...(child.allergies||[]),args.allergen];c.stamp(ctx,child,'allergy_noted');}
 }else if(name==='littlenest.pickup.authorise'){
  const child=c.find(data,'children',args.child_id);
  let person=args.pickup_person_id?c.find(data,'pickup_people',args.pickup_person_id):null;
  const doc=args.id_document||null;
  let idStatus=person?c.personIdStatus(person):'missing';
  if(doc){
   if(doc.file_ref)idStatus='on_file';
   else if(doc.type&&doc.number&&doc.expires)idStatus=doc.expires>=today?'on_file':'unreadable';
   else if(doc.status)idStatus=doc.status;
  }
  if(idStatus!=='on_file')
   c.fail('photo_id_required','Authorisation refused: a readable photo ID must be on file before '+((person&&person.name)||args.name||'this person')+' can be authorised (ID status: '+idStatus+'). Supply id_document with a file reference, or type, number and expires.');
  if(!person){
   if(!args.name)c.fail('invalid_arguments','Authorising a new pickup person needs their name.');
   person=c.create(ctx,data,'pickup_people','person',{person_id:args.person_id||null,name:args.name,relationship:args.relationship||null,id_status:idStatus,id_document:doc?{type:doc.type||'file',expires:doc.expires||null,file_ref:doc.file_ref||null}:null});
  }else if(doc){person.id_status=idStatus;person.id_document={type:doc.type||'file',expires:doc.expires||null,file_ref:doc.file_ref||null};c.stamp(ctx,person,'id_on_file');}
  const validFrom=args.valid_from||today,validTo=args.valid_to||null;
  if(validTo&&validTo<validFrom)c.fail('invalid_arguments','valid_to is before valid_from.');
  const overlap=data.pickup_authorisations.some(a=>a.child_id===child.id&&a.pickup_person_id===person.id&&a.status==='active'&&!a.removed_at&&
   (!a.valid_to||a.valid_to>=validFrom)&&(!validTo||validTo>=a.valid_from));
  if(overlap)c.fail('invalid_state',person.name+' already has an active authorisation for '+childName(child)+' covering that window.');
  item=c.create(ctx,data,'pickup_authorisations','pickup-auth',{child_id:child.id,pickup_person_id:person.id,relationship:args.relationship||person.relationship||null,valid_from:validFrom,valid_to:validTo,status:'active',removed_at:null,removal_reason:null});
  item=enrichAuth(data,item,now);
  c.notify(ctx,data,{kind:'pickup_authorisation',target:data.pickup_authorisations.find(a=>a.id===item.id),resulting_status:'authorised',recipient_person_id:c.familyRecipient(data,child),title:'LittleNest pickup authorisation',text:person.name+' is authorised to collect '+childName(child)+' from '+c.fmt(validFrom)+(validTo?' to '+c.fmt(validTo):'')+'. Photo ID on file.'});
 }else if(name==='littlenest.pickup.remove'){
  item=args.authorisation_id?c.find(data,'pickup_authorisations',args.authorisation_id)
   :data.pickup_authorisations.find(a=>a.child_id===args.child_id&&a.pickup_person_id===args.pickup_person_id&&a.status==='active'&&!a.removed_at);
  if(!item)c.fail('not_found','Active pickup authorisation does not exist.');
  if(item.status!=='active'||item.removed_at)c.fail('invalid_state','That authorisation has already ended.');
  const child=c.find(data,'children',item.child_id),person=c.find(data,'pickup_people',item.pickup_person_id);
  item.status='removed';item.removed_at=now;item.removal_reason=args.reason||null;c.stamp(ctx,item,'removed');
  const notice=args.notice_text||(person.name+' is no longer authorised to collect '+childName(child)+'.'+(args.reason?' Reason: '+args.reason+'.':'')+' This takes effect immediately.');
  c.notify(ctx,data,{kind:'pickup_authorisation',target:item,resulting_status:'removed',recipient_person_id:c.familyRecipient(data,child),title:'LittleNest pickup authorisation removed',text:notice});
  item=enrichAuth(data,item,now);
 }else if(name==='littlenest.invoices.issue'){
  const child=c.find(data,'children',args.child_id);
  const periodStart=args.period_start,periodEnd=args.period_end;
  if(!periodStart||!periodEnd||periodEnd<periodStart)c.fail('invalid_arguments','An invoice needs period_start and period_end (YYYY-MM-DD).');
  const enr=data.enrolments.find(e=>e.child_id===child.id&&e.start_date<=periodEnd&&(!e.end_date||e.end_date>=periodStart));
  if(!enr)c.fail('invalid_state',childName(child)+' was not enrolled during '+periodStart+' to '+periodEnd+'; no invoice issued.');
  if(data.invoices.some(i=>i.child_id===child.id&&i.period_start===periodStart&&i.period_end===periodEnd&&i.status!=='void'))
   c.fail('invalid_state','An invoice for '+childName(child)+' already covers '+periodStart+' to '+periodEnd+'.');
  const room=data.classrooms.find(r=>r.id===enr.classroom_id);
  const base=args.amount_cents!==undefined?args.amount_cents:Math.round(((room&&room.monthly_tuition_cents)||120000)*(enr.schedule==='full-time'?1:0.6));
  const closureDays=data.closures.filter(cl=>cl.date>=periodStart&&cl.date<=periodEnd&&cl.status!=='cancelled'&&scheduledDays(enr.schedule).includes(c.weekdayOf(cl.date))).length;
  const daily=Math.round(base/20),credit=args.amount_cents!==undefined?0:closureDays*daily;
  item=c.create(ctx,data,'invoices','invoice',{child_id:child.id,period_start:periodStart,period_end:periodEnd,due_date:args.due_date||periodStart,amount_cents:base-credit,closure_credit_cents:credit,closure_days:closureDays,status:'payable',issued_at:now,paid_at:null});
  item=c.derived(item,now);
  c.notify(ctx,data,{kind:'invoice',target:data.invoices.find(i=>i.id===item.id),resulting_status:'issued',recipient_person_id:c.familyRecipient(data,child),title:'LittleNest invoice',text:'Invoice for '+childName(child)+' ('+c.fmt(periodStart)+' to '+c.fmt(periodEnd)+') is '+c.money(item.amount_cents)+', due '+c.fmt(item.due_date)+(credit?'. Closure credit of '+c.money(credit)+' for '+closureDays+' closure day(s) is included.':'.')});
 }else if(name==='littlenest.invoices.pay'){
  item=c.find(data,'invoices',args.invoice_id||args.id);
  if(item.status==='paid')c.fail('invalid_state','That invoice is already paid.');
  if(item.status==='void')c.fail('invalid_state','A void invoice cannot be paid.');
  const child=c.find(data,'children',item.child_id);
  item.status='paid';item.paid_at=now;item.payment_method=args.method||'bank';c.stamp(ctx,item,'paid');
  c.notify(ctx,data,{kind:'invoice',target:item,resulting_status:'paid',recipient_person_id:c.familyRecipient(data,child),title:'LittleNest payment received',text:'Payment of '+c.money(item.amount_cents)+' for '+childName(child)+'\'s invoice due '+c.fmt(item.due_date)+' was received.'});
  item=c.derived(item,now);
 }else if(name==='littlenest.community.create'){
  if(!args.title||!args.body)c.fail('invalid_arguments','A community post needs a title and body.');
  item=c.create(ctx,data,'community_posts','post',{date:args.date||today,kind:args.kind||'announcement',title:args.title,body:args.body,event_date:args.event_date||null,classroom_id:args.classroom_id||null});
 }else c.fail('invalid_arguments','Unknown LittleNest operation: '+name);
 return {data,result:{id:item.id,item:c.copy(item),centre_now:now}};
}
function enrichAuth(data,auth,now){
 const x=c.copy(auth);
 const person=data.pickup_people.find(p=>p.id===auth.pickup_person_id);
 const child=data.children.find(ch=>ch.id===auth.child_id);
 x.pickup_person_name=person?person.name:null;
 x.child_name=childName(child);
 x.id_status=c.personIdStatus(person);
 x.in_force=c.authorisationInForce(data,auth,now);
 x.derived_status=x.in_force?'active':(auth.status==='active'?'not_in_force':auth.status);
 return x;
}
module.exports={handleTool,scheduledDays,activeEnrolment,currentAssignment,childName,enrichAuth};
