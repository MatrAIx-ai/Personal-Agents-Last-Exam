'use strict';
const D=require('./domain.cjs'),Auth=require('./accounts.cjs'),A=require('./attachments.cjs');
const APP='permitsf';
const {fail,text,permit,idOf,closed,trace}=D;
function owner(ctx,d) {
 if(!ctx.binding?.accounts?.some(x=>x.app_id===APP&&x.account_id===d.account_id&&ctx.binding.people?.some(p=>p.person_id===x.owner_person_id)))
  fail('permission_denied','No run-local account is bound.');
}
function ready(d){if(!d.signed_in)fail('not_signed_in','Sign in to your account to continue.');}
const ordered=xs=>[...xs].sort((a,b)=>(b.updated_at??b.at??'').localeCompare(a.updated_at??a.at??'')||a.id.localeCompare(b.id));
const date=t=>Date.parse(t);
function validateSeed(ctx,d){
 try{owner(ctx,d);}catch{fail('invalid_seed','The account must be bound to a synthetic person.');}
 Auth.validateAuth(d);A.validateSeed(d);
 const sets=[d.applications,d.inspection_slots,d.inspections,d.payments,d.messages];
 if(new Set(sets.flat().map(x=>x.id)).size!==sets.flat().length)fail('invalid_seed','The seed has duplicate object IDs.');
 if(!d.profile.email.endsWith('.test'))fail('invalid_seed','The profile must use an example .test email.');
 for(const x of d.applications){
  const svc=D.serviceById.get(x.service_id);
  if(!svc||date(x.created_at)>date(x.updated_at)||(['issued','closed'].includes(x.status)&&!x.permit_number))fail('invalid_seed','Invalid application relationship or time.');
  if(x.history?.some((h,i)=>date(h.at)<date(x.created_at)||date(h.at)>date(x.updated_at)||i>0&&date(h.at)<date(x.history[i-1].at)))fail('invalid_seed','Application history is out of order.');
  if((['authorized','report_ready','guidance_ready'].includes(x.status)&&x.artifact?.kind!==svc.kind)||(['issued','closed'].includes(x.status)&&svc.kind!=='permit'))fail('invalid_seed','Invalid service outcome.');
  if(x.status==='fee_due'&&x.fee_cents<=0)fail('invalid_seed','A payable application requires a fee.');
  if(!['draft','withdrawn'].includes(x.status)&&(!x.details||svc.address&&!x.details.address))fail('invalid_seed','Missing required application details.');
 }
 const live=new Set();
 for(const s of d.inspection_slots)if(date(s.start)>=date(s.end))fail('invalid_seed','Inspection time range is invalid.');
 for(const s of d.inspections){
  const a=d.applications.find(x=>x.id===s.application_id);
  if(!a||!D.serviceById.get(a.service_id).inspection||!d.inspection_slots.some(x=>x.id===s.slot_id)||s.status==='scheduled'&&a.status!=='issued')fail('invalid_seed','Inspection must reference a valid application and slot.');
  if(s.status==='scheduled'){if(live.has(s.slot_id))fail('invalid_seed','An inspection slot is occupied twice.');live.add(s.slot_id);}
 }
 if(new Set(d.payments.map(x=>x.application_id)).size!==d.payments.length)fail('invalid_seed','An application has duplicate payments.');
 for(const p of d.payments){const a=d.applications.find(x=>x.id===p.application_id);if(!a||p.amount_cents!==a.fee_cents||p.amount_cents<1)fail('invalid_seed','Invalid payment linkage.');}
 for(const m of d.messages)if(!d.applications.some(x=>x.id===m.application_id))fail('invalid_seed','Invalid message linkage.');
}
function mutateSlot(ctx,d,app,slot,ignore){
 const s=d.inspection_slots.find(x=>x.id===slot);
 if(!s||!s.open||date(s.start)<=date(ctx.virtual_now)||d.inspections.some(x=>x.id!==ignore&&x.slot_id===slot&&x.status==='scheduled'))fail('slot_unavailable','This inspection time is no longer available.');
 if(app.status!=='issued'||!D.serviceById.get(app.service_id).inspection)fail('invalid_state','Only eligible issued permits can be inspected.');
 return s;
}
function handleTool(ctx,d,name,a){
 owner(ctx,d);
 const wrap=result=>({data:d,result});
 const op=name.slice(APP.length+1);
 const now=ctx.virtual_now;
 const account=()=>Auth.session(d);
 const activate=()=>{ready(d);};
 if(!name.startsWith(APP+'.'))fail('invalid_arguments','Unknown tool.');
 switch(op){
  case 'catalog.list': {
   return wrap({departments:D.departments,public_record_count:date(now)<date(D.OBSERVED_AT)?0:D.observed.filter(r=>!r.submitted_date||r.submitted_date<=D.sfStamp(now)).length,legacy_record_count:date(now)<date(D.LEGACY_AT)?0:D.legacy.length,legacy_collection_time:D.LEGACY_AT,legacy_types:[...new Set(D.legacy.map(r=>r.recordtype))].sort(),legacy_statuses:[...new Set(D.legacy.map(r=>r.status_detail||'Not reported'))].sort(),source_as_of:D.OBSERVED_DATE,source_collected_at:D.OBSERVED_AT,virtual_now:now});
  }
  case 'records.search':return wrap(D.findPublic(a,now));
  case 'records.get':return wrap({record:D.visibleRecord(a.id,now)});
  case 'records.map':return wrap(D.mapAt(a.id,now));
  case 'account.session': return wrap({session:account(),virtual_now:now});
  case 'account.sign_in':return wrap(Auth.signIn(d,a,now));
  case 'account.sign_out':return wrap(Auth.signOut(d));
  case 'account.sign_up':return wrap(Auth.signUp(d,a,now));
  case 'account.verify':return wrap(Auth.verify(d,a,now));
  case 'account.verification_resend':return wrap(Auth.verificationResend(d,a,now));
  case 'account.recovery_start':return wrap(Auth.recoveryStart(d,a,now));
  case 'account.recovery_finish':return wrap(Auth.recoveryFinish(d,a,now));
  case 'account.workspace':{
   activate();
   const eligible=d.applications.filter(x=>!x.claim_code),ids=new Set(eligible.map(a=>a.id)),linked=xs=>ordered(xs.filter(x=>ids.has(x.application_id)));
   return wrap({profile:d.profile,applications:ordered(eligible),messages:linked(d.messages),payments:linked(d.payments),
      inspections:linked(d.inspections).map(i=>({...i,slot:d.inspection_slots.find(s=>s.id===i.slot_id)})),
      virtual_now:now});
  }
  case 'profile.update':{
   activate();if(!Object.keys(a.patch).length)fail('invalid_arguments','Send at least one profile field to change.');
   const p={...d.profile,...a.patch};
   const clean={first_name:text(p.first_name,1,50,'First name'),last_name:text(p.last_name,1,50,'Last name'),phone:text(p.phone??'',0,30,'Phone'),address1:text(p.address1??'',0,100,'Address 1'),address2:text(p.address2??'',0,60,'Address 2'),city:text(p.city??'',0,60,'City'),state:text(p.state??'',0,30,'State'),postal_code:text(p.postal_code??'',0,15,'ZIP/Postal Code')};
   if(clean.phone&&!/^\+?[\d ()-]{7,22}$/.test(clean.phone))fail('invalid_arguments','Enter a valid example phone number.');
   d.profile={...d.profile,...clean};
   return wrap({profile:d.profile});
  }
  case 'application.get':activate();return wrap({application:permit(d,a.id)});
  case 'application.files.list':activate();return wrap({attachments:A.list(permit(d,a.id))});
  case 'application.files.add':{
   activate();const x=permit(d,a.id),attachment=A.add(ctx,d,x,a.file);
   x.updated_at=now;trace(x,'Document attached',now);return wrap({attachment,application:x});
  }
  case 'application.files.read':{
   activate();const x=permit(d,a.id);
   return wrap({file:A.read(ctx,x,a.asset_id)});
  }
  case 'application.files.remove':{
   activate();const x=permit(d,a.id),attachment=A.remove(x,a.asset_id);
   x.updated_at=now;trace(x,'Document removed',now);return wrap({attachment,application:x});
  }
  case 'application.resume':{
   activate();const x=permit(d,a.id);if(x.status!=='changes_requested')fail('invalid_state','Only an application returned for changes can be resumed.');
   x.status='draft';x.updated_at=now;trace(x,'Draft reopened to respond to review',now);return wrap({application:x});
  }
  case 'application.start':{
   activate();if(!D.serviceById.has(a.service_id))fail('not_found','Unknown permit type.');
   if(d.applications.length>=64)fail('capacity_reached','This run can have at most 64 applications.');
   const id=idOf(d.applications,'app-'),x={id,number:D.newApplicationNumber(d,a.service_id,now),service_id:a.service_id,status:'draft',details:null,fee_cents:0,permit_number:null,created_at:now,updated_at:now,history:[{at:now,label:'Draft created'}]};
   d.applications.push(x);return wrap({application:x});
  }
  case 'application.update':{
   activate();let x=permit(d,a.id);
   if(x.status!=='draft')fail('invalid_state','Only a draft application can be edited.');
   x.details=D.applicationDetails(a.details,D.serviceById.get(x.service_id));x.updated_at=now;trace(x,'Project details saved',now);return wrap({application:x});
  }
  case 'application.submit':{
   activate();const x=permit(d,a.id);
   if(x.status!=='draft'||!x.details)fail('invalid_state','Save a complete draft before submitting.');
   if(!a.confirm)fail('confirmation_required','Review and confirm your application.');
   const s=D.serviceById.get(x.service_id),detail=D.applicationDetails(x.details,s,true,now);
   const requires=['contractor-authorization','fire-alarm','fire-sprinkler'].includes(s.id)||(s.id==='sign-awning'&&detail.extra.installation_kind==='New or altered sign');
   if(requires&&!A.list(x).some(f=>['application/pdf','image/png','image/jpeg'].includes(f.mime_type)))fail('attachment_required','Add a plan or supporting document (PDF, PNG, or JPEG) before submission.');
   if(s.id==='doors-siding-windows'&&d.applications.some(o=>o.id!==x.id&&o.service_id===s.id&&!['draft','withdrawn','closed'].includes(o.status)&&o.details?.address.toLowerCase()===detail.address.toLowerCase()&&o.details?.extra?.work_kind===detail.extra.work_kind&&o.details.scope.toLowerCase()===detail.scope.toLowerCase()))fail('duplicate_application','That address and replacement scope already has an active application.');
   if(d.messages.length>=256)fail('capacity_reached','This run cannot hold more messages.');
   x.details=detail;x.status='submitted';x.updated_at=now;trace(x,'Application submitted',now);
   d.messages.push({id:idOf(d.messages,'msg-'),application_id:x.id,at:now,read:false,sender:'Permit desk',subject:'Application received',body:'Your application has been received and is available for review.'});
   return wrap({application:x});
  }
  case 'application.withdraw':{
   activate();const x=permit(d,a.id);
   if(!['draft','submitted','under_review','fee_due','changes_requested'].includes(x.status))fail('invalid_state','This application cannot be withdrawn.');
   if(!a.confirm)fail('confirmation_required','Confirm withdrawal first.');
   x.status='withdrawn';x.updated_at=now;trace(x,'Application withdrawn',now);return wrap({application:x});
  }
  case 'record.claim': {
   activate();const x=d.applications.find(i=>i.claim_code&&i.claim_code===a.code&&(!a.number||i.number.toUpperCase()===text(a.number,3,40,'Record number').toUpperCase()));
   if(!x)fail('not_found','No record is available for that number and code.');
   delete x.claim_code;x.claimed_at=now;x.updated_at=now;trace(x,'Record added to account',now);return wrap({application:x});
  }
  case 'message.read':{
   activate();const x=d.messages.find(m=>m.id===a.id);
   if(!x)fail('not_found','This message does not exist.');
   permit(d,x.application_id);
   x.read=true;return wrap({message:x});
  }
  case 'message.reply': {
   activate();const x=permit(d,a.application_id);
   if(x.status==='draft'||closed(x.status))fail('invalid_state','You can reply on an active, filed application.');
   if(d.messages.length>=256)fail('capacity_reached','This run cannot hold more messages.');
   const m={id:idOf(d.messages,'msg-'),application_id:x.id,subject:text(a.subject,3,100,'Subject'),body:text(a.body,3,800,'Message'),sender:'You',read:true,at:now};
   d.messages.push(m);return wrap({message:m});
  }
  case 'payment.record': {
   activate();const x=permit(d,a.id);
   if(x.status!=='fee_due'||x.fee_cents<1||d.payments.some(p=>p.application_id===x.id))fail('invalid_state','No invoice is due for this application.');
   if(!a.confirm||a.amount_cents!==x.fee_cents)fail('invalid_amount','Confirm the exact invoice amount.');
   const p={id:idOf(d.payments,'payment-'),application_id:x.id,receipt:D.receiptNumber(x.number,now),amount_cents:x.fee_cents,at:now};
   d.payments.push(p);x.status='under_review';x.updated_at=now;trace(x,'Payment received',now);
   return wrap({payment:p,application:x});
  }
  case 'inspection.availability': {
   activate();const x=permit(d,a.id);
   if(x.status!=='issued'||!D.serviceById.get(x.service_id).inspection)fail('invalid_state','An eligible issued permit is required.');
   return wrap({slots:d.inspection_slots.filter(s=>s.open&&date(s.start)>date(now)&&!d.inspections.some(i=>i.slot_id===s.id&&i.status==='scheduled')).sort((x,y)=>x.start.localeCompare(y.start))});
  }
  case 'inspection.schedule':{
   activate();const v=permit(d,a.id),s=mutateSlot(ctx,d,v,a.slot_id);
   if(d.inspections.length>=96)fail('capacity_reached','This run cannot hold more inspection history.');
   if(d.inspections.some(i=>i.application_id===v.id&&i.status==='scheduled'))fail('invalid_state','Reschedule the existing inspection instead.');
   const x={id:idOf(d.inspections,'insp-'),application_id:v.id,slot_id:s.id,status:'scheduled',at:now};
   d.inspections.push(x);return wrap({inspection:x,slot:s});
  }
  case 'inspection.reschedule':
  case 'inspection.cancel':{
   activate();const x=d.inspections.find(r=>r.id===a.id);
   if(!x)fail('not_found','No inspection is available for this account.');
   permit(d,x.application_id);
   if(x.status!=='scheduled'||date(d.inspection_slots.find(s=>s.id===x.slot_id).start)<=date(now))fail('invalid_state','Only an upcoming inspection can be managed.');
   if(op==='inspection.cancel'){if(!a.confirm)fail('confirmation_required','Confirm cancellation first.');x.status='cancelled';x.at=now;return wrap({inspection:x});}
   const slot=mutateSlot(ctx,d,permit(d,x.application_id),a.slot_id,x.id);
   if(slot.id===x.slot_id)fail('invalid_arguments','Choose a different inspection time.');
   x.slot_id=slot.id;x.at=now;return wrap({inspection:x,slot});
  }
  default:fail('invalid_arguments','Unknown permit operation.');
 }
}
function applyEvent(ctx,d,e){
 if(ctx.role!=='infra')fail('permission_denied','Scenario events are Infra-only.');
 if(e.operation==='permitsf.review.decision')return D.applyDecision(ctx,d,e);
 if(e.operation==='permitsf.inspection.slot'){
  const s=d.inspection_slots.find(x=>x.id===e.payload.slot_id);
  if(!s||Date.parse(s.start)<=Date.parse(ctx.virtual_now)||d.inspections.some(x=>x.slot_id===s.id&&x.status==='scheduled'))fail('invalid_event','Slot is not movable by this event.');
  s.open=e.payload.open;return d;
 }
 fail('invalid_event','Unknown scenario event.');
}
const objects=d=>[...d.applications,...d.inspections,...d.inspection_slots,...d.payments,...d.messages].map(x=>x.id);
// Distinct, genuine action/record identifiers preserve repeated same-time attempts as separate facts.
const records=d=>[...D.fingerprintRows,...[...d.applications,...d.inspections,...d.payments,...d.messages].map(x=>({...x,account_record_reference:d.account_id+':'+x.id}))];
module.exports={validateSeed,handleTool,applyEvent,objects,records,references:()=>[],assetReferences:A.references};
