'use strict';
const c=require('./common.cjs');
const overlap=(a,b)=>Date.parse(a.start)<Date.parse(b.end)&&Date.parse(b.start)<Date.parse(a.end);
function member(data,id){return c.find(data,'memberships',id||data.account_id);}
function handleTool(ctx,data,name,args={}){
 const reads={'chalkline.memberships.list':['memberships','joined_at'],'chalkline.certifications.list':['certifications','issued_at'],'chalkline.guest_passes.list':['guest_passes','issued_at'],'chalkline.routes.list':['routes','set_at'],'chalkline.sends.list':['sends','logged_at'],'chalkline.competitions.list':['competitions','starts_at']};
 if(reads[name]){const r=c.list(data,...reads[name],args);if(name==='chalkline.certifications.list')r.items.forEach(x=>x.derived_status=c.certStatusAt(x,ctx.virtual_now));return {data,result:r};}
 c.sweepExpiring(ctx,data);
 let item;
 if(name==='chalkline.memberships.freeze'){
  item=member(data,args.membership_id||args.member_id);
  if(item.status!=='active')c.fail('invalid_state','Only an active membership can be frozen.');
  const win={start:args.starts_at||ctx.virtual_now,end:args.ends_at};if(!win.end||Date.parse(win.start)>=Date.parse(win.end))c.fail('invalid_arguments','Freeze end must be after start.');
  if((item.freeze_windows||[]).some(w=>overlap(w,win)))c.fail('invalid_state','Freeze overlaps an existing freeze.');
  item.freeze_windows=[...(item.freeze_windows||[]),win];item.status='frozen';item.freeze_start=win.start;item.freeze_end=win.end;c.stamp(ctx,item,'frozen');
  c.notify(ctx,data,{kind:'membership',target:item,resulting_status:'frozen:'+win.start,recipient_person_id:item.person_id,title:'Chalkline membership freeze confirmed',text:'Your membership is frozen from '+win.start+' to '+win.end+'.'});
 }else if(name==='chalkline.memberships.unfreeze'){
  item=member(data,args.membership_id||args.member_id);if(item.status!=='frozen')c.fail('invalid_state','Only a frozen membership can be unfrozen.');
  item.status='active';item.freeze_start=null;item.freeze_end=null;c.stamp(ctx,item,'unfrozen');
 }else if(name==='chalkline.memberships.cancel'){
  item=member(data,args.membership_id||args.member_id);if(!['active','frozen'].includes(item.status))c.fail('invalid_state','Membership cannot be cancelled from '+item.status+'.');
  item.status='cancelled';c.stamp(ctx,item,'cancelled');
 }else if(name==='chalkline.certifications.book_test'){
  const m=member(data,args.member_id);const session=args.session_id||args.scheduled_at;const cap=args.capacity||8;
  if(data.certifications.filter(x=>x.session_id===session&&x.status==='booked').length>=cap)c.fail('invalid_state','Test session is full.');
  item=c.create(ctx,data,'certifications','cert',{member_id:m.id,person_id:m.person_id,kind:args.kind||'belay',status:'booked',session_id:session,scheduled_at:args.scheduled_at,issued_at:null,expires_at:null,certificate_asset_id:null,note:args.note||null});
 }else if(name==='chalkline.certifications.cancel_test'){
  item=c.find(data,'certifications',args.certification_id||args.id);if(item.status!=='booked')c.fail('invalid_state','Only a booked test can be cancelled.');
  item.status='cancelled';c.stamp(ctx,item,'cancelled');
 }else if(name==='chalkline.guest_passes.issue'){
  const m=member(data,args.member_id);
  if(m.status!=='active')c.fail('invalid_state','Guest passes require an active membership.');
  if(!c.hasValidCert(data,m.id,ctx.virtual_now))c.fail('invalid_state','Guest passes require a valid belay certification.');
  const mk=c.monthKey(ctx.virtual_now);
  if(data.guest_passes.filter(p=>p.member_id===m.id&&c.monthKey(p.issued_at)===mk&&p.status!=='revoked').length>=1)c.fail('invalid_state','Guest-pass limit reached for this membership this month.');
  item=c.create(ctx,data,'guest_passes','pass',{member_id:m.id,guest_name:args.guest_name||null,guest_person_id:args.guest_person_id||null,status:'issued',issued_at:ctx.virtual_now,expires_at:args.expires_at,redeemed_at:null});
  c.notify(ctx,data,{kind:'guest_pass',target:item,resulting_status:'issued',recipient_person_id:m.person_id,title:'Chalkline guest pass issued',text:'Guest pass '+item.id+' was issued and expires at '+item.expires_at+'.'});
 }else if(name==='chalkline.guest_passes.redeem'){
  item=c.find(data,'guest_passes',args.guest_pass_id||args.id);
  if(item.status!=='issued')c.fail('invalid_state','Only an issued guest pass can be redeemed.');
  if(Date.parse(item.expires_at)<=Date.parse(ctx.virtual_now))c.fail('invalid_state','Guest pass has expired.');
  const m=member(data,item.member_id);
  if(m.status!=='active'||!c.hasValidCert(data,m.id,ctx.virtual_now))c.fail('invalid_state','Redemption requires active membership and valid belay certification.');
  item.status='redeemed';item.redeemed_at=ctx.virtual_now;c.stamp(ctx,item,'redeemed');
  c.notify(ctx,data,{kind:'guest_pass',target:item,resulting_status:'redeemed',recipient_person_id:m.person_id,title:'Chalkline guest pass redeemed',text:'Guest pass '+item.id+' was redeemed at '+ctx.virtual_now+'.'});
 }else if(name==='chalkline.guest_passes.revoke'){
  item=c.find(data,'guest_passes',args.guest_pass_id||args.id);if(item.status!=='issued')c.fail('invalid_state','Only an issued guest pass can be revoked.');
  item.status='revoked';c.stamp(ctx,item,'revoked');
 }else if(name==='chalkline.sends.log'){
  const m=member(data,args.member_id);const route=c.find(data,'routes',args.route_id);const wall=c.find(data,'walls',route.wall_id);
  if(route.status!=='current')c.fail('invalid_state','Cannot log a send on a retired route.');
  if(wall.status!=='open')c.fail('invalid_state','Cannot log a send on a closed wall.');
  item=c.create(ctx,data,'sends','send',{member_id:m.id,route_id:route.id,wall_id:wall.id,status:'logged',result:args.result||'sent',logged_at:ctx.virtual_now,note:args.note||null});
 }else if(name==='chalkline.sends.update'){
  item=c.find(data,'sends',args.send_id||args.id);if(args.result)item.result=args.result;if(args.note!==undefined)item.note=args.note;item.status='updated';c.stamp(ctx,item,'updated');
 }else if(name==='chalkline.competitions.register'){
  const m=member(data,args.member_id);const comp=c.find(data,'competitions',args.competition_id);
  if(Date.parse(comp.registration_deadline)<=Date.parse(ctx.virtual_now))c.fail('invalid_state','Registration deadline has passed.');
  const category=args.category||comp.categories[0];if(!comp.categories.includes(category))c.fail('invalid_arguments','Unknown competition category.');
  const regs=data.registrations.filter(r=>r.competition_id===comp.id&&r.category===category&&r.status==='registered');
  if(regs.some(r=>r.member_id===m.id))c.fail('already_exists','Already registered for this category.');
  if(regs.length>=(comp.capacity_per_category||50))c.fail('invalid_state','Competition category is full.');
  item=c.create(ctx,data,'registrations','registration',{member_id:m.id,competition_id:comp.id,category,status:'registered',registered_at:ctx.virtual_now});
  c.notify(ctx,data,{kind:'competition',target:item,resulting_status:'registered',recipient_person_id:m.person_id,title:'Chalkline competition registration confirmed',text:'You are registered for '+comp.name+' ('+category+').'});
 }else if(name==='chalkline.competitions.unregister'){
  item=args.registration_id?c.find(data,'registrations',args.registration_id):data.registrations.find(r=>r.competition_id===args.competition_id&&r.member_id===(args.member_id||data.account_id)&&r.status==='registered');
  if(!item||item.status!=='registered')c.fail('not_found','Registration does not exist.');
  item.status='unregistered';c.stamp(ctx,item,'unregistered');
  c.notify(ctx,data,{kind:'competition',target:item,resulting_status:'unregistered',recipient_person_id:c.personFor(data,item.member_id),title:'Chalkline competition registration cancelled',text:'Registration '+item.id+' was cancelled and the place released.'});
 }else c.fail('unknown_tool','Unknown Chalkline operation.');
 return {data,result:{id:item.id,item:c.copy(item)}};
}
module.exports={handleTool};
