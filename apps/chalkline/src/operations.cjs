'use strict';
const c=require('./common.cjs');
const overlap=(a,b)=>Date.parse(a.start)<Date.parse(b.end)&&Date.parse(b.start)<Date.parse(a.end);
// Private records are scoped to the bound member (data.account_id, from the
// trusted binding). Caller-supplied member IDs never widen access: naming
// another member is refused, and omitting one means the bound member.
function member(data,id){if(id&&id!==data.account_id)c.fail('permission_denied','Records are scoped to the bound member.');return c.find(data,'memberships',data.account_id);}
function own(data,item){if(item.member_id!==data.account_id)c.fail('permission_denied','Records are scoped to the bound member.');return item;}
function handleTool(ctx,data,name,args={}){
 const reads={'chalkline.memberships.list':['memberships','joined_at'],'chalkline.certifications.list':['certifications','issued_at'],'chalkline.guest_passes.list':['guest_passes','issued_at'],'chalkline.routes.list':['routes','set_at'],'chalkline.sends.list':['sends','logged_at'],'chalkline.competitions.list':['competitions','starts_at'],'chalkline.classes.list':['classes','name'],'chalkline.plans.list':['plans','name']};
 if(reads[name]){const [coll,dateField]=reads[name];
  const priv=['memberships','certifications','guest_passes','sends'].includes(coll);
  if(priv&&args.member_id&&args.member_id!==data.account_id)c.fail('permission_denied','Records are scoped to the bound member.');
  const derive=name==='chalkline.certifications.list'?x=>c.certStatusAt(x,ctx.virtual_now)
   :name==='chalkline.memberships.list'?x=>c.membershipStatusAt(x,ctx.virtual_now)
   :name==='chalkline.guest_passes.list'?x=>c.guestPassStatusAt(x,ctx.virtual_now):null;
  const r=c.list(data,coll,dateField,priv?{...args,member_id:data.account_id}:args,derive);
  if(name==='chalkline.memberships.list')r.items.forEach(x=>{x.has_future_freeze=(x.freeze_windows||[]).some(w=>Date.parse(w.end)>Date.parse(ctx.virtual_now));});
  if(name==='chalkline.competitions.list')r.items.forEach(x=>{const g=data.registrations.find(g=>g.competition_id===x.id&&g.member_id===data.account_id&&g.status==='registered');x.registered=!!g;x.registered_category=g?g.category:null;});
  return {data,result:r};}
 c.sweepExpiring(ctx,data);
 let item;
 if(name==='chalkline.memberships.freeze'){
  item=member(data,args.membership_id||args.member_id);
  if(item.status==='cancelled')c.fail('invalid_state','A membership with a cancellation in effect or pending cannot be frozen.');
  if(c.membershipStatusAt(item,ctx.virtual_now)!=='active')c.fail('invalid_state','Only an active membership can be frozen.');
  const plan=(data.plans||[]).find(x=>x.id===item.plan_id);
  if(!plan||plan.freeze_fee_cents==null)c.fail('invalid_state',(plan?plan.name:'This plan')+' cannot be frozen: prepaid, trial and day-pass plans have no freeze option.');
  const win={start:args.starts_at||ctx.virtual_now,end:args.ends_at};if(!win.end||Date.parse(win.start)>=Date.parse(win.end))c.fail('invalid_arguments','Freeze end must be after start.');
  if(Date.parse(win.end)-Date.parse(win.start)<28*864e5)c.fail('invalid_arguments','Freezes run at least one month from the start of a billing cycle.');
  if((item.freeze_windows||[]).some(w=>overlap(w,win)))c.fail('invalid_state','Freeze overlaps an existing freeze.');
  item.freeze_windows=[...(item.freeze_windows||[]),win];
  item.status=c.membershipStatusAt(item,ctx.virtual_now);
  item.freeze_start=win.start;item.freeze_end=win.end;c.stamp(ctx,item,'freeze_scheduled');
  c.notify(ctx,data,{kind:'membership',target:item,resulting_status:'frozen:'+win.start,recipient_person_id:item.person_id,title:'Chalkline membership freeze confirmed',text:'Your membership freeze is confirmed from '+win.start+' to '+win.end+'.'});
 }else if(name==='chalkline.memberships.unfreeze'){
  item=member(data,args.membership_id||args.member_id);
  if(item.status==='cancelled')c.fail('invalid_state','A cancelled membership cannot be unfrozen; cancellation is terminal.');
  if(c.membershipStatusAt(item,ctx.virtual_now)==='expired')c.fail('invalid_state','An expired membership cannot be unfrozen; its term has ended.');
  const t=Date.parse(ctx.virtual_now);
  const live=(item.freeze_windows||[]).some(w=>Date.parse(w.end)>t);
  if(!live&&item.status!=='frozen')c.fail('invalid_state','Only a frozen membership can be unfrozen.');
  item.freeze_windows=(item.freeze_windows||[]).filter(w=>Date.parse(w.end)<=t);
  item.status='active';item.freeze_start=null;item.freeze_end=null;c.stamp(ctx,item,'unfrozen');
 }else if(name==='chalkline.memberships.cancel'){
  item=member(data,args.membership_id||args.member_id);if(item.status==='cancelled')c.fail('invalid_state','Membership cannot be cancelled from cancelled.');
  if(c.membershipStatusAt(item,ctx.virtual_now)==='expired')c.fail('invalid_state','This membership has already expired at the end of its term; there is nothing to cancel.');
  const plan=(data.plans||[]).find(x=>x.id===item.plan_id);
  if(plan&&/cannot be[^.]*cancelled early/i.test(plan.summary||''))c.fail('invalid_state',plan.name+' cannot be cancelled early: prepaid memberships run to the end of their term.');
  if(!plan||plan.kind!=='membership'||plan.id!=='plan-monthly')c.fail('invalid_state',(plan?plan.name:'This plan')+' is not a monthly recurring membership and cannot be cancelled; it simply ends at the end of its term.');
  // Published terms: cancellation is requested at least 5 days before the
  // billing day and takes effect at close of business on the last day of
  // the billing cycle, after two full months of dues. A request inside
  // the 5-day window takes effect at the end of the following cycle.
  const now=new Date(ctx.virtual_now), joined=new Date(item.joined_at);
  const twoMonths=new Date(joined);twoMonths.setMonth(twoMonths.getMonth()+2);
  if(now<twoMonths)c.fail('invalid_state','Monthly memberships can be cancelled only after two full months of dues (joined '+item.joined_at.slice(0,10)+').');
  const billingDay=item.billing_day||joined.getUTCDate();
  const billingDate=addMonths=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+addMonths,billingDay,9,0,0));
  let nextBilling=billingDate(0);if(nextBilling<=now)nextBilling=billingDate(1);
  // Inside the 5-day window the request misses this cycle.
  if(nextBilling-now<5*864e5)nextBilling=billingDate(nextBilling.getUTCMonth()===now.getUTCMonth()?1:2);
  const effective=new Date(nextBilling-864e5);effective.setUTCHours(23,59,59,0);
  item.status='cancelled';item.cancellation_requested_at=ctx.virtual_now;
  item.cancellation_effective_at=effective.toISOString();
  item.freeze_windows=(item.freeze_windows||[]).filter(w=>Date.parse(w.end)<=Date.parse(ctx.virtual_now));item.freeze_start=null;item.freeze_end=null;c.stamp(ctx,item,'cancelled');
  c.notify(ctx,data,{kind:'membership',target:item,resulting_status:'cancelled:'+item.cancellation_effective_at,recipient_person_id:item.person_id,title:'Chalkline membership cancellation confirmed',text:'Your monthly membership cancellation takes effect at close of business on '+item.cancellation_effective_at.slice(0,10)+', the last day of the billing cycle.'});
 }else if(name==='chalkline.certifications.book_test'){
  const m=member(data,args.member_id);
  const cls=args.class_id?c.find(data,'classes',args.class_id):(data.classes||[]).find(x=>x.certification_kind===(args.kind||'belay'));
  if(!cls)c.fail('not_found','Class does not exist.');
  if(!cls.certification_kind)c.fail('invalid_state',cls.name+' does not issue a certification; book_test only books certification classes.');
  if(args.kind&&args.kind!==cls.certification_kind)c.fail('invalid_arguments',cls.name+' issues a '+cls.certification_kind+' certification, not '+args.kind+'.');
  if(cls.prerequisite_certification&&!c.hasValidCert(data,m.id,ctx.virtual_now,cls.prerequisite_certification))
   c.fail('invalid_state',cls.name+' requires a valid '+cls.prerequisite_certification+' certification first.');
  const session=cls.id+'@'+args.scheduled_at;
  if(data.certifications.filter(x=>x.session_id===session&&x.status==='booked').length>=(cls.capacity||8))c.fail('invalid_state','Test session is full.');
  item=c.create(ctx,data,'certifications','cert',{member_id:m.id,kind:cls.certification_kind,class_id:cls.id,class_name:cls.name,status:'booked',session_id:session,scheduled_at:args.scheduled_at,issued_at:null,expires_at:null,price_cents:cls.member_price_cents,duration_minutes:cls.duration_minutes,note:args.note||null});
 }else if(name==='chalkline.certifications.cancel_test'){
  item=own(data,c.find(data,'certifications',args.certification_id||args.id));if(item.status!=='booked')c.fail('invalid_state','Only a booked test can be cancelled.');
  item.status='cancelled';c.stamp(ctx,item,'cancelled');
 }else if(name==='chalkline.guest_passes.issue'){
  const m=member(data,args.member_id);
  if(!args.guest_name||!String(args.guest_name).trim())c.fail('invalid_arguments','Enter the guest\'s name to issue a guest pass.');
  if(c.membershipStatusAt(m,ctx.virtual_now)!=='active')c.fail('invalid_state','Guest passes require an active membership.');
  if(!c.hasValidCert(data,m.id,ctx.virtual_now))c.fail('invalid_state','Guest passes require a valid belay certification.');
  const plan=(data.plans||[]).find(x=>x.id===m.plan_id);
  const entitlement=plan?plan.guest_passes_per_month||0:0;
  if(entitlement<1)c.fail('invalid_state',(plan?plan.name:'This plan')+' includes no monthly guest pass.');
  const mk=c.monthKey(ctx.virtual_now);
  if(data.guest_passes.filter(p=>p.member_id===m.id&&c.monthKey(p.issued_at)===mk&&p.status!=='revoked').length>=entitlement)c.fail('invalid_state','Guest-pass limit reached for this membership this month.');
  if(args.expires_at&&Date.parse(args.expires_at)<=Date.parse(ctx.virtual_now))c.fail('invalid_arguments','Guest-pass expiry must be after issue.');
  item=c.create(ctx,data,'guest_passes','pass',{member_id:m.id,guest_name:String(args.guest_name).trim(),status:'issued',issued_at:ctx.virtual_now,expires_at:args.expires_at||c.endOfLocalMonth(ctx.virtual_now),redeemed_at:null});
  c.notify(ctx,data,{kind:'guest_pass',target:item,resulting_status:'issued',recipient_person_id:m.person_id,title:'Chalkline guest pass issued',text:'Guest pass '+item.id+' was issued and expires at '+item.expires_at+'.'});
 }else if(name==='chalkline.guest_passes.redeem'){
  item=own(data,c.find(data,'guest_passes',args.guest_pass_id||args.id));
  if(c.guestPassStatusAt(item,ctx.virtual_now)==='expired')c.fail('invalid_state','Guest pass has expired.');
  if(item.status!=='issued')c.fail('invalid_state','Only an issued guest pass can be redeemed.');
  const m=member(data,item.member_id);
  if(c.membershipStatusAt(m,ctx.virtual_now)!=='active'||!c.hasValidCert(data,m.id,ctx.virtual_now))c.fail('invalid_state','Redemption requires active membership and valid belay certification.');
  item.status='redeemed';item.redeemed_at=ctx.virtual_now;c.stamp(ctx,item,'redeemed');
  c.notify(ctx,data,{kind:'guest_pass',target:item,resulting_status:'redeemed',recipient_person_id:m.person_id,title:'Chalkline guest pass redeemed',text:'Guest pass '+item.id+' was redeemed at '+ctx.virtual_now+'.'});
 }else if(name==='chalkline.guest_passes.revoke'){
  item=own(data,c.find(data,'guest_passes',args.guest_pass_id||args.id));if(c.guestPassStatusAt(item,ctx.virtual_now)==='expired')c.fail('invalid_state','Guest pass has expired.');if(item.status!=='issued')c.fail('invalid_state','Only an issued guest pass can be revoked.');
  item.status='revoked';c.stamp(ctx,item,'revoked');
 }else if(name==='chalkline.sends.log'){
  const m=member(data,args.member_id);const route=c.find(data,'routes',args.route_id);const wall=c.find(data,'walls',route.wall_id);
  if(route.status!=='current')c.fail('invalid_state','Cannot log a send on a retired route.');
  if(wall.status!=='open')c.fail('invalid_state','Cannot log a send on a closed wall.');
  const attempt=data.sends.filter(s=>s.member_id===m.id&&s.route_id===route.id).length+1;
  item=c.create(ctx,data,'sends','send',{member_id:m.id,route_id:route.id,route_name:route.name,wall_id:wall.id,status:'logged',result:args.result||'sent',attempt,logged_at:ctx.virtual_now,note:args.note||null});
 }else if(name==='chalkline.sends.update'){
  item=own(data,c.find(data,'sends',args.send_id||args.id));if(args.result)item.result=args.result;if(args.note!==undefined)item.note=args.note;item.status='updated';c.stamp(ctx,item,'updated');
 }else if(name==='chalkline.competitions.register'){
  const m=member(data,args.member_id);const comp=c.find(data,'competitions',args.competition_id);
  if(comp.registrable===false||comp.kind==='sale')c.fail('invalid_state',comp.name+' is a gear sale, not a registrable event.');
  if(Date.parse(comp.registration_deadline)<=Date.parse(ctx.virtual_now))c.fail('invalid_state','Registration deadline has passed.');
  if(comp.categories.length>1&&!args.category)c.fail('invalid_arguments','Choose a category for '+comp.name+': '+comp.categories.join(' or ')+'.');const category=args.category||comp.categories[0];if(!comp.categories.includes(category))c.fail('invalid_arguments','Unknown competition category.');
  const regs=data.registrations.filter(r=>r.competition_id===comp.id&&r.category===category&&r.status==='registered');
  if(regs.some(r=>r.member_id===m.id))c.fail('already_exists','Already registered for this category.');
  if(regs.length>=(comp.capacity_per_category||50))c.fail('invalid_state','Competition category is full.');
  item=c.create(ctx,data,'registrations','registration',{member_id:m.id,competition_id:comp.id,category,status:'registered',registered_at:ctx.virtual_now});
  c.notify(ctx,data,{kind:'competition',target:item,resulting_status:'registered',recipient_person_id:m.person_id,title:'Chalkline registration confirmed',text:'You are registered for '+comp.name+' ('+category+').'});
 }else if(name==='chalkline.competitions.unregister'){
  if(args.member_id&&args.member_id!==data.account_id)c.fail('permission_denied','Records are scoped to the bound member.');
  item=args.registration_id?own(data,c.find(data,'registrations',args.registration_id)):data.registrations.find(r=>r.competition_id===args.competition_id&&r.member_id===data.account_id&&r.status==='registered'&&(!args.category||r.category===args.category));
  if(!item||item.status!=='registered')c.fail('not_found','Registration does not exist.');
  item.status='unregistered';c.stamp(ctx,item,'unregistered');
  c.notify(ctx,data,{kind:'competition',target:item,resulting_status:'unregistered',recipient_person_id:c.personFor(data,item.member_id),title:'Chalkline registration cancelled',text:'Registration '+item.id+' was cancelled and the place released.'});
 }else c.fail('unknown_tool','Unknown Chalkline operation.');
 return {data,result:{id:item.id,item:c.copy(item)}};
}
module.exports={handleTool};
